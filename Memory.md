# LAST ONE STUDIO — Memory Log

## Project State
- **Stack**: Static HTML/CSS/JS frontend (`frontend/`) + zero-dependency Node.js (`v24`, `node:http`, `node:sqlite`) backend (`backend/server.js`, `backend/src/`), plus Vercel adapter (`api/index.js`, `vercel.json`).
- **Database**: SQLite stored at `data/lastone.db` locally or `/tmp/lastone.db` when `VERCEL` is set (WAL mode + `busy_timeout = 5000`). Includes `users`, `sessions`, `courses`, `enrollments`, `internship_tracks`, `internship_applications`, `enquiries` (with `selected_package`), `projects` (with `mentor_id`), `tasks`, `audit_events`, and `platform_settings`.

## Client Service Marketplace
- **Centralized Catalog**: `frontend/js/service-catalog.js` defines 7 categories (A–G), INR starting prices, deliverables, timelines, revisions, inclusions/exclusions, package builder items, and FAQs; also exposed at `GET /api/services`.
- **Homepage (`frontend/index.html`, `frontend/css/marketplace.css`, `frontend/js/marketplace.js`)**: Cinematic hero (`"Your Vision. Our Production."`), 8-card "What Do You Need Today?" section, 8-tab Easy Service Discovery (loaded from `GET /api/services` with `service-catalog.js` fallback), Pricing & Packages, Custom Package Builder (empty-state `"Select services"` instead of `₹0`), 6-category Concept Work gallery, 5-pillar Why Last One Studio, 6-step Customer Journey, FAQ, and understated Secondary Academy Pathway.
- **Booking Pre-Selection (`frontend/start-project.html`, `frontend/js/script.js`)**: Service cards and Package Builder deep-link to `start-project.html` with preselected project type, services, `selectedPackage`, budget estimate, and description; confirmed only after `POST /api/enquiries` returns `201`.
- **Navigation**: Added explicit `Home` (`index.html`) link to `#primary-nav` across all 14 HTML pages.
- **Navigation**: Removed the duplicate standalone `Login` links from the homepage navbar and footer. Authentication remains available through the `Portals` flow and portal forms.

## Verification
- **Internship page**: Added search/division filtering, load retry and empty states, inline submission feedback, in-flight submit protection, prompt reset, and authenticated same-page status tracking through `GET /api/internships/applications`. Signed-in applications require the account email. Screening validates status, score range, and note length. Shared curriculum modal supports focus containment, Escape/overlay close, paused video on close, and quiz submit protection.
- **Academy & Login**: 24 courses in `backend/src/db.js` with `access_type` (`FREE` | `PAID`) and `price_inr` (7 free courses open to every signed-in user + 17 paid online/hybrid courses in INR); `backend/src/curriculum-data.js` adds 4 chapters (with video + reference photo materials) and server-graded quizzes (`POST /api/courses/:id/quiz`, `POST /api/internships/:id/quiz`, stored in `quiz_attempts`) for all 24 courses and 12 internship tracks; `frontend/js/portal-common.js` renders the interactive Chapters & Quiz modal on `academy.html` and `internships.html`; dedicated `frontend/login.html` + `frontend/js/login.js` handles auth and role-based redirect.
- **Verification**: `npm test` runs `tests/verify_platform.mjs` (14 tests covering marketplace catalog & booking, 24 courses, paid-course access, login page, email verification, RBAC, security boundaries, and production mode).

## Security Hardening
- **Authentication**: Async scrypt password hashing, hashed session tokens at rest, cookie-only session delivery, strict OTP rate limiting with transactional locking, one-time payload cleanup, and fail-closed malformed hash handling.
- **Deployment**: Production, Vercel, and Supabase disable demo accounts. Vercel fails closed without `SUPABASE_DB_URL`. Supabase defaults to `verify-full` TLS and applies RLS plus revoked API-role grants to application tables.
- **Local deployment note**: The current ignored `.env` still uses `SUPABASE_SSL_MODE=require` because no Supabase CA certificate is configured locally. Set `SUPABASE_SSL_MODE=verify-full` with `SUPABASE_CA_CERT` or `SUPABASE_CA_CERT_PATH` before production use.
- **HTTP & static files**: Added CSP, stricter CSRF origin checks, JSON content-type enforcement, 1 MiB body handling, bounded rate-bucket cleanup, and path traversal hardening.
- **Academy**: Paid course metadata is public, while chapters, assignments, and quizzes require an existing enrollment. Paid self-enrollment is blocked until entitlements are implemented. Free material remains available.
