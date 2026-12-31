import crypto from "node:crypto";
import {
  accountEnabled,
  clearSessionCookieHeader,
  createSession,
  demoEnabled,
  getAuthUser,
  hashPassword,
  invalidateRequestSession,
  isSecureCookieEnabled,
  parseCookies,
  sessionCookieHeader,
  verifyPassword
} from "../middleware/auth.js";
import { PROJECT_CATEGORIES, WORKFLOW_STAGES, recordAuditEvent, withTransaction } from "../config/db.js";
import { buildCourseCurriculum, buildInternshipCurriculum, gradeQuiz, sanitizeQuizForClient } from "../data/curriculum-data.js";
import { ROLES, canAssignRole, hasPermission } from "../middleware/permissions.js";
import {
  AGENCY_SERVICE_PILLARS,
  PACKAGE_BUILDER_ITEMS,
  SERVICE_PACKAGES,
  SERVICE_CATEGORIES,
  SERVICE_ITEMS
} from "../../../frontend/js/service-catalog.js";
import { sendEmailOtp, verifyEmailOtp } from "../services/auth-services.js";
import { isResendConfigured, sendAuthEmail } from "../services/mailer.js";

async function sendPhoneLeadAlert({ title, text }) {
  const tasks = [];
  // 1. Instant free push notification via ntfy.sh (no signup/API key needed)
  const ntfyTopic = String(process.env.NTFY_TOPIC || "").trim();
  if (ntfyTopic) {
    tasks.push(
      fetch(`https://ntfy.sh/${encodeURIComponent(ntfyTopic)}`, {
        method: "POST",
        headers: {
          Title: title.slice(0, 120),
          Priority: "high",
          Tags: "loudspeaker,incoming_envelope"
        },
        body: text,
        signal: AbortSignal.timeout(6000)
      }).catch((err) => console.error("ntfy phone alert failed:", err?.message || err))
    );
  }
  // 2. Instant Telegram bot message alert
  const tgToken = String(process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const tgChatId = String(process.env.TELEGRAM_CHAT_ID || "").trim();
  if (tgToken && tgChatId) {
    tasks.push(
      fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: tgChatId, text: `${title}\n\n${text}` }),
        signal: AbortSignal.timeout(6000)
      }).catch((err) => console.error("Telegram phone alert failed:", err?.message || err))
    );
  }
  if (tasks.length) await Promise.allSettled(tasks);
}
import { generateSupportChatReply } from "../services/support-chat.js";

const rateBuckets = new Map();
const RATE_WINDOW_MS = 60_000;
const COURSES_WITH_ENROLLMENT = `SELECT c.*, e.id AS enrollment_id FROM courses c
  LEFT JOIN enrollments e ON e.course_id = c.id AND e.user_id = ?`;

function canReadLessons(course) {
  return course.access_type === "FREE" || course.enrollment_id != null;
}

function buildCurriculum(type, target) {
  if (type === "COURSE") {
    return buildCourseCurriculum({
      ...target,
      modules: Array.isArray(target.modules) ? target.modules : JSON.parse(target.modules_json || "[]")
    });
  }
  return buildInternshipCurriculum(target);
}

async function getPublishedCurriculumMap(db, type) {
  const rows = await db.prepare(
    "SELECT target_id, published_json FROM curriculum_content WHERE target_type = ? AND published_json IS NOT NULL"
  ).all(type);
  return new Map(rows.map((row) => [Number(row.target_id), JSON.parse(row.published_json)]));
}

function isSafeCurriculumMediaUrl(value, kind) {
  if (typeof value !== "string" || !value.trim() || value.length > 2048) return false;
  const url = value.trim();
  if (url.startsWith("/") && !url.startsWith("//") && !url.includes("\\") && !/[\u0000-\u001f]/.test(url)) {
    return kind !== "video" || /\.mp4(?:$|[?#])/i.test(url);
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) return false;
    if (kind === "video" && !parsed.pathname.toLowerCase().endsWith(".mp4")) return false;
    const allowedHosts = kind === "video"
      ? ["commondatastorage.googleapis.com"]
      : ["images.unsplash.com"];
    return allowedHosts.includes(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function validateCurriculumContent(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { error: "Curriculum content must be an object." };
  }
  if (!Array.isArray(value.chapters) || value.chapters.length < 1 || value.chapters.length > 30) {
    return { error: "Add between 1 and 30 chapters." };
  }
  if (!Array.isArray(value.quiz) || value.quiz.length < 1 || value.quiz.length > 30) {
    return { error: "Add between 1 and 30 quiz questions." };
  }

  const text = (input, maxLength) => (
    typeof input === "string" && input.trim() && input.trim().length <= maxLength
      ? input.trim()
      : null
  );
  const chapters = [];
  for (const [index, chapter] of value.chapters.entries()) {
    if (!chapter || typeof chapter !== "object" || Array.isArray(chapter)) {
      return { error: `Chapter ${index + 1} is invalid.` };
    }
    const title = text(chapter.title, 160);
    const duration = text(chapter.duration, 60);
    const summary = text(chapter.summary, 1200);
    const videoUrl = text(chapter.videoUrl, 2048);
    const posterUrl = chapter.posterUrl === "" ? "" : text(chapter.posterUrl, 2048);
    const referencePhotoUrl = text(chapter.referencePhotoUrl, 2048);
    const photoCaption = text(chapter.photoCaption, 500);
    const takeaway = text(chapter.takeaway, 1200);
    if (!title || !duration || !summary || !videoUrl || !referencePhotoUrl || !photoCaption || !takeaway ||
        (chapter.posterUrl !== "" && !posterUrl) ||
        !isSafeCurriculumMediaUrl(videoUrl, "video") ||
        (posterUrl && !isSafeCurriculumMediaUrl(posterUrl, "image")) ||
        !isSafeCurriculumMediaUrl(referencePhotoUrl, "image")) {
      return { error: `Chapter ${index + 1} has missing, oversized, or unsupported fields/media URLs.` };
    }
    chapters.push({
      index,
      title,
      duration,
      summary,
      videoUrl,
      posterUrl: posterUrl || "",
      referencePhotoUrl,
      photoCaption,
      takeaway
    });
  }

  const quiz = [];
  for (const [index, question] of value.quiz.entries()) {
    if (!question || typeof question !== "object" || Array.isArray(question) ||
        !Array.isArray(question.options) || question.options.length < 2 || question.options.length > 6) {
      return { error: `Quiz question ${index + 1} must have between 2 and 6 options.` };
    }
    const prompt = text(question.question, 600);
    const explanation = text(question.explanation, 1200);
    const options = question.options.map((option) => text(option, 300));
    if (!prompt || !explanation || options.some((option) => !option) ||
        !Number.isInteger(question.correctIndex) ||
        question.correctIndex < 0 || question.correctIndex >= options.length) {
      return { error: `Quiz question ${index + 1} has invalid text, options, or correct answer.` };
    }
    quiz.push({
      id: `q-${index + 1}`,
      question: prompt,
      options,
      correctIndex: question.correctIndex,
      explanation
    });
  }
  return { curriculum: { chapters, quiz } };
}

let pruneBucketsAt = 0;

function checkRateLimit(req, pathname) {
  const isSensitive =
    pathname === "/api/auth/login" ||
    pathname === "/api/auth/otp/request" ||
    pathname === "/api/auth/otp/verify" ||
    pathname === "/api/auth/register" ||
    pathname === "/api/auth/verify-email" ||
    pathname === "/api/auth/password-reset/request" ||
    pathname === "/api/auth/password-reset/confirm" ||
    pathname === "/api/auth/google/start" ||
    pathname === "/api/enquiries" ||
    pathname === "/api/internships/apply" ||
    pathname === "/api/support/chat";
  if (!isSensitive) return true;

  const limit = pathname === "/api/support/chat"
    ? Number(process.env.SUPPORT_CHAT_RATE_LIMIT_MAX || 8)
    : Number(process.env.RATE_LIMIT_MAX || 30);
  const ip = req.socket?.remoteAddress || "unknown";
  const key = `${ip}:${pathname}`;
  const now = Date.now();
  if (now >= pruneBucketsAt) {
    for (const [bucketKey, bucket] of rateBuckets) {
      if (bucket.resetAt <= now) rateBuckets.delete(bucketKey);
    }
    pruneBucketsAt = now + RATE_WINDOW_MS;
  }
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

function isSameOriginRequest(req) {
  if (req.headers["sec-fetch-site"] === "cross-site") return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = req.headers.host;
  if (!host) return false;
  try {
    const https = req.socket?.encrypted || process.env.NODE_ENV === "production" || process.env.VERCEL;
    const expected = new URL(process.env.APP_BASE_URL || `${https ? "https" : "http"}://${host}`);
    return origin === expected.origin;
  } catch {
    return false;
  }
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 180;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let bytes = 0;
    req.on("data", (chunk) => {
      if (bytes > 1024 * 1024) return;
      bytes += chunk.length;
      if (bytes > 1024 * 1024) {
        if (chunks.length) chunks.length = 0;
        return reject(new Error("Payload too large"));
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (bytes > 1024 * 1024) return;
      if (!bytes) return resolve({});
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
        resolve(body);
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function json(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    ...extraHeaders
  });
  res.end(JSON.stringify(data));
}

function isValidHttpUrl(value) {
  if (!value) return false;
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function googleOAuthConfigured() {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.GOOGLE_REDIRECT_URI
  );
}

function getSafeOAuthReturnPath(value) {
  if (typeof value !== "string" || value.length > 2048) return "";
  try {
    const target = new URL(value, "http://localhost");
    if (
      target.origin !== "http://localhost" ||
      target.username ||
      target.password ||
      !/^\/(?:[a-z0-9-]+(?:\.html)?)?$/i.test(target.pathname) ||
      /^\/(?:admin|google[a-z0-9]+\.html)$/i.test(target.pathname)
    ) return "";
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return "";
  }
}

function getOAuthReturnPath(state) {
  try {
    const payload = JSON.parse(Buffer.from(state, "base64url").toString("utf8"));
    if (
      typeof payload.nonce !== "string" ||
      !/^[A-Za-z0-9_-]{43}$/.test(payload.nonce) ||
      typeof payload.returnPath !== "string"
    ) return null;
    const safePath = getSafeOAuthReturnPath(payload.returnPath);
    return safePath === payload.returnPath ? safePath : null;
  } catch {
    return null;
  }
}

function emailOtpConfigured() {
  return Boolean(
    isResendConfigured() &&
    process.env.APP_SECRET?.length >= 32 && !process.env.APP_SECRET.startsWith("<")
  );
}

function oauthStateCookie(state, maxAge = 600) {
  const secure = isSecureCookieEnabled() ? "; Secure" : "";
  return `los_oauth_state=${encodeURIComponent(state)}; Path=/api/auth/google; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function requireRole(user, allowedRoles, res) {
  if (!user) {
    json(res, 401, { error: "Authentication required." });
    return false;
  }
  if (!allowedRoles.includes(user.role)) {
    json(res, 403, { error: `Requires role: ${allowedRoles.join(" or ")}.` });
    return false;
  }
  return true;
}

function requirePermission(user, permission, res) {
  if (!user) {
    json(res, 401, { error: "Authentication required." });
    return false;
  }
  if (!hasPermission(user, permission)) {
    json(res, 403, { error: `Missing permission: ${permission}.` });
    return false;
  }
  return true;
}

const SERVICE_CATALOG_OVERRIDES_KEY = "service_catalog_overrides";
const MAX_CATALOG_PRICE_INR = 100_000_000;

async function loadServiceCatalogOverrides(db) {
  const setting = await db
    .prepare("SELECT value FROM platform_settings WHERE key = ?")
    .get(SERVICE_CATALOG_OVERRIDES_KEY);
  return setting
    ? JSON.parse(setting.value)
    : { services: {}, packageBuilderItems: {}, packages: {} };
}

function formatInr(value) {
  return Number(value).toLocaleString("en-IN");
}

function servicePriceLabel(item, price) {
  if (price == null) return "Custom quotation";
  const suffix = String(item.priceLabel || "").replace(/^Starting at\s*₹[\d,]*/, "");
  return `Starting at ₹${formatInr(price)}${suffix}`;
}

function packagePriceLabel(plan, minPriceInr, maxPriceInr) {
  const suffix = String(plan.priceLabel || "").replace(/^₹[\d,]+(?:[–-]₹[\d,]+)?/, "");
  const minimum = `₹${formatInr(minPriceInr)}`;
  return `${minimum}${maxPriceInr == null ? "" : `–₹${formatInr(maxPriceInr)}`}${suffix}`;
}

async function getServiceCatalog(db) {
  const overrides = await loadServiceCatalogOverrides(db);
  const services = SERVICE_ITEMS.map((item) => {
    if (!Object.prototype.hasOwnProperty.call(overrides.services || {}, item.id)) return item;
    const startingPriceInr = overrides.services[item.id];
    return { ...item, startingPriceInr, priceLabel: servicePriceLabel(item, startingPriceInr) };
  });
  const packageBuilderItems = PACKAGE_BUILDER_ITEMS.map((item) => {
    if (!Object.prototype.hasOwnProperty.call(overrides.packageBuilderItems || {}, item.id)) return item;
    const unitPriceInr = overrides.packageBuilderItems[item.id];
    return {
      ...item,
      unitPriceInr,
      quoteOnly: unitPriceInr == null
    };
  });
  const servicePackages = SERVICE_PACKAGES.map((servicePackage) => ({
    ...servicePackage,
    plans: (servicePackage.plans || []).map((plan, index) => {
      const saved = overrides.packages?.[servicePackage.pillarId]?.[index];
      if (!saved) return plan;
      return {
        ...plan,
        minPriceInr: saved.minPriceInr,
        ...(saved.maxPriceInr == null ? {} : { maxPriceInr: saved.maxPriceInr }),
        priceLabel: packagePriceLabel(plan, saved.minPriceInr, saved.maxPriceInr)
      };
    })
  }));
  return { categories: SERVICE_CATEGORIES, agencyPillars: AGENCY_SERVICE_PILLARS, services, servicePackages, packageBuilderItems };
}

async function saveServiceCatalogOverrides(db, user, overrides, targetType, targetId, details) {
  await withTransaction(db, async () => {
    await db.prepare(
      `INSERT INTO platform_settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    ).run(SERVICE_CATALOG_OVERRIDES_KEY, JSON.stringify(overrides), new Date().toISOString());
    await recordAuditEvent(db, {
      actorUserId: user.id,
      actorRole: user.role,
      action: "SERVICE_CATALOG_UPDATED",
      targetType,
      targetId,
      details
    });
  });
}

function formatAdminCourse(course) {
  return {
    id: course.id,
    slug: course.slug,
    title: course.title,
    category: course.category,
    format: course.format,
    durationWeeks: course.duration_weeks,
    accessType: course.access_type,
    priceInr: Number(course.price_inr),
    modules: JSON.parse(course.modules_json),
    assignmentPrompt: course.assignment_prompt
  };
}

function normalizeCourseInput(body, existing = {}) {
  const value = (key, fallback) => body[key] === undefined ? fallback : body[key];
  const course = {
    slug: String(value("slug", existing.slug || "")).trim().toLowerCase(),
    title: String(value("title", existing.title || "")).trim(),
    category: String(value("category", existing.category || "")).trim(),
    format: String(value("format", existing.format || "")).trim(),
    durationWeeks: Number(value("durationWeeks", existing.duration_weeks)),
    accessType: String(value("accessType", existing.access_type || "PAID")).toUpperCase(),
    priceInr: Number(value("priceInr", existing.price_inr)),
    modules: value("modules", existing.modules_json ? JSON.parse(existing.modules_json) : []),
    assignmentPrompt: String(value("assignmentPrompt", existing.assignment_prompt || "")).trim()
  };
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(course.slug) || course.slug.length > 100) {
    return { error: "Use a unique lowercase slug with letters, numbers, and hyphens." };
  }
  if (!course.title || course.title.length > 160 || !course.category || course.category.length > 80 ||
      !course.format || course.format.length > 80) {
    return { error: "Course title, category, and format are required and must be within their length limits." };
  }
  if (!Number.isInteger(course.durationWeeks) || course.durationWeeks < 1 || course.durationWeeks > 104) {
    return { error: "Course duration must be between 1 and 104 weeks." };
  }
  if (!["FREE", "PAID"].includes(course.accessType) || !Number.isInteger(course.priceInr) ||
      course.priceInr < 0 || course.priceInr > MAX_CATALOG_PRICE_INR) {
    return { error: "Choose FREE or PAID access and a valid INR price." };
  }
  if (course.accessType === "FREE") course.priceInr = 0;
  if (!Array.isArray(course.modules) || !course.modules.length || course.modules.length > 30 ||
      course.modules.some((module) => typeof module !== "string" || !module.trim() || module.trim().length > 180)) {
    return { error: "Add between 1 and 30 course modules (up to 180 characters each)." };
  }
  course.modules = course.modules.map((module) => module.trim());
  if (!course.assignmentPrompt || course.assignmentPrompt.length > 4000) {
    return { error: "Assignment brief is required and must be no more than 4000 characters." };
  }
  return { course };
}

function formatAdminInternshipTrack(track) {
  return {
    id: track.id,
    slug: track.slug,
    title: track.title,
    division: track.division,
    eligibility: track.eligibility,
    compensationTerms: track.compensation_terms,
    assessmentPrompt: track.assessment_prompt
  };
}

function normalizeInternshipTrackInput(body, existing = {}) {
  const value = (key, fallback) => body[key] === undefined ? fallback : body[key];
  const track = {
    slug: String(value("slug", existing.slug || "")).trim().toLowerCase(),
    title: String(value("title", existing.title || "")).trim(),
    division: String(value("division", existing.division || "")).trim(),
    eligibility: String(value("eligibility", existing.eligibility || "")).trim(),
    compensationTerms: String(value("compensationTerms", existing.compensation_terms || "")).trim(),
    assessmentPrompt: String(value("assessmentPrompt", existing.assessment_prompt || "")).trim()
  };
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(track.slug) || track.slug.length > 100) {
    return { error: "Use a unique lowercase slug with letters, numbers, and hyphens." };
  }
  if (!track.title || track.title.length > 160 || !track.division || track.division.length > 100 ||
      !track.eligibility || track.eligibility.length > 1500 ||
      !track.compensationTerms || track.compensationTerms.length > 1500 ||
      !track.assessmentPrompt || track.assessmentPrompt.length > 2000) {
    return { error: "All track fields are required and must be within their length limits." };
  }
  return { track };
}

export async function handleApiRequest(req, res, db, url, mailer) {
  const method = req.method || "GET";
  const pathname = url.pathname;

  if (["POST", "PATCH", "PUT", "DELETE"].includes(method) && !isSameOriginRequest(req)) {
    return json(res, 403, { error: "Cross-origin state-changing request rejected." });
  }
  if (["POST", "PUT", "PATCH"].includes(method) && (Number(req.headers["content-length"]) > 0 || req.headers["transfer-encoding"]) &&
      req.headers["content-type"]?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return json(res, 415, { error: "Use application/json for request bodies." });
  }
  if (!checkRateLimit(req, pathname)) {
    return json(res, 429, { error: "Too many requests. Please try again shortly." }, { "Retry-After": "60" });
  }

  try {
    const user = await getAuthUser(db, req);

    if (method === "GET" && pathname === "/api/health") {
      return json(res, 200, { ok: true, service: "lastone-studio-api" });
    }

    // --- AUTH ---
    if (method === "GET" && pathname === "/api/auth/me") {
      return json(res, 200, {
        user: user ? sanitizeUser(user) : null,
        demoEnabled: demoEnabled(),
        emailVerificationEnabled: emailOtpConfigured(),
        googleEnabled: googleOAuthConfigured()
      });
    }

    // --- MY PROFILE (ALL AUTHENTICATED ROLES) ---
    if (method === "GET" && pathname === "/api/profile") {
      if (!user) return json(res, 401, { error: "Sign in to view your profile." });
      const row = await db
        .prepare("SELECT id, name, email, role, skills_json, availability_hours, portfolio_url, email_verified, google_sub, password_hash, created_at FROM users WHERE id = ?")
        .get(user.id);
      if (!row) return json(res, 404, { error: "Account not found." });

      let stats = {};
      if (row.role === "CLIENT") {
        const [enq, proj] = await Promise.all([
          db.prepare("SELECT COUNT(*) AS count FROM enquiries WHERE client_user_id = ?").get(row.id),
          db.prepare("SELECT COUNT(*) AS count FROM projects WHERE client_user_id = ?").get(row.id)
        ]);
        stats = { enquiries: Number(enq?.count || 0), projects: Number(proj?.count || 0) };
      } else if (["STUDENT", "INTERN", "PROFESSIONAL"].includes(row.role)) {
        const [enr, app, tsk] = await Promise.all([
          db.prepare("SELECT COUNT(*) AS count FROM enrollments WHERE user_id = ?").get(row.id),
          db.prepare("SELECT COUNT(*) AS count FROM internship_applications WHERE user_id = ?").get(row.id),
          db.prepare("SELECT COUNT(*) AS count FROM tasks WHERE assignee_id = ?").get(row.id)
        ]);
        stats = {
          enrollments: Number(enr?.count || 0),
          applications: Number(app?.count || 0),
          tasks: Number(tsk?.count || 0)
        };
      } else if (row.role === "MENTOR") {
        const [proj, tsk] = await Promise.all([
          db.prepare("SELECT COUNT(*) AS count FROM projects WHERE mentor_id = ?").get(row.id),
          db.prepare("SELECT COUNT(*) AS count FROM tasks WHERE status = 'MENTOR_REVIEW'").get()
        ]);
        stats = { projects: Number(proj?.count || 0), pendingReviews: Number(tsk?.count || 0) };
      } else {
        const [proj, enq] = await Promise.all([
          db.prepare("SELECT COUNT(*) AS count FROM projects").get(),
          db.prepare("SELECT COUNT(*) AS count FROM enquiries WHERE status != 'CONVERTED'").get()
        ]);
        stats = { projects: Number(proj?.count || 0), openEnquiries: Number(enq?.count || 0) };
      }

      return json(res, 200, {
        profile: {
          ...formatUserRow(row),
          emailVerified: Boolean(row.email_verified),
          googleLinked: Boolean(row.google_sub),
          hasPassword: Boolean(row.password_hash),
          createdAt: row.created_at
        },
        stats
      });
    }

    if (method === "PATCH" && pathname === "/api/profile") {
      if (!user) return json(res, 401, { error: "Sign in to update your profile." });
      const body = await readJsonBody(req);
      const name = String(body.name || "").trim();
      const portfolioUrl = String(body.portfolioUrl || "").trim();
      const rawAvailability = body.availabilityHours === "" || body.availabilityHours === undefined || body.availabilityHours === null
        ? user.availabilityHours
        : Number(body.availabilityHours);

      if (name.length < 2 || name.length > 120) {
        return json(res, 400, { error: "Name must be between 2 and 120 characters." });
      }
      if (!Number.isInteger(rawAvailability) || rawAvailability < 0 || rawAvailability > 168) {
        return json(res, 400, { error: "Availability must be a whole number between 0 and 168 hours per week." });
      }
      if (portfolioUrl && (portfolioUrl.length > 500 || !isValidHttpUrl(portfolioUrl))) {
        return json(res, 400, { error: "Portfolio URL must start with http:// or https://." });
      }
      const rawSkills = Array.isArray(body.skills) ? body.skills : user.skills;
      const skills = [];
      const seen = new Set();
      for (const item of rawSkills) {
        const cleaned = String(item || "").trim().slice(0, 60);
        if (!cleaned) continue;
        const key = cleaned.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        skills.push(cleaned);
        if (skills.length >= 20) break;
      }

      await db
        .prepare("UPDATE users SET name = ?, skills_json = ?, availability_hours = ?, portfolio_url = ? WHERE id = ?")
        .run(name, JSON.stringify(skills), rawAvailability, portfolioUrl, user.id);

      const updated = await db
        .prepare("SELECT id, name, email, role, skills_json, availability_hours, portfolio_url, email_verified, google_sub, password_hash, created_at FROM users WHERE id = ?")
        .get(user.id);

      return json(res, 200, {
        profile: {
          ...formatUserRow(updated),
          emailVerified: Boolean(updated.email_verified),
          googleLinked: Boolean(updated.google_sub),
          hasPassword: Boolean(updated.password_hash),
          createdAt: updated.created_at
        }
      });
    }

    if (method === "POST" && pathname === "/api/profile/password") {
      if (!user) return json(res, 401, { error: "Sign in to manage your password." });
      const body = await readJsonBody(req);
      const currentPassword = String(body.currentPassword || "");
      const newPassword = String(body.newPassword || "");
      if (newPassword.length < 8 || newPassword.length > 200) {
        return json(res, 400, { error: "New password must be between 8 and 200 characters." });
      }

      const row = await db.prepare("SELECT id, password_hash FROM users WHERE id = ?").get(user.id);
      if (!row) return json(res, 404, { error: "Account not found." });
      if (row.password_hash) {
        if (!currentPassword || !(await verifyPassword(currentPassword, row.password_hash))) {
          return json(res, 400, { error: "Current password is incorrect." });
        }
      }

      const nextHash = await hashPassword(newPassword);
      const session = await withTransaction(db, async () => {
        await db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(nextHash, user.id);
        await db.prepare("DELETE FROM sessions WHERE user_id = ?").run(user.id);
        return createSession(db, user.id);
      });

      return json(res, 200, { ok: true, hasPassword: true }, {
        "Set-Cookie": sessionCookieHeader(session.token)
      });
    }

    if (method === "POST" && pathname === "/api/auth/register") {
      const body = await readJsonBody(req);
      const name = String(body.name || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const role = body.role === "CLIENT" ? "CLIENT" : "STUDENT";
      const skills = Array.isArray(body.skills) ? body.skills.map((s) => String(s).trim()).filter(Boolean) : [];
      const portfolioUrl = String(body.portfolioUrl || "").trim();

      if (!name || name.length > 120 || !isValidEmail(email) || !accountEnabled(email) || password.length < 8 || password.length > 200) {
        return json(res, 400, { error: "Valid name, email, and password (8–200 chars) are required." });
      }
      if (portfolioUrl && !isValidHttpUrl(portfolioUrl)) {
        return json(res, 400, { error: "Portfolio URL must start with http:// or https://." });
      }
      const existing = await db.prepare("SELECT id FROM users WHERE email = ?").get(email);
      if (existing) {
        return json(res, 409, { error: "An account with this email already exists." });
      }

      let result;
      try {
        result = await sendEmailOtp(db, mailer, {
          email,
          purpose: "register",
          payload: {
            name,
            passwordHash: await hashPassword(password),
            role,
            skills,
            portfolioUrl
          }
        });
      } catch (error) {
        console.error("Registration verification email failed", error);
        return json(res, 503, { error: "Email verification is temporarily unavailable." });
      }
      if (result.limited) {
        return json(res, 429, { error: "Too many verification codes requested. Try again later." });
      }
      return json(res, 202, { verificationRequired: true, email });
    }

    if (method === "POST" && pathname === "/api/auth/verify-email") {
      const body = await readJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const code = String(body.code || "").trim();
      if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
        return json(res, 400, { error: "Enter a valid email and 6-digit verification code." });
      }

      const verified = await withTransaction(db, async () => {
        const otp = await verifyEmailOtp(db, { email, purpose: "register", code });
        if (!otp) return { invalid: true };
        if (await db.prepare("SELECT id FROM users WHERE email = ?").get(email)) {
          return { conflict: true };
        }

        const payload = JSON.parse(otp.payload_json);
        const now = new Date().toISOString();
        const inserted = await db.prepare(
          `INSERT INTO users (name, email, password_hash, role, skills_json, availability_hours, portfolio_url, email_verified, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, TRUE, ?)`
        ).run(
          payload.name,
          email,
          payload.passwordHash,
          payload.role,
          JSON.stringify(payload.skills),
          payload.role === "CLIENT" ? 0 : 20,
          payload.portfolioUrl,
          now
        );
        const newUser = await db.prepare(
          "SELECT id, name, email, role, skills_json, availability_hours, portfolio_url FROM users WHERE id = ?"
        ).get(inserted.lastInsertRowid);
        await invalidateRequestSession(db, req);
        const session = await createSession(db, newUser.id);
        return { user: newUser, session };
      });

      if (verified.invalid) return json(res, 400, { error: "Verification code is invalid or expired." });
      if (verified.conflict) return json(res, 409, { error: "An account with this email already exists." });
      return json(res, 201, { user: formatUserRow(verified.user) }, {
        "Set-Cookie": sessionCookieHeader(verified.session.token)
      });
    }

    if (method === "POST" && pathname === "/api/auth/otp/request") {
      const body = await readJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const requestedRole = String(body.role || "STUDENT").toUpperCase();
      const role = requestedRole === "CLIENT" ? "CLIENT" : "STUDENT";
      if (!isValidEmail(email) || !accountEnabled(email)) {
        return json(res, 400, { error: "Enter a valid email address." });
      }

      const existing = await db.prepare("SELECT id, role FROM users WHERE email = ?").get(email);
      if (existing && !["CLIENT", "STUDENT"].includes(existing.role)) {
        return json(res, 403, { error: "Use password sign-in for staff accounts." });
      }

      let result;
      try {
        result = await sendEmailOtp(db, mailer, {
          email,
          purpose: "login",
          payload: { role: existing ? existing.role : role }
        });
      } catch (error) {
        console.error("OTP sign-in email failed", error);
        return json(res, 503, { error: "Unable to send sign-in code right now." });
      }
      if (result.limited) {
        return json(res, 429, { error: "Too many sign-in codes requested. Try again later." });
      }
      return json(res, 200, { ok: true, email });
    }

    if (method === "POST" && pathname === "/api/auth/otp/verify") {
      const body = await readJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const code = String(body.code || "").trim();
      if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
        return json(res, 400, { error: "Enter a valid email and 6-digit code." });
      }

      const result = await withTransaction(db, async () => {
        const otp = await verifyEmailOtp(db, { email, purpose: "login", code });
        if (!otp) return { invalid: true };

        const lock = db.isPostgres ? " FOR UPDATE" : "";
        let account = await db.prepare("SELECT * FROM users WHERE email = ?" + lock).get(email);
        if (account && !["CLIENT", "STUDENT"].includes(account.role)) {
          return { forbidden: true };
        }
        if (account) {
          await db.prepare("UPDATE users SET email_verified = TRUE WHERE id = ?").run(account.id);
        } else {
          const payload = JSON.parse(otp.payload_json || "{}");
          const role = payload.role === "CLIENT" ? "CLIENT" : "STUDENT";
          const now = new Date().toISOString();
          const inserted = await db.prepare(
            `INSERT INTO users (name, email, password_hash, role, skills_json, availability_hours, portfolio_url, email_verified, created_at)
             VALUES (?, ?, NULL, ?, '[]', ?, '', TRUE, ?)`
          ).run(
            email.split("@")[0].slice(0, 120),
            email,
            role,
            role === "CLIENT" ? 0 : 20,
            now
          );
          account = await db.prepare("SELECT * FROM users WHERE id = ?").get(inserted.lastInsertRowid);
        }
        await invalidateRequestSession(db, req);
        const session = await createSession(db, account.id);
        return { account, session };
      });

      if (result.invalid) return json(res, 400, { error: "Sign-in code is invalid or expired." });
      if (result.forbidden) return json(res, 403, { error: "Use password sign-in for staff accounts." });
      return json(res, 200, { user: formatUserRow(result.account) }, {
        "Set-Cookie": sessionCookieHeader(result.session.token)
      });
    }

    if (method === "POST" && pathname === "/api/auth/password-reset/request") {
      const body = await readJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      if (!isValidEmail(email)) return json(res, 400, { error: "Enter a valid email address." });

      const account = await db.prepare("SELECT id FROM users WHERE email = ?").get(email);
      if (!account || !accountEnabled(email)) return json(res, 200, { ok: true });
      try {
        await sendEmailOtp(db, mailer, { email, purpose: "password_reset" });
      } catch (error) {
        console.error("Password reset email failed", error);
      }
      return json(res, 200, { ok: true });
    }

    if (method === "POST" && pathname === "/api/auth/password-reset/confirm") {
      const body = await readJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const code = String(body.code || "").trim();
      const password = String(body.password || "");
      if (!isValidEmail(email) || !/^\d{6}$/.test(code) || password.length < 8 || password.length > 200) {
        return json(res, 400, { error: "Enter a valid email, 6-digit code, and password (8–200 characters)." });
      }

      const reset = await withTransaction(db, async () => {
        const otp = await verifyEmailOtp(db, { email, purpose: "password_reset", code });
        if (!otp) return false;
        const passwordHash = await hashPassword(password);
        await db.prepare("UPDATE users SET password_hash = ? WHERE email = ?").run(passwordHash, email);
        await db.prepare("DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE email = ?)").run(email);
        return true;
      });
      if (!reset) return json(res, 400, { error: "Reset code is invalid or expired." });
      return json(res, 200, { ok: true });
    }

    if (method === "GET" && pathname === "/api/auth/google/start") {
      if (!googleOAuthConfigured()) {
        return json(res, 503, { error: "Google sign-in is not configured." });
      }
      const requestedRole = String(url.searchParams.get("role") || "STUDENT").toUpperCase();
      const role = requestedRole === "CLIENT" ? "CLIENT" : "STUDENT";
      const state = Buffer.from(JSON.stringify({
        nonce: crypto.randomBytes(32).toString("base64url"),
        returnPath: getSafeOAuthReturnPath(url.searchParams.get("redirect") || "")
      })).toString("base64url");
      const now = new Date();
      await db.prepare("DELETE FROM google_oauth_states WHERE expires_at < ?").run(now.toISOString());
      await db.prepare(
        "INSERT INTO google_oauth_states (state_hash, role, expires_at, created_at) VALUES (?, ?, ?, ?)"
      ).run(
        crypto.createHash("sha256").update(state).digest("hex"),
        role,
        new Date(now.getTime() + 10 * 60 * 1000).toISOString(),
        now.toISOString()
      );
      const googleUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      googleUrl.search = new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID,
        redirect_uri: process.env.GOOGLE_REDIRECT_URI,
        response_type: "code",
        scope: "openid email profile",
        state
      }).toString();
      res.writeHead(302, {
        Location: googleUrl.toString(),
        "Cache-Control": "no-store",
        "Set-Cookie": oauthStateCookie(state)
      });
      return res.end();
    }

    if (method === "GET" && pathname === "/api/auth/google/callback") {
      if (!googleOAuthConfigured()) {
        return json(res, 503, { error: "Google sign-in is not configured." });
      }
      const state = String(url.searchParams.get("state") || "");
      const code = String(url.searchParams.get("code") || "");
      const stateCookie = parseCookies(req.headers.cookie)["los_oauth_state"];
      const clearStateCookie = oauthStateCookie("", 0);
      if (!state || !code || !stateCookie || state !== stateCookie) {
        return json(res, 400, { error: "Google sign-in state is invalid or expired." }, { "Set-Cookie": clearStateCookie });
      }

      const stateHash = crypto.createHash("sha256").update(state).digest("hex");
      const oauthState = await db.prepare(
        "DELETE FROM google_oauth_states WHERE state_hash = ? AND expires_at > ? RETURNING role"
      ).get(stateHash, new Date().toISOString());
      if (!oauthState) {
        return json(res, 400, { error: "Google sign-in state is invalid or expired." }, { "Set-Cookie": clearStateCookie });
      }
      const returnPath = getOAuthReturnPath(state);
      if (returnPath === null) {
        return json(res, 400, { error: "Google sign-in state is invalid or expired." }, { "Set-Cookie": clearStateCookie });
      }

      let profile;
      try {
        const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          signal: AbortSignal.timeout(10_000),
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            code,
            client_id: process.env.GOOGLE_CLIENT_ID,
            client_secret: process.env.GOOGLE_CLIENT_SECRET,
            redirect_uri: process.env.GOOGLE_REDIRECT_URI,
            grant_type: "authorization_code"
          })
        });
        if (!tokenResponse.ok) {
          return json(res, 401, { error: "Google sign-in could not be completed." }, { "Set-Cookie": clearStateCookie });
        }
        const tokenPayload = await tokenResponse.json();
        const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
          signal: AbortSignal.timeout(10_000),
          headers: { Authorization: `Bearer ${tokenPayload.access_token}` }
        });
        if (!profileResponse.ok) {
          return json(res, 401, { error: "Google account details could not be verified." }, { "Set-Cookie": clearStateCookie });
        }
        profile = await profileResponse.json();
      } catch (error) {
        console.error("Google OAuth request failed", error);
        return json(res, 502, { error: "Google sign-in is temporarily unavailable." }, { "Set-Cookie": clearStateCookie });
      }

      const email = String(profile.email || "").trim().toLowerCase();
      const googleSub = String(profile.sub || "");
      if (profile.email_verified !== true || !isValidEmail(email) || !accountEnabled(email) || !googleSub) {
        return json(res, 403, { error: "A verified Google email is required." }, { "Set-Cookie": clearStateCookie });
      }

      const result = await withTransaction(db, async () => {
        const googleAccount = await db.prepare("SELECT * FROM users WHERE google_sub = ?").get(googleSub);
        if (!googleAccount && !email.endsWith("@gmail.com") && !profile.hd) return { verifyMailbox: true };
        const lock = db.isPostgres ? " FOR UPDATE" : "";
        const emailAccount = await db.prepare("SELECT * FROM users WHERE email = ?" + lock).get(email);
        if (googleAccount && emailAccount && googleAccount.id !== emailAccount.id) return { conflict: true };
        let account = googleAccount || emailAccount;
        if (account && !["CLIENT", "STUDENT"].includes(account.role)) return { forbidden: true };
        if (account?.google_sub && account.google_sub !== googleSub) return { conflict: true };

        if (account) {
          await db.prepare("UPDATE users SET google_sub = ?, email_verified = TRUE WHERE id = ?").run(googleSub, account.id);
        } else {
          const now = new Date().toISOString();
          const inserted = await db.prepare(
            `INSERT INTO users (name, email, password_hash, role, skills_json, availability_hours, portfolio_url, email_verified, google_sub, created_at)
             VALUES (?, ?, ?, ?, '[]', ?, '', TRUE, ?, ?)`
          ).run(
            String(profile.name || email.split("@")[0]).slice(0, 120),
            email,
            null,
            oauthState.role,
            oauthState.role === "CLIENT" ? 0 : 20,
            googleSub,
            now
          );
          account = await db.prepare("SELECT * FROM users WHERE id = ?").get(inserted.lastInsertRowid);
        }
        await invalidateRequestSession(db, req);
        const session = await createSession(db, account.id);
        return { account, session };
      });

      if (result.verifyMailbox) return json(res, 403, { error: "Use email sign-in to verify this mailbox." }, { "Set-Cookie": clearStateCookie });
      if (result.forbidden) return json(res, 403, { error: "Use your studio account sign-in method." }, { "Set-Cookie": clearStateCookie });
      if (result.conflict) return json(res, 409, { error: "This email is already linked to another Google account." }, { "Set-Cookie": clearStateCookie });
      const redirectPath = returnPath || (result.account.role === "CLIENT" ? "/client-portal" : "/student-portal");
      const baseUrl = process.env.APP_BASE_URL || new URL(process.env.GOOGLE_REDIRECT_URI).origin;
      res.writeHead(302, {
        Location: new URL(redirectPath, baseUrl).toString(),
        "Cache-Control": "no-store",
        "Set-Cookie": [sessionCookieHeader(result.session.token), clearStateCookie]
      });
      return res.end();
    }

    if (method === "POST" && pathname === "/api/auth/login") {
      const body = await readJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      if (!isValidEmail(email) || !accountEnabled(email) || !password || password.length > 200) {
        return json(res, 401, { error: "Invalid email or password." });
      }
      const row = await db.prepare("SELECT * FROM users WHERE email = ?").get(email);
      if (!row || !await verifyPassword(password, row.password_hash)) {
        return json(res, 401, { error: "Invalid email or password." });
      }
      const session = await withTransaction(db, async () => {
        const lock = db.isPostgres ? " FOR UPDATE" : "";
        const current = await db.prepare("SELECT password_hash, role FROM users WHERE id = ?" + lock).get(row.id);
        if (current?.password_hash !== row.password_hash || current.role !== row.role) return null;
        await invalidateRequestSession(db, req);
        return createSession(db, row.id);
      });
      if (!session) return json(res, 401, { error: "Sign in again." });
      return json(res, 200, { user: formatUserRow(row) }, {
        "Set-Cookie": sessionCookieHeader(session.token)
      });
    }

    if (method === "POST" && pathname === "/api/auth/demo") {
      if (!demoEnabled()) {
        return json(res, 403, { error: "Demo authentication is disabled." });
      }
      const body = await readJsonBody(req);
      const roleMap = {
        CLIENT: "client@lastonestudio.demo",
        STUDENT: "student@lastonestudio.demo",
        INTERN: "intern@lastonestudio.demo",
        PROFESSIONAL: "pro@lastonestudio.demo",
        MENTOR: "mentor@lastonestudio.demo",
        PM: "pm@lastonestudio.demo",
        ADMIN: "admin@lastonestudio.demo"
      };
      const demoRole = String(body.role || "").toUpperCase();
      const email = roleMap[demoRole];
      if (!email) {
        return json(res, 400, { error: "Unknown demo role." });
      }
      const row = await db.prepare("SELECT * FROM users WHERE email = ?").get(email);
      if (!row || row.role !== demoRole) {
        return json(res, 404, { error: "Demo account not seeded." });
      }
      await invalidateRequestSession(db, req);
      const session = await createSession(db, row.id);
      return json(res, 200, { user: formatUserRow(row) }, {
        "Set-Cookie": sessionCookieHeader(session.token)
      });
    }

    if (method === "POST" && pathname === "/api/auth/logout") {
      await invalidateRequestSession(db, req);
      return json(res, 200, { ok: true }, { "Set-Cookie": clearSessionCookieHeader() });
    }

    // --- PUBLIC CATALOGS ---
    if (method === "GET" && pathname === "/api/services") {
      return json(res, 200, await getServiceCatalog(db));
    }

    if (method === "POST" && pathname === "/api/support/chat") {
      const body = await readJsonBody(req);
      if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 8) {
        return json(res, 400, { error: "Send between 1 and 8 recent chat messages." });
      }
      const messages = [];
      for (const message of body.messages) {
        if (!message || !["user", "model"].includes(message.role) || typeof message.text !== "string") {
          return json(res, 400, { error: "Chat messages must contain a user or assistant role and text." });
        }
        const text = message.text.trim();
        if (!text || text.length > 1000) {
          return json(res, 400, { error: "Each chat message must contain 1 to 1000 characters." });
        }
        messages.push({ role: message.role, text });
      }
      if (messages[messages.length - 1].role !== "user") {
        return json(res, 400, { error: "The latest chat message must be from the visitor." });
      }

      const [catalog, courses, internshipTracks] = await Promise.all([
        getServiceCatalog(db),
        db.prepare("SELECT title, category, format, duration_weeks, access_type, price_inr FROM courses ORDER BY id ASC LIMIT 40").all(),
        db.prepare("SELECT title, division, eligibility, compensation_terms FROM internship_tracks ORDER BY id ASC LIMIT 20").all()
      ]);
      const publicContext = {
        services: catalog.services.map((service) => ({
          name: service.name,
          category: service.categoryLabel,
          price: service.priceLabel,
          description: String(service.shortDescription || "").slice(0, 240)
        })),
        packages: catalog.servicePackages.map((servicePackage) => ({
          title: servicePackage.title,
          pricingNote: servicePackage.priceNote,
          plans: (servicePackage.plans || []).map((plan) => ({ name: plan.name, price: plan.priceLabel }))
        })),
        courses: courses.map((course) => ({
          title: course.title,
          category: course.category,
          format: course.format,
          durationWeeks: course.duration_weeks,
          access: course.access_type === "FREE" ? "Free" : `INR ${Number(course.price_inr).toLocaleString("en-IN")}`
        })),
        internshipTracks: internshipTracks.map((track) => ({
          title: track.title,
          division: track.division,
          eligibility: track.eligibility,
          terms: track.compensation_terms
        })),
        pages: {
          services: "/services",
          pricing: "/packages",
          campaigns: "/political-campaign-run",
          academy: "/academy",
          internships: "/internships",
          contact: "/#contact",
          enquiry: "/service-enquiry"
        }
      };
      return json(res, 200, await generateSupportChatReply(messages, publicContext));
    }

    if (method === "GET" && pathname === "/api/courses") {
      const rows = await db.prepare(COURSES_WITH_ENROLLMENT + " ORDER BY c.id ASC").all(user?.id ?? null);
      const publishedCurricula = await getPublishedCurriculumMap(db, "COURSE");
      return json(res, 200, {
        courses: rows.map((c) => {
          const summary = {
            id: c.id,
            slug: c.slug,
            title: c.title,
            category: c.category,
            format: c.format,
            durationWeeks: c.duration_weeks,
            accessType: c.access_type || "PAID",
            priceInr: Number(c.price_inr || 0),
            priceLabel: c.access_type === "FREE" ? "FREE" : `₹${Number(c.price_inr).toLocaleString("en-IN")}`,
            enrolled: c.enrollment_id != null
          };
          if (!canReadLessons(c)) return summary;
          const modules = JSON.parse(c.modules_json);
          const { chapters, quiz } = publishedCurricula.get(Number(c.id)) ||
            buildCurriculum("COURSE", { ...c, modules });
          return { ...summary, modules, assignmentPrompt: c.assignment_prompt, chapters, quiz: sanitizeQuizForClient(quiz) };
        })
      });
    }

    if (method === "GET" && pathname === "/api/internships") {
      const rows = await db.prepare("SELECT * FROM internship_tracks ORDER BY id ASC").all();
      const publishedCurricula = await getPublishedCurriculumMap(db, "INTERNSHIP");
      return json(res, 200, {
        tracks: rows.map((t) => {
          const { chapters, quiz } = publishedCurricula.get(Number(t.id)) || buildCurriculum("INTERNSHIP", t);
          return {
            id: t.id,
            slug: t.slug,
            title: t.title,
            division: t.division,
            eligibility: t.eligibility,
            compensationTerms: t.compensation_terms,
            assessmentPrompt: t.assessment_prompt,
            chapters,
            quiz: sanitizeQuizForClient(quiz)
          };
        })
      });
    }

    const courseQuizMatch = pathname.match(/^\/api\/courses\/(\d+)\/quiz$/);
    if (method === "POST" && courseQuizMatch) {
      const courseId = Number(courseQuizMatch[1]);
      const course = await db.prepare(COURSES_WITH_ENROLLMENT + " WHERE c.id = ?").get(user?.id ?? null, courseId);
      if (!course) return json(res, 404, { error: "Course not found." });
      if (!canReadLessons(course)) return json(res, user ? 403 : 401, { error: "Paid course enrollment required." });
      const body = await readJsonBody(req);
      const saved = await db.prepare(
        "SELECT published_json FROM curriculum_content WHERE target_type = 'COURSE' AND target_id = ?"
      ).get(courseId);
      const { quiz } = saved?.published_json
        ? JSON.parse(saved.published_json)
        : buildCurriculum("COURSE", course);
      const graded = gradeQuiz(quiz, body.answers);
      if (user) {
        const now = new Date().toISOString();
        await db.prepare(
          "INSERT INTO quiz_attempts (user_id, target_type, target_id, score, passed, created_at) VALUES (?, 'COURSE', ?, ?, ?, ?)"
        ).run(user.id, courseId, graded.score, graded.passed ? 1 : 0, now);
        await db.prepare(
          "UPDATE enrollments SET assessment_score = COALESCE(assessment_score, ?), updated_at = ? WHERE user_id = ? AND course_id = ?"
        ).run(graded.score, now, user.id, courseId);
      }
      return json(res, 200, graded);
    }

    const internQuizMatch = pathname.match(/^\/api\/internships\/(\d+)\/quiz$/);
    if (method === "POST" && internQuizMatch) {
      const trackId = Number(internQuizMatch[1]);
      const track = await db.prepare("SELECT * FROM internship_tracks WHERE id = ?").get(trackId);
      if (!track) return json(res, 404, { error: "Internship track not found." });
      const body = await readJsonBody(req);
      const saved = await db.prepare(
        "SELECT published_json FROM curriculum_content WHERE target_type = 'INTERNSHIP' AND target_id = ?"
      ).get(trackId);
      const { quiz } = saved?.published_json
        ? JSON.parse(saved.published_json)
        : buildCurriculum("INTERNSHIP", track);
      const graded = gradeQuiz(quiz, body.answers);
      if (user) {
        await db.prepare(
          "INSERT INTO quiz_attempts (user_id, target_type, target_id, score, passed, created_at) VALUES (?, 'INTERNSHIP', ?, ?, ?, ?)"
        ).run(user.id, trackId, graded.score, graded.passed ? 1 : 0, new Date().toISOString());
      }
      return json(res, 200, graded);
    }

    // --- CLIENT ENQUIRIES & PORTAL ---
    if (method === "POST" && pathname === "/api/enquiries") {
      if (!user) return json(res, 401, { error: "Sign in with a client account to submit an enquiry." });
      if (!hasPermission(user, "enquiries.create")) {
        return json(res, 403, { error: "A client account is required to submit an enquiry." });
      }
      const body = await readJsonBody(req);
      const fullName = String(body.fullName || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const projectType = String(body.projectType || "").trim();
      const services = Array.isArray(body.services) ? body.services.map((s) => String(s).trim()).filter(Boolean) : [];
      const selectedPackage = String(body.selectedPackage || "").trim().slice(0, 500);
      const description = String(body.description || "").trim();
      const timeline = String(body.timeline || "").trim();
      const references = Array.isArray(body.references) ? body.references.map((r) => String(r).trim()).filter(Boolean) : [];

      if (!fullName || fullName.length > 120 || !isValidEmail(email) || !projectType || services.length === 0 || !description || description.length > 5000 || !timeline) {
        return json(res, 400, { error: "Please complete all required enquiry fields with valid lengths and select at least one service." });
      }
      if (references.some((link) => !isValidHttpUrl(link))) {
        return json(res, 400, { error: "All reference links must use http:// or https://." });
      }

      const matchedClient = user.id;
      const refCode = `ENQ-${new Date().getFullYear()}-${crypto.randomBytes(8).toString("hex").toUpperCase()}`;
      const now = new Date().toISOString();

      const result = await db
        .prepare(
          `INSERT INTO enquiries (ref_code, client_user_id, full_name, email, phone, company, project_type, services_json, selected_package, description, budget, timeline, references_json, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ENQUIRY', ?)`
        )
        .run(
          refCode,
          matchedClient,
          fullName,
          email,
          String(body.phone || "").trim(),
          String(body.company || "").trim(),
          projectType,
          JSON.stringify(services),
          selectedPackage,
          description,
          String(body.budget || "").trim(),
          timeline,
          JSON.stringify(references),
          now
        );

      await sendPhoneLeadAlert({
        title: `New Enquiry (${refCode}) — ${projectType}`,
        text: `Name: ${fullName}\nPhone: ${String(body.phone || "").trim() || "-"}\nEmail: ${email}\nPackage: ${selectedPackage || "-"}\nBrief: ${description.slice(0, 400)}`
      });

      if (isResendConfigured()) {
        const notifyTo = process.env.NOTIFY_EMAIL || "lastnestudiobusiness@gmail.com";
        const mailSender = mailer?.sendAuthEmail || sendAuthEmail;
        const emailText = [
          `New Project Enquiry (${refCode})`,
          `Name: ${fullName}`,
          `Email: ${email}`,
          `Phone: ${String(body.phone || "").trim() || "-"}`,
          `Company: ${String(body.company || "").trim() || "-"}`,
          `Project Type: ${projectType}`,
          `Package: ${selectedPackage || "-"}`,
          `Services: ${services.join(", ")}`,
          `Budget: ${String(body.budget || "").trim() || "-"}`,
          `Timeline: ${timeline}`,
          "",
          "Brief:",
          description
        ].join("\n");
        try {
          await mailSender({ to: notifyTo, subject: `New Enquiry (${refCode}) — ${projectType}`, text: emailText });
        } catch (err) {
          console.error("Enquiry email notification failed:", err?.message || err);
        }
      }

      return json(res, 201, {
        enquiry: {
          id: Number(result.lastInsertRowid),
          refCode,
          status: "ENQUIRY",
          createdAt: now
        }
      });
    }

    // --- PUBLIC LEAD / POLITICAL ENQUIRY (NO LOGIN REQUIRED, SAVES TO DB & EMAILS OWNER VIA RESEND) ---
    if (method === "POST" && pathname === "/api/public-enquiry") {
      const body = await readJsonBody(req);
      const fullName = String(body.fullName || "").trim();
      const phone = String(body.phone || "").trim();
      const city = String(body.city || "").trim();
      const service = String(body.service || "Political Campaign").trim();
      const message = String(body.message || "").trim();
      const email = String(body.email || "").trim().toLowerCase();

      if (!fullName || fullName.length > 120 || (!phone && !isValidEmail(email))) {
        return json(res, 400, { error: "Please enter your name and mobile number (or valid email)." });
      }

      const refCode = `LEAD-${new Date().getFullYear()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
      const now = new Date().toISOString();
      const description = [city ? `City/District: ${city}` : "", message].filter(Boolean).join("\n") || "Callback requested.";
      const storedEmail = isValidEmail(email) ? email : `lead-${refCode.toLowerCase()}@noemail.lastonestudio.com`;

      await db
        .prepare(
          `INSERT INTO enquiries (ref_code, client_user_id, full_name, email, phone, company, project_type, services_json, selected_package, description, budget, timeline, references_json, status, created_at)
           VALUES (?, NULL, ?, ?, ?, ?, ?, ?, '', ?, '', 'Flexible', '[]', 'ENQUIRY', ?)`
        )
        .run(
          refCode,
          fullName,
          storedEmail,
          phone,
          city,
          service,
          JSON.stringify([service]),
          description,
          now
        );

      await sendPhoneLeadAlert({
        title: `New Query (${refCode}) — ${service}`,
        text: `Name: ${fullName}\nMobile: ${phone || "-"}\nCity: ${city || "-"}\nEmail: ${email || "-"}\nMessage: ${(message || "-").slice(0, 400)}`
      });

      let emailed = false;
      if (isResendConfigured()) {
        const notifyTo = process.env.NOTIFY_EMAIL || "lastnestudiobusiness@gmail.com";
        const mailSender = mailer?.sendAuthEmail || sendAuthEmail;
        const emailText = [
          `New Website Query (${refCode})`,
          `Name: ${fullName}`,
          `Mobile: ${phone || "-"}`,
          `Email: ${email || "-"}`,
          `City / District: ${city || "-"}`,
          `Service: ${service}`,
          "",
          "Message:",
          message || "-"
        ].join("\n");
        try {
          await mailSender({
            to: notifyTo,
            subject: `New Query (${refCode}) — ${service} (${fullName})`,
            text: emailText
          });
          emailed = true;
        } catch (err) {
          console.error("Public enquiry email notification failed:", err?.message || err);
        }
      }

      return json(res, 201, { ok: true, refCode, emailed });
    }

    if (method === "GET" && pathname === "/api/client/enquiries") {
      if (!user) return json(res, 401, { error: "Authentication required." });
      if (!["CLIENT", "PM", "ADMIN", "OWNER"].includes(user.role)) {
        return json(res, 403, { error: "Insufficient permissions." });
      }
      const rows =
        hasPermission(user, "enquiries.read")
          ? await db.prepare("SELECT * FROM enquiries ORDER BY id DESC").all()
          : await db
              .prepare("SELECT * FROM enquiries WHERE client_user_id = ? OR (client_user_id IS NULL AND email = ?) ORDER BY id DESC")
              .all(user.id, user.email);

      return json(res, 200, {
        enquiries: rows.map(formatEnquiry)
      });
    }

    const approveMatch = pathname.match(/^\/api\/client\/enquiries\/(\d+)\/approve$/);
    if (method === "POST" && approveMatch) {
      if (!requireRole(user, ["CLIENT"], res)) return;
      const id = Number(approveMatch[1]);
      const enq = await db.prepare("SELECT * FROM enquiries WHERE id = ?").get(id);
      if (!enq || (enq.client_user_id !== user.id && !(enq.client_user_id === null && enq.email === user.email))) {
        return json(res, 404, { error: "Enquiry not found." });
      }
      if (enq.status !== "QUOTED") {
        return json(res, 400, { error: "Only quoted enquiries can be approved." });
      }
      await withTransaction(db, async () => {
        await db.prepare("UPDATE enquiries SET status = 'APPROVED', client_user_id = ? WHERE id = ?").run(user.id, id);
        await recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: "ENQUIRY_APPROVED",
          targetType: "enquiry",
          targetId: id,
          details: { refCode: enq.ref_code }
        });
      });
      return json(res, 200, { ok: true, status: "APPROVED" });
    }

    if (method === "GET" && pathname === "/api/client/projects") {
      if (!requireRole(user, ["CLIENT"], res)) return;
      const projects = await db
        .prepare("SELECT id, code, title, workflow_stage, brief, client_feedback, created_at FROM projects WHERE client_user_id = ? ORDER BY id DESC")
        .all(user.id);

      const getApprovedDeliverables = db.prepare(
        `SELECT id, title, deliverable_url, updated_at
         FROM tasks
         WHERE project_id = ? AND status = 'QA_APPROVED'`
      );

      // Client isolation: never return internal student names, intern assignees, or mentor revision notes.
      return json(res, 200, {
        projects: await Promise.all(projects.map(async (p) => ({
          id: p.id,
          code: p.code,
          title: p.title,
          workflowStage: p.workflow_stage,
          brief: p.brief,
          clientFeedback: p.client_feedback,
          createdAt: p.created_at,
          approvedDeliverables: (await getApprovedDeliverables.all(p.id)).map((d) => ({
            id: d.id,
            title: d.title,
            deliverableUrl: d.deliverable_url,
            approvedAt: d.updated_at
          }))
        })))
      });
    }

    const feedbackMatch = pathname.match(/^\/api\/client\/projects\/(\d+)\/feedback$/);
    if (method === "POST" && feedbackMatch) {
      if (!requireRole(user, ["CLIENT"], res)) return;
      const projectId = Number(feedbackMatch[1]);
      const body = await readJsonBody(req);
      const feedback = String(body.feedback || "").trim();
      const closeProject = Boolean(body.closeProject);
      const project = await db.prepare("SELECT * FROM projects WHERE id = ? AND client_user_id = ?").get(projectId, user.id);
      if (!project) {
        return json(res, 404, { error: "Project not found." });
      }
      if (!feedback || feedback.length > 3000) {
        return json(res, 400, { error: "Feedback text is required (max 3000 chars)." });
      }
      if (closeProject && !["QA_APPROVED", "CLIENT_DELIVERED", "CLIENT_FEEDBACK", "CLOSED"].includes(project.workflow_stage)) {
        return json(res, 400, { error: "Project can only be closed after QA approval or client delivery." });
      }
      let nextStage = project.workflow_stage;
      if (closeProject) nextStage = "CLOSED";
      else if (["QA_APPROVED", "CLIENT_DELIVERED"].includes(nextStage)) nextStage = "CLIENT_FEEDBACK";
      const changed = await db.prepare("UPDATE projects SET client_feedback = ?, workflow_stage = ? WHERE id = ? AND client_user_id = ? AND workflow_stage = ?").run(
        feedback,
        nextStage,
        projectId, user.id, project.workflow_stage
      );
      if (!changed.changes) return json(res, 409, { error: "Project changed. Refresh before sending feedback." });
      return json(res, 200, { ok: true, workflowStage: nextStage });
    }

    // --- STUDENT & INTERN PORTAL (PATHWAY A & PATHWAY B) ---
    const enrollMatch = pathname.match(/^\/api\/courses\/(\d+)\/enroll$/);
    if (method === "POST" && enrollMatch) {
      if (!user) return json(res, 401, { error: "Sign in to enroll in this course." });
      const courseId = Number(enrollMatch[1]);
      const course = await db.prepare(COURSES_WITH_ENROLLMENT + " WHERE c.id = ?").get(user.id, courseId);
      if (!course) return json(res, 404, { error: "Course not found." });

      if (course.enrollment_id != null) {
        return json(res, 200, { ok: true, enrollmentId: course.enrollment_id, alreadyEnrolled: true });
      }
      if (!canReadLessons(course)) return json(res, 403, { error: "Paid courses require an existing enrollment." });
      const now = new Date().toISOString();
      const resInsert = await db
        .prepare(
          `INSERT INTO enrollments (user_id, course_id, completed_modules_json, updated_at)
           VALUES (?, ?, '[]', ?)`
        )
        .run(user.id, courseId, now);
      return json(res, 201, { ok: true, enrollmentId: Number(resInsert.lastInsertRowid) });
    }

    const progressMatch = pathname.match(/^\/api\/enrollments\/(\d+)\/progress$/);
    if (method === "PATCH" && progressMatch) {
      if (!user) return json(res, 401, { error: "Sign in to enroll in this course." });
      const enrollmentId = Number(progressMatch[1]);
      const row = await db.prepare("SELECT * FROM enrollments WHERE id = ? AND user_id = ?").get(enrollmentId, user.id);
      if (!row) return json(res, 404, { error: "Enrollment not found." });

      const body = await readJsonBody(req);
      const completedModules = Array.isArray(body.completedModules)
        ? body.completedModules.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n >= 0)
        : JSON.parse(row.completed_modules_json);
      const assignmentUrl = body.assignmentUrl !== undefined ? String(body.assignmentUrl).trim() : row.assignment_url;
      const assignmentNotes = body.assignmentNotes !== undefined ? String(body.assignmentNotes).trim() : row.assignment_notes;

      if (assignmentUrl && !isValidHttpUrl(assignmentUrl)) {
        return json(res, 400, { error: "Assignment URL must start with http:// or https://." });
      }
      const now = new Date().toISOString();
      await db.prepare(
        `UPDATE enrollments
         SET completed_modules_json = ?, assignment_url = ?, assignment_notes = ?, updated_at = ?
         WHERE id = ?`
      ).run(JSON.stringify(completedModules), assignmentUrl, assignmentNotes, now, enrollmentId);

      return json(res, 200, { ok: true });
    }

    if (method === "GET" && pathname === "/api/internships/certificates") {
      if (!user) return json(res, 401, { error: "Sign in to view or generate your internship certificates." });
      const passedQuizzes = await db.prepare(
        `SELECT q.target_id AS "trackId", MAX(q.score) AS "bestScore", MAX(q.created_at) AS "passedAt",
                t.title AS "trackTitle", t.division, t.slug
         FROM quiz_attempts q
         JOIN internship_tracks t ON t.id = q.target_id
         WHERE q.user_id = ? AND q.target_type = 'INTERNSHIP' AND q.passed = 1
         GROUP BY q.target_id, t.title, t.division, t.slug`
      ).all(user.id);

      const selectedApps = await db.prepare(
        `SELECT a.track_id AS "trackId", a.status, a.screening_score AS "screeningScore",
                a.created_at AS "createdAt", t.title AS "trackTitle", t.division, t.slug
         FROM internship_applications a
         JOIN internship_tracks t ON t.id = a.track_id
         WHERE a.user_id = ? AND a.status IN ('SELECTED', 'ONBOARDED')`
      ).all(user.id);

      const certMap = new Map();
      const makeCode = (trackId, issuedAt) => {
        const year = new Date(issuedAt || Date.now()).getUTCFullYear();
        const digest = crypto
          .createHash("sha256")
          .update(`LOS-CERT:${user.id}:${trackId}:${year}`)
          .digest("hex")
          .slice(0, 8)
          .toUpperCase();
        return `LOS-INT-${year}-${digest}`;
      };

      for (const row of passedQuizzes) {
        certMap.set(row.trackId, {
          certificateId: makeCode(row.trackId, row.passedAt),
          recipientName: user.name,
          trackId: row.trackId,
          trackTitle: row.trackTitle,
          division: row.division,
          slug: row.slug,
          basis: "Quiz Passed",
          score: Number(row.bestScore),
          issuedAt: row.passedAt
        });
      }
      for (const row of selectedApps) {
        const existing = certMap.get(row.trackId);
        certMap.set(row.trackId, {
          certificateId: existing?.certificateId || makeCode(row.trackId, row.createdAt),
          recipientName: user.name,
          trackId: row.trackId,
          trackTitle: row.trackTitle,
          division: row.division,
          slug: row.slug,
          basis: `Internship ${row.status.charAt(0)}${row.status.slice(1).toLowerCase()}`,
          score: existing?.score ?? (row.screeningScore != null ? Number(row.screeningScore) : null),
          issuedAt: row.createdAt || existing?.issuedAt || new Date().toISOString()
        });
      }

      return json(res, 200, { certificates: [...certMap.values()] });
    }

    if (method === "GET" && pathname === "/api/internships/applications") {
      if (!user) return json(res, 401, { error: "Sign in to view your applications." });
      const applications = await db.prepare(
        `SELECT a.id, a.track_id AS "trackId", t.title AS "trackTitle", a.status,
                a.screening_score AS "screeningScore", a.mentor_notes AS "mentorNotes",
                a.created_at AS "createdAt"
         FROM internship_applications a
         JOIN internship_tracks t ON t.id = a.track_id
         WHERE a.user_id = ? OR (a.user_id IS NULL AND a.applicant_email = ?)
         ORDER BY a.id DESC`
      ).all(user.id, user.email);
      return json(res, 200, { applications });
    }

    // Pathway B: Direct Internship Application (independent of course purchase)
    if (method === "POST" && pathname === "/api/internships/apply") {
      if (!user) return json(res, 401, { error: "Sign in with a learner account to submit an internship application." });
      if (!["STUDENT", "INTERN", "PROFESSIONAL"].includes(user.role)) {
        return json(res, 403, { error: "A learner account is required to apply for an internship." });
      }
      const body = await readJsonBody(req);
      const trackId = Number(body.trackId);
      const applicantName = String(body.applicantName || user?.name || "").trim();
      const applicantEmail = String(body.applicantEmail || user?.email || "").trim().toLowerCase();
      const portfolioUrl = String(body.portfolioUrl || "").trim();
      const assessmentResponse = String(body.assessmentResponse || "").trim();

      if (!Number.isSafeInteger(trackId) || trackId < 1) {
        return json(res, 400, { error: "Select a valid internship track." });
      }
      if (user && applicantEmail !== user.email) {
        return json(res, 400, { error: "Use your signed-in email so you can track this application." });
      }
      const track = await db.prepare("SELECT id, title FROM internship_tracks WHERE id = ?").get(trackId);
      if (!track) return json(res, 404, { error: "Internship track not found." });
      if (!applicantName || applicantName.length > 120 || !isValidEmail(applicantEmail) || portfolioUrl.length > 2048 || !isValidHttpUrl(portfolioUrl) || assessmentResponse.length < 15 || assessmentResponse.length > 4000) {
        return json(res, 400, {
          error: "Provide name, valid email, a valid http(s) portfolio link, and an assessment response (15–4000 chars)."
        });
      }

      const now = new Date().toISOString();
      const insert = await db
        .prepare(
          `INSERT INTO internship_applications (user_id, track_id, applicant_name, applicant_email, portfolio_url, assessment_response, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 'SUBMITTED', ?)`
        )
        .run(user?.id || null, trackId, applicantName, applicantEmail, portfolioUrl, assessmentResponse, now);

      return json(res, 201, {
        application: {
          id: Number(insert.lastInsertRowid),
          trackTitle: track.title,
          status: "SUBMITTED",
          createdAt: now
        }
      });
    }

    if (method === "GET" && pathname === "/api/student/dashboard") {
      if (!requireRole(user, ["STUDENT", "INTERN", "PROFESSIONAL"], res)) return;
      const enrollments = (await db
        .prepare(
          `SELECT e.*, c.title AS course_title, c.category, c.format, c.duration_weeks, c.modules_json, c.assignment_prompt
           FROM enrollments e
           JOIN courses c ON c.id = e.course_id
           WHERE e.user_id = ?
           ORDER BY e.updated_at DESC`
        )
        .all(user.id))
        .map((e) => ({
          id: e.id,
          courseId: e.course_id,
          courseTitle: e.course_title,
          category: e.category,
          format: e.format,
          durationWeeks: e.duration_weeks,
          modules: JSON.parse(e.modules_json),
          completedModules: JSON.parse(e.completed_modules_json),
          assignmentPrompt: e.assignment_prompt,
          assignmentUrl: e.assignment_url,
          assignmentNotes: e.assignment_notes,
          assessmentScore: e.assessment_score,
          skillRating: e.skill_rating,
          internshipEligible: Boolean(e.internship_eligible),
          updatedAt: e.updated_at
        }));

      const applications = (await db
        .prepare(
          `SELECT a.*, t.title AS track_title, t.division
           FROM internship_applications a
           JOIN internship_tracks t ON t.id = a.track_id
           WHERE a.user_id = ? OR (a.user_id IS NULL AND a.applicant_email = ?)
           ORDER BY a.id DESC`
        )
        .all(user.id, user.email))
        .map((a) => ({
          id: a.id,
          trackId: a.track_id,
          trackTitle: a.track_title,
          division: a.division,
          portfolioUrl: a.portfolio_url,
          screeningScore: a.screening_score,
          status: a.status,
          mentorNotes: a.mentor_notes,
          createdAt: a.created_at
        }));

      const tasks = (await db
        .prepare(
          `SELECT t.*, p.code AS project_code, p.title AS project_title, p.category AS project_category, p.workflow_stage
           FROM tasks t
           JOIN projects p ON p.id = t.project_id
           WHERE t.assignee_id = ?
           ORDER BY t.updated_at DESC`
        )
        .all(user.id))
        .filter((t) => user.role === "PROFESSIONAL" || t.project_category !== "PROFESSIONAL")
        .map(formatTask);

      return json(res, 200, {
        user: sanitizeUser(user),
        enrollments,
        applications,
        tasks
      });
    }

    const submitTaskMatch = pathname.match(/^\/api\/student\/tasks\/(\d+)\/submit$/);
    if (method === "POST" && submitTaskMatch) {
      if (!requireRole(user, ["STUDENT", "INTERN", "PROFESSIONAL"], res)) return;
      const taskId = Number(submitTaskMatch[1]);
      const body = await readJsonBody(req);
      const deliverableUrl = String(body.deliverableUrl || "").trim();
      const deliverableNotes = String(body.deliverableNotes || "").trim();
      if (!isValidHttpUrl(deliverableUrl)) {
        return json(res, 400, { error: "Provide a valid http(s) deliverable URL." });
      }
      const now = new Date().toISOString();
      const submitted = await withTransaction(db, async () => {
        const task = await db.prepare(
          `UPDATE tasks
           SET status = 'MENTOR_REVIEW', deliverable_url = ?, deliverable_notes = ?, updated_at = ?
           WHERE id = ? AND assignee_id = ? AND status <> 'QA_APPROVED'
             AND EXISTS (SELECT 1 FROM projects p JOIN users u ON u.id = tasks.assignee_id
                         WHERE p.id = tasks.project_id AND u.role IN ('STUDENT','INTERN','PROFESSIONAL')
                           AND (p.category <> 'PROFESSIONAL' OR u.role = 'PROFESSIONAL'))
           RETURNING project_id`
        ).get(deliverableUrl, deliverableNotes, now, taskId, user.id);
        if (!task) return false;

        await db.prepare(
          `UPDATE projects
           SET workflow_stage = 'MENTOR_REVIEW'
           WHERE id = ? AND workflow_stage IN ('ASSIGNED', 'IN_PROGRESS', 'REVISIONS', 'DELIVERABLE_SUBMITTED')`
        ).run(task.project_id);
        await recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: "DELIVERABLE_SUBMITTED",
          targetType: "task",
          targetId: taskId,
          details: { projectId: task.project_id }
        });
        return true;
      });
      if (!submitted) return json(res, 404, { error: "Assigned task not found." });
      return json(res, 200, { ok: true, status: "MENTOR_REVIEW" });
    }

    // --- STUDIO PM & MENTOR HUB ---
    if (method === "GET" && pathname === "/api/pm/overview") {
      if (!requireRole(user, ["OWNER", "ADMIN", "PM", "MENTOR"], res)) return;
      const canReadEnquiries = hasPermission(user, "enquiries.read");
      const canReadAllProjects = hasPermission(user, "projects.read_all");
      const canScreenAcademy = hasPermission(user, "academy.evaluate") || hasPermission(user, "internships.screen");

      const enquiries = canReadEnquiries ? (await db.prepare("SELECT * FROM enquiries ORDER BY id DESC").all()).map(formatEnquiry) : [];
      const projectsQuery = canReadAllProjects
        ? await db.prepare(
            `SELECT p.*, m.name AS mentor_name
             FROM projects p
             LEFT JOIN users m ON m.id = p.mentor_id
             ORDER BY p.id DESC`
          ).all()
        : await db.prepare(
            `SELECT p.*, m.name AS mentor_name
             FROM projects p
             LEFT JOIN users m ON m.id = p.mentor_id
             WHERE p.mentor_id = ?
             ORDER BY p.id DESC`
          ).all(user.id);

      const projects = projectsQuery.map((p) => ({
        id: p.id,
        code: p.code,
        enquiryId: p.enquiry_id,
        clientUserId: p.client_user_id,
        mentorId: p.mentor_id,
        mentorName: p.mentor_name || "Unassigned",
        title: p.title,
        category: p.category,
        workflowStage: p.workflow_stage,
        brief: p.brief,
        clientFeedback: p.client_feedback,
        createdAt: p.created_at
      }));

      const tasksQuery = canReadAllProjects
        ? await db.prepare(
            `SELECT t.*, p.code AS project_code, p.title AS project_title, p.category AS project_category, u.name AS assignee_name, u.role AS assignee_role
             FROM tasks t
             JOIN projects p ON p.id = t.project_id
             LEFT JOIN users u ON u.id = t.assignee_id
             ORDER BY t.id DESC`
          ).all()
        : await db.prepare(
            `SELECT t.*, p.code AS project_code, p.title AS project_title, p.category AS project_category, u.name AS assignee_name, u.role AS assignee_role
             FROM tasks t
             JOIN projects p ON p.id = t.project_id
             LEFT JOIN users u ON u.id = t.assignee_id
             WHERE p.mentor_id = ?
             ORDER BY t.id DESC`
          ).all(user.id);

      const tasks = tasksQuery.map((t) => ({
        ...formatTask(t),
        assigneeName: t.assignee_name || "Unassigned",
        assigneeRole: t.assignee_role || ""
      }));

      const applications = canScreenAcademy
        ? (await db
            .prepare(
              `SELECT a.*, t.title AS track_title, t.division
               FROM internship_applications a
               JOIN internship_tracks t ON t.id = a.track_id
               ORDER BY a.id DESC`
            )
            .all())
            .map((a) => ({
              id: a.id,
              userId: a.user_id,
              trackId: a.track_id,
              trackTitle: a.track_title,
              division: a.division,
              applicantName: a.applicant_name,
              applicantEmail: a.applicant_email,
              portfolioUrl: a.portfolio_url,
              assessmentResponse: a.assessment_response,
              screeningScore: a.screening_score,
              status: a.status,
              mentorNotes: a.mentor_notes,
              createdAt: a.created_at
            }))
        : [];

      const enrollments = canScreenAcademy
        ? await db
            .prepare(
              `SELECT e.id, e.user_id, u.name AS student_name, u.email AS student_email, c.title AS course_title,
                      e.assignment_url, e.assignment_notes, e.assessment_score, e.skill_rating, e.internship_eligible, e.updated_at
               FROM enrollments e
               JOIN users u ON u.id = e.user_id
               JOIN courses c ON c.id = e.course_id
               ORDER BY e.updated_at DESC`
            )
            .all()
        : [];

      const mentors = canReadAllProjects
        ? await db.prepare("SELECT id, name, email FROM users WHERE role = 'MENTOR' ORDER BY name ASC").all()
        : [];

      return json(res, 200, {
        workflowStages: WORKFLOW_STAGES,
        projectCategories: PROJECT_CATEGORIES,
        enquiries,
        projects,
        tasks,
        applications,
        enrollments,
        mentors
      });
    }

    const quoteMatch = pathname.match(/^\/api\/pm\/enquiries\/(\d+)\/quote$/);
    if (method === "PATCH" && quoteMatch) {
      if (!requirePermission(user, "enquiries.quote", res)) return;
      const id = Number(quoteMatch[1]);
      const body = await readJsonBody(req);
      const quoteAmount = String(body.quoteAmount || "").trim();
      const quoteNotes = String(body.quoteNotes || "").trim();
      const status = body.status === "EVALUATION" ? "EVALUATION" : "QUOTED";
      const enq = await db.prepare("SELECT id, ref_code FROM enquiries WHERE id = ?").get(id);
      if (!enq) return json(res, 404, { error: "Enquiry not found." });
      await withTransaction(db, async () => {
        await db.prepare("UPDATE enquiries SET status = ?, quote_amount = ?, quote_notes = ? WHERE id = ?").run(
          status,
          quoteAmount,
          quoteNotes,
          id
        );
        await recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: "ENQUIRY_QUOTED",
          targetType: "enquiry",
          targetId: id,
          details: { refCode: enq.ref_code, status, quoteAmount }
        });
      });
      return json(res, 200, { ok: true, status });
    }

    const convertMatch = pathname.match(/^\/api\/pm\/enquiries\/(\d+)\/convert$/);
    if (method === "POST" && convertMatch) {
      if (!requirePermission(user, "enquiries.convert", res)) return;
      const enquiryId = Number(convertMatch[1]);
      const body = await readJsonBody(req);
      const category = PROJECT_CATEGORIES.includes(body.category) ? body.category : "SUPERVISED_CLIENT";
      const mentorId = body.mentorId ? Number(body.mentorId) : null;
      const enq = await db.prepare("SELECT * FROM enquiries WHERE id = ?").get(enquiryId);
      if (!enq) return json(res, 404, { error: "Enquiry not found." });
      if (mentorId) {
        const mentor = await db.prepare("SELECT id FROM users WHERE id = ? AND role = 'MENTOR'").get(mentorId);
        if (!mentor) return json(res, 400, { error: "Assigned mentorId must belong to a MENTOR user." });
      }

      const prefix = category === "PRACTICE" ? "PRC" : category === "PROFESSIONAL" ? "PRO" : "COM";
      const code = `LOS-${prefix}-${crypto.randomBytes(8).toString("hex").toUpperCase()}`;
      const title = String(body.title || `${enq.company || enq.full_name} — ${enq.project_type}`).trim();
      const now = new Date().toISOString();

      const insertProj = await withTransaction(db, async () => {
        const resProj = await db
          .prepare(
            `INSERT INTO projects (code, enquiry_id, client_user_id, mentor_id, title, category, workflow_stage, brief, created_at)
             VALUES (?, ?, ?, ?, ?, ?, 'PROJECT_CREATED', ?, ?)`
          )
          .run(code, enq.id, enq.client_user_id, mentorId, title, category, enq.description, now);

        await db.prepare("UPDATE enquiries SET status = 'CONVERTED' WHERE id = ?").run(enquiryId);
        await recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: "ENQUIRY_CONVERTED",
          targetType: "project",
          targetId: resProj.lastInsertRowid,
          details: { enquiryId, code, category, mentorId }
        });
        return resProj;
      });
      return json(res, 201, {
        project: {
          id: Number(insertProj.lastInsertRowid),
          code,
          title,
          category,
          mentorId,
          workflowStage: "PROJECT_CREATED"
        }
      });
    }

    const createTaskMatch = pathname.match(/^\/api\/pm\/projects\/(\d+)\/tasks$/);
    if (method === "POST" && createTaskMatch) {
      if (!requirePermission(user, "tasks.create", res)) return;
      const projectId = Number(createTaskMatch[1]);
      const project = await db.prepare("SELECT * FROM projects WHERE id = ?").get(projectId);
      if (!project) return json(res, 404, { error: "Project not found." });

      const body = await readJsonBody(req);
      const title = String(body.title || "").trim();
      const requiredSkill = String(body.requiredSkill || "").trim();
      if (!title || !requiredSkill) {
        return json(res, 400, { error: "Task title and required skill are required." });
      }
      const now = new Date().toISOString();
      const resInsert = await withTransaction(db, async () => {
        const ins = await db
          .prepare(
            `INSERT INTO tasks (project_id, title, required_skill, status, created_at, updated_at)
             VALUES (?, ?, ?, 'OPEN', ?, ?)`
          )
          .run(projectId, title, requiredSkill, now, now);

        await db.prepare("UPDATE projects SET workflow_stage = 'TASK_BREAKDOWN' WHERE id = ? AND workflow_stage = 'PROJECT_CREATED'").run(projectId);
        return ins;
      });
      return json(res, 201, { id: Number(resInsert.lastInsertRowid), title, requiredSkill, status: "OPEN" });
    }

    if (method === "GET" && pathname === "/api/pm/candidates") {
      if (!requirePermission(user, "tasks.assign", res)) return;
      const skillQuery = (url.searchParams.get("skill") || "").trim().toLowerCase();
      const category = url.searchParams.get("category") || "SUPERVISED_CLIENT";

      const users = await db
        .prepare("SELECT id, name, email, role, skills_json, availability_hours, portfolio_url FROM users WHERE role IN ('STUDENT','INTERN','PROFESSIONAL')")
        .all();

      const activeCounts = new Map();
      for (const row of await db
        .prepare("SELECT assignee_id, COUNT(*) AS cnt FROM tasks WHERE assignee_id IS NOT NULL AND status != 'QA_APPROVED' GROUP BY assignee_id")
        .all()) {
        activeCounts.set(row.assignee_id, row.cnt);
      }

      const maxAssessmentStmt = db.prepare(
        "SELECT COALESCE(MAX(assessment_score), 0) AS max_course_score FROM enrollments WHERE user_id = ?"
      );
      const maxScreeningStmt = db.prepare(
        "SELECT COALESCE(MAX(screening_score), 0) AS max_screen_score FROM internship_applications WHERE user_id = ?"
      );

      const candidates = await Promise.all(users
        .filter((u) => (category === "PROFESSIONAL" ? u.role === "PROFESSIONAL" : true))
        .map(async (u) => {
          const skills = JSON.parse(u.skills_json || "[]");
          const skillMatch = skillQuery
            ? skills.some((s) => s.toLowerCase().includes(skillQuery))
            : true;
          const [course, screening] = await Promise.all([
            maxAssessmentStmt.get(u.id),
            maxScreeningStmt.get(u.id)
          ]);
          const courseScore = course?.max_course_score || 0;
          const screenScore = screening?.max_screen_score || 0;
          const assessmentScore = Math.max(courseScore, screenScore);
          const activeWorkload = activeCounts.get(u.id) || 0;
          const matchRank =
            (skillMatch ? 50 : 0) +
            (u.role === "PROFESSIONAL" ? 25 : u.role === "INTERN" ? 15 : 5) +
            assessmentScore * 0.4 +
            Math.max(0, u.availability_hours - activeWorkload * 6);

          return {
            id: u.id,
            name: u.name,
            email: u.email,
            role: u.role,
            skills,
            skillMatch,
            assessmentScore,
            availabilityHours: u.availability_hours,
            activeWorkload,
            portfolioUrl: u.portfolio_url,
            matchRank: Math.round(matchRank)
          };
        }));
      candidates.sort((a, b) => b.matchRank - a.matchRank);

      return json(res, 200, { candidates });
    }

    const assignMatch = pathname.match(/^\/api\/pm\/tasks\/(\d+)\/assign$/);
    if (method === "PATCH" && assignMatch) {
      if (!requirePermission(user, "tasks.assign", res)) return;
      const taskId = Number(assignMatch[1]);
      const body = await readJsonBody(req);
      const assigneeId = Number(body.assigneeId);

      const task = await db
        .prepare(
          `SELECT t.*, p.category AS project_category
           FROM tasks t
           JOIN projects p ON p.id = t.project_id
           WHERE t.id = ?`
        )
        .get(taskId);
      if (!task) return json(res, 404, { error: "Task not found." });

      const assignee = await db.prepare("SELECT id, name, role FROM users WHERE id = ?").get(assigneeId);
      if (!assignee) return json(res, 404, { error: "Assignee user not found." });

      // Confidentiality guardrail: PROFESSIONAL projects cannot be assigned to STUDENT or INTERN.
      if (task.project_category === "PROFESSIONAL" && (assignee.role === "STUDENT" || assignee.role === "INTERN")) {
        return json(res, 403, {
          error: "Confidential PROFESSIONAL projects cannot be assigned to students or interns."
        });
      }

      const now = new Date().toISOString();
      await withTransaction(db, async () => {
        await db.prepare("UPDATE tasks SET assignee_id = ?, status = 'ASSIGNED', updated_at = ? WHERE id = ?").run(
          assigneeId,
          now,
          taskId
        );
        await db.prepare("UPDATE projects SET workflow_stage = 'ASSIGNED' WHERE id = ? AND workflow_stage IN ('PROJECT_CREATED','TASK_BREAKDOWN')").run(
          task.project_id
        );
        await recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: "TASK_ASSIGNED",
          targetType: "task",
          targetId: taskId,
          details: { projectId: task.project_id, assigneeId, assigneeRole: assignee.role }
        });
      });
      return json(res, 200, { ok: true, assigneeId, assigneeName: assignee.name, status: "ASSIGNED" });
    }

    const reviewMatch = pathname.match(/^\/api\/pm\/tasks\/(\d+)\/review$/);
    if (method === "PATCH" && reviewMatch) {
      if (!requirePermission(user, "tasks.review", res)) return;
      const taskId = Number(reviewMatch[1]);
      const body = await readJsonBody(req);
      const decision = body.decision === "QA_APPROVED" ? "QA_APPROVED" : "REVISIONS";
      const mentorNotes = String(body.mentorNotes || "").trim();

      const task = await db
        .prepare(
          `SELECT t.*, p.mentor_id
           FROM tasks t
           JOIN projects p ON p.id = t.project_id
           WHERE t.id = ?`
        )
        .get(taskId);
      if (!task) return json(res, 404, { error: "Task not found." });
      if (user.role === "MENTOR" && task.mentor_id !== user.id) {
        return json(res, 403, { error: "Mentors can only review deliverables on their assigned projects." });
      }

      const now = new Date().toISOString();
      await withTransaction(db, async () => {
        await db.prepare("UPDATE tasks SET status = ?, mentor_notes = ?, updated_at = ? WHERE id = ?").run(
          decision,
          mentorNotes,
          now,
          taskId
        );

        await db.prepare("UPDATE projects SET workflow_stage = ? WHERE id = ?").run(decision, task.project_id);
        await recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: "DELIVERABLE_REVIEWED",
          targetType: "task",
          targetId: taskId,
          details: { projectId: task.project_id, decision }
        });
      });
      return json(res, 200, { ok: true, status: decision });
    }

    const stageMatch = pathname.match(/^\/api\/pm\/projects\/(\d+)\/stage$/);
    if (method === "PATCH" && stageMatch) {
      if (!requirePermission(user, "projects.manage", res)) return;
      const projectId = Number(stageMatch[1]);
      const body = await readJsonBody(req);
      const stage = String(body.workflowStage || "").trim();
      if (!WORKFLOW_STAGES.includes(stage)) {
        return json(res, 400, { error: "Invalid workflow stage." });
      }
      const project = await db.prepare("SELECT id, workflow_stage FROM projects WHERE id = ?").get(projectId);
      if (!project) return json(res, 404, { error: "Project not found." });

      await withTransaction(db, async () => {
        await db.prepare("UPDATE projects SET workflow_stage = ? WHERE id = ?").run(stage, projectId);
        await recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: "PROJECT_STAGE_CHANGED",
          targetType: "project",
          targetId: projectId,
          details: { from: project.workflow_stage, to: stage }
        });
      });
      return json(res, 200, { ok: true, workflowStage: stage });
    }

    const assignMentorMatch = pathname.match(/^\/api\/pm\/projects\/(\d+)\/mentor$/);
    if (method === "PATCH" && assignMentorMatch) {
      if (!requirePermission(user, "projects.assign_mentor", res)) return;
      const projectId = Number(assignMentorMatch[1]);
      const body = await readJsonBody(req);
      const mentorId = body.mentorId ? Number(body.mentorId) : null;
      const project = await db.prepare("SELECT id FROM projects WHERE id = ?").get(projectId);
      if (!project) return json(res, 404, { error: "Project not found." });
      if (mentorId) {
        const mentor = await db.prepare("SELECT id FROM users WHERE id = ? AND role = 'MENTOR'").get(mentorId);
        if (!mentor) return json(res, 400, { error: "Target user must have role MENTOR." });
      }
      await withTransaction(db, async () => {
        await db.prepare("UPDATE projects SET mentor_id = ? WHERE id = ?").run(mentorId, projectId);
        await recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: "PROJECT_MENTOR_ASSIGNED",
          targetType: "project",
          targetId: projectId,
          details: { mentorId }
        });
      });
      return json(res, 200, { ok: true, mentorId });
    }

    const evalMatch = pathname.match(/^\/api\/pm\/enrollments\/(\d+)\/evaluate$/);
    if (method === "PATCH" && evalMatch) {
      if (!requirePermission(user, "academy.evaluate", res)) return;
      const enrollmentId = Number(evalMatch[1]);
      const body = await readJsonBody(req);
      const score = Math.max(0, Math.min(100, Number(body.assessmentScore || 0)));
      const skillRating = String(body.skillRating || (score >= 75 ? "PRACTICAL_READY" : "NEEDS_PRACTICE"));
      const internshipEligible = body.internshipEligible ? 1 : 0;

      const enr = await db.prepare("SELECT id FROM enrollments WHERE id = ?").get(enrollmentId);
      if (!enr) return json(res, 404, { error: "Enrollment not found." });
      await withTransaction(db, async () => {
        await db.prepare(
          `UPDATE enrollments
           SET assessment_score = ?, skill_rating = ?, internship_eligible = ?, updated_at = ?
           WHERE id = ?`
        ).run(score, skillRating, internshipEligible, new Date().toISOString(), enrollmentId);
        await recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: "ENROLLMENT_EVALUATED",
          targetType: "enrollment",
          targetId: enrollmentId,
          details: { assessmentScore: score, internshipEligible: Boolean(internshipEligible) }
        });
      });

      return json(res, 200, { ok: true, assessmentScore: score, internshipEligible: Boolean(internshipEligible) });
    }

    const screenMatch = pathname.match(/^\/api\/pm\/internships\/(\d+)\/screen$/);
    if (method === "PATCH" && screenMatch) {
      if (!requirePermission(user, "internships.screen", res)) return;
      const appId = Number(screenMatch[1]);
      const body = await readJsonBody(req);
      const validStatuses = ["SUBMITTED", "SCREENING", "ASSESSMENT_PASSED", "SELECTED", "ONBOARDED", "DECLINED"];
      const status = body.status;
      const screeningScore = body.screeningScore !== undefined ? Number(body.screeningScore) : null;
      const mentorNotes = String(body.mentorNotes || "").trim();

      if (!validStatuses.includes(status) || (screeningScore !== null &&
          (!Number.isInteger(screeningScore) || screeningScore < 0 || screeningScore > 100)) || mentorNotes.length > 4000) {
        return json(res, 400, { error: "Provide a valid status, a score from 0 to 100, and notes up to 4000 characters." });
      }
      const app = await db.prepare("SELECT * FROM internship_applications WHERE id = ?").get(appId);
      if (!app) return json(res, 404, { error: "Application not found." });

      await withTransaction(db, async () => {
        await db.prepare(
          "UPDATE internship_applications SET status = ?, screening_score = COALESCE(?, screening_score), mentor_notes = ? WHERE id = ?"
        ).run(status, screeningScore, mentorNotes, appId);

        if (status === "ONBOARDED" && app.user_id) {
          await db.prepare("UPDATE users SET role = 'INTERN' WHERE id = ? AND role = 'STUDENT'").run(app.user_id);
        }
        await recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: "INTERNSHIP_SCREENED",
          targetType: "internship_application",
          targetId: appId,
          details: { status, screeningScore }
        });
      });
      return json(res, 200, { ok: true, status });
    }

    // --- OWNER & ADMIN MANAGEMENT ---
    if (method === "GET" && pathname === "/api/admin/curriculum") {
      if (!requirePermission(user, "curriculum.manage", res)) return;
      const [courses, tracks, savedContent] = await Promise.all([
        db.prepare("SELECT * FROM courses ORDER BY id ASC").all(),
        db.prepare("SELECT * FROM internship_tracks ORDER BY id ASC").all(),
        db.prepare("SELECT * FROM curriculum_content").all()
      ]);
      const savedByTarget = new Map(
        savedContent.map((row) => [`${row.target_type}:${row.target_id}`, row])
      );
      const items = [
        ...courses.map((course) => ({ type: "COURSE", target: course })),
        ...tracks.map((track) => ({ type: "INTERNSHIP", target: track }))
      ].map(({ type, target }) => {
        const saved = savedByTarget.get(`${type}:${target.id}`);
        const curriculum = saved?.draft_json
          ? JSON.parse(saved.draft_json)
          : saved?.published_json
            ? JSON.parse(saved.published_json)
            : buildCurriculum(type, target);
        return {
          type,
          id: target.id,
          title: target.title,
          group: type === "COURSE" ? target.category : target.division,
          status: saved?.draft_json ? "DRAFT" : saved?.published_json ? "PUBLISHED" : "DEFAULT",
          hasPublished: Boolean(saved?.published_json),
          updatedAt: saved?.updated_at || null,
          curriculum
        };
      });
      return json(res, 200, { items });
    }

    const curriculumUpdateMatch = pathname.match(/^\/api\/admin\/curriculum\/(COURSE|INTERNSHIP)\/(\d+)$/);
    if (method === "PUT" && curriculumUpdateMatch) {
      if (!requirePermission(user, "curriculum.manage", res)) return;
      const type = curriculumUpdateMatch[1];
      const targetId = Number(curriculumUpdateMatch[2]);
      const targetTable = type === "COURSE" ? "courses" : "internship_tracks";
      const target = await db.prepare(`SELECT id, title FROM ${targetTable} WHERE id = ?`).get(targetId);
      if (!target) return json(res, 404, { error: "Curriculum target not found." });

      const body = await readJsonBody(req);
      const action = String(body.action || "").toUpperCase();
      if (!["DRAFT", "PUBLISH"].includes(action)) {
        return json(res, 400, { error: "Choose DRAFT or PUBLISH." });
      }
      const validation = validateCurriculumContent(body.curriculum);
      if (validation.error) return json(res, 400, { error: validation.error });

      const now = new Date().toISOString();
      const contentJson = JSON.stringify(validation.curriculum);
      await withTransaction(db, async () => {
        if (action === "DRAFT") {
          await db.prepare(
            `INSERT INTO curriculum_content (target_type, target_id, draft_json, published_json, updated_by, updated_at)
             VALUES (?, ?, ?, NULL, ?, ?)
             ON CONFLICT(target_type, target_id) DO UPDATE SET
               draft_json = excluded.draft_json, updated_by = excluded.updated_by, updated_at = excluded.updated_at`
          ).run(type, targetId, contentJson, user.id, now);
        } else {
          await db.prepare(
            `INSERT INTO curriculum_content (target_type, target_id, draft_json, published_json, updated_by, updated_at)
             VALUES (?, ?, NULL, ?, ?, ?)
             ON CONFLICT(target_type, target_id) DO UPDATE SET
               draft_json = NULL, published_json = excluded.published_json,
               updated_by = excluded.updated_by, updated_at = excluded.updated_at`
          ).run(type, targetId, contentJson, user.id, now);
        }
        await recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: action === "DRAFT" ? "CURRICULUM_DRAFT_SAVED" : "CURRICULUM_PUBLISHED",
          targetType: "curriculum",
          targetId: `${type}:${targetId}`,
          details: {
            title: target.title,
            contentType: type,
            chapterCount: validation.curriculum.chapters.length,
            questionCount: validation.curriculum.quiz.length
          }
        });
      });
      const saved = await db.prepare(
        "SELECT published_json FROM curriculum_content WHERE target_type = ? AND target_id = ?"
      ).get(type, targetId);
      return json(res, 200, {
        ok: true,
        status: action === "PUBLISH" ? "PUBLISHED" : "DRAFT",
        hasPublished: Boolean(saved?.published_json),
        updatedAt: now,
        curriculum: validation.curriculum
      });
    }

    // --- OWNER MANAGEMENT ---
    if (method === "GET" && pathname === "/api/admin/catalog") {
      if (!requireRole(user, ["OWNER"], res)) return;
      return json(res, 200, await getServiceCatalog(db));
    }

    const servicePriceMatch = pathname.match(/^\/api\/admin\/catalog\/services\/([a-z0-9-]+)$/);
    if (method === "PATCH" && servicePriceMatch) {
      if (!requireRole(user, ["OWNER"], res)) return;
      const serviceId = servicePriceMatch[1];
      const service = SERVICE_ITEMS.find((item) => item.id === serviceId);
      if (!service) return json(res, 404, { error: "Service not found." });
      const body = await readJsonBody(req);
      const rawPrice = body.startingPriceInr;
      const price = rawPrice === null || rawPrice === "" ? null : Number(rawPrice);
      if (price !== null && (!Number.isInteger(price) || price < 0 || price > MAX_CATALOG_PRICE_INR)) {
        return json(res, 400, { error: `Enter a whole-number INR price from 0 to ${MAX_CATALOG_PRICE_INR}.` });
      }

      const overrides = await loadServiceCatalogOverrides(db);
      overrides.services ||= {};
      overrides.packageBuilderItems ||= {};
      overrides.services[serviceId] = price;
      if (PACKAGE_BUILDER_ITEMS.some((item) => item.id === serviceId)) {
        overrides.packageBuilderItems[serviceId] = price;
      }
      await saveServiceCatalogOverrides(db, user, overrides, "service", serviceId, { startingPriceInr: price });
      return json(res, 200, await getServiceCatalog(db));
    }

    const packagePriceMatch = pathname.match(/^\/api\/admin\/catalog\/packages\/([a-z0-9-]+)\/(\d+)$/);
    if (method === "PATCH" && packagePriceMatch) {
      if (!requireRole(user, ["OWNER"], res)) return;
      const [, pillarId, planIndexText] = packagePriceMatch;
      const planIndex = Number(planIndexText);
      const servicePackage = SERVICE_PACKAGES.find((item) => item.pillarId === pillarId);
      const plan = servicePackage?.plans?.[planIndex];
      if (!plan) return json(res, 404, { error: "Package plan not found." });
      const body = await readJsonBody(req);
      const minPriceInr = Number(body.minPriceInr);
      const maxPriceInr = body.maxPriceInr === null || body.maxPriceInr === "" || body.maxPriceInr === undefined
        ? null
        : Number(body.maxPriceInr);
      if (!Number.isInteger(minPriceInr) || minPriceInr < 0 || minPriceInr > MAX_CATALOG_PRICE_INR ||
          (maxPriceInr !== null && (!Number.isInteger(maxPriceInr) || maxPriceInr < minPriceInr || maxPriceInr > MAX_CATALOG_PRICE_INR))) {
        return json(res, 400, { error: "Enter a valid INR price range; the maximum must be at least the minimum." });
      }

      const overrides = await loadServiceCatalogOverrides(db);
      overrides.packages ||= {};
      overrides.packages[pillarId] ||= {};
      overrides.packages[pillarId][planIndex] = { minPriceInr, maxPriceInr };
      await saveServiceCatalogOverrides(db, user, overrides, "service_package", `${pillarId}:${planIndex}`, {
        minPriceInr,
        maxPriceInr
      });
      return json(res, 200, await getServiceCatalog(db));
    }

    if (method === "GET" && pathname === "/api/admin/courses") {
      if (!requireRole(user, ["OWNER"], res)) return;
      const courses = await db.prepare("SELECT * FROM courses ORDER BY id ASC").all();
      return json(res, 200, { courses: courses.map(formatAdminCourse) });
    }

    if (method === "POST" && pathname === "/api/admin/courses") {
      if (!requireRole(user, ["OWNER"], res)) return;
      const body = await readJsonBody(req);
      const result = normalizeCourseInput(body);
      if (result.error) return json(res, 400, { error: result.error });
      const { course } = result;
      if (await db.prepare("SELECT id FROM courses WHERE slug = ?").get(course.slug)) {
        return json(res, 409, { error: "A course with this slug already exists." });
      }
      const created = await withTransaction(db, async () => {
        const inserted = await db.prepare(
          `INSERT INTO courses (slug, title, category, format, duration_weeks, access_type, price_inr, modules_json, assignment_prompt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          course.slug,
          course.title,
          course.category,
          course.format,
          course.durationWeeks,
          course.accessType,
          course.priceInr,
          JSON.stringify(course.modules),
          course.assignmentPrompt
        );
        await recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: "COURSE_CREATED",
          targetType: "course",
          targetId: inserted.lastInsertRowid,
          details: { slug: course.slug, title: course.title }
        });
        return await db.prepare("SELECT * FROM courses WHERE id = ?").get(inserted.lastInsertRowid);
      });
      return json(res, 201, { course: formatAdminCourse(created) });
    }

    const adminCourseMatch = pathname.match(/^\/api\/admin\/courses\/(\d+)$/);
    if (method === "PATCH" && adminCourseMatch) {
      if (!requireRole(user, ["OWNER"], res)) return;
      const courseId = Number(adminCourseMatch[1]);
      const existing = await db.prepare("SELECT * FROM courses WHERE id = ?").get(courseId);
      if (!existing) return json(res, 404, { error: "Course not found." });
      const body = await readJsonBody(req);
      const result = normalizeCourseInput(body, existing);
      if (result.error) return json(res, 400, { error: result.error });
      const { course } = result;
      if (await db.prepare("SELECT id FROM courses WHERE slug = ? AND id != ?").get(course.slug, courseId)) {
        return json(res, 409, { error: "A course with this slug already exists." });
      }
      const updated = await withTransaction(db, async () => {
        await db.prepare(
          `UPDATE courses SET slug = ?, title = ?, category = ?, format = ?, duration_weeks = ?,
           access_type = ?, price_inr = ?, modules_json = ?, assignment_prompt = ? WHERE id = ?`
        ).run(
          course.slug,
          course.title,
          course.category,
          course.format,
          course.durationWeeks,
          course.accessType,
          course.priceInr,
          JSON.stringify(course.modules),
          course.assignmentPrompt,
          courseId
        );
        await recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: "COURSE_UPDATED",
          targetType: "course",
          targetId: courseId,
          details: { slug: course.slug, title: course.title }
        });
        return await db.prepare("SELECT * FROM courses WHERE id = ?").get(courseId);
      });
      return json(res, 200, { course: formatAdminCourse(updated) });
    }

    if (method === "GET" && pathname === "/api/admin/internship-tracks") {
      if (!requireRole(user, ["OWNER"], res)) return;
      const tracks = await db.prepare("SELECT * FROM internship_tracks ORDER BY id ASC").all();
      return json(res, 200, { tracks: tracks.map(formatAdminInternshipTrack) });
    }

    if (method === "POST" && pathname === "/api/admin/internship-tracks") {
      if (!requireRole(user, ["OWNER"], res)) return;
      const body = await readJsonBody(req);
      const result = normalizeInternshipTrackInput(body);
      if (result.error) return json(res, 400, { error: result.error });
      const { track } = result;
      if (await db.prepare("SELECT id FROM internship_tracks WHERE slug = ?").get(track.slug)) {
        return json(res, 409, { error: "An internship track with this slug already exists." });
      }
      const created = await withTransaction(db, async () => {
        const inserted = await db.prepare(
          `INSERT INTO internship_tracks (slug, title, division, eligibility, compensation_terms, assessment_prompt)
           VALUES (?, ?, ?, ?, ?, ?)`
        ).run(track.slug, track.title, track.division, track.eligibility, track.compensationTerms, track.assessmentPrompt);
        await recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: "INTERNSHIP_TRACK_CREATED",
          targetType: "internship_track",
          targetId: inserted.lastInsertRowid,
          details: { slug: track.slug, title: track.title }
        });
        return await db.prepare("SELECT * FROM internship_tracks WHERE id = ?").get(inserted.lastInsertRowid);
      });
      return json(res, 201, { track: formatAdminInternshipTrack(created) });
    }

    const adminTrackMatch = pathname.match(/^\/api\/admin\/internship-tracks\/(\d+)$/);
    if (method === "PATCH" && adminTrackMatch) {
      if (!requireRole(user, ["OWNER"], res)) return;
      const trackId = Number(adminTrackMatch[1]);
      const existing = await db.prepare("SELECT * FROM internship_tracks WHERE id = ?").get(trackId);
      if (!existing) return json(res, 404, { error: "Internship track not found." });
      const body = await readJsonBody(req);
      const result = normalizeInternshipTrackInput(body, existing);
      if (result.error) return json(res, 400, { error: result.error });
      const { track } = result;
      if (await db.prepare("SELECT id FROM internship_tracks WHERE slug = ? AND id != ?").get(track.slug, trackId)) {
        return json(res, 409, { error: "An internship track with this slug already exists." });
      }
      const updated = await withTransaction(db, async () => {
        await db.prepare(
          `UPDATE internship_tracks SET slug = ?, title = ?, division = ?, eligibility = ?,
           compensation_terms = ?, assessment_prompt = ? WHERE id = ?`
        ).run(track.slug, track.title, track.division, track.eligibility, track.compensationTerms, track.assessmentPrompt, trackId);
        await recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: "INTERNSHIP_TRACK_UPDATED",
          targetType: "internship_track",
          targetId: trackId,
          details: { slug: track.slug, title: track.title }
        });
        return await db.prepare("SELECT * FROM internship_tracks WHERE id = ?").get(trackId);
      });
      return json(res, 200, { track: formatAdminInternshipTrack(updated) });
    }

    if (method === "GET" && pathname === "/api/admin/users") {
      if (!requireRole(user, ["OWNER"], res)) return;
      const rows = await db
        .prepare("SELECT id, name, email, role, skills_json, availability_hours, portfolio_url, created_at FROM users ORDER BY id ASC")
        .all();
      return json(res, 200, {
        roles: ROLES,
        users: rows.map((r) => ({ ...formatUserRow(r), createdAt: r.created_at }))
      });
    }

    if (method === "POST" && pathname === "/api/admin/users") {
      if (!requireRole(user, ["OWNER"], res)) return;
      const body = await readJsonBody(req);
      const name = String(body.name || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const targetRole = String(body.role || "STUDENT").toUpperCase();
      const skills = Array.isArray(body.skills) ? body.skills.map((s) => String(s).trim()).filter(Boolean) : [];

      if (!name || name.length > 120 || !isValidEmail(email) || password.length < 8 || password.length > 200) {
        return json(res, 400, { error: "Valid name, email, and password (8–200 chars) are required." });
      }
      const roleCheck = canAssignRole(user.role, "NONE", targetRole);
      if (!roleCheck.ok) {
        return json(res, 403, { error: roleCheck.reason });
      }
      if (await db.prepare("SELECT id FROM users WHERE email = ?").get(email)) {
        return json(res, 409, { error: "An account with this email already exists." });
      }

      const now = new Date().toISOString();
      const passwordHash = await hashPassword(password);
      const newUser = await withTransaction(db, async () => {
        const resInsert = await db
          .prepare(
            `INSERT INTO users (name, email, password_hash, role, skills_json, availability_hours, portfolio_url, created_at)
             VALUES (?, ?, ?, ?, ?, ?, '', ?)`
          )
          .run(name, email, passwordHash, targetRole, JSON.stringify(skills), targetRole === "CLIENT" ? 0 : 25, now);
        await recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: "USER_CREATED_BY_STAFF",
          targetType: "user",
          targetId: resInsert.lastInsertRowid,
          details: { email, role: targetRole }
        });
        return await db
          .prepare("SELECT id, name, email, role, skills_json, availability_hours, portfolio_url FROM users WHERE id = ?")
          .get(resInsert.lastInsertRowid);
      });
      return json(res, 201, { user: formatUserRow(newUser) });
    }

    const roleUpdateMatch = pathname.match(/^\/api\/admin\/users\/(\d+)\/role$/);
    if (method === "PATCH" && roleUpdateMatch) {
      if (!requireRole(user, ["OWNER"], res)) return;
      const targetId = Number(roleUpdateMatch[1]);
      const body = await readJsonBody(req);
      const nextRole = String(body.role || "").toUpperCase();
      const target = await db.prepare("SELECT id, email, role FROM users WHERE id = ?").get(targetId);
      if (!target) return json(res, 404, { error: "User not found." });

      const check = canAssignRole(user.role, target.role, nextRole);
      if (!check.ok) {
        return json(res, 403, { error: check.reason });
      }

      const changed = await withTransaction(db, async () => {
        const updated = await db.prepare("UPDATE users SET role = ? WHERE id = ? AND role = ?").run(nextRole, targetId, target.role);
        if (!updated.changes) return false;
        await db.prepare("DELETE FROM sessions WHERE user_id = ?").run(targetId);
        await recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: "USER_ROLE_CHANGED",
          targetType: "user",
          targetId,
          details: { email: target.email, fromRole: target.role, toRole: nextRole }
        });
        return true;
      });
      if (!changed) return json(res, 409, { error: "The account role changed. Refresh and try again." });
      return json(res, 200, { ok: true, id: targetId, role: nextRole });
    }

    if (method === "GET" && pathname === "/api/admin/audit") {
      if (!requireRole(user, ["OWNER"], res)) return;
      const events = (await db
        .prepare(
          `SELECT a.*, u.name AS actor_name, u.email AS actor_email
           FROM audit_events a
           LEFT JOIN users u ON u.id = a.actor_user_id
           ORDER BY a.id DESC
           LIMIT 100`
        )
        .all())
        .map((e) => ({
          id: e.id,
          actorUserId: e.actor_user_id,
          actorName: e.actor_name || "System",
          actorEmail: e.actor_email || "",
          actorRole: e.actor_role,
          action: e.action,
          targetType: e.target_type,
          targetId: e.target_id,
          details: JSON.parse(e.details_json || "{}"),
          createdAt: e.created_at
        }));
      return json(res, 200, { events });
    }

    if (method === "GET" && pathname === "/api/admin/analytics") {
      if (!requireRole(user, ["OWNER"], res)) return;
      const includeFinancial = hasPermission(user, "analytics.financial");
      const usersByRole = await db.prepare("SELECT role, COUNT(*) AS count FROM users GROUP BY role").all();
      const projectsByCategory = await db.prepare("SELECT category, COUNT(*) AS count FROM projects GROUP BY category").all();
      const tasksByStatus = await db.prepare("SELECT status, COUNT(*) AS count FROM tasks GROUP BY status").all();
      const enquiriesByStatus = await db.prepare("SELECT status, COUNT(*) AS count FROM enquiries GROUP BY status").all();

      const payload = {
        usersByRole,
        projectsByCategory,
        tasksByStatus,
        enquiriesByStatus
      };
      if (includeFinancial) {
        payload.quotedEnquiries = await db
          .prepare("SELECT id, ref_code, company, quote_amount, status FROM enquiries WHERE quote_amount != '' ORDER BY id DESC")
          .all();
      }
      return json(res, 200, payload);
    }

    if (method === "GET" && pathname === "/api/admin/settings") {
      if (!requireRole(user, ["OWNER"], res)) return;
      const rows = await db.prepare("SELECT key, value, updated_at FROM platform_settings ORDER BY key ASC").all();
      return json(res, 200, { settings: rows });
    }

    if (method === "PATCH" && pathname === "/api/admin/settings") {
      if (!requireRole(user, ["OWNER"], res)) return;
      const body = await readJsonBody(req);
      const key = String(body.key || "").trim();
      const value = String(body.value ?? "").trim();
      if (!key || key.length > 80 || value.length > 500) {
        return json(res, 400, { error: "Valid setting key and value are required." });
      }
      const now = new Date().toISOString();
      await withTransaction(db, async () => {
        await db.prepare(
          `INSERT INTO platform_settings (key, value, updated_at)
           VALUES (?, ?, ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
        ).run(key, value, now);
        await recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: "SETTINGS_UPDATED",
          targetType: "platform_setting",
          targetId: key,
          details: { value }
        });
      });
      return json(res, 200, { ok: true, key, value });
    }

    return json(res, 404, { error: `Unknown API route: ${method} ${pathname}` });
  } catch (err) {
    if (err.message === "Invalid JSON body") return json(res, 400, { error: "Expected a JSON object." });
    if (err.message === "Payload too large") return json(res, 413, { error: "Request body exceeds 1 MiB." });
    console.error("API request failed", method, err.name, err.code || "INTERNAL_ERROR");
    return json(res, 500, { error: "Internal server error." });
  }
}

function formatUserRow(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    skills: JSON.parse(row.skills_json || "[]"),
    availabilityHours: row.availability_hours,
    portfolioUrl: row.portfolio_url
  };
}

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    skills: user.skills,
    availabilityHours: user.availabilityHours,
    portfolioUrl: user.portfolioUrl
  };
}

function formatEnquiry(e) {
  return {
    id: e.id,
    refCode: e.ref_code,
    clientUserId: e.client_user_id,
    fullName: e.full_name,
    email: e.email,
    phone: e.phone,
    company: e.company,
    projectType: e.project_type,
    services: JSON.parse(e.services_json || "[]"),
    selectedPackage: e.selected_package || "",
    description: e.description,
    budget: e.budget,
    timeline: e.timeline,
    references: JSON.parse(e.references_json || "[]"),
    status: e.status,
    quoteAmount: e.quote_amount,
    quoteNotes: e.quote_notes,
    createdAt: e.created_at
  };
}

function formatTask(t) {
  return {
    id: t.id,
    projectId: t.project_id,
    projectCode: t.project_code,
    projectTitle: t.project_title,
    projectCategory: t.project_category,
    workflowStage: t.workflow_stage,
    title: t.title,
    requiredSkill: t.required_skill,
    assigneeId: t.assignee_id,
    status: t.status,
    deliverableUrl: t.deliverable_url,
    deliverableNotes: t.deliverable_notes,
    mentorNotes: t.mentor_notes,
    createdAt: t.created_at,
    updatedAt: t.updated_at
  };
}
