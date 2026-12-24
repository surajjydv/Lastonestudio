# LAST ONE STUDIO

Digital platform for **LAST ONE STUDIO**, combining commercial media production services, a creative academy, supervised internships, and an internal project management hub.

## Legacy feature set (not yet ported to the new app)

- **Client Service Marketplace (`index.html`, `service-catalog.js`, `marketplace.js`)**: Explore 7 creative service categories with configurable INR starting prices, deliverables, timelines, revision policies, an interactive Custom Package Builder with indicative estimates, and direct booking links.
- **Media & Production Showcase**: Dedicated pages for film production, commercials, photography and videography, post-production, digital creative, and concept portfolio studies.
- **Client Enquiry & Portal (`start-project.html`, `client-portal.html`)**: Submit project briefs, review studio quotations, approve scopes, track delivery milestones, access QA-approved deliverables, and submit closing feedback.
- **Creative Academy (`academy.html`, `login.html`)**: 24 courses across filmmaking, post-production, photography, design, and digital marketing — including free courses open to every registered user and paid online cohorts in INR.
- **Direct Internship Program (`internships.html`)**: 12 internship tracks with independent portfolio and screening assessment applications (course enrollment is optional).
- **Student & Intern Portal (`student-portal.html`)**: Manage course progress, internship applications, and assigned practice or supervised client tasks.
- **Role-Based Portals**: Dedicated experiences for Clients (`client-portal.html`), Students & Interns (`student-portal.html`), and internal Studio Staff (`studio-pm.html`) supporting `OWNER`, `ADMIN`, `PM`, and `MENTOR` permission scopes with an `audit_events` trail. The server-guarded `/admin` route is restricted to `OWNER` and `ADMIN`; it provides staff management, audit controls, and course/internship curriculum editing.

## Architecture

- **Next.js frontend**: `apps/web-next/` serves all 15 existing public pages at their original `.html` paths, plus `/learning` and the protected `/admin` workspace. Legacy CSS and browser modules are served as Next public assets.
- **Legacy API bridge**: Next proxies the legacy page API calls to a private Node service so existing portals, marketplace, and forms keep working while their APIs are ported to Rust. The proxy uses `/api/legacy/*`; new AI/auth APIs stay on Rust.
- **Rust API**: `services/api-rust/` contains the Axum API gateway. It forwards AI workflows to the private FastAPI service.
- **FastAPI AI service**: `services/ai-fastapi/` provides curriculum drafting and student tutoring through Groq's OpenAI-compatible API, using `openai/gpt-oss-20b` by default.
- **No data migration**: The new Rust Postgres accounts/drafts and the legacy SQLite portal database are separate. Existing local data is not copied into the containers.

The new stack has OWNER/ADMIN and STUDENT accounts, Postgres-backed AI curriculum drafts, student tutoring, same-origin HttpOnly session cookies, and a Docker Compose deployment. Student registration requires a signup code; only the bootstrap OWNER can create ADMIN accounts. AI calls are limited to 12 requests per account per minute in the Rust API process. The legacy Node service has a separate persistent SQLite volume and owns the older portal workflows.

Passwords are Argon2-hashed, app sessions are eight-hour signed tokens stored in HttpOnly/SameSite cookies, and unsafe web requests enforce same-origin checks. Email verification, password recovery, curriculum editing/publishing, and distributed rate limiting are not implemented yet. Run one Rust API replica until the rate limiter is moved to shared storage, put the web service behind HTTPS, and plan database backups before using real accounts.

```text
apps/web-next/
services/
  api-rust/
  ai-fastapi/
tests/
```

## Setup

### Production stack (Docker Compose)

Requires Docker Compose v2. Copy the example environment file, then replace every placeholder with a unique secret or the Groq API key. Keep the database password URL-safe so it can be used in `DATABASE_URL`.

```powershell
Copy-Item deploy/production.env.example deploy/production.env
# Edit deploy/production.env, then start the services:
docker compose --env-file deploy/production.env up --build -d
```

Open `http://127.0.0.1:3000`. All original pages such as `/academy.html`, `/portfolio.html`, `/client-portal.html`, and `/studio-pm.html` are served by Next.js. The app creates the initial Rust OWNER and applies Postgres migrations on startup; the legacy service bootstraps its own OWNER in its SQLite database. Add a reverse proxy with HTTPS before exposing it beyond localhost. Postgres, FastAPI, and the legacy API are not published to the host; Groq credentials stay inside the AI service.

To inspect or stop the stack:

```powershell
docker compose --env-file deploy/production.env logs
docker compose --env-file deploy/production.env down
```

The Postgres volume is retained by `down`; do not use `down --volumes` unless you intend to delete the app database.

### Local development

The legacy source app remains available with its existing `npm run dev` and `npm test` commands. New stack checks:

```powershell
npm run lint --prefix apps/web-next
npm run build --prefix apps/web-next
py -m venv services/ai-fastapi/.venv
services/ai-fastapi/.venv/Scripts/python -m pip install -r services/ai-fastapi/requirements-dev.txt
services/ai-fastapi/.venv/Scripts/python -m pytest services/ai-fastapi/tests
cargo check --tests --manifest-path services/api-rust/Cargo.toml
```

### Legacy source database

The Next.js deployment currently runs legacy APIs from `backend/` in a private Node service. The source app requires **Node.js 22+** (built-in `node:sqlite`). Its historical Supabase and custom-auth settings are for running the legacy source outside Docker; they are not read from the tagged `.env` file by the new Next.js service.

#### Legacy Supabase configuration

The backend connects to Supabase Postgres with `SUPABASE_DB_URL` from `.env.example`; use the Transaction Pooler connection string for Vercel. The Supabase publishable and secret API keys are not used by this direct PostgreSQL connection. Keep the database password and all other credentials in `.env` locally or in the deployment platform's environment settings—never in frontend code or Git.

For local setup, copy `.env.example` to `.env` and replace the database URL with the complete connection string from Supabase Dashboard > Connect. `SUPABASE_SSL_MODE=verify-full` is the default and requires the project CA certificate. The sample file contains placeholders only; `.env` is git-ignored. The backend applies `supabase/schema.sql` on startup and revokes direct Data API access to application tables while the backend uses the database owner connection. To preserve existing local records, before the first app start run `npm run migrate:supabase` once against an empty Supabase database; this copies SQLite data without deleting the local database. Custom signup verification and password-reset OTP use Resend: configure `RESEND_API_KEY`, either a verified sender address in `RESEND_FROM` or a verified `RESEND_EMAIL_DOMAIN` (which uses `hello@<domain>`), and an `APP_SECRET` with at least 32 characters. Keep the Resend API key server-side in `.env` or your deployment environment. Google sign-in requires a Google OAuth client ID and secret, with an authorized callback URL matching `GOOGLE_REDIRECT_URI` (for example, `https://your-domain/api/auth/google/callback`).

The public support assistant uses Gemini 3.1 Flash-Lite when `GEMINI_API_KEY` is configured; without it, the chat remains available in quick-help mode. Google lists this model's free tier with usage limits and notes that free-tier prompts may be used to improve Google products. The chat discloses this and advises visitors not to submit sensitive information. Keep the key server-side in `.env` or Vercel Environment Variables, never in frontend code or Git.

## Usage

### New AI workspace

- The initial OWNER signs in with the bootstrap credentials configured in `deploy/production.env`.
- Students create accounts using the configured signup code and can ask the AI tutor questions.
- OWNER/ADMIN accounts open `/admin` to generate and save curriculum drafts; the OWNER can create additional ADMIN accounts there.
- Review generated material before using it. The AI does not publish or edit learner-facing curriculum.

### Existing page workflows

- **Client Enquiries**: Submit a brief on `/start-project.html` or sign in at `/client-portal.html` (demo button available for quick preview).
- **Students & Interns**: Browse `/academy.html` or `/internships.html`, then track progress and submit task deliverables in `/student-portal.html`. Paid Academy lessons require an existing enrollment, while free course material remains available as configured.
- **Producers & Mentors**: Open `/studio-pm.html` to quote enquiries, create projects, assign ranked contributors, review deliverables, and evaluate talent.
- **Studio Admins**: Sign in at `/studio-pm.html` as `OWNER` or `ADMIN` and open `/admin`. Edit chapters, media links, quiz options and answers; preview drafts locally, save privately, or confirm publish to update learner content. Direct requests to `/admin` require a valid owner/admin session.
- **Authentication**: Use the `Portals` menu to access client, student, intern, and studio sign-in flows.
- **Internships**: Search tracks by title or eligibility and filter by division. Apply with a portfolio and practical response, then view application status, screening scores, and mentor feedback on the same page. Guest applicants can register with their application email to track progress.

## Deployment

1. Use the Docker Compose deployment above as the production baseline.
2. Terminate TLS at a trusted reverse proxy and keep Postgres, Rust, and FastAPI on private networks.
3. Store environment secrets in the hosting platform's secret manager instead of a checked-in file.
4. Configure automated Postgres backups and test restores before storing production data.
5. Keep one Rust API replica until per-user rate limits use shared storage. Add email verification and password recovery before open public registration.
