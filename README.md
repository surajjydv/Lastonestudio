# LAST ONE STUDIO

Digital platform for **LAST ONE STUDIO**, combining commercial media production services, a creative academy, supervised internships, and an internal project management hub.

## Features

- **Client Service Marketplace (`index.html`, `service-catalog.js`, `marketplace.js`)**: Explore 7 creative service categories with configurable INR starting prices, deliverables, timelines, revision policies, an interactive Custom Package Builder with indicative estimates, and direct booking links.
- **Media & Production Showcase**: Dedicated pages for film production, commercials, photography and videography, post-production, digital creative, and concept portfolio studies.
- **Client Enquiry & Portal (`start-project.html`, `client-portal.html`)**: Submit project briefs, review studio quotations, approve scopes, track delivery milestones, access QA-approved deliverables, and submit closing feedback.
- **Creative Academy (`academy.html`)**: 17 courses across filmmaking, post-production, photography, design, and digital marketing with module tracking and practical assessments.
- **Direct Internship Program (`internships.html`)**: 12 internship tracks with independent portfolio and screening assessment applications (course enrollment is optional).
- **Student & Intern Portal (`student-portal.html`)**: Manage course progress, internship applications, and assigned practice or supervised client tasks.
- **Role-Based Portals**: Dedicated experiences for Clients (`client-portal.html`), Students & Interns (`student-portal.html`), and internal Studio Staff (`studio-pm.html`) supporting `OWNER`, `ADMIN`, `PM`, and `MENTOR` permission scopes with an `audit_events` trail.

## Architecture

- **Frontend**: Vanilla HTML pages in `frontend/`, stylesheets in `frontend/css/`, and ES modules in `frontend/js/`. The server preserves the existing page and asset URLs, so the UI and navigation remain unchanged.
- **Backend**: Zero-dependency Node.js HTTP server in `backend/server.js`, with database, authentication, permissions, and API routes in `backend/src/`.
- **Persistence**: Local SQLite database (`data/lastone.db`) seeded on first startup with courses, internship tracks, sample projects, and demo accounts.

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

## Usage

- **Client Enquiries**: Submit a brief on `/start-project.html` or sign in at `/client-portal.html` (demo button available for quick preview).
- **Students & Interns**: Browse `/academy.html` or `/internships.html`, then track progress and submit task deliverables in `/student-portal.html`.
- **Producers & Mentors**: Open `/studio-pm.html` to quote enquiries, create projects, assign ranked contributors, review deliverables, and evaluate talent.

## Deployment

1. Provision a Node.js 22.5+ host with persistent disk storage for `data/lastone.db`.
2. Configure environment variables:
   - `NODE_ENV=production` (disables demo auth/seeding and enables `Secure` cookies)
   - `OWNER_BOOTSTRAP_EMAIL` and `OWNER_BOOTSTRAP_PASSWORD` (min 12 chars in production; bootstraps the first `OWNER` account on startup if none exists)
   - `OWNER_BOOTSTRAP_NAME` (optional display name for the initial owner)
   - `PORT=3000`, `HOST=0.0.0.0`
   - `DB_PATH=/var/data/lastone.db` (optional override)
   - `RATE_LIMIT_MAX=30` (optional per-IP limit per minute on auth and submission endpoints)
3. Start the server with `npm start` behind an HTTPS reverse proxy (Nginx, Caddy, or platform TLS).
4. Back up `data/lastone.db` regularly using SQLite's online backup (`sqlite3 data/lastone.db ".backup /backups/lastone-$(date +%F).db"`).
