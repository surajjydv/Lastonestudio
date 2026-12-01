import {
  clearSessionCookieHeader,
  createSession,
  getAuthUser,
  hashPassword,
  invalidateRequestSession,
  sessionCookieHeader,
  verifyPassword
} from "./auth.js";
import { PROJECT_CATEGORIES, WORKFLOW_STAGES, recordAuditEvent, withTransaction } from "./db.js";
import { ROLES, canAssignRole, hasPermission } from "./permissions.js";
import {
  PACKAGE_BUILDER_ITEMS,
  SERVICE_CATEGORIES,
  SERVICE_ITEMS
} from "../../frontend/js/service-catalog.js";

const rateBuckets = new Map();
const RATE_WINDOW_MS = 60_000;

function checkRateLimit(req, pathname) {
  const isSensitive =
    pathname === "/api/auth/login" ||
    pathname === "/api/auth/register" ||
    pathname === "/api/enquiries" ||
    pathname === "/api/internships/apply";
  if (!isSensitive) return true;

  const limit = Number(process.env.RATE_LIMIT_MAX || 30);
  const ip = req.socket?.remoteAddress || "unknown";
  const key = `${ip}:${pathname}`;
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

function isSameOriginRequest(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = req.headers.host;
  if (!host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 180;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error("Payload too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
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

export async function handleApiRequest(req, res, db, url) {
  const method = req.method || "GET";
  const pathname = url.pathname;

  if (["POST", "PATCH", "PUT", "DELETE"].includes(method) && !isSameOriginRequest(req)) {
    return json(res, 403, { error: "Cross-origin state-changing request rejected." });
  }
  if (!checkRateLimit(req, pathname)) {
    return json(res, 429, { error: "Too many requests. Please try again shortly." }, { "Retry-After": "60" });
  }

  const user = getAuthUser(db, req);

  try {
    if (method === "GET" && pathname === "/api/health") {
      return json(res, 200, { ok: true, service: "lastone-studio-api" });
    }

    // --- AUTH ---
    if (method === "GET" && pathname === "/api/auth/me") {
      return json(res, 200, {
        user: user ? sanitizeUser(user) : null,
        demoEnabled: process.env.NODE_ENV !== "production"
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

      if (!name || name.length > 120 || !isValidEmail(email) || password.length < 6 || password.length > 200) {
        return json(res, 400, { error: "Valid name, email, and password (6–200 chars) are required." });
      }
      if (portfolioUrl && !isValidHttpUrl(portfolioUrl)) {
        return json(res, 400, { error: "Portfolio URL must start with http:// or https://." });
      }
      const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
      if (existing) {
        return json(res, 409, { error: "An account with this email already exists." });
      }

      const now = new Date().toISOString();
      const result = db
        .prepare(
          `INSERT INTO users (name, email, password_hash, role, skills_json, availability_hours, portfolio_url, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(name, email, hashPassword(password), role, JSON.stringify(skills), role === "CLIENT" ? 0 : 20, portfolioUrl, now);

      const newUser = db
        .prepare("SELECT id, name, email, role, skills_json, availability_hours, portfolio_url FROM users WHERE id = ?")
        .get(result.lastInsertRowid);
      invalidateRequestSession(db, req);
      const session = createSession(db, newUser.id);
      return json(res, 201, { user: formatUserRow(newUser), token: session.token }, {
        "Set-Cookie": sessionCookieHeader(session.token)
      });
    }

    if (method === "POST" && pathname === "/api/auth/login") {
      const body = await readJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const row = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
      if (!row || !verifyPassword(password, row.password_hash)) {
        return json(res, 401, { error: "Invalid email or password." });
      }
      invalidateRequestSession(db, req);
      const session = createSession(db, row.id);
      return json(res, 200, { user: formatUserRow(row), token: session.token }, {
        "Set-Cookie": sessionCookieHeader(session.token)
      });
    }

    if (method === "POST" && pathname === "/api/auth/demo") {
      if (process.env.NODE_ENV === "production") {
        return json(res, 403, { error: "Demo authentication is disabled in production." });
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
      const email = roleMap[String(body.role || "").toUpperCase()];
      if (!email) {
        return json(res, 400, { error: "Unknown demo role." });
      }
      const row = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
      if (!row) {
        return json(res, 404, { error: "Demo account not seeded." });
      }
      invalidateRequestSession(db, req);
      const session = createSession(db, row.id);
      return json(res, 200, { user: formatUserRow(row), token: session.token }, {
        "Set-Cookie": sessionCookieHeader(session.token)
      });
    }

    if (method === "POST" && pathname === "/api/auth/logout") {
      if (user?.token) {
        db.prepare("DELETE FROM sessions WHERE token = ?").run(user.token);
      }
      return json(res, 200, { ok: true }, { "Set-Cookie": clearSessionCookieHeader() });
    }

    // --- PUBLIC CATALOGS ---
    if (method === "GET" && pathname === "/api/services") {
      return json(res, 200, {
        categories: SERVICE_CATEGORIES,
        services: SERVICE_ITEMS,
        packageBuilderItems: PACKAGE_BUILDER_ITEMS
      });
    }

    if (method === "GET" && pathname === "/api/courses") {
      const rows = db.prepare("SELECT * FROM courses ORDER BY id ASC").all();
      return json(res, 200, {
        courses: rows.map((c) => ({
          id: c.id,
          slug: c.slug,
          title: c.title,
          category: c.category,
          format: c.format,
          durationWeeks: c.duration_weeks,
          modules: JSON.parse(c.modules_json),
          assignmentPrompt: c.assignment_prompt
        }))
      });
    }

    if (method === "GET" && pathname === "/api/internships") {
      const rows = db.prepare("SELECT * FROM internship_tracks ORDER BY id ASC").all();
      return json(res, 200, {
        tracks: rows.map((t) => ({
          id: t.id,
          slug: t.slug,
          title: t.title,
          division: t.division,
          eligibility: t.eligibility,
          compensationTerms: t.compensation_terms,
          assessmentPrompt: t.assessment_prompt
        }))
      });
    }

    // --- CLIENT ENQUIRIES & PORTAL ---
    if (method === "POST" && pathname === "/api/enquiries") {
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

      const matchedClient = user?.role === "CLIENT" ? user.id : db.prepare("SELECT id FROM users WHERE email = ? AND role = 'CLIENT'").get(email)?.id || null;
      const count = db.prepare("SELECT COUNT(*) AS count FROM enquiries").get().count + 1;
      const refCode = `ENQ-${new Date().getFullYear()}-${String(count).padStart(3, "0")}`;
      const now = new Date().toISOString();

      const result = db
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

      return json(res, 201, {
        enquiry: {
          id: Number(result.lastInsertRowid),
          refCode,
          status: "ENQUIRY",
          createdAt: now
        }
      });
    }

    if (method === "GET" && pathname === "/api/client/enquiries") {
      if (!user) return json(res, 401, { error: "Authentication required." });
      if (!["CLIENT", "PM", "ADMIN", "OWNER"].includes(user.role)) {
        return json(res, 403, { error: "Insufficient permissions." });
      }
      const rows =
        hasPermission(user, "enquiries.read")
          ? db.prepare("SELECT * FROM enquiries ORDER BY id DESC").all()
          : db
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
      const enq = db.prepare("SELECT * FROM enquiries WHERE id = ?").get(id);
      if (!enq || (enq.client_user_id !== user.id && !(enq.client_user_id === null && enq.email === user.email))) {
        return json(res, 404, { error: "Enquiry not found." });
      }
      if (enq.status !== "QUOTED") {
        return json(res, 400, { error: "Only quoted enquiries can be approved." });
      }
      withTransaction(db, () => {
        db.prepare("UPDATE enquiries SET status = 'APPROVED', client_user_id = ? WHERE id = ?").run(user.id, id);
        recordAuditEvent(db, {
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
      const projects = db
        .prepare("SELECT id, code, title, workflow_stage, brief, client_feedback, created_at FROM projects WHERE client_user_id = ? ORDER BY id DESC")
        .all(user.id);

      const getApprovedDeliverables = db.prepare(
        `SELECT id, title, deliverable_url, updated_at
         FROM tasks
         WHERE project_id = ? AND status = 'QA_APPROVED'`
      );

      // Client isolation: never return internal student names, intern assignees, or mentor revision notes.
      return json(res, 200, {
        projects: projects.map((p) => ({
          id: p.id,
          code: p.code,
          title: p.title,
          workflowStage: p.workflow_stage,
          brief: p.brief,
          clientFeedback: p.client_feedback,
          createdAt: p.created_at,
          approvedDeliverables: getApprovedDeliverables.all(p.id).map((d) => ({
            id: d.id,
            title: d.title,
            deliverableUrl: d.deliverable_url,
            approvedAt: d.updated_at
          }))
        }))
      });
    }

    const feedbackMatch = pathname.match(/^\/api\/client\/projects\/(\d+)\/feedback$/);
    if (method === "POST" && feedbackMatch) {
      if (!requireRole(user, ["CLIENT"], res)) return;
      const projectId = Number(feedbackMatch[1]);
      const body = await readJsonBody(req);
      const feedback = String(body.feedback || "").trim();
      const closeProject = Boolean(body.closeProject);
      const project = db.prepare("SELECT * FROM projects WHERE id = ? AND client_user_id = ?").get(projectId, user.id);
      if (!project) {
        return json(res, 404, { error: "Project not found." });
      }
      if (!feedback || feedback.length > 3000) {
        return json(res, 400, { error: "Feedback text is required (max 3000 chars)." });
      }
      if (closeProject && !["QA_APPROVED", "CLIENT_DELIVERED", "CLIENT_FEEDBACK", "CLOSED"].includes(project.workflow_stage)) {
        return json(res, 400, { error: "Project can only be closed after QA approval or client delivery." });
      }
      const nextStage = closeProject ? "CLOSED" : "CLIENT_FEEDBACK";
      db.prepare("UPDATE projects SET client_feedback = ?, workflow_stage = ? WHERE id = ?").run(
        feedback,
        nextStage,
        projectId
      );
      return json(res, 200, { ok: true, workflowStage: nextStage });
    }

    // --- STUDENT & INTERN PORTAL (PATHWAY A & PATHWAY B) ---
    const enrollMatch = pathname.match(/^\/api\/courses\/(\d+)\/enroll$/);
    if (method === "POST" && enrollMatch) {
      if (!requireRole(user, ["STUDENT", "INTERN"], res)) return;
      const courseId = Number(enrollMatch[1]);
      const course = db.prepare("SELECT id FROM courses WHERE id = ?").get(courseId);
      if (!course) return json(res, 404, { error: "Course not found." });

      const existing = db.prepare("SELECT id FROM enrollments WHERE user_id = ? AND course_id = ?").get(user.id, courseId);
      if (existing) {
        return json(res, 200, { ok: true, enrollmentId: existing.id, alreadyEnrolled: true });
      }
      const now = new Date().toISOString();
      const resInsert = db
        .prepare(
          `INSERT INTO enrollments (user_id, course_id, completed_modules_json, updated_at)
           VALUES (?, ?, '[]', ?)`
        )
        .run(user.id, courseId, now);
      return json(res, 201, { ok: true, enrollmentId: Number(resInsert.lastInsertRowid) });
    }

    const progressMatch = pathname.match(/^\/api\/enrollments\/(\d+)\/progress$/);
    if (method === "PATCH" && progressMatch) {
      if (!requireRole(user, ["STUDENT", "INTERN"], res)) return;
      const enrollmentId = Number(progressMatch[1]);
      const row = db.prepare("SELECT * FROM enrollments WHERE id = ? AND user_id = ?").get(enrollmentId, user.id);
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
      db.prepare(
        `UPDATE enrollments
         SET completed_modules_json = ?, assignment_url = ?, assignment_notes = ?, updated_at = ?
         WHERE id = ?`
      ).run(JSON.stringify(completedModules), assignmentUrl, assignmentNotes, now, enrollmentId);

      return json(res, 200, { ok: true });
    }

    // Pathway B: Direct Internship Application (independent of course purchase)
    if (method === "POST" && pathname === "/api/internships/apply") {
      const body = await readJsonBody(req);
      const trackId = Number(body.trackId);
      const applicantName = String(body.applicantName || user?.name || "").trim();
      const applicantEmail = String(body.applicantEmail || user?.email || "").trim().toLowerCase();
      const portfolioUrl = String(body.portfolioUrl || "").trim();
      const assessmentResponse = String(body.assessmentResponse || "").trim();

      const track = db.prepare("SELECT id, title FROM internship_tracks WHERE id = ?").get(trackId);
      if (!track) return json(res, 404, { error: "Internship track not found." });
      if (!applicantName || applicantName.length > 120 || !isValidEmail(applicantEmail) || !isValidHttpUrl(portfolioUrl) || assessmentResponse.length < 15 || assessmentResponse.length > 4000) {
        return json(res, 400, {
          error: "Provide name, valid email, a valid http(s) portfolio link, and an assessment response (15–4000 chars)."
        });
      }

      const now = new Date().toISOString();
      const insert = db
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
      const enrollments = db
        .prepare(
          `SELECT e.*, c.title AS course_title, c.category, c.format, c.duration_weeks, c.modules_json, c.assignment_prompt
           FROM enrollments e
           JOIN courses c ON c.id = e.course_id
           WHERE e.user_id = ?
           ORDER BY e.updated_at DESC`
        )
        .all(user.id)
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

      const applications = db
        .prepare(
          `SELECT a.*, t.title AS track_title, t.division
           FROM internship_applications a
           JOIN internship_tracks t ON t.id = a.track_id
           WHERE a.user_id = ? OR (a.user_id IS NULL AND a.applicant_email = ?)
           ORDER BY a.id DESC`
        )
        .all(user.id, user.email)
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

      const tasks = db
        .prepare(
          `SELECT t.*, p.code AS project_code, p.title AS project_title, p.category AS project_category, p.workflow_stage
           FROM tasks t
           JOIN projects p ON p.id = t.project_id
           WHERE t.assignee_id = ?
           ORDER BY t.updated_at DESC`
        )
        .all(user.id)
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
      const task = db.prepare("SELECT * FROM tasks WHERE id = ? AND assignee_id = ?").get(taskId, user.id);
      if (!task) return json(res, 404, { error: "Assigned task not found." });

      const body = await readJsonBody(req);
      const deliverableUrl = String(body.deliverableUrl || "").trim();
      const deliverableNotes = String(body.deliverableNotes || "").trim();
      if (!isValidHttpUrl(deliverableUrl)) {
        return json(res, 400, { error: "Provide a valid http(s) deliverable URL." });
      }
      const now = new Date().toISOString();
      withTransaction(db, () => {
        db.prepare(
          `UPDATE tasks
           SET status = 'MENTOR_REVIEW', deliverable_url = ?, deliverable_notes = ?, updated_at = ?
           WHERE id = ?`
        ).run(deliverableUrl, deliverableNotes, now, taskId);

        db.prepare(
          `UPDATE projects
           SET workflow_stage = 'MENTOR_REVIEW'
           WHERE id = ? AND workflow_stage IN ('ASSIGNED', 'IN_PROGRESS', 'REVISIONS', 'DELIVERABLE_SUBMITTED')`
        ).run(task.project_id);
        recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: "DELIVERABLE_SUBMITTED",
          targetType: "task",
          targetId: taskId,
          details: { projectId: task.project_id }
        });
      });

      return json(res, 200, { ok: true, status: "MENTOR_REVIEW" });
    }

    // --- STUDIO PM & MENTOR HUB ---
    if (method === "GET" && pathname === "/api/pm/overview") {
      if (!requireRole(user, ["OWNER", "ADMIN", "PM", "MENTOR"], res)) return;
      const canReadEnquiries = hasPermission(user, "enquiries.read");
      const canReadAllProjects = hasPermission(user, "projects.read_all");
      const canScreenAcademy = hasPermission(user, "academy.evaluate") || hasPermission(user, "internships.screen");

      const enquiries = canReadEnquiries ? db.prepare("SELECT * FROM enquiries ORDER BY id DESC").all().map(formatEnquiry) : [];
      const projectsQuery = canReadAllProjects
        ? db.prepare(
            `SELECT p.*, m.name AS mentor_name
             FROM projects p
             LEFT JOIN users m ON m.id = p.mentor_id
             ORDER BY p.id DESC`
          ).all()
        : db.prepare(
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
        ? db.prepare(
            `SELECT t.*, p.code AS project_code, p.title AS project_title, p.category AS project_category, u.name AS assignee_name, u.role AS assignee_role
             FROM tasks t
             JOIN projects p ON p.id = t.project_id
             LEFT JOIN users u ON u.id = t.assignee_id
             ORDER BY t.id DESC`
          ).all()
        : db.prepare(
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
        ? db
            .prepare(
              `SELECT a.*, t.title AS track_title, t.division
               FROM internship_applications a
               JOIN internship_tracks t ON t.id = a.track_id
               ORDER BY a.id DESC`
            )
            .all()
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
        ? db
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
        ? db.prepare("SELECT id, name, email FROM users WHERE role = 'MENTOR' ORDER BY name ASC").all()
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
      const enq = db.prepare("SELECT id, ref_code FROM enquiries WHERE id = ?").get(id);
      if (!enq) return json(res, 404, { error: "Enquiry not found." });
      withTransaction(db, () => {
        db.prepare("UPDATE enquiries SET status = ?, quote_amount = ?, quote_notes = ? WHERE id = ?").run(
          status,
          quoteAmount,
          quoteNotes,
          id
        );
        recordAuditEvent(db, {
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
      const enq = db.prepare("SELECT * FROM enquiries WHERE id = ?").get(enquiryId);
      if (!enq) return json(res, 404, { error: "Enquiry not found." });
      if (mentorId) {
        const mentor = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'MENTOR'").get(mentorId);
        if (!mentor) return json(res, 400, { error: "Assigned mentorId must belong to a MENTOR user." });
      }

      const count = db.prepare("SELECT COUNT(*) AS count FROM projects").get().count + 101;
      const prefix = category === "PRACTICE" ? "PRC" : category === "PROFESSIONAL" ? "PRO" : "COM";
      const code = `LOS-${prefix}-${count}`;
      const title = String(body.title || `${enq.company || enq.full_name} — ${enq.project_type}`).trim();
      const now = new Date().toISOString();

      const insertProj = withTransaction(db, () => {
        const resProj = db
          .prepare(
            `INSERT INTO projects (code, enquiry_id, client_user_id, mentor_id, title, category, workflow_stage, brief, created_at)
             VALUES (?, ?, ?, ?, ?, ?, 'PROJECT_CREATED', ?, ?)`
          )
          .run(code, enq.id, enq.client_user_id, mentorId, title, category, enq.description, now);

        db.prepare("UPDATE enquiries SET status = 'CONVERTED' WHERE id = ?").run(enquiryId);
        recordAuditEvent(db, {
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
      const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(projectId);
      if (!project) return json(res, 404, { error: "Project not found." });

      const body = await readJsonBody(req);
      const title = String(body.title || "").trim();
      const requiredSkill = String(body.requiredSkill || "").trim();
      if (!title || !requiredSkill) {
        return json(res, 400, { error: "Task title and required skill are required." });
      }
      const now = new Date().toISOString();
      const resInsert = withTransaction(db, () => {
        const ins = db
          .prepare(
            `INSERT INTO tasks (project_id, title, required_skill, status, created_at, updated_at)
             VALUES (?, ?, ?, 'OPEN', ?, ?)`
          )
          .run(projectId, title, requiredSkill, now, now);

        db.prepare("UPDATE projects SET workflow_stage = 'TASK_BREAKDOWN' WHERE id = ? AND workflow_stage = 'PROJECT_CREATED'").run(projectId);
        return ins;
      });
      return json(res, 201, { id: Number(resInsert.lastInsertRowid), title, requiredSkill, status: "OPEN" });
    }

    if (method === "GET" && pathname === "/api/pm/candidates") {
      if (!requirePermission(user, "tasks.assign", res)) return;
      const skillQuery = (url.searchParams.get("skill") || "").trim().toLowerCase();
      const category = url.searchParams.get("category") || "SUPERVISED_CLIENT";

      const users = db
        .prepare("SELECT id, name, email, role, skills_json, availability_hours, portfolio_url FROM users WHERE role IN ('STUDENT','INTERN','PROFESSIONAL')")
        .all();

      const activeCounts = new Map();
      for (const row of db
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

      const candidates = users
        .filter((u) => (category === "PROFESSIONAL" ? u.role === "PROFESSIONAL" : true))
        .map((u) => {
          const skills = JSON.parse(u.skills_json || "[]");
          const skillMatch = skillQuery
            ? skills.some((s) => s.toLowerCase().includes(skillQuery))
            : true;
          const courseScore = maxAssessmentStmt.get(u.id).max_course_score;
          const screenScore = maxScreeningStmt.get(u.id).max_screen_score;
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
        })
        .sort((a, b) => b.matchRank - a.matchRank);

      return json(res, 200, { candidates });
    }

    const assignMatch = pathname.match(/^\/api\/pm\/tasks\/(\d+)\/assign$/);
    if (method === "PATCH" && assignMatch) {
      if (!requirePermission(user, "tasks.assign", res)) return;
      const taskId = Number(assignMatch[1]);
      const body = await readJsonBody(req);
      const assigneeId = Number(body.assigneeId);

      const task = db
        .prepare(
          `SELECT t.*, p.category AS project_category
           FROM tasks t
           JOIN projects p ON p.id = t.project_id
           WHERE t.id = ?`
        )
        .get(taskId);
      if (!task) return json(res, 404, { error: "Task not found." });

      const assignee = db.prepare("SELECT id, name, role FROM users WHERE id = ?").get(assigneeId);
      if (!assignee) return json(res, 404, { error: "Assignee user not found." });

      // Confidentiality guardrail: PROFESSIONAL projects cannot be assigned to STUDENT or INTERN.
      if (task.project_category === "PROFESSIONAL" && (assignee.role === "STUDENT" || assignee.role === "INTERN")) {
        return json(res, 403, {
          error: "Confidential PROFESSIONAL projects cannot be assigned to students or interns."
        });
      }

      const now = new Date().toISOString();
      withTransaction(db, () => {
        db.prepare("UPDATE tasks SET assignee_id = ?, status = 'ASSIGNED', updated_at = ? WHERE id = ?").run(
          assigneeId,
          now,
          taskId
        );
        db.prepare("UPDATE projects SET workflow_stage = 'ASSIGNED' WHERE id = ? AND workflow_stage IN ('PROJECT_CREATED','TASK_BREAKDOWN')").run(
          task.project_id
        );
        recordAuditEvent(db, {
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

      const task = db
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
      withTransaction(db, () => {
        db.prepare("UPDATE tasks SET status = ?, mentor_notes = ?, updated_at = ? WHERE id = ?").run(
          decision,
          mentorNotes,
          now,
          taskId
        );

        db.prepare("UPDATE projects SET workflow_stage = ? WHERE id = ?").run(decision, task.project_id);
        recordAuditEvent(db, {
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
      const project = db.prepare("SELECT id, workflow_stage FROM projects WHERE id = ?").get(projectId);
      if (!project) return json(res, 404, { error: "Project not found." });

      withTransaction(db, () => {
        db.prepare("UPDATE projects SET workflow_stage = ? WHERE id = ?").run(stage, projectId);
        recordAuditEvent(db, {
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
      const project = db.prepare("SELECT id FROM projects WHERE id = ?").get(projectId);
      if (!project) return json(res, 404, { error: "Project not found." });
      if (mentorId) {
        const mentor = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'MENTOR'").get(mentorId);
        if (!mentor) return json(res, 400, { error: "Target user must have role MENTOR." });
      }
      withTransaction(db, () => {
        db.prepare("UPDATE projects SET mentor_id = ? WHERE id = ?").run(mentorId, projectId);
        recordAuditEvent(db, {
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

      const enr = db.prepare("SELECT id FROM enrollments WHERE id = ?").get(enrollmentId);
      if (!enr) return json(res, 404, { error: "Enrollment not found." });
      withTransaction(db, () => {
        db.prepare(
          `UPDATE enrollments
           SET assessment_score = ?, skill_rating = ?, internship_eligible = ?, updated_at = ?
           WHERE id = ?`
        ).run(score, skillRating, internshipEligible, new Date().toISOString(), enrollmentId);
        recordAuditEvent(db, {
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
      const status = validStatuses.includes(body.status) ? body.status : "SCREENING";
      const screeningScore = body.screeningScore !== undefined ? Number(body.screeningScore) : null;
      const mentorNotes = String(body.mentorNotes || "").trim();

      const app = db.prepare("SELECT * FROM internship_applications WHERE id = ?").get(appId);
      if (!app) return json(res, 404, { error: "Application not found." });

      withTransaction(db, () => {
        db.prepare(
          "UPDATE internship_applications SET status = ?, screening_score = COALESCE(?, screening_score), mentor_notes = ? WHERE id = ?"
        ).run(status, screeningScore, mentorNotes, appId);

        if (status === "ONBOARDED" && app.user_id) {
          db.prepare("UPDATE users SET role = 'INTERN' WHERE id = ? AND role = 'STUDENT'").run(app.user_id);
        }
        recordAuditEvent(db, {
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
    if (method === "GET" && pathname === "/api/admin/users") {
      if (!requirePermission(user, "users.read", res)) return;
      const rows = db
        .prepare("SELECT id, name, email, role, skills_json, availability_hours, portfolio_url, created_at FROM users ORDER BY id ASC")
        .all();
      return json(res, 200, {
        roles: ROLES,
        users: rows.map((r) => ({ ...formatUserRow(r), createdAt: r.created_at }))
      });
    }

    if (method === "POST" && pathname === "/api/admin/users") {
      if (!requirePermission(user, "users.manage_staff", res)) return;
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
      if (db.prepare("SELECT id FROM users WHERE email = ?").get(email)) {
        return json(res, 409, { error: "An account with this email already exists." });
      }

      const now = new Date().toISOString();
      const newUser = withTransaction(db, () => {
        const resInsert = db
          .prepare(
            `INSERT INTO users (name, email, password_hash, role, skills_json, availability_hours, portfolio_url, created_at)
             VALUES (?, ?, ?, ?, ?, ?, '', ?)`
          )
          .run(name, email, hashPassword(password), targetRole, JSON.stringify(skills), targetRole === "CLIENT" ? 0 : 25, now);
        recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: "USER_CREATED_BY_STAFF",
          targetType: "user",
          targetId: resInsert.lastInsertRowid,
          details: { email, role: targetRole }
        });
        return db
          .prepare("SELECT id, name, email, role, skills_json, availability_hours, portfolio_url FROM users WHERE id = ?")
          .get(resInsert.lastInsertRowid);
      });
      return json(res, 201, { user: formatUserRow(newUser) });
    }

    const roleUpdateMatch = pathname.match(/^\/api\/admin\/users\/(\d+)\/role$/);
    if (method === "PATCH" && roleUpdateMatch) {
      if (!requirePermission(user, "users.manage_staff", res)) return;
      const targetId = Number(roleUpdateMatch[1]);
      const body = await readJsonBody(req);
      const nextRole = String(body.role || "").toUpperCase();
      const target = db.prepare("SELECT id, email, role FROM users WHERE id = ?").get(targetId);
      if (!target) return json(res, 404, { error: "User not found." });

      const check = canAssignRole(user.role, target.role, nextRole);
      if (!check.ok) {
        return json(res, 403, { error: check.reason });
      }

      withTransaction(db, () => {
        db.prepare("UPDATE users SET role = ? WHERE id = ?").run(nextRole, targetId);
        recordAuditEvent(db, {
          actorUserId: user.id,
          actorRole: user.role,
          action: "USER_ROLE_CHANGED",
          targetType: "user",
          targetId,
          details: { email: target.email, fromRole: target.role, toRole: nextRole }
        });
      });
      return json(res, 200, { ok: true, id: targetId, role: nextRole });
    }

    if (method === "GET" && pathname === "/api/admin/audit") {
      if (!requirePermission(user, "audit.read", res)) return;
      const events = db
        .prepare(
          `SELECT a.*, u.name AS actor_name, u.email AS actor_email
           FROM audit_events a
           LEFT JOIN users u ON u.id = a.actor_user_id
           ORDER BY a.id DESC
           LIMIT 100`
        )
        .all()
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
      if (!requirePermission(user, "analytics.operational", res)) return;
      const includeFinancial = hasPermission(user, "analytics.financial");
      const usersByRole = db.prepare("SELECT role, COUNT(*) AS count FROM users GROUP BY role").all();
      const projectsByCategory = db.prepare("SELECT category, COUNT(*) AS count FROM projects GROUP BY category").all();
      const tasksByStatus = db.prepare("SELECT status, COUNT(*) AS count FROM tasks GROUP BY status").all();
      const enquiriesByStatus = db.prepare("SELECT status, COUNT(*) AS count FROM enquiries GROUP BY status").all();

      const payload = {
        usersByRole,
        projectsByCategory,
        tasksByStatus,
        enquiriesByStatus
      };
      if (includeFinancial) {
        payload.quotedEnquiries = db
          .prepare("SELECT id, ref_code, company, quote_amount, status FROM enquiries WHERE quote_amount != '' ORDER BY id DESC")
          .all();
      }
      return json(res, 200, payload);
    }

    if (method === "GET" && pathname === "/api/admin/settings") {
      if (!requirePermission(user, "settings.read", res)) return;
      const rows = db.prepare("SELECT key, value, updated_at FROM platform_settings ORDER BY key ASC").all();
      return json(res, 200, { settings: rows });
    }

    if (method === "PATCH" && pathname === "/api/admin/settings") {
      if (!requirePermission(user, "settings.write", res)) return;
      const body = await readJsonBody(req);
      const key = String(body.key || "").trim();
      const value = String(body.value ?? "").trim();
      if (!key || key.length > 80 || value.length > 500) {
        return json(res, 400, { error: "Valid setting key and value are required." });
      }
      const now = new Date().toISOString();
      withTransaction(db, () => {
        db.prepare(
          `INSERT INTO platform_settings (key, value, updated_at)
           VALUES (?, ?, ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
        ).run(key, value, now);
        recordAuditEvent(db, {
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
    const status = err.message === "Invalid JSON body" ? 400 : 500;
    return json(res, status, { error: err.message || "Internal server error" });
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
