# LAST ONE STUDIO — Memory Log

## Project State
- **Stack**: Static HTML/CSS/JS frontend (`frontend/`) + zero-dependency Node.js (`v24`, `node:http`, `node:sqlite`) backend (`backend/server.js`, `backend/src/`), plus Vercel adapter (`api/index.js`, `vercel.json`).
- **Database**: SQLite stored at `data/lastone.db` locally or `/tmp/lastone.db` when `VERCEL` is set (WAL mode + `busy_timeout = 5000`). Includes `users`, `sessions`, `courses`, `enrollments`, `internship_tracks`, `internship_applications`, `enquiries` (with `selected_package`), `projects` (with `mentor_id`), `tasks`, `audit_events`, and `platform_settings`.

## Client Service Marketplace
- **Centralized Catalog**: `frontend/js/service-catalog.js` defines 7 categories (A–G), INR starting prices, deliverables, timelines, revisions, inclusions/exclusions, package builder items, and FAQs; also exposed at `GET /api/services`.
- **Homepage (`frontend/index.html`, `frontend/css/marketplace.css`, `frontend/js/marketplace.js`)**: Cinematic hero (`"Your Vision. Our Production."`), category-filtered Service Marketplace, Popular Services, Pricing & Packages, Interactive Custom Package Builder (indicative INR estimate), Capabilities, Concept Work Portfolio, Why Last One Studio, 5-step Process, FAQ, Booking CTA, and Footer.
- **Booking Pre-Selection (`frontend/start-project.html`, `frontend/js/script.js`)**: Service cards and Package Builder deep-link to `start-project.html` with preselected project type, services, `selectedPackage`, budget estimate, and description; confirmed only after `POST /api/enquiries` returns `201`.
- **Navigation**: Added explicit `Home` (`index.html`) link to `#primary-nav` across all 14 HTML pages.

## Verification
- `npm test` runs `tests/verify_platform.mjs` (10 tests covering marketplace catalog & booking, functional workflows, RBAC, security boundaries, and production mode).
