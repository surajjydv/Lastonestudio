import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { createAppServer } from "../backend/server.js";
import { getResendConfig, isResendConfigured, sendAuthEmail } from "../backend/src/mailer.js";
import { getSupabaseSslConfig } from "../backend/src/postgres.js";

process.env.APP_SECRET = "unit-test-app-secret-with-at-least-32-chars";
process.env.SEED_DEMO_DATA = "true";

test("Resend mailer sends email through its authenticated API and reports failures", async () => {
  const previousApiKey = process.env.RESEND_API_KEY;
  const previousFrom = process.env.RESEND_FROM;
  const previousFetch = globalThis.fetch;
  let request;

  process.env.RESEND_API_KEY = "re_test_key";
  process.env.RESEND_FROM = "Studio <hello@example.com>";
  globalThis.fetch = async (url, options) => {
    request = { url, ...options };
    return new Response(null, { status: 200 });
  };

  try {
    const lowercaseConfig = {
      Resend_api_key: "re_lowercase_test_key",
      resend_email_domain: "example.com"
    };
    assert.deepEqual(getResendConfig(lowercaseConfig), {
      apiKey: "re_lowercase_test_key",
      from: "LAST ONE STUDIO <hello@example.com>"
    });
    assert.equal(isResendConfigured(lowercaseConfig), true);

    await sendAuthEmail({
      to: "person@example.com",
      subject: "Verify your account",
      text: "Your code is 123456."
    });

    assert.equal(request.url, "https://api.resend.com/emails");
    assert.equal(request.method, "POST");
    assert.equal(request.headers.Authorization, "Bearer re_test_key");
    assert.deepEqual(JSON.parse(request.body), {
      from: "Studio <hello@example.com>",
      to: "person@example.com",
      subject: "Verify your account",
      text: "Your code is 123456."
    });

    globalThis.fetch = async () => new Response(null, {
      status: 401,
      statusText: "Unauthorized"
    });
    await assert.rejects(
      sendAuthEmail({ to: "person@example.com", subject: "Test", text: "Test" }),
      /Resend email request failed \(401 Unauthorized\)/
    );
  } finally {
    globalThis.fetch = previousFetch;
    if (previousApiKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = previousApiKey;
    if (previousFrom === undefined) delete process.env.RESEND_FROM;
    else process.env.RESEND_FROM = previousFrom;
  }
});

test("Supabase SSL mode requires encryption and supports verified TLS with a CA", () => {
  assert.deepEqual(getSupabaseSslConfig({ SUPABASE_SSL_MODE: "require" }), {
    rejectUnauthorized: false
  });
  assert.throws(
    () => getSupabaseSslConfig({ SUPABASE_SSL_MODE: "verify-full" }),
    /SUPABASE_CA_CERT/
  );
  assert.deepEqual(getSupabaseSslConfig({
    SUPABASE_SSL_MODE: "verify-full",
    SUPABASE_CA_CERT: "test CA certificate"
  }), {
    rejectUnauthorized: true,
    ca: "test CA certificate"
  });
});

async function startTestServer() {
  const mailbox = {};
  const mailer = async ({ to, text }) => {
    mailbox[to] = text.match(/\b\d{6}\b/)?.[0];
  };
  const { server, db } = await createAppServer({ dbPath: ":memory:", mailer });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return { server, db, baseUrl, mailbox };
}

async function req(baseUrl, path, { method = "GET", body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookie) headers.Cookie = cookie;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  const setCookie = res.headers.get("set-cookie");
  const nextCookie = setCookie ? setCookie.split(";")[0] : cookie;
  return { status: res.status, json, text, cookie: nextCookie, setCookie };
}

async function registerAndVerify(baseUrl, mailbox, body) {
  const registration = await req(baseUrl, "/api/auth/register", { method: "POST", body });
  assert.equal(registration.status, 202);
  return req(baseUrl, "/api/auth/verify-email", {
    method: "POST",
    body: { email: body.email, code: mailbox[body.email.toLowerCase()] }
  });
}

test("Static pages serve 200 and internal files are blocked", async (t) => {
  const { server, db, baseUrl } = await startTestServer();
  t.after(() => {
    server.close();
    db.close();
  });

  const publicFiles = [
    "/",
    "/index.html", "/login.html",
    "/academy.html",
    "/internships.html",
    "/client-portal.html",
    "/student-portal.html",
    "/studio-pm.html",
    "/start-project.html",
    "/about.html",
    "/portfolio.html",
    "/film-production.html",
    "/commercial-production.html",
    "/photography-videography.html",
    "/post-production.html",
    "/digital-creative.html",
    "/styles.css",
    "/css/styles.css",
    "/production-pages.css",
    "/css/production-pages.css",
    "/portal.css",
    "/css/portal.css",
    "/css/auth-page.css",
    "/marketplace.css",
    "/css/marketplace.css",
    "/script.js",
    "/js/script.js",
    "/portal-common.js",
    "/js/portal-common.js", "/js/login.js",
    "/marketplace.js",
    "/js/marketplace.js",
    "/service-catalog.js",
    "/js/service-catalog.js",
    "/academy.js",
    "/js/academy.js",
    "/internships.js",
    "/js/internships.js",
    "/client-portal.js",
    "/js/client-portal.js",
    "/student-portal.js",
    "/js/student-portal.js",
    "/studio-pm.js",
    "/js/studio-pm.js"
  ];

  for (const file of publicFiles) {
    const r = await req(baseUrl, file);
    assert.equal(r.status, 200, `Expected 200 for ${file}, got ${r.status}`);
  }

  const vercelConfig = JSON.parse(fs.readFileSync(path.join(process.cwd(), "vercel.json"), "utf8"));
  for (const route of ["/admin", "/admin/"]) {
    assert.ok(vercelConfig.rewrites.some((rewrite) =>
      rewrite.source === route && rewrite.destination === "/api/index.js?admin_page=1"
    ), `Expected a protected Vercel rewrite for ${route}`);
  }

  const loginPage = await req(baseUrl, "/login.html");
  assert.match(loginPage.text, /class="auth-only-page"/);
  assert.match(loginPage.text, /id="auth-forms-mount"/);
  assert.doesNotMatch(loginPage.text, /class="site-header"|class="site-footer"|class="portal-hero"/);

  for (const blocked of [
    "/backend/server.js",
    "/server.js",
    "/src/db.js",
    "/package.json",
    "/tests/verify_platform.mjs"
  ]) {
    const r = await req(baseUrl, blocked);
    assert.equal(r.status, 404, `Expected 404 for ${blocked}, got ${r.status}`);
  }
});

test("Catalog exposes 24 Academy courses and 12 Internship tracks", async (t) => {
  const { server, db, baseUrl } = await startTestServer();
  t.after(() => {
    server.close();
    db.close();
  });

  const coursesRes = await req(baseUrl, "/api/courses");
  assert.equal(coursesRes.status, 200);
  assert.equal(coursesRes.json.courses.length, 24);
  const freeCourses = coursesRes.json.courses.filter((c) => c.accessType === "FREE" && c.priceInr === 0);
  const paidCourses = coursesRes.json.courses.filter((c) => c.accessType === "PAID" && c.priceInr > 0);
  assert.ok(freeCourses.length >= 6, "Expected free courses open to every user");
  assert.ok(paidCourses.length >= 10, "Expected paid online courses with INR pricing");

  const clientAuth = await req(baseUrl, "/api/auth/demo", { method: "POST", body: { role: "CLIENT" } });
  const freeEnroll = await req(baseUrl, `/api/courses/${freeCourses[0].id}/enroll`, {
    method: "POST",
    cookie: clientAuth.cookie
  });
  assert.equal(freeEnroll.status, 201);

  const internRes = await req(baseUrl, "/api/internships");
  assert.equal(internRes.status, 200);
  assert.equal(internRes.json.tracks.length, 12);

  // Verify chapters (video + photo) and quiz (no answer leakage) on courses & internships
  const learner = await req(baseUrl, "/api/auth/demo", { method: "POST", body: { role: "STUDENT" } });
  const learnerCatalog = await req(baseUrl, "/api/courses", { cookie: learner.cookie });
  const sampleCourse = learnerCatalog.json.courses.find(c => c.accessType === "PAID" && c.enrolled);
  assert.ok(sampleCourse);
  for (const catalog of [coursesRes, await req(baseUrl, "/api/courses", { cookie: clientAuth.cookie })]) {
    for (const course of catalog.json.courses.filter(c => c.accessType === "PAID")) {
      for (const field of ["chapters", "quiz", "modules", "assignmentPrompt"]) assert.equal(field in course, false);
    }
  }
  const paidPath = `/api/courses/${sampleCourse.id}`;
  assert.equal((await req(baseUrl, paidPath + "/enroll", { method: "POST", cookie: clientAuth.cookie })).status, 403);
  assert.equal((await req(baseUrl, paidPath + "/enroll", { method: "POST", cookie: learner.cookie })).status, 200);
  assert.equal((await req(baseUrl, paidPath + "/quiz", { method: "POST" })).status, 401);
  assert.equal((await req(baseUrl, paidPath + "/quiz", { method: "POST", cookie: clientAuth.cookie })).status, 403);
  assert.ok(freeCourses[0].chapters.length);
  assert.ok(sampleCourse.chapters.length >= 4);
  assert.ok(sampleCourse.chapters[0].videoUrl.startsWith("http"));
  assert.ok(sampleCourse.chapters[0].referencePhotoUrl.startsWith("http"));
  assert.ok(sampleCourse.quiz.length >= 3);
  assert.equal("correctIndex" in sampleCourse.quiz[0], false);

  const sampleTrack = internRes.json.tracks[0];
  assert.ok(sampleTrack.chapters.length >= 4);
  assert.ok(sampleTrack.chapters[0].videoUrl.startsWith("http"));
  assert.ok(sampleTrack.chapters[0].referencePhotoUrl.startsWith("http"));
  assert.ok(sampleTrack.quiz.length >= 3);
  assert.equal("correctIndex" in sampleTrack.quiz[0], false);

  const courseQuiz = await req(baseUrl, `/api/courses/${sampleCourse.id}/quiz`, {
    method: "POST",
    cookie: learner.cookie,
    body: { answers: [0, 1, 1] }
  });
  assert.equal(courseQuiz.status, 200);
  assert.equal(courseQuiz.json.score, 100);
  assert.equal(courseQuiz.json.passed, true);

  const internQuiz = await req(baseUrl, `/api/internships/${sampleTrack.id}/quiz`, {
    method: "POST",
    cookie: clientAuth.cookie,
    body: { answers: [0, 1, 1] }
  });
  assert.equal(internQuiz.status, 200);
  assert.equal(internQuiz.json.score, 100);
  assert.equal(internQuiz.json.passed, true);
});

test("Curriculum admin drafts, publishes, validates, and keeps answers private", async (t) => {
  const { server, db, baseUrl } = await startTestServer();
  t.after(() => {
    server.close();
    db.close();
  });

  assert.equal((await req(baseUrl, "/api/admin/curriculum")).status, 401);
  assert.equal((await req(baseUrl, "/admin")).status, 401);
  assert.equal((await req(baseUrl, "/admin/")).status, 401);
  assert.equal((await req(baseUrl, "/studio-pm.html")).status, 200);
  const student = await req(baseUrl, "/api/auth/demo", { method: "POST", body: { role: "STUDENT" } });
  const admin = await req(baseUrl, "/api/auth/demo", { method: "POST", body: { role: "ADMIN" } });
  const mentor = await req(baseUrl, "/api/auth/demo", { method: "POST", body: { role: "MENTOR" } });
  assert.equal((await req(baseUrl, "/api/admin/curriculum", { cookie: student.cookie })).status, 403);
  assert.equal((await req(baseUrl, "/api/admin/curriculum", { cookie: mentor.cookie })).status, 403);
  assert.equal((await req(baseUrl, "/admin", { cookie: student.cookie })).status, 403);
  assert.equal((await req(baseUrl, "/admin/", { cookie: student.cookie })).status, 403);
  assert.equal((await req(baseUrl, "/admin", { cookie: mentor.cookie })).status, 403);
  const adminPage = await req(baseUrl, "/admin", { cookie: admin.cookie });
  assert.equal(adminPage.status, 200);
  assert.match(adminPage.text, /Admin Control Center/);
  assert.match(adminPage.text, /data-admin-route="true"/);
  assert.equal((await req(baseUrl, "/admin/", { cookie: admin.cookie })).status, 200);
  assert.equal((await req(baseUrl, "/admin", { method: "HEAD", cookie: admin.cookie })).status, 200);

  const adminCatalog = await req(baseUrl, "/api/admin/curriculum", { cookie: admin.cookie });
  assert.equal(adminCatalog.status, 200);
  assert.equal(adminCatalog.json.items.length, 36);

  const internship = adminCatalog.json.items.find(item => item.type === "INTERNSHIP");
  const originalTracks = await req(baseUrl, "/api/internships");
  const originalTrack = originalTracks.json.tracks.find(track => track.id === internship.id);
  const draft = JSON.parse(JSON.stringify(internship.curriculum));
  draft.chapters[0].title = "Draft-only chapter title";
  draft.quiz[0].question = "Draft-only quiz question";
  draft.quiz[0].correctIndex = (draft.quiz[0].correctIndex + 1) % draft.quiz[0].options.length;

  const rejectedStudentWrite = await req(baseUrl, `/api/admin/curriculum/INTERNSHIP/${internship.id}`, {
    method: "PUT",
    cookie: student.cookie,
    body: { action: "PUBLISH", curriculum: draft }
  });
  assert.equal(rejectedStudentWrite.status, 403);

  const unsafeDraft = JSON.parse(JSON.stringify(draft));
  unsafeDraft.chapters[0].videoUrl = "javascript:alert(1)";
  const invalidMedia = await req(baseUrl, `/api/admin/curriculum/INTERNSHIP/${internship.id}`, {
    method: "PUT",
    cookie: admin.cookie,
    body: { action: "DRAFT", curriculum: unsafeDraft }
  });
  assert.equal(invalidMedia.status, 400);

  const savedDraft = await req(baseUrl, `/api/admin/curriculum/INTERNSHIP/${internship.id}`, {
    method: "PUT",
    cookie: admin.cookie,
    body: { action: "DRAFT", curriculum: draft }
  });
  assert.equal(savedDraft.status, 200);
  assert.equal(savedDraft.json.status, "DRAFT");
  const stillDefault = await req(baseUrl, "/api/internships");
  assert.equal(stillDefault.json.tracks.find(track => track.id === internship.id).chapters[0].title, originalTrack.chapters[0].title);

  const published = await req(baseUrl, `/api/admin/curriculum/INTERNSHIP/${internship.id}`, {
    method: "PUT",
    cookie: admin.cookie,
    body: { action: "PUBLISH", curriculum: draft }
  });
  assert.equal(published.status, 200);
  assert.equal(published.json.status, "PUBLISHED");
  const liveTracks = await req(baseUrl, "/api/internships");
  const liveTrack = liveTracks.json.tracks.find(track => track.id === internship.id);
  assert.equal(liveTrack.chapters[0].title, "Draft-only chapter title");
  assert.equal(liveTrack.quiz[0].question, "Draft-only quiz question");
  assert.equal("correctIndex" in liveTrack.quiz[0], false);

  const publishedAdminCatalog = await req(baseUrl, "/api/admin/curriculum", { cookie: admin.cookie });
  const liveAdminItem = publishedAdminCatalog.json.items.find(item => item.type === "INTERNSHIP" && item.id === internship.id);
  const graded = await req(baseUrl, `/api/internships/${internship.id}/quiz`, {
    method: "POST",
    cookie: student.cookie,
    body: { answers: liveAdminItem.curriculum.quiz.map(question => question.correctIndex) }
  });
  assert.equal(graded.status, 200);
  assert.equal(graded.json.score, 100);

  const nextDraft = JSON.parse(JSON.stringify(draft));
  nextDraft.chapters[0].title = "Unpublished next version";
  assert.equal((await req(baseUrl, `/api/admin/curriculum/INTERNSHIP/${internship.id}`, {
    method: "PUT",
    cookie: admin.cookie,
    body: { action: "DRAFT", curriculum: nextDraft }
  })).status, 200);
  const afterNextDraft = await req(baseUrl, "/api/internships");
  assert.equal(afterNextDraft.json.tracks.find(track => track.id === internship.id).chapters[0].title, "Draft-only chapter title");
  const draftAdminItem = (await req(baseUrl, "/api/admin/curriculum", { cookie: admin.cookie }))
    .json.items.find(item => item.type === "INTERNSHIP" && item.id === internship.id);
  assert.equal(draftAdminItem.status, "DRAFT");
  assert.equal(draftAdminItem.hasPublished, true);
  assert.equal(draftAdminItem.curriculum.chapters[0].title, "Unpublished next version");
  assert.ok(db.prepare("SELECT COUNT(*) AS count FROM audit_events WHERE action IN ('CURRICULUM_DRAFT_SAVED','CURRICULUM_PUBLISHED')").get().count >= 3);

  const freeCourse = (await req(baseUrl, "/api/courses")).json.courses.find(item => item.accessType === "FREE");
  const course = publishedAdminCatalog.json.items.find(item => item.type === "COURSE" && item.id === freeCourse.id);
  const courseContent = JSON.parse(JSON.stringify(course.curriculum));
  courseContent.chapters[0].title = "Published course chapter";
  assert.equal((await req(baseUrl, `/api/admin/curriculum/COURSE/${course.id}`, {
    method: "PUT",
    cookie: admin.cookie,
    body: { action: "PUBLISH", curriculum: courseContent }
  })).status, 200);
  const courses = await req(baseUrl, "/api/courses");
  const liveCourse = courses.json.courses.find(item => item.id === course.id);
  assert.equal(liveCourse.chapters[0].title, "Published course chapter");
  assert.equal("correctIndex" in liveCourse.quiz[0], false);
  const courseGrade = await req(baseUrl, `/api/courses/${course.id}/quiz`, {
    method: "POST",
    cookie: student.cookie,
    body: { answers: courseContent.quiz.map(question => question.correctIndex) }
  });
  assert.equal(courseGrade.status, 200);
  assert.equal(courseGrade.json.score, 100);
});

test("Custom signup verification and password reset use one-time email codes", async (t) => {
  const { server, db, baseUrl, mailbox } = await startTestServer();
  t.after(() => {
    server.close();
    db.close();
  });

  const registration = await req(baseUrl, "/api/auth/register", {
    method: "POST",
    body: { name: "OTP User", email: "otp@example.com", password: "Password123", role: "STUDENT" }
  });
  assert.equal(registration.status, 202);
  assert.equal(registration.json.verificationRequired, true);

  const invalid = await req(baseUrl, "/api/auth/verify-email", {
    method: "POST",
    body: { email: "otp@example.com", code: "000000" }
  });
  assert.equal(invalid.status, 400);

  const verified = await req(baseUrl, "/api/auth/verify-email", {
    method: "POST",
    body: { email: "otp@example.com", code: mailbox["otp@example.com"] }
  });
  assert.equal(verified.status, 201);
  assert.ok(verified.cookie);
  const stored = db.prepare("SELECT token FROM sessions WHERE user_id = ?").get(verified.json.user.id);
  const sessionToken = decodeURIComponent(verified.cookie.split("=")[1]);
  assert.equal(stored.token, "sha256:" + crypto.createHash("sha256").update(sessionToken).digest("hex"));
  assert.equal((await req(baseUrl, "/api/auth/verify-email", {
    method: "POST", body: { email: "otp@example.com", code: mailbox["otp@example.com"] }
  })).status, 400);

  const resetRequest = await req(baseUrl, "/api/auth/password-reset/request", {
    method: "POST",
    body: { email: "otp@example.com" }
  });
  assert.equal(resetRequest.status, 200);
  const reset = await req(baseUrl, "/api/auth/password-reset/confirm", {
    method: "POST",
    body: {
      email: "otp@example.com",
      code: mailbox["otp@example.com"],
      password: "NewPassword456"
    }
  });
  assert.equal(reset.status, 200);
  assert.equal((await req(baseUrl, "/api/auth/me", { cookie: verified.cookie })).json.user, null);
  assert.equal((await req(baseUrl, "/api/auth/login", {
    method: "POST",
    body: { email: "otp@example.com", password: "Password123" }
  })).status, 401);
  assert.equal((await req(baseUrl, "/api/auth/login", {
    method: "POST",
    body: { email: "otp@example.com", password: "NewPassword456" }
  })).status, 200);
});

test("Google sign-in clearly reports when OAuth credentials are not configured", async (t) => {
  const googleEnv = {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    redirectUri: process.env.GOOGLE_REDIRECT_URI
  };
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_SECRET;
  delete process.env.GOOGLE_REDIRECT_URI;

  const { server, db, baseUrl } = await startTestServer();
  t.after(() => {
    server.close();
    db.close();
    if (googleEnv.clientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = googleEnv.clientId;
    if (googleEnv.clientSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
    else process.env.GOOGLE_CLIENT_SECRET = googleEnv.clientSecret;
    if (googleEnv.redirectUri === undefined) delete process.env.GOOGLE_REDIRECT_URI;
    else process.env.GOOGLE_REDIRECT_URI = googleEnv.redirectUri;
  });

  assert.equal((await req(baseUrl, "/api/auth/me")).json.googleEnabled, false);
  assert.equal((await req(baseUrl, "/api/auth/google/start")).status, 503);
});

test("Pathway A & Pathway B operate independently with role-gated evaluation", async (t) => {
  const { server, db, baseUrl, mailbox } = await startTestServer();
  t.after(() => {
    server.close();
    db.close();
  });

  // Pathway A: Register new student -> enroll -> progress -> PM evaluates
  const regStudent = await registerAndVerify(baseUrl, mailbox, {
      name: "Aarav Sharma",
      email: "aarav@example.com",
      password: "Password123",
      role: "STUDENT",
      skills: ["Video Editing", "DaVinci Resolve"]
  });
  assert.equal(regStudent.status, 201);
  const studentCookie = regStudent.cookie;

  const freeCourse = db.prepare("SELECT id FROM courses WHERE access_type = 'FREE' ORDER BY id LIMIT 1").get();
  const enroll = await req(baseUrl, `/api/courses/${freeCourse.id}/enroll`, { method: "POST", cookie: studentCookie });
  assert.equal(enroll.status, 201);

  const progress = await req(baseUrl, `/api/enrollments/${enroll.json.enrollmentId}/progress`, {
    method: "PATCH",
    cookie: studentCookie,
    body: {
      completedModules: [0, 1, 2],
      assignmentUrl: "https://vimeo.com/aarav-grade",
      assignmentNotes: "ACEScct grade pass complete"
    }
  });
  assert.equal(progress.status, 200);

  // Pathway B: Apply directly for internship WITHOUT enrolling in any course (fresh student)
  const regDirect = await registerAndVerify(baseUrl, mailbox, {
      name: "Zoya Khan",
      email: "zoya@example.com",
      password: "Password123",
      role: "STUDENT",
      skills: ["Photography"]
  });
  assert.equal(regDirect.status, 201);
  const directCookie = regDirect.cookie;

  const directApp = await req(baseUrl, "/api/internships/apply", {
    method: "POST",
    cookie: directCookie,
    body: {
      trackId: 6,
      applicantName: "Zoya Khan",
      applicantEmail: "zoya@example.com",
      portfolioUrl: "https://behance.net/zoyakhan-photo",
      assessmentResponse: "Two-light key and negative fill tabletop setup using diffuser scrim."
    }
  });
  assert.equal(directApp.status, 201);
  assert.equal(directApp.json.application.status, "SUBMITTED");
  assert.equal((await req(baseUrl, "/api/internships/applications")).status, 401);
  const ownApplications = await req(baseUrl, "/api/internships/applications", { cookie: directCookie });
  assert.equal(ownApplications.status, 200);
  assert.equal(ownApplications.json.applications[0].id, directApp.json.application.id);
  const otherApplications = await req(baseUrl, "/api/internships/applications", { cookie: studentCookie });
  assert.equal(otherApplications.json.applications.some(app => app.id === directApp.json.application.id), false);
  const mismatchedEmail = await req(baseUrl, "/api/internships/apply", {
    method: "POST", cookie: directCookie,
    body: { trackId: 6, applicantName: "Zoya", applicantEmail: "someone@example.com",
      portfolioUrl: "https://example.com/portfolio", assessmentResponse: "A detailed practical assessment response." }
  });
  assert.equal(mismatchedEmail.status, 400);

  // MENTOR evaluates Pathway A and screens/onboards Pathway B (PM cannot)
  const pmLogin = await req(baseUrl, "/api/auth/demo", { method: "POST", body: { role: "PM" } });
  const pmCookie = pmLogin.cookie;
  assert.equal((await req(baseUrl, `/api/pm/enrollments/${enroll.json.enrollmentId}/evaluate`, {
    method: "PATCH",
    cookie: pmCookie,
    body: { assessmentScore: 92, internshipEligible: true }
  })).status, 403);

  const mentorLogin = await req(baseUrl, "/api/auth/demo", { method: "POST", body: { role: "MENTOR" } });
  const mentorCookie = mentorLogin.cookie;
  const invalidScreen = await req(baseUrl, `/api/pm/internships/${directApp.json.application.id}/screen`, {
    method: "PATCH", cookie: mentorCookie, body: { status: "SELECTED", screeningScore: 101 }
  });
  assert.equal(invalidScreen.status, 400);

  const evalRes = await req(baseUrl, `/api/pm/enrollments/${enroll.json.enrollmentId}/evaluate`, {
    method: "PATCH",
    cookie: mentorCookie,
    body: { assessmentScore: 92, internshipEligible: true }
  });
  assert.equal(evalRes.status, 200);

  const screenRes = await req(baseUrl, `/api/pm/internships/${directApp.json.application.id}/screen`, {
    method: "PATCH",
    cookie: mentorCookie,
    body: { status: "ONBOARDED", screeningScore: 89, mentorNotes: "Clean lighting portfolio." }
  });
  assert.equal(screenRes.status, 200);

  // Verify Zoya's role upgraded to INTERN on onboarding
  const zoyaDash = await req(baseUrl, "/api/student/dashboard", { cookie: directCookie });
  assert.equal(zoyaDash.status, 200);
  assert.equal(zoyaDash.json.user.role, "INTERN");
  assert.equal(zoyaDash.json.enrollments.length, 0);
  assert.equal(zoyaDash.json.applications.length, 1);
  const screenedApplications = await req(baseUrl, "/api/internships/applications", { cookie: directCookie });
  assert.equal(screenedApplications.json.applications[0].status, "ONBOARDED");
  assert.equal(screenedApplications.json.applications[0].screeningScore, 89);
  assert.equal(screenedApplications.json.applications[0].mentorNotes, "Clean lighting portfolio.");
});

test("Full commercial workflow, confidentiality guard, revision loop & client isolation", async (t) => {
  const { server, db, baseUrl } = await startTestServer();
  t.after(() => {
    server.close();
    db.close();
  });

  // 1. Client logs in and submits enquiry
  const clientAuth = await req(baseUrl, "/api/auth/demo", { method: "POST", body: { role: "CLIENT" } });
  const clientCookie = clientAuth.cookie;

  const enqRes = await req(baseUrl, "/api/enquiries", {
    method: "POST",
    cookie: clientCookie,
    body: {
      fullName: "Aria Vance",
      email: "client@lastonestudio.demo",
      company: "Solstice Coffee Roasters",
      projectType: "Commercial Advertisement",
      services: ["Commercial & advertising production", "Editing & post production"],
      description: "30-second product launch film plus 4 social cutdowns.",
      budget: "$6,000",
      timeline: "1–3 months",
      references: ["https://example.com/ref-spot"]
    }
  });
  assert.equal(enqRes.status, 201);
  const enquiryId = enqRes.json.enquiry.id;

  // 2. PM quotes enquiry -> Client approves -> PM converts to SUPERVISED_CLIENT project
  const pmAuth = await req(baseUrl, "/api/auth/demo", { method: "POST", body: { role: "PM" } });
  const pmCookie = pmAuth.cookie;

  const quoteRes = await req(baseUrl, `/api/pm/enquiries/${enquiryId}/quote`, {
    method: "PATCH",
    cookie: pmCookie,
    body: { quoteAmount: "$6,000 fixed", quoteNotes: "1 shoot day + edit + 4 cutdowns" }
  });
  assert.equal(quoteRes.status, 200);

  const approveRes = await req(baseUrl, `/api/client/enquiries/${enquiryId}/approve`, {
    method: "POST",
    cookie: clientCookie
  });
  assert.equal(approveRes.status, 200);

  const convertRes = await req(baseUrl, `/api/pm/enquiries/${enquiryId}/convert`, {
    method: "POST",
    cookie: pmCookie,
    body: { category: "SUPERVISED_CLIENT", title: "Solstice Launch Film" }
  });
  assert.equal(convertRes.status, 201);
  const projectId = convertRes.json.project.id;

  // 3. Confidentiality Guardrail: Intern cannot be assigned to PROFESSIONAL project
  const overview = await req(baseUrl, "/api/pm/overview", { cookie: pmCookie });
  const proTask = overview.json.tasks.find((task) => task.projectCategory === "PROFESSIONAL");
  const internAuth = await req(baseUrl, "/api/auth/demo", { method: "POST", body: { role: "INTERN" } });
  const internId = internAuth.json.user.id;
  const internCookie = internAuth.cookie;

  const forbiddenAssign = await req(baseUrl, `/api/pm/tasks/${proTask.id}/assign`, {
    method: "PATCH",
    cookie: pmCookie,
    body: { assigneeId: internId }
  });
  assert.equal(forbiddenAssign.status, 403);

  // 4. PM breaks down task & assigns Intern on SUPERVISED_CLIENT project
  const taskRes = await req(baseUrl, `/api/pm/projects/${projectId}/tasks`, {
    method: "POST",
    cookie: pmCookie,
    body: { title: "Edit 4 Vertical Social Cutdowns", requiredSkill: "Video Editing" }
  });
  assert.equal(taskRes.status, 201);
  const taskId = taskRes.json.id;

  const candidatesRes = await req(baseUrl, "/api/pm/candidates?skill=Video%20Editing&category=SUPERVISED_CLIENT", {
    cookie: pmCookie
  });
  assert.equal(candidatesRes.status, 200);
  assert.ok(candidatesRes.json.candidates.length > 0);

  const assignRes = await req(baseUrl, `/api/pm/tasks/${taskId}/assign`, {
    method: "PATCH",
    cookie: pmCookie,
    body: { assigneeId: internId }
  });
  assert.equal(assignRes.status, 200);

  // 5. Intern submits -> Mentor requests revisions -> Intern resubmits -> Mentor QA approves
  const submit1 = await req(baseUrl, `/api/student/tasks/${taskId}/submit`, {
    method: "POST",
    cookie: internCookie,
    body: { deliverableUrl: "https://cdn.lastonestudio.demo/cut-v1.mp4", deliverableNotes: "First cut" }
  });
  assert.equal(submit1.status, 200);

  const revRes = await req(baseUrl, `/api/pm/tasks/${taskId}/review`, {
    method: "PATCH",
    cookie: pmCookie,
    body: { decision: "REVISIONS", mentorNotes: "Tighten opening hook by 1.5s." }
  });
  assert.equal(revRes.status, 200);

  const submit2 = await req(baseUrl, `/api/student/tasks/${taskId}/submit`, {
    method: "POST",
    cookie: internCookie,
    body: { deliverableUrl: "https://cdn.lastonestudio.demo/cut-v2.mp4", deliverableNotes: "Tightened hook" }
  });
  assert.equal(submit2.status, 200);

  const qaRes = await req(baseUrl, `/api/pm/tasks/${taskId}/review`, {
    method: "PATCH",
    cookie: pmCookie,
    body: { decision: "QA_APPROVED", mentorNotes: "Ready for client." }
  });
  assert.equal(qaRes.status, 200);

  // 6. Client delivers & closes, verifying client isolation (no intern/mentor data leaked)
  const deliverRes = await req(baseUrl, `/api/pm/projects/${projectId}/stage`, {
    method: "PATCH",
    cookie: pmCookie,
    body: { workflowStage: "CLIENT_DELIVERED" }
  });
  assert.equal(deliverRes.status, 200);

  const clientProjRes = await req(baseUrl, "/api/client/projects", { cookie: clientCookie });
  assert.equal(clientProjRes.status, 200);
  const clientProj = clientProjRes.json.projects.find((p) => p.id === projectId);
  assert.ok(clientProj);
  assert.equal(clientProj.approvedDeliverables.length, 1);
  assert.equal(clientProj.approvedDeliverables[0].deliverableUrl, "https://cdn.lastonestudio.demo/cut-v2.mp4");
  assert.equal("mentorNotes" in clientProj.approvedDeliverables[0], false);
  assert.equal("assigneeId" in clientProj.approvedDeliverables[0], false);

  const feedbackRes = await req(baseUrl, `/api/client/projects/${projectId}/feedback`, {
    method: "POST",
    cookie: clientCookie,
    body: { feedback: "Loved the final pacing!", closeProject: true }
  });
  assert.equal(feedbackRes.status, 200);
  assert.equal(feedbackRes.json.workflowStage, "CLOSED");
});

test("All local HTML href and src targets exist on disk", () => {
  const frontendDir = path.join(process.cwd(), "frontend");
  const htmlFiles = fs.readdirSync(frontendDir).filter((f) => f.endsWith(".html"));
  const missing = [];
  for (const file of htmlFiles) {
    const content = fs.readFileSync(path.join(frontendDir, file), "utf8");
    for (const match of content.matchAll(/(?:href|src)="([^"#?]+)"/g)) {
      const target = match[1];
      if (!target.startsWith("http") && !target.startsWith("mailto:") && !fs.existsSync(path.join(frontendDir, target))) {
        missing.push(`${file} -> ${target}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});

test("Security: case-insensitive path blocking, malformed URI, CSRF, and logout invalidation", async (t) => {
  const { server, db, baseUrl } = await startTestServer();
  t.after(() => {
    server.close();
    db.close();
  });

  // Case-insensitive & dotfile blocking
  for (const p of ["/MEMORY.MD", "/SRC/db.js", "/Server.js", "/.env", "/.git/config"]) {
    const r = await req(baseUrl, p);
    assert.equal(r.status, 404, `Expected 404 for ${p}, got ${r.status}`);
  }

  // Malformed URI returns 400 cleanly
  const badUri = await fetch(`${baseUrl}/%E0%A4%A`);
  assert.equal(badUri.status, 400);

  // Cross-origin CSRF rejection
  const csrfRes = await fetch(`${baseUrl}/api/auth/demo`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://evil.example" },
    body: JSON.stringify({ role: "PM" })
  });
  assert.equal(csrfRes.status, 403);

  // Logout invalidates session token
  const login = await req(baseUrl, "/api/auth/demo", { method: "POST", body: { role: "CLIENT" } });
  assert.equal(login.status, 200);
  const oldCookie = login.cookie;

  const logout = await req(baseUrl, "/api/auth/logout", { method: "POST", cookie: oldCookie });
  assert.equal(logout.status, 200);

  const reuseAfterLogout = await req(baseUrl, "/api/client/projects", { cookie: oldCookie });
  assert.equal(reuseAfterLogout.status, 401);
});

test("Security: authorization boundaries and cross-user isolation", async (t) => {
  const { server, db, baseUrl, mailbox } = await startTestServer();
  t.after(() => {
    server.close();
    db.close();
  });

  // Unauthenticated access blocked
  for (const p of ["/api/client/projects", "/api/student/dashboard", "/api/pm/overview"]) {
    const r = await req(baseUrl, p);
    assert.equal(r.status, 401, `Expected 401 for ${p}`);
  }

  // Role isolation
  const clientAuth = await req(baseUrl, "/api/auth/demo", { method: "POST", body: { role: "CLIENT" } });
  const studentAuth = await req(baseUrl, "/api/auth/demo", { method: "POST", body: { role: "STUDENT" } });
  const internAuth = await req(baseUrl, "/api/auth/demo", { method: "POST", body: { role: "INTERN" } });

  assert.equal((await req(baseUrl, "/api/pm/overview", { cookie: clientAuth.cookie })).status, 403);
  assert.equal((await req(baseUrl, "/api/student/dashboard", { cookie: clientAuth.cookie })).status, 403);
  assert.equal((await req(baseUrl, "/api/pm/overview", { cookie: studentAuth.cookie })).status, 403);
  assert.equal((await req(baseUrl, "/api/client/projects", { cookie: studentAuth.cookie })).status, 403);

  // Cross-student isolation: student cannot modify another user's enrollment or task
  const otherStudent = await registerAndVerify(baseUrl, mailbox, {
    name: "Other Student", email: "other-student@example.com", password: "Password123", role: "STUDENT"
  });
  assert.equal(otherStudent.status, 201);

  const studentDash = await req(baseUrl, "/api/student/dashboard", { cookie: studentAuth.cookie });
  const studentEnrId = studentDash.json.enrollments[0].id;
  const internDash = await req(baseUrl, "/api/student/dashboard", { cookie: internAuth.cookie });
  const internTaskId = internDash.json.tasks[0].id;

  const crossEnr = await req(baseUrl, `/api/enrollments/${studentEnrId}/progress`, {
    method: "PATCH",
    cookie: otherStudent.cookie,
    body: { completedModules: [0] }
  });
  assert.equal(crossEnr.status, 404);

  const crossTask = await req(baseUrl, `/api/student/tasks/${internTaskId}/submit`, {
    method: "POST",
    cookie: otherStudent.cookie,
    body: { deliverableUrl: "https://example.com/hijack.mp4" }
  });
  assert.equal(crossTask.status, 404);

  // Cross-client isolation
  const otherClient = await registerAndVerify(baseUrl, mailbox, {
    name: "Other Client", email: "other-client@example.com", password: "Password123", role: "CLIENT"
  });
  assert.equal(otherClient.status, 201);
  const clientProjects = await req(baseUrl, "/api/client/projects", { cookie: clientAuth.cookie });
  const victimProjectId = clientProjects.json.projects[0].id;

  const crossFeedback = await req(baseUrl, `/api/client/projects/${victimProjectId}/feedback`, {
    method: "POST",
    cookie: otherClient.cookie,
    body: { feedback: "Unauthorized feedback" }
  });
  assert.equal(crossFeedback.status, 404);
});

test("Production mode disables demo auth, skips demo seed, and sets Secure cookie", async (t) => {
  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  const { server, db, baseUrl, mailbox } = await startTestServer();
  t.after(() => {
    process.env.NODE_ENV = prevEnv;
    server.close();
    db.close();
  });

  // Catalogs are seeded, but demo users are NOT seeded
  const userCount = db.prepare("SELECT COUNT(*) AS count FROM users").get().count;
  assert.equal(userCount, 0);
  const courseCount = db.prepare("SELECT COUNT(*) AS count FROM courses").get().count;
  assert.equal(courseCount, 24);

  // Demo auth endpoint returns 403
  const demoRes = await req(baseUrl, "/api/auth/demo", { method: "POST", body: { role: "PM" } });
  assert.equal(demoRes.status, 403);

  // Registration sets Secure cookie in production
  const reg = await req(baseUrl, "/api/auth/register", {
    method: "POST",
    body: { name: "Prod User", email: "prod@example.com", password: "Password123", role: "CLIENT" }
  });
  assert.equal(reg.status, 202);
  const verified = await req(baseUrl, "/api/auth/verify-email", {
    method: "POST",
    body: { email: "prod@example.com", code: mailbox["prod@example.com"] }
  });
  assert.equal(verified.status, 201);
  const setCookie = verified.setCookie || "";
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Lax/i);
  assert.match(setCookie, /Secure/i);
});

test("RBAC: OWNER bootstrap, ADMIN boundaries, PM vs MENTOR separation, escalation guard & audit log", async (t) => {
  process.env.OWNER_BOOTSTRAP_EMAIL = "founder@lastonestudio.test";
  process.env.OWNER_BOOTSTRAP_PASSWORD = "FounderSecurePass!2026";
  process.env.OWNER_BOOTSTRAP_NAME = "Studio Founder";

  const { server, db, baseUrl, mailbox } = await startTestServer();
  t.after(() => {
    delete process.env.OWNER_BOOTSTRAP_EMAIL;
    delete process.env.OWNER_BOOTSTRAP_PASSWORD;
    delete process.env.OWNER_BOOTSTRAP_NAME;
    server.close();
    db.close();
  });

  // 1. Owner logs in via standard /api/auth/login (no demo endpoint for OWNER)
  const ownerDemo = await req(baseUrl, "/api/auth/demo", { method: "POST", body: { role: "OWNER" } });
  assert.equal(ownerDemo.status, 400);

  const ownerLogin = await req(baseUrl, "/api/auth/login", {
    method: "POST",
    body: { email: "founder@lastonestudio.test", password: "FounderSecurePass!2026" }
  });
  assert.equal(ownerLogin.status, 200);
  assert.equal(ownerLogin.json.user.role, "OWNER");
  const ownerCookie = ownerLogin.cookie;
  const ownerId = ownerLogin.json.user.id;

  // 2. OWNER creates an ADMIN and updates platform settings
  const createAdmin = await req(baseUrl, "/api/admin/users", {
    method: "POST",
    cookie: ownerCookie,
    body: { name: "Ops Admin", email: "ops-admin@lastonestudio.test", password: "AdminPass!2026", role: "ADMIN" }
  });
  assert.equal(createAdmin.status, 201);
  const opsAdminId = createAdmin.json.user.id;

  const setSetting = await req(baseUrl, "/api/admin/settings", {
    method: "PATCH",
    cookie: ownerCookie,
    body: { key: "academy_enrollments", value: "OPEN" }
  });
  assert.equal(setSetting.status, 200);

  const ownerAnalytics = await req(baseUrl, "/api/admin/analytics", { cookie: ownerCookie });
  assert.equal(ownerAnalytics.status, 200);
  assert.ok(Array.isArray(ownerAnalytics.json.quotedEnquiries));

  // 3. ADMIN boundaries: cannot touch OWNER, cannot create ADMIN, cannot write settings, no financial quotes
  const adminLogin = await req(baseUrl, "/api/auth/login", {
    method: "POST",
    body: { email: "ops-admin@lastonestudio.test", password: "AdminPass!2026" }
  });
  assert.equal(adminLogin.status, 200);
  const adminCookie = adminLogin.cookie;

  assert.equal((await req(baseUrl, `/api/admin/users/${ownerId}/role`, {
    method: "PATCH",
    cookie: adminCookie,
    body: { role: "CLIENT" }
  })).status, 403);

  assert.equal((await req(baseUrl, "/api/admin/users", {
    method: "POST",
    cookie: adminCookie,
    body: { name: "Rogue Admin", email: "rogue@lastonestudio.test", password: "RoguePass!2026", role: "ADMIN" }
  })).status, 403);

  assert.equal((await req(baseUrl, `/api/admin/users/${opsAdminId}/role`, {
    method: "PATCH",
    cookie: adminCookie,
    body: { role: "OWNER" }
  })).status, 403);

  assert.equal((await req(baseUrl, "/api/admin/settings", {
    method: "PATCH",
    cookie: adminCookie,
    body: { key: "academy_enrollments", value: "CLOSED" }
  })).status, 403);

  const adminAnalytics = await req(baseUrl, "/api/admin/analytics", { cookie: adminCookie });
  assert.equal(adminAnalytics.status, 200);
  assert.equal(adminAnalytics.json.quotedEnquiries, undefined);

  // ADMIN can create a PM and change a STUDENT to PROFESSIONAL
  const createPm = await req(baseUrl, "/api/admin/users", {
    method: "POST",
    cookie: adminCookie,
    body: { name: "Line PM", email: "linepm@lastonestudio.test", password: "LinePmPass!2026", role: "PM" }
  });
  assert.equal(createPm.status, 201);

  // 4. PM vs MENTOR separation
  const pmAuth = await req(baseUrl, "/api/auth/demo", { method: "POST", body: { role: "PM" } });
  const mentorAuth = await req(baseUrl, "/api/auth/demo", { method: "POST", body: { role: "MENTOR" } });
  const pmCookie = pmAuth.cookie;
  const mentorCookie = mentorAuth.cookie;

  // PM cannot access admin users or audit log
  assert.equal((await req(baseUrl, "/api/admin/users", { cookie: pmCookie })).status, 403);
  assert.equal((await req(baseUrl, "/api/admin/audit", { cookie: pmCookie })).status, 403);

  // MENTOR sees no enquiries and cannot quote/create tasks or review unassigned project tasks
  const mentorOverview = await req(baseUrl, "/api/pm/overview", { cookie: mentorCookie });
  assert.equal(mentorOverview.status, 200);
  assert.equal(mentorOverview.json.enquiries.length, 0);

  assert.equal((await req(baseUrl, "/api/pm/enquiries/1/quote", {
    method: "PATCH",
    cookie: mentorCookie,
    body: { quoteAmount: "$999" }
  })).status, 403);

  // Unassigned PROFESSIONAL project task cannot be reviewed by MENTOR
  const pmOverview = await req(baseUrl, "/api/pm/overview", { cookie: pmCookie });
  const unassignedProTask = pmOverview.json.tasks.find((task) => task.projectCategory === "PROFESSIONAL");
  assert.equal((await req(baseUrl, `/api/pm/tasks/${unassignedProTask.id}/review`, {
    method: "PATCH",
    cookie: mentorCookie,
    body: { decision: "QA_APPROVED" }
  })).status, 403);

  // 5. Role escalation via public registration is blocked
  const escReg = await registerAndVerify(baseUrl, mailbox, {
    name: "Escalator", email: "escalator@example.com", password: "Password123", role: "OWNER"
  });
  assert.equal(escReg.status, 201);
  assert.equal(escReg.json.user.role, "STUDENT");

  // Client & Student cannot read audit_events
  const clientAuth = await req(baseUrl, "/api/auth/demo", { method: "POST", body: { role: "CLIENT" } });
  assert.equal((await req(baseUrl, "/api/admin/audit", { cookie: clientAuth.cookie })).status, 403);
  assert.equal((await req(baseUrl, "/api/admin/audit", { cookie: escReg.cookie })).status, 403);

  // 6. Audit events recorded for bootstrap, user creation, settings
  const auditRes = await req(baseUrl, "/api/admin/audit", { cookie: ownerCookie });
  assert.equal(auditRes.status, 200);
  const actions = new Set(auditRes.json.events.map((e) => e.action));
  assert.ok(actions.has("OWNER_BOOTSTRAP"));
  assert.ok(actions.has("USER_CREATED_BY_STAFF"));
  assert.ok(actions.has("SETTINGS_UPDATED"));
});

test("Client Service Marketplace: /api/services catalog, INR pricing, and selectedPackage booking", async (t) => {
  const { server, db, baseUrl } = await startTestServer();
  t.after(() => {
    server.close();
    db.close();
  });

  const svcRes = await req(baseUrl, "/api/services");
  assert.equal(svcRes.status, 200);
  assert.equal(svcRes.json.categories.length, 7);
  assert.ok(svcRes.json.services.length >= 12);
  assert.ok(svcRes.json.packageBuilderItems.length >= 8);

  const indexRes = await req(baseUrl, "/index.html");
  assert.equal(indexRes.status, 200);
  assert.match(indexRes.text, /Your Vision\./);
  assert.match(indexRes.text, /id="what-do-you-need"/);
  assert.match(indexRes.text, /id="need-today-grid"/);
  assert.match(indexRes.text, /id="academy-pathway"/);
  assert.match(indexRes.text, /id="services-marketplace"/);
  assert.match(indexRes.text, /id="pricing-packages"/);
  assert.match(indexRes.text, /id="package-builder"/);
  assert.match(indexRes.text, /id="faq"/);
  assert.match(indexRes.text, /academy\.html/);
  assert.match(indexRes.text, /internships\.html/);

  const clientAuth = await req(baseUrl, "/api/auth/demo", { method: "POST", body: { role: "CLIENT" } });
  const enqRes = await req(baseUrl, "/api/enquiries", {
    method: "POST",
    cookie: clientAuth.cookie,
    body: {
      fullName: "Aria Vance",
      email: "client@lastonestudio.demo",
      company: "Solstice Coffee Roasters",
      projectType: "Other / Custom Project",
      services: ["Video editing and post production", "Meta Ads"],
      selectedPackage: "Custom Package: 10x Instagram Reels Editing (₹9,990) + 1x Meta / Google Ads Management (Monthly) (₹4,999)",
      description: "10 vertical reels plus monthly Meta Ads management.",
      budget: "Indicative estimate: ₹14,989 (excluding ad spend & shoot extras)",
      timeline: "Within 1 month"
    }
  });
  assert.equal(enqRes.status, 201);

  const listRes = await req(baseUrl, "/api/client/enquiries", { cookie: clientAuth.cookie });
  assert.equal(listRes.status, 200);
  const booked = listRes.json.enquiries.find((e) => e.id === enqRes.json.enquiry.id);
  assert.ok(booked);
  assert.match(booked.selectedPackage, /Custom Package/);
});
