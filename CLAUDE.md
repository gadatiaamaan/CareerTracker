# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project

Career Tracker is a web app for tracking a job search. It has one owner account and one shared demo account.

**`prd.md` is the source of truth** for features, status rules, the data model, milestones, and acceptance checks. Read the relevant sections before planning or changing behavior. This file covers only how to build it. If the two disagree, or a request conflicts with the PRD, stop and ask.

This project follows its own PRD, not the TrackMyCareer tutorial it was inspired by. Any tutorial code, mockups, or migrations are reference only. Do not copy their schema or behavior.

## Current status

- **Milestone:** 1 (not started)
- Update this section when a milestone is finished.

## How to work

- Work on the current milestone only. Do not build later milestones or Future Enhancements early.
- Show a plan before starting a milestone. Split it into small steps that can each be run and tested.
- Write tests for the PRD's acceptance checks along with the feature. Tick a check in `prd.md` only when its test passes or it has been verified by hand.
- Run the backend tests, frontend lint, and frontend build before calling a step done.
- Do not change the PRD's rules, add a major dependency, or add a feature outside the PRD without asking.
- Keep this file current when commands, structure, or conventions change.

## Tech stack

| Layer | Technology |
| --- | --- |
| Backend | Java 21, Spring Boot 3, Maven |
| Data | Spring Data JPA, PostgreSQL, Flyway |
| Security | Spring Security, Spring Session JDBC |
| Backend tests | JUnit 5, Spring Boot Test, Testcontainers (PostgreSQL) |
| Frontend | React, TypeScript, Vite, React Router, TanStack Query |
| UI | Tailwind CSS v4, shadcn/ui |
| HTTP client | Native `fetch` (no Axios) |
| Package manager | npm |
| Hosting | One Docker web service on Render, with Neon PostgreSQL |

There is no JWT, CORS setup, AI, or web scraping in v1.

## Structure

This is the target layout. Create each part when it is first needed.

```text
CareerTracker/
├── prd.md
├── CLAUDE.md
├── README.md
├── compose.yaml        # local PostgreSQL
├── .env.example        # variable names with placeholder values
├── .env                # local secrets, never committed
├── .gitignore
├── Dockerfile          # Milestone 4: builds the frontend into the backend
├── backend/            # Spring Boot app
│   └── src/main/resources/db/migration/
└── frontend/           # React app
    └── src/
        ├── api/        # all HTTP calls, one file per resource
        ├── components/ # shared components; shadcn/ui in components/ui
        └── pages/      # one file per route
```

## Commands

These work once the project skeleton exists.

```bash
# Database, from the project root
docker compose up -d

# Backend, from the project root (http://localhost:8080)
set -a; source .env; set +a
cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=local

# Backend tests, from backend/ (Docker must be running)
./mvnw test
./mvnw test -Dtest=ClassName

# Frontend, from frontend/ (http://localhost:5173)
npm install
npm run dev
npm run lint
npm run build
```

Document the password reset, backup, and restore commands in `README.md` when they are built.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `DB_URL` | JDBC connection URL |
| `DB_USERNAME`, `DB_PASSWORD` | Database credentials |
| `OWNER_EMAIL`, `OWNER_PASSWORD` | Create the owner account if it does not exist |

- Spring Boot does not load `.env` by itself, so load it as shown above.
- Never commit, log, or print secrets. Do not give secrets default values in configuration files.

## Backend conventions

- Use `Controller → Service → Repository`. Controllers stay thin; business rules live in services.
- Use DTOs for requests and responses. Never expose entities.
- All API routes start with `/api`.
- Errors use one JSON shape: `{ "status": 404, "error": "Not Found", "message": "Company not found" }`. Unexpected errors return a generic message.

### Database

- Flyway owns the schema. Set `spring.jpa.hibernate.ddl-auto=validate`.
- Never edit a migration that has been committed. Add a new one.
- Never put demo data or secrets in migrations.
- Use `timestamptz` with `Instant` for timestamps, and `date` with `LocalDate` for plain dates.
- Enforce these in the database as well as in code:
  - Unique email on `lower(btrim(email))`.
  - Unique company name on `(user_id, lower(btrim(company_name)))`.
  - Same owner for a job and its company: a foreign key from jobs `(company_id, user_id)` to companies `(id, user_id)`, which needs a unique constraint on that pair.
  - Interviews, notes, and status changes deleted with their job. Companies with jobs cannot be deleted.
  - Allowed status values.
  - `password_hash` is empty if and only if `is_demo` is true: `(is_demo AND password_hash IS NULL) OR (NOT is_demo AND password_hash IS NOT NULL)`.
  - At most one demo account: a partial unique index on `is_demo` where it is true.

### User isolation

- Get the user from the session. Never accept a user ID from the client.
- Every repository lookup includes the owner, such as `findByIdAndUserId`. Do not load by ID and check afterward. Interviews, notes, and status changes are looked up through their job's owner.
- Another user's record returns 404, never 403.
- Every new endpoint that takes an ID gets a test using a second user.

### Status changes

- All status changes, re-dating, and deletions go through one service. Never set `applied_status` or `applied_date` directly elsewhere.
- Update the job and `STATUS_CHANGES` in one transaction, locking the job row so that simultaneous edits cannot leave them out of step.
- The latest entry is the one with the latest `changed_at`, then the highest `id`.

### Dates

- The frontend sends the browser's IANA time zone in an `X-Time-Zone` header on every API request. Return 400 if a request that needs "today" has a missing or invalid zone.
- Calculate "today" from an injected `Clock` and that zone. Never call `LocalDate.now()` without both.
- The one exception is the demo reset, which uses the UTC date.

### Sessions and sign-in

- Set `spring.session.jdbc.initialize-schema=never`. Flyway creates the session tables.
- The server's 7-day idle timeout decides when a session ends. Spring Session does not renew the browser cookie on each request, so give the cookie a much longer max age, or active users will be signed out after 7 days.
- CSRF protection covers every state-changing request, including sign-in and "Try the demo". Follow the single-page-app CSRF setup in the Spring Security documentation for the installed version; do not write a custom one from memory. The frontend reads the `XSRF-TOKEN` cookie and returns it in the `X-XSRF-TOKEN` header. The cookie must exist before the first sign-in request, and the token changes at sign-in, so read the cookie fresh on every request. Only the session cookie is `HttpOnly`.
- Signed-out visitors can load `index.html`, the built static files, and every page route, so the sign-in page can load. Under `/api`, only sign-in, "Try the demo", and anything the CSRF setup needs are open; everything else needs a session.
- Turn off the session cookie's `Secure` flag only in the `local` profile.
- Sign-in throttling may be kept in memory, because the app runs as one instance. Remove expired entries so it cannot grow without limit.
- Do not trust `X-Forwarded-For` as sent. Confirm how Render passes the visitor's IP from its current documentation before building Milestone 4.

## Frontend conventions

- In development, Vite proxies `/api` to `http://localhost:8080`. Always call relative `/api` URLs. Never hardcode a host.
- In production, Spring Boot serves the built files. Page routes return `index.html`; unknown `/api` routes still return 404.
- All HTTP calls go through `src/api/`, using one shared `fetch` wrapper that adds the CSRF and time zone headers and handles errors.
- A 401 clears cached data and goes to the sign-in page. The sign-in and "Try the demo" requests are exempt: a failed sign-in shows its error on the sign-in page instead. Signing out also clears the TanStack Query cache.
- A 429 at sign-in shows "Too many attempts. Try again in 15 minutes."
- Keep server data in TanStack Query, and refresh affected queries after each change.
- Keep the directory's search, filter, and page in the URL. Replace the history entry while typing instead of adding one per keystroke.
- Show user text as plain text with `whitespace-pre-wrap`. Never use `dangerouslySetInnerHTML`.
- Use shadcn/ui components before building custom ones. Every page must work at phone width.