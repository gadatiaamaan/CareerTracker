# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

MyCareerTrack is a single-user personal job application tracker with a profile that powers AI-tailored resumes and cover letters. It runs locally with no sign-in, or hosted with one shared password (`APP_PASSWORD`).

**`prd.md` is the source of truth** for features, status rules, the data model, and acceptance checks. Read the relevant sections before planning or changing behavior. This file covers only how to build it. If the two disagree, or a request conflicts with the PRD, stop and ask.

## How to Work

- Show a plan before starting a larger change, split into small steps that can each be run and tested.
- Write tests for the PRD's acceptance checks along with the feature. Tick a check in `prd.md` only when its test passes or it has been verified by hand.
- Run `./mvnw test`, `bun run lint`, `bun run test`, and `bun run build` before calling a step done.
- Do not change the PRD's rules, add a major dependency, or build something from the PRD's Future Enhancements without asking.
- Keep this file current when commands, structure, or conventions change.

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Spring Boot 3.5, Java 21, Maven |
| ORM | Spring Data JPA + Hibernate |
| Database | PostgreSQL 17 (via Docker Compose) |
| Migrations | Flyway |
| Security | Spring Security (single-password session sign-in, only when `APP_PASSWORD` is set) |
| AI | Spring AI + OpenAI (`gpt-4o-mini`), behind the `AiClient` interface |
| HTML scraping | Jsoup |
| PDF text | Apache PDFBox |
| Backend tests | JUnit 5, MockMvc, Testcontainers |
| Frontend | React 19 + Vite, TypeScript |
| Styling | Tailwind CSS v4 |
| UI components | shadcn/ui |
| HTTP client | Native `fetch` (no Axios) |
| Hosting | Multi-stage `Dockerfile` (frontend bundled into the Spring Boot JAR) |

## Project Structure

```
MyCareerTrack/
├── .github/workflows/   # CI: backend tests, frontend lint and build
├── prd.md               # Product requirements: the source of truth for behavior
├── TESTING.md           # Manual feature walkthrough using the sample data
├── docs/                # OVERVIEW.md, USER_GUIDE.md, SETUP.md (with screenshots/); update them when screens, setup, or facts change
├── render.yaml          # Render Blueprint (private app; optional public demo)
├── netlify.toml         # Public demo: the frontend built with VITE_DEMO=true, plus one AI function
├── LICENSE              # MIT
├── docker-compose.yml   # Local PostgreSQL; `--profile app` also runs the built app image
├── Dockerfile           # Production image: builds the frontend, bundles it into the JAR
├── .dockerignore
├── server/              # Spring Boot Maven project
│   └── .env             # Local secrets (not committed); see Environment Setup
├── frontend/            # React + Vite + TypeScript app
└── UI Designs/          # Static HTML mockups for each page/screen
```

## Environment Setup

Start the database with `docker compose up -d` from the repository root.

The backend reads its configuration from environment variables; every variable has a local-development default.

| Variable | Default | Purpose |
|---|---|---|
| `DB_URL` | `jdbc:postgresql://localhost:5432/mycareertrack` | JDBC URL |
| `DB_USERNAME` | `postgres` | Database user |
| `DB_PASSWORD` | `1234` | Database password |
| `DATABASE_URL` | _(unset)_ | `postgres://user:pass@host:port/db` from a hosting platform; converted by `DatabaseUrlEnvironmentPostProcessor` when `DB_URL` is unset |
| `OPENAI_API_KEY` | _(unset)_ | Enables the AI endpoints |
| `OPENAI_BASE_URL` | `https://api.openai.com` | OpenAI-compatible endpoint (also used to point E2E runs at a mock) |
| `OPENAI_MODEL` | `gpt-4o-mini` | Chat model (the local `.env` uses Gemini `gemini-3.5-flash-lite` via `OPENAI_BASE_URL` and `SPRING_AI_OPENAI_CHAT_COMPLETIONS_PATH`) |
| `APP_PASSWORD` | _(unset)_ | Requires sign-in when set. Always set it when hosting |
| `SESSION_COOKIE_SECURE` | `false` | Set `true` behind HTTPS |
| `SESSION_TIMEOUT` | `14d` | Session lifetime |
| `PORT` | `8080` | HTTP port |
| `FORWARD_HEADERS_STRATEGY` | `none` | Set `native` behind a reverse proxy so client IPs and HTTPS are seen correctly |
| `AUTOFILL_ALLOW_PRIVATE_URLS` | `false` | Lets job-link autofill fetch local addresses (testing only) |
| `DEMO_RESET_CRON` | _(unset)_ | Public demo: with the `demo` profile, resets to the sample data on start and on this cron schedule. Also makes `/api/app` report `publicDemo` |
| `CORS_ALLOWED_ORIGIN` | `http://localhost:5173` | Frontend origin allowed by CORS (only needed when the frontend is served from another origin) |

Secrets go in `server/.env` (see `server/.env.example`). Spring Boot does **not** load `.env` files automatically, so export them before running the server:

```bash
export $(grep -v '^#' server/.env | xargs) && cd server && ./mvnw spring-boot:run
```

Alternatively, configure your IDE run configuration to load `server/.env` as environment variables.

The frontend calls the API at `/api` on its own origin. In development, Vite proxies `/api` to `http://localhost:8080` (override with `API_PROXY_TARGET`); in production the server serves the frontend itself. Set `VITE_API_BASE_URL` in `frontend/.env.local` only to call an API on another origin.

## Backend Commands

```bash
cd server
./mvnw spring-boot:run                                  # start dev server (port 8080)
./mvnw spring-boot:run -Dspring-boot.run.profiles=demo  # same, plus the sample data on first start (empty database only)
./mvnw test                                             # run all tests (requires Docker)
./mvnw test -Dtest=ClassName                            # run a single test class
./mvnw package                                          # build JAR
./mvnw clean                                            # clear stale build output
```

Backup and restore commands are in the README ("Backup and Restore").

Tests use Testcontainers to start a throwaway PostgreSQL container, so they never touch the development database. Docker must be running. Integration tests extend `IntegrationTestSupport` (truncates every table, `app_settings` included, before each test; helpers such as `createCompany`, `createJob`, `sendJson`) and get `FakeAiClient`, which returns canned answers and records prompts so tests can check what was sent.

### Migrations

Flyway migrations live in `server/src/main/resources/db/migration/` and follow the naming convention `V<version>__<description>.sql` (e.g. `V1__create_company_table.sql`). Flyway runs automatically on startup. Never edit a migration that has already been applied; add a new one instead. Never put sample data or secrets in the main migrations. The next free version is **V13**.

Rules that protect data are enforced by the database as well as the code (V9): the allowed status values (check constraint), unique company names on `lower(btrim(company_name))`, interviews and notes deleted with their job (`ON DELETE CASCADE`), and companies with jobs protected by the default restricting foreign key. A violation that slips past the services returns 409.

Sample data is created in Java by `sample/SampleData`, loaded from the UI (Dashboard or Settings, via `POST /api/app/sample-data`) or by the `demo` profile, and only into an empty tracker. Every sample row has `sample = true` (V12) so "Remove sample data" can delete just those; editing the sample profile clears its flag, and a sample company that gains a user's job is kept. Dates are relative to today, so it always has upcoming deadlines, follow-ups due, and interviews this week. When you change the sample data, keep `SampleDataApiTests`, `SampleFilesTests`, `TESTING.md`, and the files in `frontend/public/samples/` in step. The old SQL seed (V5) was removed; `spring.flyway.ignore-migration-patterns: "*:missing"` lets databases that applied it keep starting normally.

If you move or delete a migration file, run `./mvnw clean`. `spring-boot:run` does not clear `target/classes`, so a stale copy would still be applied.

## Docker and Hosting

```bash
docker build -t mycareertrack .                 # production image (frontend + backend)
docker compose --profile app up -d --build      # app + database at http://localhost:8080
```

Hosting checklist: set `APP_PASSWORD`, `SESSION_COOKIE_SECURE=true` behind HTTPS, `FORWARD_HEADERS_STRATEGY=native` behind a proxy, and the `DB_*` variables. The Netlify site is separate: a browser demo (`frontend/src/demo`) plus one function for its AI (`frontend/netlify/functions/ai.mjs`, key in `DEMO_GEMINI_KEY`). See the README for details.

## Frontend Commands

Requires Node.js 20.19+ or 22.12+ (Vite 8 and ESLint 10), or Bun. On this machine the system Node is 20.11, so Node 22 comes from nvm (`nvm use default`); bun is installed globally under it.

```bash
cd frontend
bun install                  # install dependencies
bun run dev                  # start dev server (port 5173)
bun run build                # type-check and production build
bun run lint                 # lint
```

## Architecture

### Backend

Standard Spring Boot layered architecture: `Controller → Service → Repository`. Package root: `com.gadatiaamaan.server`.

- `controller/` — REST controllers: `JobController`, `NoteController`, `CompanyController`, `DashboardController`, `InterviewController`, `ProfileController`, `AppController` (app info and data management), `AuthController`, `HealthController`
- `service/` — business logic. `AutofillService` extracts job details from a URL or pasted text, company details from a website, and interview details from a pasted invitation. `TailoringService` does fit analysis, tailored resumes, and cover letters. `ResumeFormatter` writes the resume text. `ProfileService` owns the profile and its entries. `ExportService` writes the CSV export. `AuthService` checks the password and rate-limits sign-in. `JobUrls` normalizes job URLs for duplicate detection; `PublicUrls` blocks fetching private addresses; `PageFetcher` fetches a public page's text (each redirect hop re-checked).
- `service/imports/` — profile import: `ProfileImportService` (PDF via PDFBox, pasted text, LinkedIn export, preview and apply), `LinkedInExportParser`, `CsvReader`, `MonthDates`.
- `ai/` — `AiClient` (the only way to call the model: `structured`, `text`, `isConfigured`), `OpenAiClient` (Spring AI implementation; 503 when unconfigured, 502 on failure), and `Texts` helpers.
- `sample/` — `SampleData` (the fictional Morgan Ellis job search; every row flagged `sample`), `DataService` (load, remove only sample rows, delete everything, data summary, the `sample_data_loaded_at` marker in `app_settings`), and `DemoMode` (`demo` profile: load once on first start, or reset on start and on `DEMO_RESET_CRON` for a public demo).
- `repository/` — Spring Data JPA repositories. `JobSpecifications` builds the composable filters (search, status, company, archived) for the All Jobs list. `JobRepository.findAll(spec, pageable)` fetches each job's company in the same query.
- `model/` — JPA entities
- `dto/` — request/response DTOs. Never expose entities directly. Response DTOs map entities through static `from(...)` factories (e.g. `JobResponse.from(job)`). `DashboardSummaryResponse` aggregates status counts, upcoming deadlines, and upcoming interviews in one call.
- `config/` — `WebConfig` (CORS for `/api/**` with credentials), `SecurityConfig` (open when `APP_PASSWORD` is unset; otherwise session sign-in), `SpaConfig` (serves the built frontend from `classpath:/static` with an `index.html` fallback, never for `/api`), `TimeConfig` (the `Clock` bean), `DatabaseUrlEnvironmentPostProcessor`, and `BlankOpenAiKeyEnvironmentPostProcessor` (an empty `OPENAI_API_KEY` counts as unset, so the app still starts); both are registered in `META-INF/spring.factories`
- `exception/` — `GlobalExceptionHandler` (`@RestControllerAdvice`, extends `ResponseEntityExceptionHandler`) for consistent error responses

#### API Routes

| Method | Path | Description |
|---|---|---|
| GET | `/api/dashboard/summary` | Status counts, upcoming and overdue `Wishlist` deadlines, upcoming interviews (7 days) |
| GET | `/api/jobs` | Paginated jobs; query params: `page`, `size` (max 500), `search`, `status`, `sortBy` (`deadline` \| `createdAt`), `sortDir`, `companyId`, `archived` |
| GET | `/api/jobs/status/count` | Status counts map (active jobs only) |
| GET | `/api/jobs/archived/count` | Count of archived jobs (returns `{ "count": N }`) |
| GET | `/api/jobs/by-url?url=` | Most recently added job for the same posting (normalized URL match) |
| GET | `/api/jobs/duplicates?url=&excludeId=` | Other jobs for the same posting (normalized URL match), newest first |
| POST | `/api/jobs/autofill` | Fetch a public http(s) URL with Jsoup, extract job details via AI, return prefill data |
| POST | `/api/jobs/extract` | Extract job details from pasted posting text; body `{ "text": "..." }` |
| POST | `/api/jobs/cover-letter` | Cover letter draft (not saved) from title, company, description, and the profile |
| GET | `/api/jobs/export` | CSV download; query params `from`, `to` (applied date), `includeArchived` |
| PATCH | `/api/jobs/{id}/follow-up` | Set or clear the follow-up; body `{ "followUpDate": "YYYY-MM-DD" \| null }` |
| POST | `/api/jobs/{id}/fit` | Analyze profile fit; saved on the job |
| POST / PUT | `/api/jobs/{id}/resume` | Generate a tailored resume / save an edited one (`{ "resume": "..." }`, blank clears) |
| POST | `/api/jobs/{id}/cover-letter` | Generate a cover letter from the profile and save it on the job |
| GET | `/api/jobs/{id}` | Get a single job with interviews and notes |
| POST | `/api/jobs` | Create a job (201) |
| PUT | `/api/jobs/{id}` | Update a job |
| PATCH | `/api/jobs/{id}/archive` | Archive or unarchive a job; body: `{ "archived": true \| false }` (required) |
| DELETE | `/api/jobs/{id}` | Delete a job and its interviews and notes (204) |
| POST | `/api/jobs/{jobId}/notes` | Add a note to a job; body: `{ "note": "..." }` (201) |
| PUT | `/api/jobs/{jobId}/notes/{noteId}` | Edit a note |
| DELETE | `/api/jobs/{jobId}/notes/{noteId}` | Delete a note (204) |
| GET/POST | `/api/companies` | List (sorted by name) / create companies. A duplicate name returns 409. |
| GET/PUT/DELETE | `/api/companies/{id}` | Get / update / delete a company. Renaming to an existing name, or deleting a company that has jobs, returns 409. |
| GET/POST | `/api/interviews` | List (optionally filtered by `?jobId=`) / create interviews |
| GET/PUT/DELETE | `/api/interviews/{id}` | Get / update / delete an interview |
| GET/PUT | `/api/profile` | Get / save the profile (contact details, summary, skills, weekly goal) with its entries |
| POST | `/api/profile/entries` | Add an entry (201) |
| PUT/DELETE | `/api/profile/entries/{id}` | Update / delete an entry |
| PUT | `/api/profile/sections/{section}/order` | Reorder a section; body `{ "ids": [...] }` |
| POST | `/api/profile/import/text` \| `/pdf` \| `/linkedin` | Import preview (nothing saved). PDF and LinkedIn take multipart `file` |
| POST | `/api/profile/import/apply` | Apply a (possibly trimmed) preview |
| GET | `/api/auth/status` | `{ authEnabled, authenticated }` |
| POST | `/api/auth/login` / `/api/auth/logout` | Sign in (`{ "password": "..." }`; 401 wrong, 429 rate-limited) / out |
| GET | `/api/health` | `{ "status": "UP" }`, checks the database; always public |
| POST | `/api/companies/autofill` | AI-read a company website (`{ "url": "..." }`) into `{ companyName, about }` |
| POST | `/api/interviews/extract` | AI-read a pasted invitation (`{ "text": "..." }`) into round, date (resolved against today), company, job title, notes |
| GET | `/api/app` | `{ aiEnabled, publicDemo, data }` (data counts, `hasSampleData`, `empty`) |
| POST / DELETE | `/api/app/sample-data` | Load the sample data (201; 409 unless empty) / remove only the sample rows |
| POST | `/api/app/delete-all-data` | Delete everything; body `{ "confirm": "DELETE" }` (400 otherwise). Keeps `app_settings` |

#### AI Features

Every model call goes through `AiClient`. Calls time out (10s connect, 120s read) and retry provider overloads at most 3 times (`spring.http.client`, `spring.ai.retry` in `application.yml`). Tests replace it with `FakeAiClient`. All AI endpoints return `503` if `OPENAI_API_KEY` is not set and `502` if the call fails.

- **Autofill** (`AutofillService`, pages fetched by `PageFetcher`): the URL must resolve to a public address (redirects are followed one hop at a time and re-checked). Up to 12,000 characters of a posting are sent (8,000 for company sites and invitations). An unreadable page, or a result with nothing useful, returns `422` instead of letting the model guess. Invitation prompts include today's date from the `Clock`; a date the model returns that isn't `YYYY-MM-DD` is dropped.
- **Tailoring** (`TailoringService`): fit analysis, resumes, and cover letters. Truthfulness rules are in every prompt, and the resume is assembled on the server from real profile entries: experience, education, and certifications are always included, projects and volunteering only if the model picks them, and skills only if they are in the profile. Contact details are never put in a prompt (a test checks this).
- **Import** (`ProfileImportService`): PDF text (PDFBox) or pasted text is converted to a preview by the model; the LinkedIn export is parsed without AI. `apply` merges, skipping duplicates and keeping existing contact details unless `overwriteBasics` is set.

### Error Handling

All errors return the same JSON shape:

```json
{ "status": 404, "error": "Not Found", "message": "Company not found" }
```

- `ResponseStatusException`: status and message come from `ex.getStatusCode()` and `ex.getReason()`.
- `MethodArgumentNotValidException`: 400 with every failing field message, joined by `; `.
- Type mismatches (e.g. `/api/jobs/abc`) and malformed JSON: 400.
- Other Spring MVC errors (unknown path, missing parameter, unsupported method): their standard 4xx status.
- Any other exception: logged, then 500 with a safe generic message.

Services always use `HttpStatus.NOT_FOUND` (404) for missing entities, never `BAD_REQUEST`, and `HttpStatus.CONFLICT` (409) when a request clashes with existing data.

### Business Rules in Code

- **Status and applied date:** `JobService.applyAppliedDateRules` is the only place that decides `applied_date` from the status (prd.md, Section 4). Do not set `applied_date` anywhere else. `AppliedStatus.SUBMITTED` lists the statuses that fill an empty date.
- **"Today":** Inject the `Clock` bean and use `LocalDate.now(clock)`. Never call `LocalDate.now()` without it.
- **Company names:** `CompanyService.requireUniqueName` checks uniqueness (ignoring case and surrounding spaces) on create and rename.
- **Job URLs:** Compare with `JobUrls.sameJob`, never with `equals`. The stored URL is never rewritten.
- **Status side effects:** `JobService.applyStatusSideEffects` records every status change in `status_changes`, plans a follow-up 7 days out when a job enters `Applied` without one, and clears it on `Wishlist`, `Rejected`, and `Withdrawn`.
- **Truthful tailoring:** Never let model output add facts to a resume. Build resumes with `TailoringService.assembleResume` from profile entries.
- **Fetching user URLs:** Check `PublicUrls.isPublic` before any server-side fetch.

### Frontend

- `src/pages/` — one file per route: `Dashboard`, `AllJobs`, `ArchivedJobs`, `NewApplication`, `JobDetail`, `EditJob`, `ResumePrint`, `Companies`, `Interviews`, `NewInterview`, `InterviewDetail`, `EditInterview`, `Profile`, `Settings`, plus `Login` (shown by the auth gate, not a route). Pages other than `Dashboard` and `Login` are lazy-loaded.
- `src/components/` — reusable UI components: `Navbar`, `AddCompanyModal` (optional `initialName`; "Fill from website"), `AutofillModal`, `AutofillPanel` (the link/paste-text AI box on New Application, Edit Job, and New Interview), `AppInfoProvider`, `DataBanner` (Dashboard welcome and sample-data notice), `SampleDataActions` (`LoadSampleButton`, `RemoveSampleModal`, `DeleteAllModal`), `ExportMenu`, `MarkdownToolbar`, `DuplicateUrlWarning`, `DeadlineHint`, `ToastStack`, `ResumeDocument`, `Card.tsx` (`Card`, `CardHead`, `CardLink`, `AiButton`, `Spinner`), `Modal.tsx` (`Modal`, `ModalField`), form layout primitives in `form.tsx` (`Section`, `FieldCard`, `Field`, `ReqStar`, `OptLabel`), and shadcn primitives in `ui/`
- `src/components/job/` — Job Detail cards: `FitCard`, `TailoredResumeCard`, `FollowUpCard`, `ActivityTimeline`
- `src/components/profile/` — `EntryModal`, `ImportModal`, `SkillsEditor`
- `src/hooks/` — `useAppInfo` (`aiEnabled`, `publicDemo`, `info.data`, `refresh`; AI controls such as `AiButton` disable themselves with `aiDisabledReason` when AI is off) and `useToasts` (`{ toasts, showToast(type, message) }`, auto-dismiss after 4s; render with `<ToastStack toasts={toasts} />`)
- Layout: the desktop classes are the base, and smaller screens override them with `max-lg:`, `max-md:`, and `max-sm:` (the jobs table becomes a list below 1100px). Check new screens at 390px and 1280px
- `src/demo/` — the public demo's in-browser stand-in for the API, used only when `VITE_DEMO=true`. It repeats the rules in `server/`, so change both together and run `bun run test`. `seed.json` is the sample data recorded from the real API; record it again when `SampleData` changes. `resume-preview.json` is the saved import of the sample resume. `ai.ts` calls the Netlify function, whose prompts match `AutofillService` and `TailoringService`, and which reads links with `netlify/lib/page.mjs` (the rules of `PageFetcher` and `PublicUrls`); `tailoring.ts` repeats the resume safeguards. Change them together
- `src/api/` — one file per backend resource (`jobs.ts`, `companies.ts`, `dashboard.ts`, `interviews.ts`, `profile.ts`, `auth.ts`, `app.ts`) plus `client.ts` and `samples.ts` (URLs and loaders for the sample files in `public/samples/`). All HTTP calls live here and nowhere else.
- `src/lib/` — `utils.ts` (`cn`), `dates.ts` (local-date parsing and formatting, month inputs, `isoDaysFromToday`), `status.ts` (`STATUSES`, `PIPELINE`, `CLOSED_STATUSES`, `statusSwatch`), `avatar.ts` (`companyAvatar(id)`, `companyInitial(name)`), `formStyles.ts` (shared input, textarea, and button classes), `profile.ts` (section metadata, `entryDates`, `profileChecklist`), `resume.ts` (`parseResume`), and `companies.ts` (`findCompany` and `findJob`: match an extracted company or job by name, ignoring case and suffixes like "Inc."). Put shared helpers here instead of copying them into pages.

Routes are defined in `App.tsx` using React Router. `AuthGate` calls `/api/auth/status` on load and shows `Login` when sign-in is required; until the server answers it retries and shows `ServerStarting` (a sleeping free host takes about a minute to wake); any 401 outside `/auth/` fires `UNAUTHORIZED_EVENT`, which sends the user back to it.

| Route | Page |
|---|---|
| `/` | `Dashboard` |
| `/jobs` | `AllJobs` |
| `/jobs/new` | `NewApplication` |
| `/jobs/archived` | `ArchivedJobs` |
| `/jobs/:id` | `JobDetail` |
| `/jobs/:id/edit` | `EditJob` |
| `/jobs/:id/resume` | `ResumePrint` (no navbar; print or save as PDF) |
| `/companies` | `Companies` |
| `/interviews` | `Interviews` |
| `/interviews/new` | `NewInterview` |
| `/interviews/:id` | `InterviewDetail` |
| `/interviews/:id/edit` | `EditInterview` |
| `/profile` | `Profile` |
| `/settings` | `Settings` (data counts, sample data, sample files, AI status, delete all) |
| `*` | Not found |

#### API Client — `client.ts`

- `request<T>(path, { method, query, body, errorMessage })` — the single `fetch` wrapper. It prefixes `API_BASE_URL` (default `/api`), sends cookies, serializes JSON (or passes `FormData` through), returns `undefined` for 204, and throws `ApiError` (with `status`) on failure. The error message is the backend's `message` when present, otherwise the given fallback.
- `download(path, options, fallbackName)` — fetches a file (the CSV export) and saves it with the server's filename.
- `errorMessage(err, fallback)` — turns a caught value into user-facing text. Use it in `catch` blocks so backend validation messages reach the user.

#### Frontend API — `jobs.ts` exports

- `getJobs(params)` — paginated job list; params include `page`, `size`, `search`, `status`, `sortBy`, `sortDir`, `companyId`, `archived`
- `getJob(id)` — single job with interviews and notes
- `getJobByUrl(url)` — look up a job by its saved URL (used by New Interview autofill)
- `autofillFromUrl(url)` / `autofillFromText(text)` — AI-extract job details from a link or pasted posting (used by New Application and `AutofillModal`)
- `generateCoverLetter({ jobTitle, companyName?, jobDescription? })` — call `/api/jobs/cover-letter` to generate a draft (used by New Application)
- `generateJobCoverLetter(id)`, `analyzeFit(id)`, `generateTailoredResume(id)`, `saveTailoredResume(id, text)` — tailoring for a saved job (Job Detail)
- `setFollowUp(id, date | null)` — follow-up date
- `exportJobsCsv({ from?, to?, includeArchived? })` — CSV download
- `createJob(data)` / `updateJob(id, data)` / `deleteJob(id)`
- `archiveJob(id, archived)` — PATCH the archive status
- `addNote(jobId, note)` / `updateNote(jobId, noteId, note)` / `deleteNote(jobId, noteId)` — job notes (used by Job Detail)
- `findDuplicateJobs(url, excludeId?)` — other jobs for the same posting (used by `DuplicateUrlWarning`)
- `getStatusCounts()` — all five status keys are always present
- `getArchivedCount()` — returns the number of archived jobs

#### Dates

The backend sends dates as `YYYY-MM-DD`. Never use `Date.parse` or `new Date(iso)` on them: both treat the value as UTC midnight, which shifts "today" to "yesterday" in the Americas. Use `src/lib/dates.ts` instead (`parseLocalDate`, `daysFromToday`, `relativeDayLabel`, `deadlineUrgency`, `deadlineCountdown`, and the `format*` helpers). `createdAt` values are full timestamps, so `formatTimestampShort` may use `new Date`.

#### Shared Components

- `AddCompanyModal` (`src/components/AddCompanyModal.tsx`) — modal for creating a company. It is used by `Companies.tsx` (the page-level "Add company" button) and by `NewApplication.tsx` (inline, when no matching company is found in the dropdown). Props: `onClose: () => void`, `onSave: (company: Company) => void`. It calls `createCompany` internally and passes the created company to `onSave`.
- `MarkdownToolbar` (`src/components/MarkdownToolbar.tsx`) — Bold/Italic/Underline/H1/H2/Bullet buttons for a textarea, used on the Description field in New Application and Edit Job.
- `DuplicateUrlWarning` (`src/components/DuplicateUrlWarning.tsx`) — shown under the Job URL field in New Application and Edit Job. Props: `url`, `excludeId?`. Debounces the lookup and never blocks saving.
- `DeadlineHint` (`src/components/DeadlineHint.tsx`) — relative-day pill beside the deadline input in New Application and Edit Job.
- `ToastStack` (`src/components/ToastStack.tsx`) — success/error toasts, paired with `useToasts`. Used by Job Detail, Archived Jobs, Companies, and Profile.
- `Modal` (`src/components/Modal.tsx`) — dialog shell with title, subtitle, footer, and Escape to close. Use it for new dialogs.
- `ResumeDocument` (`src/components/ResumeDocument.tsx`) — renders resume text (`#` name, `##` section, `###` "Title — Org", `-` bullets) with the print styles in `index.css`.
- Icon-only buttons need an `aria-label`.

#### Display and Status Conventions

- Show user text (descriptions, cover letters, notes) as plain text with `whitespace-pre-wrap`. Never use `dangerouslySetInnerHTML`.
- Every status list or color map must include all six statuses. Status colors are the `bg-wish`, `bg-applied`, `bg-intv`, `bg-offer`, `bg-rej`, and `bg-wd` utilities from `index.css`.
- The Job Detail pipeline shows `Wishlist → Applied → Interview → Offer`, with `Rejected`/`Withdrawn` in a final "Closed" slot.

### UI Designs

Static HTML mockups live in `UI Designs/`. **Always consult the relevant file before building or modifying a page or component.** They are the source of truth for layout, styling, and UX.

| File | Screen |
|---|---|
| `Dashboard.html` | Main dashboard |
| `All Jobs.html` | Paginated job list |
| `Job Detail.html` | Job detail / edit view |
| `New Application.html` | Create a new job application |
| `Interviews.html` | Interviews list |
| `New Interview.html` | Create a new interview |
| `Companies.html` | Companies list |
| `Add Company Modal.html` | Add company modal |

## Data Model

**COMPANY**
| Column | Type | Constraints |
|---|---|---|
| id | BIGINT | PK, auto-increment |
| company_name | VARCHAR(255) | NOT NULL, unique on `lower(btrim(company_name))` |
| about | TEXT | nullable |

**JOBS**
| Column | Type | Constraints |
|---|---|---|
| id | BIGINT | PK, auto-increment |
| job_title | VARCHAR(255) | NOT NULL |
| job_description | TEXT | nullable (API limit: 20,000 chars) |
| cover_letter | TEXT | nullable (API limit: 10,000 chars) |
| applied_status | VARCHAR(50) | NOT NULL, check constraint: `Wishlist`, `Applied`, `Interview`, `Offer`, `Rejected`, `Withdrawn` |
| applied_date | DATE | nullable, cannot be in the future; see the status rules in `prd.md` |
| deadline | DATE | nullable |
| job_url | VARCHAR(2048) | nullable, must start with `http://` or `https://` |
| job_source | VARCHAR(100) | nullable (e.g. LinkedIn, Indeed, Referral) |
| salary_range | VARCHAR(100) | nullable |
| company_id | BIGINT | FK → COMPANY(id), NOT NULL; blocks deleting a company that has jobs |
| follow_up_date | DATE | nullable (partial index) |
| tailored_resume | TEXT | nullable (API limit: 20,000 chars) |
| fit_analysis | JSONB | nullable (`FitAnalysis` record) |
| archived | BOOLEAN | NOT NULL, DEFAULT FALSE |
| created_at | TIMESTAMP | NOT NULL, DEFAULT NOW(), not updatable |

**INTERVIEWS**
| Column | Type | Constraints |
|---|---|---|
| id | BIGINT | PK, auto-increment |
| round_name | VARCHAR(100) | NOT NULL (e.g. Phone Screen, Technical, Final) |
| interview_date | DATE | nullable |
| notes | TEXT | nullable |
| job_id | BIGINT | FK → JOBS(id), NOT NULL, ON DELETE CASCADE |

**NOTES**
| Column | Type | Constraints |
|---|---|---|
| id | BIGINT | PK, auto-increment |
| note | TEXT | NOT NULL (API limit: 5,000 chars) |
| created_at | TIMESTAMP | NOT NULL, set on insert |
| updated_at | TIMESTAMP | nullable, set on edit |
| job_id | BIGINT | FK → JOBS(id), NOT NULL, ON DELETE CASCADE |

**SAMPLE FLAGS** (V12): `company`, `jobs`, `profile`, and `profile_entries` each have `sample BOOLEAN NOT NULL DEFAULT FALSE`. **APP_SETTINGS** (V12): `setting_key` (PK), `setting_value`, `updated_at`; holds `sample_data_loaded_at`, which stops the `demo` profile from reloading sample data after the user removed it.

**STATUS_CHANGES** (V11): `id`, `job_id` (FK, ON DELETE CASCADE), `from_status` (nullable), `to_status`, `changed_at`. Both statuses have check constraints.

**PROFILE** (V10): a single row (`id = 1`, check constraint) with `full_name`, `headline`, `email`, `phone`, `location`, `linkedin_url`, `github_url`, `website_url`, `summary`, `skills TEXT[]`, `weekly_goal` (0–100, default 10), `updated_at`.

**PROFILE_ENTRIES** (V10): `id`, `section` (check: `EXPERIENCE`, `EDUCATION`, `PROJECT`, `VOLUNTEER`, `CERTIFICATION`), `title`, `organization`, `location`, `start_date`, `end_date` (first of the month), `is_current`, `description` (one bullet per line), `url`, `position`.

All foreign-key columns are indexed (V8, V11).

## Key Business Rules

- Dashboard upcoming deadlines are active `Wishlist` jobs whose `deadline` falls within the next **3 days** (today inclusive). Overdue deadlines are active `Wishlist` jobs whose `deadline` has passed.
- Dashboard upcoming interviews are interviews whose `interview_date` falls within the next **7 days** (today inclusive).
- The All Jobs page shows 10 jobs per page, sorted by deadline (soonest first) by default, with `id` as a tiebreaker for stable paging.
- Search on the All Jobs page covers job title and company name only (case-insensitive; `%` and `_` are matched literally).
- `AppliedStatus` is a Java enum stored as a string: `Wishlist`, `Applied`, `Interview`, `Offer`, `Rejected`, `Withdrawn`. Status counts always include all six keys, even when a count is zero (pre-seeded in `JobService.getStatusCounts`, which `DashboardService` reuses).
- New jobs default to `Wishlist` in the New Application form.
- Archived jobs are excluded from status counts, the dashboard, and the default job list.
- Dashboard follow-ups due are active jobs whose `follow_up_date` is today or earlier. Weekly progress counts `applied_date` from Monday through today.
- Profile imports always preview first; nothing is saved until `/api/profile/import/apply`.
- Sample data loads only into an empty tracker. "Remove sample data" deletes only rows flagged `sample`; "Delete all data" needs the typed confirmation `DELETE`.
