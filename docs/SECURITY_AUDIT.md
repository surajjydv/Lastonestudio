# LAST ONE STUDIO — Security & Architecture Audit

## 1. Authentication & Session Security
- **Password Hashing**: asynchronous `crypto.scrypt` with a random 16-byte salt and `crypto.timingSafeEqual` verification (`backend/src/auth.js`). Malformed stored hashes fail closed.
- **Sessions**: 32-byte cryptographically random bearer tokens are SHA-256 hashed before storage. Tokens are returned through HttpOnly cookies and are not included in JSON responses. Sessions rotate on login/register, invalidate on logout, and expired sessions are purged on startup.
- **Cookies**: `HttpOnly; SameSite=Lax`; `Secure` is enabled for production, Vercel, or `COOKIE_SECURE=true`.
- **Demo Guard**: local SQLite preview enables demo seed/auth by default and supports `SEED_DEMO_DATA=false` to disable it. Production, Vercel, and Supabase deployments disable demo seed/auth and reject `.lastonestudio.demo` accounts.
- **First-Owner Bootstrap**: Configured exclusively via `OWNER_BOOTSTRAP_EMAIL`, `OWNER_BOOTSTRAP_PASSWORD` (min 12 chars in production), and optional `OWNER_BOOTSTRAP_NAME`. Never hardcoded.

## 2. Role-Based Access Control (RBAC)
Enforced server-side via `backend/src/permissions.js` (`hasPermission`, `canAssignRole`) and `backend/src/routes.js`:

| Role | Scope & Restrictions |
|---|---|
| **OWNER** | Full platform control, create/manage `ADMIN` & staff, view financial analytics & audit events, modify `platform_settings`. |
| **ADMIN** | Manage `PM`, `MENTOR`, `PROFESSIONAL`, `INTERN`, `STUDENT`, `CLIENT`; operational analytics & audit log. Cannot create/modify `OWNER` or `ADMIN`, transfer ownership, view financial quotes, or mutate `platform_settings`. |
| **PM** | Enquiries, quotations, project creation, task breakdown, ranked candidate assignment, mentor assignment, stage transitions. Cannot manage users/roles, read `audit_events`, or evaluate Academy/Internships. |
| **MENTOR** | Assigned projects only (`projects.mentor_id`), deliverable QA/revisions on assigned projects, Pathway A evaluations, Pathway B internship screening. Cannot access client enquiries, financials, user management, or unassigned projects. |
| **CLIENT / STUDENT / INTERN / PROFESSIONAL** | Isolated to own enquiries/projects/courses/tasks; `STUDENT` and `INTERN` are blocked (`403`) from `PROFESSIONAL` project assignments. |

## 3. Transport, Input & File Security
- **CSRF**: `SameSite=Lax` cookies plus strict `Origin`/`APP_BASE_URL` and `Sec-Fetch-Site` checks for state-changing requests (`403`).
- **Rate Limiting**: Per-IP sliding-window limiter on `/api/auth/login`, `/api/auth/register`, `/api/enquiries`, and `/api/internships/apply` (`429`, configurable via `RATE_LIMIT_MAX`).
- **Static Server**: Serves only `frontend/`, maps the existing top-level CSS and JavaScript URLs to `frontend/css/` and `frontend/js/`, and applies a case-insensitive blocklist (`/backend/`, `/src/`, `/data/`, `/tests/`, `/docs/`, `/server.js`, `/package.json`, `/memory.md`, `/readme.md`). Dotfiles (`/.`) are blocked, URI decoding errors return `400`, and resolved paths are checked against the frontend root.
- **Security Headers**: CSP, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin`.
- **SQLi / XSS**: Parameterized SQLite queries throughout; `http:`/`https:` URL validation; `esc()` escaping in portal UIs and `textContent` error rendering in `script.js`.

## 4. Database, Audit & Backup
- **Integrity**: Foreign keys enabled, `WAL` journal mode + `busy_timeout = 5000` for file-backed SQLite, and `withTransaction` wrapping multi-statement mutations.
- **Audit Trail**: `audit_events` table logs `OWNER_BOOTSTRAP`, `USER_CREATED_BY_STAFF`, `USER_ROLE_CHANGED`, `SETTINGS_UPDATED`, `ENQUIRY_QUOTED`, `ENQUIRY_APPROVED`, `ENQUIRY_CONVERTED`, `PROJECT_MENTOR_ASSIGNED`, `PROJECT_STAGE_CHANGED`, `TASK_ASSIGNED`, `DELIVERABLE_SUBMITTED`, `DELIVERABLE_REVIEWED`, `ENROLLMENT_EVALUATED`, and `INTERNSHIP_SCREENED`.
- **Production Seed Guard**: Demo users and sample projects only seed in local SQLite preview mode. Vercel requires `SUPABASE_DB_URL` and fails closed instead of using ephemeral SQLite.
- **Supabase access controls**: startup schema enables RLS on all application tables and revokes table and sequence privileges from `PUBLIC`, `anon`, `authenticated`, and `service_role`. The backend uses the direct database owner connection.
- **Paid Academy access**: paid course chapters, assignments, and quizzes are returned only for existing enrollments. Paid self-enrollment is rejected until a payment/entitlement flow exists. Free course material remains available as configured.
- **Backup**: Schedule `sqlite3 data/lastone.db ".backup /backups/lastone-$(date +%F).db"`.

## 5. File Storage Limitations
- Deliverables, assignments, and portfolios currently store **external `http(s)` URLs only**. Binary file uploads, MIME/magic-byte inspection, malware scanning, and S3/R2 signed download URLs are not implemented.
