CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  role TEXT NOT NULL CHECK (role IN ('OWNER','ADMIN','PM','MENTOR','PROFESSIONAL','INTERN','STUDENT','CLIENT')),
  skills_json TEXT NOT NULL DEFAULT '[]',
  availability_hours INTEGER NOT NULL DEFAULT 20,
  portfolio_url TEXT NOT NULL DEFAULT '',
  email_verified BOOLEAN NOT NULL DEFAULT TRUE,
  google_sub TEXT UNIQUE,
  created_at TEXT NOT NULL
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ALTER COLUMN email_verified SET DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub TEXT UNIQUE;

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS courses (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  format TEXT NOT NULL,
  duration_weeks INTEGER NOT NULL, access_type TEXT NOT NULL DEFAULT 'PAID' CHECK (access_type IN ('FREE','PAID')), price_inr INTEGER NOT NULL DEFAULT 0,
  modules_json TEXT NOT NULL,
  assignment_prompt TEXT NOT NULL
);

ALTER TABLE courses ADD COLUMN IF NOT EXISTS access_type TEXT NOT NULL DEFAULT 'PAID';
ALTER TABLE courses ADD COLUMN IF NOT EXISTS price_inr INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS enrollments (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  completed_modules_json TEXT NOT NULL DEFAULT '[]',
  assignment_url TEXT NOT NULL DEFAULT '',
  assignment_notes TEXT NOT NULL DEFAULT '',
  assessment_score INTEGER,
  skill_rating TEXT NOT NULL DEFAULT 'PENDING',
  internship_eligible INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, course_id)
);

CREATE TABLE IF NOT EXISTS internship_tracks (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  division TEXT NOT NULL,
  eligibility TEXT NOT NULL,
  compensation_terms TEXT NOT NULL,
  assessment_prompt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS internship_applications (
  id SERIAL PRIMARY KEY,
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
  id SERIAL PRIMARY KEY,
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
  id SERIAL PRIMARY KEY,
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
  id SERIAL PRIMARY KEY,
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
  id SERIAL PRIMARY KEY,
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
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('register','password_reset','login')),
  code_hash TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL
);
ALTER TABLE email_otps DROP CONSTRAINT IF EXISTS email_otps_purpose_check;
ALTER TABLE email_otps ADD CONSTRAINT email_otps_purpose_check CHECK (purpose IN ('register','password_reset','login'));
CREATE INDEX IF NOT EXISTS email_otps_email_purpose_idx ON email_otps(email, purpose, created_at DESC);

CREATE TABLE IF NOT EXISTS google_oauth_states (
  state_hash TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('CLIENT','STUDENT')),
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS enrollments_user_id_idx ON enrollments(user_id);
CREATE INDEX IF NOT EXISTS internship_applications_user_id_idx ON internship_applications(user_id);
CREATE INDEX IF NOT EXISTS projects_client_user_id_idx ON projects(client_user_id);
CREATE INDEX IF NOT EXISTS projects_mentor_id_idx ON projects(mentor_id);
CREATE INDEX IF NOT EXISTS tasks_assignee_id_idx ON tasks(assignee_id);

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id SERIAL PRIMARY KEY,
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

-- Only the backend table owner uses these objects. Apply to existing installations too.
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated, service_role;

DO $security$
DECLARE
  table_name text;
  sequence_name text;
  grantees text;
BEGIN
  SELECT 'PUBLIC' || coalesce(', ' || string_agg(quote_ident(rolname), ', '), '')
    INTO grantees FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role');
  FOREACH table_name IN ARRAY ARRAY[
    'users', 'sessions', 'courses', 'enrollments', 'internship_tracks',
    'internship_applications', 'enquiries', 'projects', 'tasks', 'audit_events',
    'platform_settings', 'email_otps', 'google_oauth_states', 'quiz_attempts', 'curriculum_content'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %s', table_name, grantees);
    IF table_name NOT IN ('sessions', 'platform_settings', 'google_oauth_states', 'curriculum_content') THEN
      sequence_name := pg_get_serial_sequence(format('public.%I', table_name), 'id');
      IF sequence_name IS NOT NULL THEN
        EXECUTE format('REVOKE ALL ON SEQUENCE %s FROM %s', sequence_name, grantees);
      END IF;
    END IF;
  END LOOP;
END
$security$;
