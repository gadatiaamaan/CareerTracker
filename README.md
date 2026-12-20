# MyCareerTrack

[![CI](https://github.com/gadatiaamaan/MyCareerTrack/actions/workflows/ci.yml/badge.svg)](https://github.com/gadatiaamaan/MyCareerTrack/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Java 21](https://img.shields.io/badge/Java-21-orange)
![Spring Boot 3.5](https://img.shields.io/badge/Spring%20Boot-3.5-6DB33F)
![React 19](https://img.shields.io/badge/React-19-61DAFB)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-336791)

> Built by [gadatiaamaan](https://github.com/gadatiaamaan)

MyCareerTrack is an open-source, single-user job search tracker. It keeps your whole search in one place (companies, postings, deadlines, interviews, notes, and follow-ups), and it uses your profile to tailor a resume and cover letter to each posting **without inventing anything you didn't enter**.

It's a full-stack application: a React + TypeScript frontend, a Spring Boot REST API, PostgreSQL, and optional AI features (OpenAI, or Google Gemini's free tier). Run it on your own computer with no login, or host it as a single Docker image behind a password.

![MyCareerTrack dashboard](docs/screenshots/dashboard.png)

| | |
|---|---|
| **The short version** | [Overview](docs/OVERVIEW.md): what it does and how it's built, in two minutes |
| **Try it now** | [Live demo](https://mycareertrack.netlify.app): sample data, in your browser, nothing to install |
| **Use it yourself** | [Setup Guide](docs/SETUP.md): run it with one Docker command, or host it on Render |
| **Learn the app** | [User Guide](docs/USER_GUIDE.md): every screen, with screenshots |
| **Try every feature** | [Testing walkthrough](TESTING.md) using the built-in sample data |
| **How it should behave** | [Product requirements](prd.md): status rules, data model, acceptance checks |

### Quick start

With [Docker Desktop](https://www.docker.com/products/docker-desktop/) running:

```bash
git clone https://github.com/gadatiaamaan/MyCareerTrack.git
cd MyCareerTrack
docker compose --profile app up -d --build
```

Open http://localhost:8080 and choose **Load sample data** to explore, or start adding your own applications. AI features are optional; see [Turn on the AI features](docs/SETUP.md#turn-on-the-ai-features).

## Screenshots

| | |
|---|---|
| ![Job detail with profile match, cover letter, and interviews](docs/screenshots/job-detail.png) | ![A tailored resume, ready to print](docs/screenshots/tailored-resume.png) |
| **Job detail:** pipeline, profile match, cover letter, interviews, notes | **Tailored resume** built only from your real profile, printable as PDF |
| ![Autofilling an application from a posting](docs/screenshots/new-application-autofill.png) | ![Scheduling an interview from an invitation email](docs/screenshots/new-interview-autofill.png) |
| **Autofill** an application from a link or pasted posting | **Paste an interview invitation**: round, date, notes, and job filled in |
| ![Reviewing a LinkedIn import](docs/screenshots/profile-import-preview.png) | ![Settings: sample data and your data](docs/screenshots/settings.png) |
| **Import your profile** from LinkedIn or a resume, with a preview | **Settings:** load or remove sample data, or start fresh |

---

## Highlights

- **Truthful AI tailoring.** The model only chooses and rewords; the server assembles every resume from your real profile entries and drops any skill you don't have. A test checks this, and another checks that your email and phone never appear in a prompt.
- **Import your profile** from a resume PDF, LinkedIn's "Save to PDF", LinkedIn's official data-export ZIP (parsed without AI), or pasted text, with a preview before anything is saved and automatic de-duplication.
- **Built for a real search:** follow-ups planned when you apply, a weekly application goal, interview rate, status history, and a CSV export that doubles as an unemployment work-search log.
- **Data rules enforced twice:** status values, unique company names, and cascades are database constraints as well as service logic. Applied dates follow documented rules (see [`prd.md`](prd.md)).
- **Try it in one click, then make it yours.** Load a complete fictional job search that exercises every feature, then remove just the sample data (anything you added is kept) or delete everything and start fresh.
- **Hosting-ready:** one Docker image, a one-click Render Blueprint, password sign-in with rate limiting and session fixation protection, SSRF-safe URL fetching, a health check, and a self-resetting public demo.
- **Tested:** 100+ backend tests against real PostgreSQL (Testcontainers) with a fake AI client, plus Playwright browser checks of every flow. CI runs on every push.

---

## Features

### Dashboard

- Status summary cards for every status: Wishlist, Applied, Interview, Offer, Rejected, and Withdrawn.
- Upcoming deadlines: Wishlist jobs due within the next 3 days.
- Overdue: Wishlist jobs whose deadline has passed, so you can apply late or mark them withdrawn.
- Upcoming interviews scheduled within the next 7 days.
- Follow-ups due, most overdue first.
- Weekly progress against your goal, total applications, interview rate, and offers.
- Direct links from each dashboard item to the related job detail page.

### Job Application Tracking

- Create, view, edit, and delete job applications.
- Track job title, company, status, description, cover letter, applied date, deadline, job URL, source, salary range, and creation timestamp.
- Six statuses: **Wishlist**, **Applied**, **Interview**, **Offer**, **Rejected**, **Withdrawn**.
- Applied date fills itself in when a job moves to Applied, Interview, Offer, or Rejected, and is cleared for Wishlist jobs.
- Duplicate warning when a job URL matches one you've already saved (ignoring tracking parameters, letter case in the host, and trailing slashes).
- Update status directly from the job detail page via a visual pipeline stepper.
- Archive and unarchive jobs to keep your active list focused.
- Active/Archived tab navigation on the All Jobs page.
- Paginated job list (10 per page), searchable by job title or company name.
- Filter by status or by company.
- Sort by deadline or entry date, ascending or descending.
- Deadline urgency labels: Today, Tomorrow, overdue, or in N days.
- Job detail tabs for Overview, Description, Resume, Cover Letter, Interviews, and Notes.
- Inline per-job notes with timestamps; notes can be edited.
- Status history ("Activity"); a rejected job's pipeline shows how far it got.
- Follow-up date per job: set automatically a week after you apply, with quick "in 3 days" / "in 1 week" / "done" buttons.
- CSV export of all applications, this week, last week, or the last 30 days.

### Profile

- Contact details, summary, skills, and a weekly application goal.
- Experience, projects, education, certifications, and volunteering, each reorderable, with one resume bullet per line.
- A profile-strength checklist that shows what tailoring still needs.
- Import from a PDF, a LinkedIn data-export ZIP, or pasted text. You review a preview, uncheck what you don't want, and existing entries are skipped.

### AI Features (optional, need `OPENAI_API_KEY`)

- **Autofill everywhere it fits:**
  - a new application from a job link, or from posting text pasted from any site (including LinkedIn, which blocks automated access, and postings that have closed);
  - the empty fields of a saved job, without overwriting anything you entered;
  - a new interview from a pasted invitation email: round, date (including "next Thursday"), time, link, and interviewers, matched to the right tracked job;
  - a new company's name and notes from its website.
- **Fit analysis:** a 0–100 match score with matched and missing skills, strengths, gaps, and what to emphasize.
- **Tailored resume:** generated from your profile for one posting, editable, and printable or savable as a letter-size PDF.
- **Cover letter:** drafted from the posting and your profile and saved on the job.
- AI endpoints return a clear `503` when not configured, `502` when the AI service fails, and `422` with a helpful message when a page can't be read.

### Rich-Text Description Editing

- Markdown toolbar on the Description field (New Application and Edit Job pages).
- Buttons: **Bold**, *Italic*, Underline, H1, H2, Bullet list.
- Toolbar buttons wrap selected text or insert markers at the cursor.
- Inline formats toggle off if the selection is already wrapped.
- "Markdown supported" hint below the field.

### Company Management

- Create, view, edit, and delete companies.
- Company names are unique (ignoring case), and a company with jobs can't be deleted by accident.
- Store company name and free-text notes.
- Reusable Add Company modal — available from both the Companies page and the New Application form.
- Search and A–Z / Z–A sort on the Companies page.
- Click a company card to view jobs filtered to that company.
- Deterministic color avatars for quick visual scanning.

### Interview Tracking

- Create, view, edit, and delete interview rounds.
- Link each interview to a tracked job application.
- Store round name, interview date, notes, and job/company context.
- Quick round-name presets: Phone Screen, Technical, System Design, Hiring Manager, Portfolio, Onsite/Final.
- Paste a job URL when scheduling an interview to auto-match an existing tracked job, or paste the invitation email to fill in the whole form (AI).
- Interviews list grouped by date with Upcoming, Past, and All tabs.
- Up-next callout for the closest scheduled interview.
- Interview detail page with inline notes editing — add or update notes without leaving the page.

### Sample Data and Settings

- **Load sample data** (Dashboard or Settings) into an empty tracker: Morgan Ellis, a fictional full-stack engineer, with a complete profile, 18 companies, and 19 jobs covering every status, overdue and upcoming deadlines, follow-ups due, interviews this week, fit analyses, tailored resumes, cover letters, edited notes, archived jobs, and a duplicate posting. Dates are relative to today, so it always looks current.
- **Remove sample data** deletes only the sample rows. Your own jobs and companies, notes or interviews you added to sample jobs, a sample company you applied to, and a sample profile you edited are all kept.
- **Delete all data** (type `DELETE` to confirm) empties the tracker so you can start your own search.
- **Sample files** (Settings, and one-click links in each autofill and import box): a job posting, an interview invitation, a resume PDF and text, and a LinkedIn data export. See [`TESTING.md`](TESTING.md) for a feature-by-feature walkthrough.

### Notes

- Per-job timestamped notes, shown newest first on the Job Detail page.
- Inline note composer on the Job Detail page (⌘/Ctrl + Enter to save).
- Interview notes, saved with each interview round.
- Inline add/edit for interview notes directly on the Interview Detail page.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, TypeScript |
| Routing | React Router v6 |
| Styling | Tailwind CSS v4 |
| UI Components | shadcn/ui-style components |
| Backend | Spring Boot 3.5, Java 21, Maven |
| Persistence | Spring Data JPA, Hibernate |
| Database | PostgreSQL 17 (Docker Compose) |
| Migrations | Flyway |
| Security | Spring Security (optional password sign-in) |
| AI | Spring AI + OpenAI (`gpt-4o-mini`) behind an `AiClient` interface |
| Scraping / PDF | Jsoup, Apache PDFBox |
| HTTP Client | Native `fetch` (no Axios) |
| Testing | JUnit 5, MockMvc, Testcontainers; Playwright for browser checks |
| Deployment | Docker (multi-stage build), GitHub Actions CI |

---

## Project Structure

```
MyCareerTrack/
├── .github/workflows/ci.yml           # CI: backend tests, frontend lint and build
├── frontend/                          # React + Vite frontend
│   └── src/
│       ├── api/                       # API client modules (one file per resource + client.ts)
│       ├── components/                # Shared UI (cards, modals, forms, toasts); job/ and profile/ feature components
│       ├── hooks/                     # Shared React hooks (toasts)
│       ├── lib/                       # Helpers: dates, statuses, avatars, form styles, profile, resume parsing
│       └── pages/                     # Route-level page components
├── server/                            # Spring Boot backend
│   └── src/main/java/.../
│       ├── controller/                # REST controllers
│       ├── service/                   # Business logic (imports/ for profile import)
│       ├── ai/                        # AiClient interface and OpenAI implementation
│       ├── repository/                # JPA repositories
│       ├── model/                     # JPA entities
│       ├── dto/                       # Request/response DTOs
│       ├── config/                    # Security, CORS, SPA serving, clock
│       ├── sample/                    # Sample data, data management, and the "demo" profile
│       ├── exception/                 # Global error handling
│       └── resources/db/migration/    # Flyway SQL migrations
├── docs/                              # Overview, User Guide, Setup Guide, and screenshots
├── UI Designs/                        # Static HTML screen mockups
├── Dockerfile                         # Production image (frontend bundled into the JAR)
├── docker-compose.yml                 # Local PostgreSQL (+ the app with --profile app)
├── MyCareerTrack.postman_collection.json
└── CLAUDE.md                          # AI assistant guidance
```

---

## Getting Started

This section is for developers. To simply use the app, the [Setup Guide](docs/SETUP.md) is shorter.

### Prerequisites

- Java 21
- Maven (or use the included `./mvnw` wrapper)
- Docker (for PostgreSQL and the backend tests)
- [Bun](https://bun.sh), or Node.js 20.19+ / 22.12+ with npm
- Optional: an OpenAI API key for the AI features

### 1. Clone the Repository

```bash
git clone https://github.com/gadatiaamaan/MyCareerTrack.git
cd MyCareerTrack
```

### 2. Start PostgreSQL

```bash
docker compose up -d
```

This starts PostgreSQL 17 on `localhost:5432` with a `mycareertrack` database (user `postgres`, password `1234`). Data persists in the `mycareertrack_mycareertrack-pgdata` Docker volume.

To use your own PostgreSQL instead, set `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD`.

### 3. Configure Environment Variables (optional)

Copy `server/.env.example` to `server/.env` and paste your OpenAI key ([get one here](https://platform.openai.com/api-keys)) to enable the AI features. Without a key everything else works, and the AI buttons say why they're off.

```bash
OPENAI_API_KEY=sk-your-key-here
```

**Free option:** any OpenAI-compatible provider works. For Google Gemini's free tier, get a key at [aistudio.google.com](https://aistudio.google.com/apikey) and use the commented Gemini lines in `server/.env.example` (`gemini-3.5-flash-lite` is fast and reliable on the free tier; larger Flash models are often overloaded). Google may use free-tier requests to improve its products; your email and phone are never sent.

Spring Boot does not load `.env` files automatically. Export the variables before starting the server:

```bash
export $(grep -v '^#' server/.env | xargs)
```

| Variable | Default | Purpose |
|---|---|---|
| `OPENAI_API_KEY` | _(unset)_ | Enables the AI features |
| `OPENAI_MODEL` | `gpt-4o-mini` | Chat model |
| `OPENAI_BASE_URL` | `https://api.openai.com` | Any OpenAI-compatible endpoint |
| `DB_URL` | `jdbc:postgresql://localhost:5432/mycareertrack` | Database JDBC URL |
| `DB_USERNAME` | `postgres` | Database user |
| `DB_PASSWORD` | `1234` | Database password |
| `DATABASE_URL` | _(unset)_ | `postgres://user:password@host:port/db` as given by Render, Railway, Heroku, or Fly.io; used when `DB_URL` is unset |
| `APP_PASSWORD` | _(unset)_ | Requires sign-in. **Set it whenever the app is reachable by anyone else** |
| `SESSION_COOKIE_SECURE` | `false` | Set `true` when served over HTTPS |
| `SESSION_TIMEOUT` | `14d` | How long a sign-in lasts |
| `PORT` | `8080` | HTTP port |
| `FORWARD_HEADERS_STRATEGY` | `none` | Set `native` behind a reverse proxy or load balancer |
| `DEMO_RESET_CRON` | _(unset)_ | Makes a public demo: with the `demo` profile, resets to the sample data on start and on this schedule (e.g. `0 0 * * * *` hourly) |
| `CORS_ALLOWED_ORIGIN` | `http://localhost:5173` | Only needed if the frontend is served from a different origin |

In development the Vite dev server proxies `/api` to `http://localhost:8080`, so the frontend needs no configuration.

### 4. Start the Backend

```bash
cd server
./mvnw spring-boot:run
```

The API runs on `http://localhost:8080`. Flyway migrations run automatically on startup.

Want sample data to explore? Open the app and choose **Load sample data** on the Dashboard (or in Settings). When you're done exploring, **Remove sample data** in Settings keeps anything you added, and **Delete all data** starts you fresh.

To load it automatically on first start, use the `demo` profile:

```bash
./mvnw spring-boot:run -Dspring-boot.run.profiles=demo
```

It only loads into an empty database, and once you remove or delete it, it isn't loaded again. All names and companies are fictional (`example` domains, `555` phone numbers).

### 5. Start the Frontend

```bash
cd frontend
bun install
bun run dev
```

The app runs on `http://localhost:5173`.

---

## Commands

### Backend

```bash
cd server
./mvnw spring-boot:run      # start dev server (port 8080)
./mvnw test                 # run tests (uses a throwaway Testcontainers database; Docker required)
./mvnw package              # build JAR
```

### Frontend

```bash
cd frontend
bun run dev                 # start dev server (port 5173)
bun run build               # type-check and production build
bun run lint                # lint
```

---

## Hosting

The `Dockerfile` builds the frontend and bundles it into the Spring Boot JAR, so one container serves both the app and the API from the same origin.

```bash
# Run the app and its database locally from the image:
docker compose --profile app up -d --build      # http://localhost:8080

# Or build the image for any container host:
docker build -t mycareertrack .
docker run -p 8080:8080 \
  -e DB_URL=jdbc:postgresql://<host>:5432/mycareertrack -e DB_USERNAME=... -e DB_PASSWORD=... \
  -e APP_PASSWORD=<a long passphrase> -e SESSION_COOKIE_SECURE=true -e FORWARD_HEADERS_STRATEGY=native \
  -e OPENAI_API_KEY=sk-... mycareertrack
```

It runs on any host that runs a container and offers PostgreSQL (Render, Railway, Fly.io, a VPS). Use the platform's managed PostgreSQL and HTTPS.

Checklist:

- Set `APP_PASSWORD`. Without it, anyone with the link can read and change your data and spend your OpenAI credits.
- Set `SESSION_COOKIE_SECURE=true` (HTTPS) and `FORWARD_HEADERS_STRATEGY=native` (behind the platform's proxy).
- The health check is `GET /api/health`.

**Public demo for recruiters:** run a separate instance with `SPRING_PROFILES_ACTIVE=demo` and `DEMO_RESET_CRON=0 0 * * * *` on its own database, so visitors' changes are wiped hourly. Leave `OPENAI_API_KEY` unset there unless you are comfortable paying for visitors' AI requests; the app shows visitors that AI is off in the demo, and the sample jobs already include example AI results.

### Deploy to Render

[`render.yaml`](render.yaml) is a Render Blueprint for your private tracker: the Docker web service, a PostgreSQL database, a generated `APP_PASSWORD`, and the HTTPS and proxy settings.

1. Push the repository to GitHub.
2. In Render, choose **New → Blueprint**, select the repository, and paste your `OPENAI_API_KEY` when asked (or leave it empty).
3. When the deploy finishes, open the service's **Environment** tab to copy the generated `APP_PASSWORD`, then sign in at the service URL.

Good to know before relying on it:

- **Free web services sleep** after 15 idle minutes; the next visit takes about a minute to wake.
- **Free databases expire 30 days after creation**, and Render allows one free database per workspace. For your real search, switch the database to a paid plan, or export your data regularly (see Backup and Restore).
- The Blueprint also contains a commented-out public demo service. Uncomment it to host a resetting demo with AI turned off; one of the two databases must then be on a paid plan.
- **Sleeping also signs you out,** because sessions are kept in the server's memory.
- The app reads Render's `DATABASE_URL` directly, and `JAVA_TOOL_OPTIONS` keeps the JVM within the free plan's 512 MB.

### Browser demo on Netlify

[`netlify.toml`](netlify.toml) publishes the [live demo](https://mycareertrack.netlify.app): the same React app, built with `VITE_DEMO=true`, with a stand-in for the API that runs in the visitor's browser ([`frontend/src/demo`](frontend/src/demo)). It opens instantly and needs no application server. The stand-in follows the same status, follow-up, and dashboard rules as the Java services; changes last until the tab is closed. Run its tests with `cd frontend && bun run test`.

The AI features work in the demo too: autofill from links, pasted postings, interview emails, and company websites, the profile match, tailored resumes, and cover letters. They go through one Netlify function ([`frontend/netlify/functions/ai.mjs`](frontend/netlify/functions/ai.mjs)) to Google Gemini's free tier, so the key never reaches the browser. To turn them on, add an environment variable in Netlify and redeploy:

| Variable | Value |
|---|---|
| `DEMO_GEMINI_KEY` | A key from [Google AI Studio](https://aistudio.google.com/apikey). Use a Google project without billing, so it can't cost anything, and not the one your own copy uses, because the free limit is per project |
| `DEMO_GEMINI_MODEL` | _(optional)_ Another Gemini model; default `gemini-3.5-flash-lite` |

Each visitor can make 10 AI requests every 3 minutes. When the day's free limit is used up, the app says so and points to a saved example. Without a key, the demo shows AI as off. The profile's contact details are never sent. Links are read only from public addresses. Profile import shows a saved result for the sample files instead of sending anyone's resume to the free tier.

---

## Backup and Restore

Back up the whole database to a file (run from anywhere; the container must be running):

```bash
docker exec mycareertrack-postgres pg_dump -U postgres -Fc mycareertrack > mycareertrack-$(date +%F).dump
```

Restore a backup, replacing the current data:

```bash
docker exec -i mycareertrack-postgres pg_restore -U postgres -d mycareertrack --clean --if-exists --no-owner < mycareertrack-YYYY-MM-DD.dump
```

Stop the backend before restoring. Keep backups somewhere other than the Docker volume.

For a hosted database, copy its external connection URL from the provider (on Render: the database's **Connect → External Database URL**) and run the same tools against it, for example with Docker's `postgres:17` image:

```bash
docker run --rm postgres:17 pg_dump -Fc "<external database URL>" > mycareertrack-$(date +%F).dump
```

---

## API Reference

### Dashboard

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/dashboard/summary` | Status counts, upcoming and overdue deadlines, upcoming interviews (7 days), follow-ups due, and weekly stats |

### Jobs

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/jobs` | Paginated job list |
| `GET` | `/api/jobs/{id}` | Single job with interviews and notes |
| `POST` | `/api/jobs` | Create a job |
| `PUT` | `/api/jobs/{id}` | Update a job |
| `PATCH` | `/api/jobs/{id}/archive` | Archive or unarchive a job |
| `DELETE` | `/api/jobs/{id}` | Delete a job |
| `POST` | `/api/jobs/{jobId}/notes` | Add a note to a job |
| `PUT` | `/api/jobs/{jobId}/notes/{noteId}` | Edit a note |
| `DELETE` | `/api/jobs/{jobId}/notes/{noteId}` | Delete a note |
| `PATCH` | `/api/jobs/{id}/follow-up` | Set or clear the follow-up date |
| `GET` | `/api/jobs/export` | CSV export (`from`, `to`, `includeArchived`) |
| `GET` | `/api/jobs/status/count` | Job counts by status |
| `GET` | `/api/jobs/archived/count` | Count of archived jobs |
| `GET` | `/api/jobs/by-url?url=` | Look up a job by its saved URL |
| `GET` | `/api/jobs/duplicates?url=` | Other jobs saved for the same posting |
| `POST` | `/api/jobs/autofill` | AI-extract job details from a posting URL |
| `POST` | `/api/jobs/extract` | AI-extract job details from pasted posting text |
| `POST` | `/api/jobs/cover-letter` | AI cover letter draft for an unsaved job |
| `POST` | `/api/jobs/{id}/fit` | Analyze how well the profile fits the job |
| `POST` | `/api/jobs/{id}/resume` | Generate a tailored resume |
| `PUT` | `/api/jobs/{id}/resume` | Save an edited resume |
| `POST` | `/api/jobs/{id}/cover-letter` | Generate and save a cover letter from the profile |

`GET /api/jobs` query parameters:

| Parameter | Default | Description |
|---|---|---|
| `page` | `0` | Zero-based page number |
| `size` | `10` | Page size (max 500) |
| `search` | — | Search by job title or company name |
| `status` | — | Filter by application status |
| `sortBy` | `deadline` | `deadline` or `createdAt` |
| `sortDir` | `asc` | `asc` or `desc` |
| `companyId` | — | Filter by company |
| `archived` | `false` | `true` to fetch archived jobs |

### Companies

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/companies` | List companies |
| `GET` | `/api/companies/{id}` | Get a company |
| `POST` | `/api/companies` | Create a company |
| `PUT` | `/api/companies/{id}` | Update a company |
| `DELETE` | `/api/companies/{id}` | Delete a company (only if it has no jobs) |
| `POST` | `/api/companies/autofill` | AI-read a company website into `{ companyName, about }`; body `{ "url": "..." }` |

### Interviews

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/interviews` | List interviews (filter with `?jobId=`) |
| `GET` | `/api/interviews/{id}` | Get an interview |
| `POST` | `/api/interviews` | Create an interview |
| `PUT` | `/api/interviews/{id}` | Update an interview |
| `DELETE` | `/api/interviews/{id}` | Delete an interview |
| `POST` | `/api/interviews/extract` | AI-read a pasted invitation into round, date, company, job title, and notes; body `{ "text": "..." }` |

### Profile

| Method | Endpoint | Description |
|---|---|---|
| `GET` / `PUT` | `/api/profile` | Get / save the profile |
| `POST` | `/api/profile/entries` | Add an entry |
| `PUT` / `DELETE` | `/api/profile/entries/{id}` | Update / delete an entry |
| `PUT` | `/api/profile/sections/{section}/order` | Reorder a section |
| `POST` | `/api/profile/import/pdf` | Preview an import from a PDF (multipart `file`) |
| `POST` | `/api/profile/import/linkedin` | Preview an import from a LinkedIn export ZIP (multipart `file`) |
| `POST` | `/api/profile/import/text` | Preview an import from pasted text |
| `POST` | `/api/profile/import/apply` | Save a reviewed import |

### App Data

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/app` | `{ aiEnabled, publicDemo, data }` with data counts and whether sample data is loaded |
| `POST` | `/api/app/sample-data` | Load the sample data (201); `409` unless the tracker is empty |
| `DELETE` | `/api/app/sample-data` | Remove only the sample data; returns what was removed |
| `POST` | `/api/app/delete-all-data` | Delete everything; body `{ "confirm": "DELETE" }` |

### Auth and Health

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/auth/status` | Whether sign-in is enabled and the session is signed in |
| `POST` | `/api/auth/login` | Sign in with `{ "password": "..." }` |
| `POST` | `/api/auth/logout` | Sign out |
| `GET` | `/api/health` | Health check (database included) |

### Error Response Format

```json
{
  "status": 404,
  "error": "Not Found",
  "message": "Job not found"
}
```

Validation errors, malformed JSON, and invalid path or query values return `400`; validation messages are joined in the `message` field. Conflicts with existing data (a duplicate company name, deleting a company that has jobs) return `409`. Input that can be read but not used (an unreadable page or PDF) returns `422`. Without a session when sign-in is enabled: `401`; too many failed sign-ins: `429`.

---

## Data Model

### Company

| Column | Type | Notes |
|---|---|---|
| `id` | BIGINT | PK |
| `company_name` | VARCHAR(255) | Required, unique (ignoring case) |
| `about` | TEXT | Optional |

### Job

| Column | Type | Notes |
|---|---|---|
| `id` | BIGINT | PK |
| `job_title` | VARCHAR(255) | Required |
| `job_description` | TEXT | Optional |
| `cover_letter` | TEXT | Optional |
| `applied_status` | VARCHAR(50) | `Wishlist` / `Applied` / `Interview` / `Offer` / `Rejected` / `Withdrawn` |
| `applied_date` | DATE | Optional |
| `deadline` | DATE | Optional |
| `job_url` | VARCHAR(2048) | Optional |
| `job_source` | VARCHAR(100) | Optional |
| `salary_range` | VARCHAR(100) | Optional |
| `follow_up_date` | DATE | Optional |
| `tailored_resume` | TEXT | Optional |
| `fit_analysis` | JSONB | Optional |
| `archived` | BOOLEAN | Default `false` |
| `created_at` | TIMESTAMP | Set on insert |
| `company_id` | BIGINT | FK → Company |

### Interview

| Column | Type | Notes |
|---|---|---|
| `id` | BIGINT | PK |
| `round_name` | VARCHAR(100) | Required |
| `interview_date` | DATE | Optional |
| `notes` | TEXT | Optional |
| `job_id` | BIGINT | FK → Job |

### Note

| Column | Type | Notes |
|---|---|---|
| `id` | BIGINT | PK |
| `note` | TEXT | Required |
| `created_at` | TIMESTAMP | Set on insert |
| `updated_at` | TIMESTAMP | Set on edit |
| `job_id` | BIGINT | FK → Job |

### Status Change, Profile, Profile Entry

- `status_changes`: `job_id`, `from_status`, `to_status`, `changed_at`. Deleted with the job.
- `profile`: a single row with contact details, `summary`, `skills` (text array), and `weekly_goal`.
- `profile_entries`: `section` (experience, project, education, certification, volunteer), `title`, `organization`, `location`, `start_date`, `end_date`, `is_current`, `description`, `url`, `position`.

See [`prd.md`](prd.md) for every column and rule.

---

## Known Limitations / Good First Issues

- Browser (Playwright) checks have been run by hand, but are not yet part of the repository or CI.
- Past status-change dates can't be edited yet (see `prd.md`, Future Enhancements).
- The layout targets desktop browsers.

---

## License

[MIT](LICENSE)

---

## Contributing

1. Fork the repository.
2. Create a feature branch.
3. Make a focused change. Check `prd.md` for the expected behavior and `UI Designs/` before touching page layouts.
4. Keep backend API calls in the Controller → Service → Repository structure; use DTOs, not entities.
5. Keep frontend HTTP calls inside `frontend/src/api/`.
6. Add a new Flyway migration for any schema change; never edit one that has already been applied.
7. Run `./mvnw test` and `bun run lint && bun run build` before opening a pull request.
8. Never let AI output add facts to a resume; build resumes from profile entries (see `TailoringService`).
9. Open a pull request with a short description and screenshots for UI changes.
