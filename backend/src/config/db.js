import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { demoEnabled, hashPassword } from "../middleware/auth.js";
import { createPostgresDatabase } from "./postgres.js";

export const WORKFLOW_STAGES = [
  "ENQUIRY",
  "EVALUATION",
  "QUOTED",
  "QUOTATION_APPROVED",
  "PROJECT_CREATED",
  "TASK_BREAKDOWN",
  "ASSIGNED",
  "IN_PROGRESS",
  "DELIVERABLE_SUBMITTED",
  "MENTOR_REVIEW",
  "REVISIONS",
  "QA_APPROVED",
  "CLIENT_DELIVERED",
  "CLIENT_FEEDBACK",
  "CLOSED"
];

export const PROJECT_CATEGORIES = ["PRACTICE", "SUPERVISED_CLIENT", "PROFESSIONAL"];

const COURSE_CATALOG = [
  { slug: "professional-video-editing", title: "Professional Video Editing", category: "Post-Production", format: "Hybrid Practical", weeks: 8, accessType: "PAID", priceInr: 4999, modules: ["Assembly & Story Structure", "Rhythm, Pacing & Sound Cuts", "Multi-Cam & Commercial Workflows", "Client Feedback & Mastering"], assignment: "Cut a 60-second narrative brand teaser from raw rushes with clean L/J cuts." },
  { slug: "adobe-premiere-pro", title: "Adobe Premiere Pro", category: "Post-Production", format: "Online Recorded", weeks: 6, accessType: "PAID", priceInr: 2999, modules: ["Timeline Architecture & Proxies", "Essential Graphics & Captions", "Lumetri Color & Audio Mixing", "Export Specs for Broadcast & Social"], assignment: "Deliver a 90-second YouTube documentary segment with dynamic lower-thirds." },
  { slug: "davinci-resolve", title: "DaVinci Resolve", category: "Post-Production", format: "Online Live Cohort", weeks: 6, accessType: "PAID", priceInr: 5999, modules: ["Color Management & ACES", "Node Trees & Primary Balance", "Power Windows & Shot Matching", "Fairlight Finishing & Delivery"], assignment: "Grade a 10-shot short film sequence for consistent skin tones and mood." },
  { slug: "after-effects-motion-graphics", title: "After Effects & Motion Graphics", category: "Post-Production", format: "Hybrid Practical", weeks: 8, accessType: "PAID", priceInr: 6999, modules: ["Keyframes & Graph Editor", "Kinetic Typography & Brand Systems", "2.5D Camera & Compositing", "Broadcast Ad Packaging"], assignment: "Create a 15-second animated product launch opener with custom easing." },
  { slug: "content-creation", title: "Content Creation", category: "Creative", format: "Online Free", weeks: 6, accessType: "FREE", priceInr: 0, modules: ["Audience Hooks & Format Design", "Scripting Short & Long Formats", "Solo Shoot Lighting & Audio", "Publishing Systems & Analytics"], assignment: "Script, shoot, and edit 3 cohesive vertical reels around one brand story." },
  { slug: "cinematography", title: "Cinematography", category: "Film", format: "Hybrid Practical", weeks: 10, accessType: "PAID", priceInr: 7999, modules: ["Exposure, Lenses & Sensor Formats", "Natural & Studio Lighting Ratios", "Camera Movement & Blocking", "Visual Language & Lookbooks"], assignment: "Shoot a 60-second single-location scene demonstrating two contrasting lighting setups." },
  { slug: "photography", title: "Photography Foundations", category: "Image", format: "Online Free", weeks: 6, accessType: "FREE", priceInr: 0, modules: ["Manual Control & Optics", "Portrait & Fashion Lighting", "Product & Commercial Styling", "Lightroom Tethering & Retouching"], assignment: "Submit a 6-frame cohesive editorial or product series with lighting notes." },
  { slug: "videography", title: "Videography", category: "Image", format: "Online", weeks: 6, accessType: "PAID", priceInr: 3499, modules: ["Run-and-Gun Event Coverage", "Gimbal, Handheld & Framing", "Wireless Audio Capture", "Fast Turnaround Event Edits"], assignment: "Capture and cut a 45-second event recap with live ambient sound." },
  { slug: "filmmaking", title: "Filmmaking", category: "Film", format: "Online Live Cohort", weeks: 12, accessType: "PAID", priceInr: 9999, modules: ["Concept to Screenplay", "Pre-Production & Casting", "Directing Actors & Crew", "Post Supervision & Festival Delivery"], assignment: "Write a 3-page short script with shot list, moodboard, and production schedule." },
  { slug: "digital-marketing", title: "Digital Marketing Fundamentals", category: "Marketing", format: "Online Free", weeks: 8, accessType: "FREE", priceInr: 0, modules: ["Full-Funnel Campaign Strategy", "Landing Pages & Conversion Copy", "Paid & Organic Channel Mix", "Attribution & Reporting"], assignment: "Build a 30-day multi-channel launch plan with KPIs for a D2C product." },
  { slug: "social-media-management", title: "Social Media Management", category: "Marketing", format: "Online Recorded", weeks: 6, accessType: "PAID", priceInr: 2999, modules: ["Editorial Calendars & Pillars", "Instagram & LinkedIn Growth", "Community & Creator Workflows", "Monthly Client Reporting"], assignment: "Draft a 4-week content calendar with 8 scripts and visual briefs." },
  { slug: "meta-ads", title: "Meta Ads", category: "Performance", format: "Online Live Cohort", weeks: 5, accessType: "PAID", priceInr: 3999, modules: ["Campaign Structure & Pixel Setup", "Creative Testing Frameworks", "Audience Signals & Retargeting", "ROAS Optimization & Scaling"], assignment: "Design a 3-tier Meta Ads campaign structure with 4 ad creative angles." },
  { slug: "google-ads", title: "Google Ads", category: "Performance", format: "Online", weeks: 5, accessType: "PAID", priceInr: 3999, modules: ["Search Intent & Keyword Architecture", "YouTube Video Ad Funnels", "Performance Max & Bidding", "Conversion Tracking & Audits"], assignment: "Build a Search + YouTube campaign blueprint with negative keyword guardrails." },
  { slug: "graphic-design", title: "Graphic Design", category: "Design", format: "Hybrid Practical", weeks: 8, accessType: "PAID", priceInr: 3999, modules: ["Typography & Grid Systems", "Brand Identity & Logos", "Campaign Key Visuals & Thumbnails", "Print & Digital Handoff"], assignment: "Design a brand mini-kit with 3 YouTube thumbnails and 2 social carousels." },
  { slug: "advertisement-production", title: "Advertisement Production", category: "Commercial", format: "Online Live Cohort", weeks: 8, accessType: "PAID", priceInr: 6999, modules: ["Creative Briefs & Treatments", "Commercial Storyboarding", "Agency-Client Shoot Execution", "15s/30s/60s Cutdowns"], assignment: "Produce a complete director's treatment and storyboard for a 30-second product spot." },
  { slug: "personal-branding", title: "Personal Branding", category: "Creative", format: "Online Free", weeks: 4, accessType: "FREE", priceInr: 0, modules: ["Positioning & Voice", "Visual Signature & Formats", "Founder Video Authority", "Distribution & Monetization"], assignment: "Define a creator positioning doc and record a 60-second flagship intro video." },
  { slug: "youtube-content-production", title: "YouTube Content Production", category: "Creative", format: "Online Hybrid", weeks: 6, accessType: "PAID", priceInr: 3499, modules: ["Packaging: Titles & Thumbnails", "Retention Pacing & Storytelling", "Studio Setups & Sound", "Channel Analytics & Workflows"], assignment: "Package 3 video concepts with A/B thumbnails and a 5-minute retention outline." },
  { slug: "sound-design-audio-engineering", title: "Sound Design & Audio Engineering", category: "Post-Production", format: "Hybrid Practical", weeks: 6, accessType: "PAID", priceInr: 4499, modules: ["Dialogue Cleanup & EQ", "Foley, Ambience & SFX Layering", "Dynamic Mixing & Sidechaining", "Broadcast & Streaming Loudness (-14/-23 LUFS)"], assignment: "Design a full soundscape and stem mix for a 45-second silent commercial clip." },
  { slug: "vfx-compositing", title: "VFX & Compositing", category: "Post-Production", format: "Online Live Cohort", weeks: 8, accessType: "PAID", priceInr: 7499, modules: ["Rotoscoping & Keying", "Planar & 3D Camera Tracking", "Screen Replacements & Clean Plates", "Color Matching & Grain Integration"], assignment: "Complete a tracked screen-replacement and wire-removal shot with matching lens grain." },
  { slug: "screenwriting-storytelling", title: "Screenwriting & Storytelling", category: "Film", format: "Online Free", weeks: 6, accessType: "FREE", priceInr: 0, modules: ["Premise, Loglines & Character Arcs", "Scene Structure & Subtext", "Visual Writing for Commercials & Shorts", "Table Reads & Script Revisions"], assignment: "Write a formatted 5-page short film or brand narrative screenplay." },
  { slug: "reels-short-form-editing", title: "Reels & Short-Form Editing", category: "Post-Production", format: "Online Free", weeks: 4, accessType: "FREE", priceInr: 0, modules: ["3-Second Hook Engineering", "Beat-Synced Cuts & Speed Ramps", "Kinetic Captions & Sound Risers", "Batch Workflows for Creators"], assignment: "Edit 3 vertical 30-second reels with distinct hook styles and custom SFX." },
  { slug: "commercial-product-photography", title: "Commercial Product Photography", category: "Image", format: "Hybrid Practical", weeks: 6, accessType: "PAID", priceInr: 4999, modules: ["Reflective & Matte Surface Lighting", "Set Styling & Props Composition", "Focus Stacking & Tethering", "Commercial Retouching & Color Accuracy"], assignment: "Shoot and retouch a 5-image hero product campaign with lighting diagrams." },
  { slug: "creative-direction-lookbooks", title: "Creative Direction & Lookbooks", category: "Commercial", format: "Online Live Cohort", weeks: 6, accessType: "PAID", priceInr: 5999, modules: ["Brand Worldbuilding & References", "Pitch Decks & Director Treatments", "Wardrobe, Set & Casting Alignment", "On-Set Creative Supervision"], assignment: "Build a 10-slide commercial treatment and visual lookbook for a brand launch." },
  { slug: "ai-creative-workflows", title: "AI Workflows for Creators & Editors", category: "Creative", format: "Online Free", weeks: 4, accessType: "FREE", priceInr: 0, modules: ["Pre-Viz Moodboards & Storyboards", "AI Voice Cleanup & Transcription", "Automated Rough Cuts & Localization", "Copyright & Studio Quality Guardrails"], assignment: "Produce a pre-production storyboard deck and localized multi-language cutdown." }
];

const INTERNSHIP_TRACKS = [
  { slug: "video-editing", title: "Video Editing", division: "Post-Production", eligibility: "Portfolio of 3 edited pieces (short-form or narrative). Course enrollment optional.", terms: "12-week supervised track • Stipend upon commercial task qualification • Clear mentor sign-off", prompt: "Share links to your best cuts and explain one pacing decision you made." },
  { slug: "film-production", title: "Film Production", division: "Film Division", eligibility: "Demonstrated interest in AD, line production, or script coordination via portfolio or treatment.", terms: "12-week studio & set track • Crew credit & production stipend on active shoots", prompt: "Describe how you would organize a 1-day, 2-location short film shoot." },
  { slug: "digital-marketing", title: "Digital Marketing", division: "Digital & Creative", eligibility: "Sample campaign brief, audit, or live growth case study.", terms: "10-week remote/hybrid track • Performance stipend on client retainers", prompt: "Audit one brand's digital funnel and propose 3 high-impact fixes." },
  { slug: "social-media-management", title: "Social Media Management", division: "Digital & Creative", eligibility: "Sample editorial calendar or managed account examples.", terms: "10-week track • Monthly retainer assistant stipend", prompt: "Draft a 7-day Instagram Reels & Carousel sprint for a skincare launch." },
  { slug: "content-creation", title: "Content Creation", division: "Creative Studio", eligibility: "3 original short-form scripts or filmed reels.", terms: "10-week track • Per-deliverable creative stipend", prompt: "Pitch 2 original hook concepts for a 30-second founder video." },
  { slug: "photography", title: "Photography", division: "Image Division", eligibility: "Curated 8–12 image portfolio (product, portrait, or lifestyle).", terms: "12-week studio track • Shoot-day stipend & gear access", prompt: "Explain your lighting setup for a studio product shoot on a minimal budget." },
  { slug: "videography", title: "Videography", division: "Image Division", eligibility: "Showreel or 2 unedited/edited camera test clips.", terms: "12-week shoot track • Shoot-day stipend & supervised set roles", prompt: "Outline your camera and audio checklist before arriving on a commercial set." },
  { slug: "graphic-design", title: "Graphic Design", division: "Design & Identity", eligibility: "Portfolio showing typography, thumbnails, or brand layouts.", terms: "10-week track • Stipend per approved client asset pack", prompt: "Share 2 layout samples and explain your visual hierarchy choices." },
  { slug: "motion-graphics", title: "Motion Graphics", division: "Post-Production", eligibility: "15–45s motion reel or title design samples.", terms: "12-week track • Project-based stipend under senior motion lead", prompt: "Describe your workflow for building reusable Mogrt / brand title templates." },
  { slug: "advertisement-production", title: "Advertisement Production", division: "Commercials", eligibility: "Sample ad treatment, storyboard, or spec commercial.", terms: "12-week commercial track • Production stipend on agency briefs", prompt: "Write a 3-beat commercial concept for a 20-second sneaker spot." },
  { slug: "performance-marketing", title: "Performance Marketing", division: "Digital & Creative", eligibility: "Familiarity with Meta Ads Manager or Google Ads metrics.", terms: "10-week track • Mentored ad account shadowing + stipend", prompt: "If CTR drops while CPA rises after 7 days, what 3 diagnostics do you run?" },
  { slug: "creative-direction", title: "Creative Direction", division: "Studio Leadership", eligibility: "Strong moodboards, visual treatments, or multi-disciplinary creative work.", terms: "12-week senior mentorship track • Stipend on supervised campaign pitches", prompt: "Present a cohesive visual direction concept for an indie music release." }
];

export function getDefaultDbPath() {
  if (process.env.DB_PATH) return process.env.DB_PATH;
  if (process.env.VERCEL) return "/tmp/lastone.db";
  return path.join(process.cwd(), "data", "lastone.db");
}

export async function initDatabase(dbPath = getDefaultDbPath()) {
  if (dbPath !== ":memory:" && process.env.SUPABASE_DB_URL) {
    const db = await createPostgresDatabase(process.env.SUPABASE_DB_URL);
    try {
      await seedCatalogAndDemoData(db);
      await bootstrapOwnerFromEnv(db);
      return db;
    } catch (error) {
      await db.close();
      throw error;
    }
  }
  if (process.env.VERCEL && dbPath !== ":memory:") throw new Error("Vercel requires SUPABASE_DB_URL.");

  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys = ON;");
  if (dbPath !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA busy_timeout = 5000;");
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT,
      role TEXT NOT NULL CHECK (role IN ('OWNER','ADMIN','PM','MENTOR','PROFESSIONAL','INTERN','STUDENT','CLIENT')),
      skills_json TEXT NOT NULL DEFAULT '[]',
      availability_hours INTEGER NOT NULL DEFAULT 20,
      portfolio_url TEXT NOT NULL DEFAULT '',
      email_verified INTEGER NOT NULL DEFAULT 1,
      google_sub TEXT UNIQUE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      format TEXT NOT NULL,
      duration_weeks INTEGER NOT NULL, access_type TEXT NOT NULL DEFAULT 'PAID' CHECK (access_type IN ('FREE','PAID')), price_inr INTEGER NOT NULL DEFAULT 0,
      modules_json TEXT NOT NULL,
      assignment_prompt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS enrollments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      completed_modules_json TEXT NOT NULL DEFAULT '[]',
      assignment_url TEXT NOT NULL DEFAULT '',
      assignment_notes TEXT NOT NULL DEFAULT '',
      assessment_score INTEGER,
      skill_rating TEXT NOT NULL DEFAULT 'PENDING',
      internship_eligible INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, course_id)
    );

    CREATE TABLE IF NOT EXISTS internship_tracks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      division TEXT NOT NULL,
      eligibility TEXT NOT NULL,
      compensation_terms TEXT NOT NULL,
      assessment_prompt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS internship_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      track_id INTEGER NOT NULL REFERENCES internship_tracks(id) ON DELETE CASCADE,
      applicant_name TEXT NOT NULL,
      applicant_email TEXT NOT NULL,
      portfolio_url TEXT NOT NULL,
      assessment_response TEXT NOT NULL,
      screening_score INTEGER,
      status TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED','SCREENING','ASSESSMENT_PASSED','SELECTED','ONBOARDED','DECLINED')),
      mentor_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ref_code TEXT NOT NULL UNIQUE,
      client_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      company TEXT NOT NULL DEFAULT '',
      project_type TEXT NOT NULL,
      services_json TEXT NOT NULL DEFAULT '[]',
      selected_package TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      budget TEXT NOT NULL DEFAULT '',
      timeline TEXT NOT NULL,
      references_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'ENQUIRY' CHECK (status IN ('ENQUIRY','EVALUATION','QUOTED','APPROVED','CONVERTED','DECLINED')),
      quote_amount TEXT NOT NULL DEFAULT '',
      quote_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      enquiry_id INTEGER REFERENCES enquiries(id) ON DELETE SET NULL,
      client_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      mentor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('PRACTICE','SUPERVISED_CLIENT','PROFESSIONAL')),
      workflow_stage TEXT NOT NULL,
      brief TEXT NOT NULL,
      client_feedback TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      required_skill TEXT NOT NULL,
      assignee_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','ASSIGNED','IN_PROGRESS','SUBMITTED','MENTOR_REVIEW','REVISIONS','QA_APPROVED')),
      deliverable_url TEXT NOT NULL DEFAULT '',
      deliverable_notes TEXT NOT NULL DEFAULT '',
      mentor_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS email_otps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      purpose TEXT NOT NULL CHECK (purpose IN ('register','password_reset','login')),
      code_hash TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      attempts INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      consumed_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS email_otps_email_purpose_idx ON email_otps(email, purpose, created_at DESC);

    CREATE TABLE IF NOT EXISTS quiz_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      target_type TEXT NOT NULL CHECK (target_type IN ('COURSE','INTERNSHIP')),
      target_id INTEGER NOT NULL,
      score INTEGER NOT NULL,
      passed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS curriculum_content (
      target_type TEXT NOT NULL CHECK (target_type IN ('COURSE','INTERNSHIP')),
      target_id INTEGER NOT NULL,
      draft_json TEXT,
      published_json TEXT,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (target_type, target_id)
    );

    CREATE TABLE IF NOT EXISTS google_oauth_states (
      state_hash TEXT PRIMARY KEY,
      role TEXT NOT NULL CHECK (role IN ('CLIENT','STUDENT')),
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  await migrateExistingSchema(db);
  await seedCatalogAndDemoData(db);
  await bootstrapOwnerFromEnv(db);
  return db;
}

async function migrateExistingSchema(db) {
  const userTable = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'").get();
  if (userTable && !userTable.sql.includes("'OWNER'")) {
    db.exec("PRAGMA foreign_keys = OFF;");
    await withTransaction(db, async () => {
      db.exec(`
        CREATE TABLE users_migrated (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT,
          role TEXT NOT NULL CHECK (role IN ('OWNER','ADMIN','PM','MENTOR','PROFESSIONAL','INTERN','STUDENT','CLIENT')),
          skills_json TEXT NOT NULL DEFAULT '[]',
          availability_hours INTEGER NOT NULL DEFAULT 20,
          portfolio_url TEXT NOT NULL DEFAULT '',
          email_verified INTEGER NOT NULL DEFAULT 1,
          google_sub TEXT UNIQUE,
          created_at TEXT NOT NULL
        );
        INSERT INTO users_migrated (id, name, email, password_hash, role, skills_json, availability_hours, portfolio_url, created_at)
        SELECT id, name, email, password_hash, role, skills_json, availability_hours, portfolio_url, created_at FROM users;
        DROP TABLE users;
        ALTER TABLE users_migrated RENAME TO users;
      `);
    });
    db.exec("PRAGMA foreign_keys = ON;");
  }

  const userCols = db.prepare("PRAGMA table_info(users)").all();
  if (!userCols.some((c) => c.name === "email_verified")) {
    db.exec("ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 1;");
  }
  if (!userCols.some((c) => c.name === "google_sub")) {
    db.exec("ALTER TABLE users ADD COLUMN google_sub TEXT;");
    db.exec("CREATE UNIQUE INDEX IF NOT EXISTS users_google_sub_idx ON users(google_sub);");
  }

  const otpTable = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'email_otps'").get();
  if (otpTable?.sql && !otpTable.sql.includes("'login'")) {
    withSqliteTransaction(db, () => {
      db.exec(`
        CREATE TABLE email_otps_migrated (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          email TEXT NOT NULL,
          purpose TEXT NOT NULL CHECK (purpose IN ('register','password_reset','login')),
          code_hash TEXT NOT NULL,
          payload_json TEXT NOT NULL DEFAULT '{}',
          attempts INTEGER NOT NULL DEFAULT 0,
          expires_at TEXT NOT NULL,
          consumed_at TEXT,
          created_at TEXT NOT NULL
        );
        INSERT INTO email_otps_migrated (id, email, purpose, code_hash, payload_json, attempts, expires_at, consumed_at, created_at)
        SELECT id, email, purpose, code_hash, payload_json, attempts, expires_at, consumed_at, created_at FROM email_otps;
        DROP TABLE email_otps;
        ALTER TABLE email_otps_migrated RENAME TO email_otps;
        CREATE INDEX IF NOT EXISTS email_otps_email_purpose_idx ON email_otps(email, purpose, created_at DESC);
      `);
    });
  }

  const projectCols = db.prepare("PRAGMA table_info(projects)").all();
  if (!projectCols.some((c) => c.name === "mentor_id")) {
    db.exec("ALTER TABLE projects ADD COLUMN mentor_id INTEGER REFERENCES users(id) ON DELETE SET NULL;");
  }

  const enquiryCols = db.prepare("PRAGMA table_info(enquiries)").all();
  if (!enquiryCols.some((c) => c.name === "selected_package")) { db.exec("ALTER TABLE enquiries ADD COLUMN selected_package TEXT NOT NULL DEFAULT '';"); }
  const courseCols = db.prepare("PRAGMA table_info(courses)").all();
  if (!courseCols.some((c) => c.name === "access_type")) db.exec("ALTER TABLE courses ADD COLUMN access_type TEXT NOT NULL DEFAULT 'PAID';");
  if (!courseCols.some((c) => c.name === "price_inr")) db.exec("ALTER TABLE courses ADD COLUMN price_inr INTEGER NOT NULL DEFAULT 0;");
  if (true) {
  }
}

export async function recordAuditEvent(db, { actorUserId = null, actorRole = "SYSTEM", action, targetType, targetId, details = {} }) {
  await db.prepare(
    `INSERT INTO audit_events (actor_user_id, actor_role, action, target_type, target_id, details_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(actorUserId, actorRole, action, targetType, String(targetId), JSON.stringify(details), new Date().toISOString());
}

async function bootstrapOwnerFromEnv(db) {
  const email = String(process.env.OWNER_BOOTSTRAP_EMAIL || "").trim().toLowerCase();
  const password = String(process.env.OWNER_BOOTSTRAP_PASSWORD || "");
  const name = String(process.env.OWNER_BOOTSTRAP_NAME || "Studio Owner").trim();
  if (!email || !password) return;

  const existingOwner = await db.prepare("SELECT id FROM users WHERE role = 'OWNER'").get();
  if (existingOwner) return;

  const minLen = process.env.NODE_ENV === "production" ? 12 : 8;
  if (password.length < minLen) {
    throw new Error(`OWNER_BOOTSTRAP_PASSWORD must be at least ${minLen} characters.`);
  }

  const existingEmail = await db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existingEmail) return;

  const now = new Date().toISOString();
  const passwordHash = await hashPassword(password);
  await withTransaction(db, async () => {
    const res = await db
      .prepare(
        `INSERT INTO users (name, email, password_hash, role, skills_json, availability_hours, portfolio_url, created_at)
         VALUES (?, ?, ?, 'OWNER', '["Studio Leadership"]', 40, '', ?)`
      )
      .run(name, email, passwordHash, now);
    await recordAuditEvent(db, {
      actorUserId: Number(res.lastInsertRowid),
      actorRole: "OWNER",
      action: "OWNER_BOOTSTRAP",
      targetType: "user",
      targetId: res.lastInsertRowid,
      details: { email }
    });
  });
}

export async function withTransaction(db, fn) {
  if (db.isPostgres) return db.transaction(fn);
  db.exec("BEGIN IMMEDIATE;");
  try {
    const result = await fn();
    db.exec("COMMIT;");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK;");
    } catch {
      // Ignore rollback error if transaction already closed
    }
    throw err;
  }
}

async function seedCatalogAndDemoData(db) {
  const existingCourseSlugs = new Set((await db.prepare("SELECT slug FROM courses").all()).map((row) => row.slug));
  if (existingCourseSlugs.size < COURSE_CATALOG.length) {
    const insertCourse = db.prepare(
      `INSERT INTO courses (slug, title, category, format, duration_weeks, access_type, price_inr, modules_json, assignment_prompt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const c of COURSE_CATALOG) {
      if (!existingCourseSlugs.has(c.slug)) await insertCourse.run(c.slug, c.title, c.category, c.format, c.weeks, c.accessType || "PAID", c.priceInr || 0, JSON.stringify(c.modules), c.assignment);
    }
  }

  const trackCount = (await db.prepare("SELECT COUNT(*) AS count FROM internship_tracks").get()).count;
  if (trackCount === 0) {
    const insertTrack = db.prepare(
      `INSERT INTO internship_tracks (slug, title, division, eligibility, compensation_terms, assessment_prompt)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const t of INTERNSHIP_TRACKS) {
      await insertTrack.run(t.slug, t.title, t.division, t.eligibility, t.terms, t.prompt);
    }
  }

  const userCount = (await db.prepare("SELECT COUNT(*) AS count FROM users").get()).count;
  if (userCount === 0 && demoEnabled()) {
    const now = new Date().toISOString();
    const demoPass = await hashPassword("LastOneDemo!2026");
    const insertUser = db.prepare(
      `INSERT INTO users (name, email, password_hash, role, skills_json, availability_hours, portfolio_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const clientId = (await insertUser.run("Aria Vance (Solstice Coffee)", "client@lastonestudio.demo", demoPass, "CLIENT", "[]", 0, "", now)).lastInsertRowid;
    const studentId = (await insertUser.run("Kabir Mehta", "student@lastonestudio.demo", demoPass, "STUDENT", JSON.stringify(["Video Editing", "Content Creation"]), 18, "https://vimeo.com/kabirmehta-reel", now)).lastInsertRowid;
    const internId = (await insertUser.run("Nadia Lin", "intern@lastonestudio.demo", demoPass, "INTERN", JSON.stringify(["Video Editing", "Reels Editing", "Graphic Design", "Thumbnail Design"]), 28, "https://behance.net/nadialin", now)).lastInsertRowid;
    const proId = (await insertUser.run("Marcus Thorne", "pro@lastonestudio.demo", demoPass, "PROFESSIONAL", JSON.stringify(["Meta Ads", "Google Ads", "Cinematography", "Color Grading"]), 35, "https://lastonestudio.com/roster/marcus", now)).lastInsertRowid;
    const mentorId = (await insertUser.run("Devon Brooks (Senior Mentor)", "mentor@lastonestudio.demo", demoPass, "MENTOR", JSON.stringify(["Video Editing", "Color Grading", "Mentor Review"]), 30, "", now)).lastInsertRowid;
    await insertUser.run("Elena Rostova (Studio PM)", "pm@lastonestudio.demo", demoPass, "PM", JSON.stringify(["Creative Direction", "Project Management"]), 40, "", now);
    await insertUser.run("Soren Lindqvist (Studio Admin)", "admin@lastonestudio.demo", demoPass, "ADMIN", JSON.stringify(["Operations", "Academy Management"]), 40, "", now);

    // Seed Pathway A enrollment for student
    const firstCourse = await db.prepare("SELECT id FROM courses WHERE slug = ?").get("professional-video-editing");
    if (firstCourse) {
      await db.prepare(
        `INSERT INTO enrollments (user_id, course_id, completed_modules_json, assignment_url, assignment_notes, assessment_score, skill_rating, internship_eligible, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(studentId, firstCourse.id, JSON.stringify([0, 1]), "https://vimeo.com/kabir-cut-1", "Rough cut submitted with sound stems.", 84, "PRACTICAL_READY", 1, now);
    }

    // Seed Pathway B direct internship for intern (no course required)
    const editTrack = await db.prepare("SELECT id FROM internship_tracks WHERE slug = ?").get("video-editing");
    if (editTrack) {
      await db.prepare(
        `INSERT INTO internship_applications (user_id, track_id, applicant_name, applicant_email, portfolio_url, assessment_response, screening_score, status, mentor_notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(internId, editTrack.id, "Nadia Lin", "intern@lastonestudio.demo", "https://behance.net/nadialin", "Cut 3 rhythmic commercial reels using 120fps speed ramps.", 91, "ONBOARDED", "Strong pacing instincts; cleared for supervised client reels.", now);
    }

    // Seed a client enquiry + supervised commercial project (mirroring brief example)
    const enqId = (await db.prepare(
      `INSERT INTO enquiries (ref_code, client_user_id, full_name, email, phone, company, project_type, services_json, description, budget, timeline, references_json, status, quote_amount, quote_notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      "ENQ-2026-001",
      clientId,
      "Aria Vance",
      "client@lastonestudio.demo",
      "+1-555-0142",
      "Solstice Coffee Roasters",
      "Social Media Management",
      JSON.stringify(["Social media management", "Editing & post production", "Photography", "Meta Ads"]),
      "Monthly Instagram growth sprint: 20 reels, 4 promo videos, product photography, and Meta Ads management.",
      "$8,500 / month",
      "1–3 months",
      JSON.stringify(["https://example.com/solstice-brand-deck"]),
      "CONVERTED",
      "$8,500 / month",
      "Includes monthly content studio day, 20 reels, 4 hero spots, product stills, and paid Meta funnel.",
      now
    )).lastInsertRowid;

    const supProjId = (await db.prepare(
      `INSERT INTO projects (code, enquiry_id, client_user_id, mentor_id, title, category, workflow_stage, brief, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      "LOS-COM-101",
      enqId,
      clientId,
      mentorId,
      "Solstice Coffee — Monthly Reels, Promo & Meta Launch",
      "SUPERVISED_CLIENT",
      "IN_PROGRESS",
      "Full monthly Instagram & Meta campaign combining studio product shoot, reels editing, and paid acquisition.",
      now
    )).lastInsertRowid;

    const insertTask = db.prepare(
      `INSERT INTO tasks (project_id, title, required_skill, assignee_id, status, deliverable_url, deliverable_notes, mentor_notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    await insertTask.run(supProjId, "Reels Editing (Batch 1: 10 Reels)", "Video Editing", internId, "IN_PROGRESS", "", "", "Maintain 9:16 safe margins for Reels UI.", now, now);
    await insertTask.run(supProjId, "YouTube & Promo Thumbnail Design", "Graphic Design", internId, "QA_APPROVED", "https://cdn.lastonestudio.demo/solstice/thumbnails-v2.zip", "Delivered 4 high-contrast variants.", "Approved by Creative Director for client release.", now, now);
    await insertTask.run(supProjId, "Meta Ads Funnel & Retargeting Setup", "Meta Ads", proId, "IN_PROGRESS", "", "", "Managed directly by Performance Lead.", now, now);

    // Practice Project for Academy learners
    const pracProjId = (await db.prepare(
      `INSERT INTO projects (code, enquiry_id, client_user_id, mentor_id, title, category, workflow_stage, brief, created_at)
       VALUES (?, NULL, NULL, ?, ?, ?, ?, ?, ?)`
    ).run(
      "LOS-PRC-204",
      mentorId,
      "Academy Spec Commercial — Urban Runner Footwear",
      "PRACTICE",
      "IN_PROGRESS",
      "Internal studio practice brief to build portfolio-ready commercial edits and sound design.",
      now
    )).lastInsertRowid;
    await insertTask.run(pracProjId, "30-Second Spec Spot Cut & Sound Design", "Video Editing", studentId, "ASSIGNED", "", "", "Focus on rhythmic transitions and Foley punch.", now, now);

    // Confidential Professional Project (off-limits to students/interns)
    const proProjId = (await db.prepare(
      `INSERT INTO projects (code, enquiry_id, client_user_id, title, category, workflow_stage, brief, created_at)
       VALUES (?, NULL, ?, ?, ?, ?, ?, ?)`
    ).run(
      "LOS-PRO-901",
      clientId,
      "NDA Feature Documentary — Pre-Release Trailer",
      "PROFESSIONAL",
      "TASK_BREAKDOWN",
      "Confidential studio production reserved strictly for senior professionals.",
      now
    )).lastInsertRowid;
    await insertTask.run(proProjId, "Theatrical Color Pass & Dolby Stem Mix", "Color Grading", proId, "ASSIGNED", "", "", "Strict NDA asset handling.", now, now);
  }
}
