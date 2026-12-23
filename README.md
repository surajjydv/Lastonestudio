# LAST ONE STUDIO

Digital platform for **LAST ONE STUDIO**, combining commercial media production services, a creative academy, supervised internships, and an internal project management hub.

## Features

- **Client Service Marketplace (`index.html`, `services.html`, `packages.html`, `service-catalog.js`, `marketplace.js`)**: One centralized service catalog preserves the existing 8 category IDs and adds digital PR, personal branding, political campaign support, Meta Ads, lead generation, product growth, creator collaborations, social management, and campaign production. Dedicated Services and Packages pages reuse the same catalog, pricing, filters, and package builder; service cards include INR starting prices or custom quotations, deliverables, timelines, revision policies, optional add-ons, and booking links.
- **Media & Production Showcase**: Dedicated pages for film production, commercials, photography and videography, post-production, digital creative, and concept portfolio studies.
- **Client Enquiry & Portal (`start-project.html`, `client-portal.html`)**: Submit project briefs, review studio quotations, approve scopes, track delivery milestones, access QA-approved deliverables, and submit closing feedback.
- **Creative Academy (`academy.html`, `login.html`)**: 24 courses across filmmaking, post-production, photography, design, and digital marketing — including free courses open to every registered user and paid online cohorts in INR.
- **Direct Internship Program (`internships.html`)**: 12 internship tracks with independent portfolio and screening assessment applications (course enrollment is optional).
- **Student & Intern Portal (`student-portal.html`)**: Manage course progress, internship applications, and assigned practice or supervised client tasks.
- **Role-Based Portals**: Dedicated experiences for Clients (`client-portal.html`), Students & Interns (`student-portal.html`), and internal Studio Staff (`studio-pm.html`) supporting `OWNER`, `ADMIN`, `PM`, and `MENTOR` permission scopes with an `audit_events` trail.

## Architecture

- **Frontend**: Vanilla HTML pages in `frontend/`, stylesheets in `frontend/css/`, and ES modules in `frontend/js/`. Static pages share the centralized catalog where applicable; agency Services and Packages are available as dedicated pages alongside the homepage.
- **Backend**: Node.js HTTP server in `backend/server.js`, with database, authentication, permissions, and API routes in `backend/src/`.
- **Persistence**: Local SQLite database (`data/lastone.db`) by default, or Supabase Postgres when `SUPABASE_DB_URL` is configured. Both are seeded on first startup with catalog and demo data where enabled.

```text
frontend/
  css/
  js/
backend/
  server.js
  src/
tests/
docs/
```

## Setup

Requires **Node.js 22+** (built-in `node:sqlite`).

```bash
git clone <repository-url>
cd "lastone studio"
npm run dev
```

For a normal (non-watch) start:

```bash
npm start
```

Open `http://127.0.0.1:3000`.
If port `3000` is already in use, set another port before starting (PowerShell: `$env:PORT=3001; npm run dev`).

### Verify

```bash
npm test
```

### Supabase and custom authentication

The backend connects to Supabase Postgres with `SUPABASE_DB_URL` from `.env.example`; use the Transaction Pooler connection string for Vercel. The Supabase publishable and secret API keys are not used by this direct PostgreSQL connection. Keep the database password and all other credentials in `.env` locally or in the deployment platform's environment settings—never in frontend code or Git.

For local setup, copy `.env.example` to `.env` and replace the database URL with the complete connection string from Supabase Dashboard > Connect. `SUPABASE_SSL_MODE=verify-full` is the default and requires the project CA certificate. The sample file contains placeholders only; `.env` is git-ignored. The backend applies `supabase/schema.sql` on startup and revokes direct Data API access to application tables while the backend uses the database owner connection. To preserve existing local records, before the first app start run `npm run migrate:supabase` once against an empty Supabase database; this copies SQLite data without deleting the local database. Custom signup verification and password-reset OTP use Resend: configure `RESEND_API_KEY`, either a verified sender address in `RESEND_FROM` or a verified `RESEND_EMAIL_DOMAIN` (which uses `hello@<domain>`), and an `APP_SECRET` with at least 32 characters. Keep the Resend API key server-side in `.env` or your deployment environment. Google sign-in requires a Google OAuth client ID and secret, with an authorized callback URL matching `GOOGLE_REDIRECT_URI` (for example, `https://your-domain/api/auth/google/callback`).

The public support assistant uses Gemini 3.1 Flash-Lite when `GEMINI_API_KEY` is configured; without it, the chat remains available in quick-help mode. Google lists this model's free tier with usage limits and notes that free-tier prompts may be used to improve Google products. The chat discloses this and advises visitors not to submit sensitive information. Keep the key server-side in `.env` or Vercel Environment Variables, never in frontend code or Git.

## Usage

- **Client Enquiries**: Submit a brief on `/start-project.html` or sign in at `/client-portal.html` (demo button available for quick preview).
- **Students & Interns**: Browse `/academy.html` or `/internships.html`, then track progress and submit task deliverables in `/student-portal.html`. Paid Academy lessons require an existing enrollment, while free course material remains available as configured.
- **Producers & Mentors**: Open `/studio-pm.html` to quote enquiries, create projects, assign ranked contributors, review deliverables, and evaluate talent.
- **Authentication**: Use the `Portals` menu to access client, student, intern, and studio sign-in flows.
- **Internships**: Search tracks by title or eligibility and filter by division. Apply with a portfolio and practical response, then view application status, screening scores, and mentor feedback on the same page. Guest applicants can register with their application email to track progress.

## Deployment

1. Provision a Node.js 22.5+ host. Use Supabase Postgres for persistent storage on serverless hosts.
2. Configure environment variables:
   - `NODE_ENV=production` (disables demo auth/seeding and enables `Secure` cookies)
   - `SEED_DEMO_DATA=false` when local preview demo accounts should be disabled explicitly
   - `OWNER_BOOTSTRAP_EMAIL` and `OWNER_BOOTSTRAP_PASSWORD` (min 12 chars in production; bootstraps the first `OWNER` account on startup if none exists)
   - `OWNER_BOOTSTRAP_NAME` (optional display name for the initial owner)
   - `SUPABASE_DB_URL` (Supabase Transaction Pooler URL; required for persistent Vercel deployments)
   - `SUPABASE_SSL_MODE=require`, or keep the default `verify-full` and set `SUPABASE_CA_CERT` to the project CA PEM; without a CA, `verify-full` prevents the API from starting. `SUPABASE_CA_CERT_PATH` is available when the certificate is stored as a file.
   - `APP_SECRET`, `RESEND_API_KEY`, `RESEND_FROM` or `RESEND_EMAIL_DOMAIN`, and Google OAuth settings as needed for custom auth
   - `GEMINI_API_KEY` (optional; enables generative support replies) and `SUPPORT_CHAT_RATE_LIMIT_MAX` (optional; defaults to 8 requests per IP per minute)
   - `APP_BASE_URL` and `GOOGLE_REDIRECT_URI` set to the production HTTPS domain
   - `PORT=3000`, `HOST=0.0.0.0` for standalone Node hosting
   - `RATE_LIMIT_MAX=30` (optional per-IP limit per minute on auth and submission endpoints)
3. Configure the Vercel project to serve static files from `frontend/`; set environment variables in the deployment settings, not in frontend files.
   If an API request returns 503, check the Vercel Function logs for `API database initialization failed` and verify `SUPABASE_DB_URL` and the selected SSL configuration.
4. Back up the Supabase database regularly.
