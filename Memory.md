# LAST ONE STUDIO — Memory Log

## Project State
- **Stack**: Static HTML/CSS/JS frontend (`frontend/`) + zero-dependency Node.js (`v24`, `node:http`, `node:sqlite`) backend (`backend/server.js`, `backend/src/`), plus Vercel adapter (`api/index.js`, `vercel.json`).
- **Database**: SQLite stored at `data/lastone.db` locally or `/tmp/lastone.db` when `VERCEL` is set (WAL mode + `busy_timeout = 5000`). Includes `users`, `sessions`, `courses`, `enrollments`, `internship_tracks`, `internship_applications`, `enquiries` (with `selected_package`), `projects` (with `mentor_id`), `tasks`, `audit_events`, and `platform_settings`.

## Client Service Marketplace
- **Centralized Catalog**: `frontend/js/service-catalog.js` defines 7 categories (A–G), INR starting prices, deliverables, timelines, revisions, inclusions/exclusions, package builder items, and FAQs; also exposed at `GET /api/services`.
- **Homepage (`frontend/index.html`, `frontend/css/marketplace.css`, `frontend/js/marketplace.js`)**: Cinematic hero (`"Your Vision. Our Production."`), 8-card "What Do You Need Today?" section, 8-tab Easy Service Discovery (loaded from `GET /api/services` with `service-catalog.js` fallback), Pricing & Packages, Custom Package Builder (empty-state `"Select services"` instead of `₹0`), 6-category Concept Work gallery, 5-pillar Why Last One Studio, 6-step Customer Journey, FAQ, and understated Secondary Academy Pathway.
- **Booking Pre-Selection (`frontend/start-project.html`, `frontend/js/script.js`)**: Service cards and Package Builder deep-link to `start-project.html` with preselected project type, services, `selectedPackage`, budget estimate, and description; confirmed only after `POST /api/enquiries` returns `201`.
- **Navigation**: Added explicit `Home` (`index.html`) link to `#primary-nav` across all 14 HTML pages.

## Verification
- **Academy & Login**: 24 courses in `backend/src/db.js` with `access_type` (`FREE` | `PAID`) and `price_inr` (7 free courses open to every signed-in user + 17 paid online/hybrid courses in INR); `backend/src/curriculum-data.js` adds 4 chapters (with video + reference photo materials) and server-graded quizzes (`POST /api/courses/:id/quiz`, `POST /api/internships/:id/quiz`, stored in `quiz_attempts`) for all 24 courses and 12 internship tracks; `frontend/js/portal-common.js` renders the interactive Chapters & Quiz modal on `academy.html` and `internships.html`; dedicated `frontend/login.html` + `frontend/js/login.js` handles auth and role-based redirect.
- **Verification**: `npm test` runs `tests/verify_platform.mjs` (12 tests covering marketplace catalog & booking, 24 courses, login page, email verification, RBAC, security boundaries, and production mode).
