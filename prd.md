# Product Requirements Document (PRD): MyCareerTrack

## 1. Problem

Job hunting across LinkedIn, Indeed, and company portals scatters information. Original job descriptions disappear when listings close, tailored cover letters and URLs get lost, and it is hard to remember where each application stands. Jobs saved for later slip past their deadlines.

## 2. Solution

A personal web application that serves as the single source of truth for a job search. It stores each opportunity and its materials, tracks progress from saved to closed, and shows what needs attention next. A profile of the user's experience, education, and skills lets it tailor a resume and cover letter to each posting, using only facts the user entered.

### Success criteria

- A job can be saved in under a minute, with only a title and company required.
- No `Wishlist` job passes its deadline without first appearing on the dashboard.
- The job description and cover letter for any application can be found within a few clicks, even after the original listing is gone.
- A tailored, printable resume for a saved job takes under a minute once the profile is filled in, and never contains an employer, title, date, or skill the user did not enter.
- A job applied to outside the app can be added by pasting the posting text, from any site.

## 3. Users & Scope

- **User:** A single person. There is no sign-up and no multi-user account system.
- **Where it runs:** Locally, or hosted as a single Docker image (Section 5.9). When hosted, setting `APP_PASSWORD` requires one shared password to sign in. Without it, the app is open to anyone who can reach it, which is meant only for a local machine.
- **Data:** Stored in PostgreSQL. Sample data is never loaded by the main migrations. A fictional job search can be loaded on request into an empty tracker, and removed again without touching the user's own data (Section 5.10).
- **AI helpers (optional):** When `OPENAI_API_KEY` is set: autofill (job postings from a URL or pasted text, company details from a website, interview details from a pasted invitation), profile import from a PDF or pasted text, fit analysis, tailored resumes, and cover letter drafts. Without the key, the rest of the app works normally, including the LinkedIn data-export import, which uses no AI, and AI controls are disabled with an explanation.
- **File uploads:** Only for profile import (a PDF up to 5 MB, or a LinkedIn export ZIP). Files are read in memory and never stored.
- **Not in scope:** Multiple users, email or calendar integration, scraping LinkedIn, CSV import, and a mobile app. See Section 11.

## 4. Status Workflow

| Status | Meaning |
| --- | --- |
| `Wishlist` | Saved, not yet applied |
| `Applied` | Application submitted, no interview yet |
| `Interview` | At least one interview scheduled or completed |
| `Offer` | Offer received, including one that was accepted |
| `Rejected` | Turned down by the company |
| `Withdrawn` | Ended by the user: not pursued, withdrawn, or offer declined |

Rules:

- The usual path is `Wishlist` → `Applied` → `Interview` → `Offer`, but any status can change to any other. Real searches skip steps, and mistakes need correcting.
- New jobs default to `Wishlist`.
- When a job is created in, or changed to, `Applied`, `Interview`, `Offer`, or `Rejected`, an empty `applied_date` is set to today.
- `Wishlist` jobs never have an `applied_date`. Changing back to `Wishlist` clears it.
- Changing to `Withdrawn` never sets an `applied_date`.
- `applied_date` cannot be in the future. `deadline` may be earlier than `applied_date`, with no warning, since late applications happen.
- An `Applied` job must have an `applied_date`. On `Interview`, `Offer`, `Rejected`, and `Withdrawn` jobs it can be cleared deliberately.
- Every status change, including the status a job is created with, is recorded in its history with a timestamp.
- Moving a job to `Applied` plans a follow-up 7 days later if none is set. Moving it to `Wishlist`, `Rejected`, or `Withdrawn` clears the follow-up.

## 5. Core Features

### 5.1 Dashboard

- **Status cards:** One card per status, counting active (non-archived) jobs.
- **Upcoming deadlines:** `Wishlist` jobs with a deadline from today through 3 days from now, inclusive, soonest first.
- **Overdue:** `Wishlist` jobs whose deadline has passed, shown as a separate group so they can be applied to late or marked `Withdrawn`.
- **Upcoming interviews:** Interviews dated from today through 7 days from now, inclusive, soonest first.
- **Follow-ups due:** Active jobs whose follow-up date is today or earlier, most overdue first. Hidden when there are none.
- **Search progress:** Applications this week (weeks start Monday) against the weekly goal from the profile; total applications (archived included); interview rate (jobs that ever reached `Interview` or `Offer`, divided by jobs with an `applied_date`); and offers received.
- **Paste a posting:** Opens AI autofill for a new application from a job link or the posting's text (when configured).

Each row links to its job. Empty groups show a short message rather than a blank space.

### 5.2 Job Directory (All Jobs)

- **List:** Job title, company, status, applied date, deadline, source, salary, and entry date.
- **Pagination:** 10 jobs per page.
- **Default sort:** Deadline, soonest first. Can be sorted by deadline or entry date, ascending or descending.
- **Search:** Case-insensitive partial match on job title and company name only.
- **Filters:** By status and by company. Changing the search or a filter returns to page 1.
- **Archive:** Jobs can be archived to hide them from the directory, status counts, and the dashboard, and restored later from the Archived tab.
- **CSV export:** All applications, or those applied to this week, last week, or in the last 30 days. Each row has the employer, position, dates, status, source, URL, salary, and interview rounds, so a weekly export can serve as an unemployment work-search log. Values that a spreadsheet would treat as formulas are neutralized.

### 5.3 Job Detail & Management

- **Create, view, edit, and delete jobs.** Only the job title and company are required.
- **Company selection:** Pick an existing company or create one without leaving the job form.
- **Duplicate warning:** Warn if another job has the same `job_url`, but allow saving. The comparison ignores the host's letter case, the fragment (`#…`), trailing slashes, and known tracking parameters (`utm_*`, `trk`, `trackingId`, `refId`, `gclid`, `fbclid`). All other parameters are kept, because some sites put the job ID there. The URL is saved exactly as entered.
- **Job URL:** Must start with `http://` or `https://`.
- **Quick status change:** Available from the detail page without opening the edit form.
- **Interviews:** Add, edit, and delete interview rounds, listed by date.
- **Notes:** A running log of timestamped notes, newest first. Notes can be edited (marked "edited") and deleted.
- **Follow-up:** A date to check in on the application, with quick "in 3 days" and "in 1 week" options and a "done" action that clears it.
- **Activity:** The status history, oldest first. For a `Rejected` or `Withdrawn` job, the pipeline marks the stages the job reached before it closed.
- **Autofill from pasted text:** The New Application form can be filled from the posting text, for sites that block automated access.
- **Autofill on edit:** The Edit Job form can be filled from the posting link or text, but only fields that are still empty are filled; nothing the user entered is overwritten.
- **Interview autofill:** The New Interview form can be filled from a pasted invitation: round name, date (relative dates such as "next Thursday" are resolved against today), and notes (time, format, link, interviewers). When no job is chosen yet, the tracked job is picked by company and title if exactly one matches. A date that can't be read is left empty rather than guessed.

### 5.4 Companies

- Create, view, edit, and delete companies, and open a filtered list of a company's jobs.
- Company names are unique, ignoring case and surrounding spaces. Adding or renaming to an existing name is blocked with an error.
- A company can be deleted only when it has no jobs, active or archived.
- **Website autofill:** The Add Company dialog can read a company's website and fill the name (if empty) and a 2–4 sentence summary of facts stated on the page. It opens with the name already filled in when started from an unmatched company in New Application.

### 5.5 Deletion

- All deletions ask for confirmation and are permanent.
- Deleting a job also deletes its interviews, notes, and status history.

### 5.6 Profile

The profile is the only source of facts for tailored resumes and cover letters.

- **Contact details:** Name, headline, email, phone, location, LinkedIn, GitHub, website, and summary. Contact details appear on resumes but are never sent to the AI.
- **Skills:** A list with duplicates removed, ignoring case.
- **Entries:** Experience, projects, education, certifications, and volunteering, each with a title, organization, location, month-precision dates or "current", a description (one bullet per line), and a link. Entries can be added, edited, deleted, and reordered within their section. An end date cannot precede the start date.
- **Weekly goal:** Applications per week (0–100), shown on the dashboard.
- **Profile strength:** A checklist of what tailoring needs (name and headline, contact, summary, at least 5 skills, experience with accomplishments, education or certifications).

### 5.7 Profile Import

Importing always shows a preview first. The user can uncheck contact details, skills, or individual entries before applying.

- **Resume or LinkedIn PDF** (AI): Text is extracted from the PDF (LinkedIn's "Save to PDF" works). Encrypted, image-only, oversized (over 5 MB or 20 pages), and non-PDF files are rejected with an explanation.
- **LinkedIn data export ZIP** (no AI): The CSV files from LinkedIn's "Get a copy of your data" export are read directly. Missing files produce warnings; a ZIP with no LinkedIn data is rejected.
- **Pasted text** (AI).
- **Merging:** Existing contact details are kept unless the user chooses to overwrite them. Skills are added without duplicates. An entry with the same section, title, organization, and start month as an existing one is skipped. Each section is then sorted newest first.
- LinkedIn has no public API for profile data, and scraping it breaks its terms, so these are the supported routes.

### 5.8 AI Tailoring

All tailoring works from the job's saved description and the profile. The AI may reword, reorder, and emphasize real experience, but never invent or inflate it.

- **Fit analysis:** A 0–100 match score, a one-line verdict, matched and missing skills, strengths, gaps, and suggestions. It is saved on the job, and the score is shown in lists.
- **Tailored resume:** The AI chooses and orders skills and rewrites bullets; the server assembles the resume from real profile entries. Experience, education, and certifications are always included, projects and volunteering only when relevant, and skills only if they are in the profile. The resume can be edited, copied, and printed or saved as PDF from a letter-sized print page.
- **Cover letter:** Drafted from the posting and the profile (3–4 paragraphs, no salutation or signature) and saved on the job. Regenerating asks for confirmation first. A draft can also be generated on the New Application form before the job is saved.

### 5.9 Hosting

- One Docker image serves the API and the built frontend from the same origin, so no CORS setup is needed in production. The image runs as a non-root user and has a health check (`/api/health`).
- **Sign-in:** With `APP_PASSWORD` set, every API route except sign-in and the health check requires a session. Sessions use an HTTP-only, `SameSite=Lax` cookie (also `Secure` when `SESSION_COOKIE_SECURE=true`), and the session ID changes on sign-in. After 5 failed attempts from one address within 15 minutes, sign-in is refused with 429. A successful sign-in clears the count.
- **Job-link autofill** refuses private, loopback, and link-local addresses (including redirects to them), so a hosted server cannot be used to reach internal services.
- **Demo:** With the `demo` profile, the sample data (Section 5.10) is loaded on first start into an empty database, and not again once the user has removed it. `DEMO_RESET_CRON` makes a public demo: the data is reset to the sample on every start and on that schedule, and the app tells visitors it is a shared demo.
- **Hosting platforms:** A `DATABASE_URL` in the `postgres://user:password@host:port/database` form is accepted when `DB_URL` is not set. A Render Blueprint (`render.yaml`) describes a private deployment. `CORS_ALLOWED_ORIGIN` names the one other origin allowed to call the API.
- **Browser demo:** `netlify.toml` publishes a demo that needs no application server. The frontend answers its own API calls in the browser with the sample data and the same rules. Autofill, profile match, tailored resumes, and cover letters work through a Netlify function that keeps the Gemini key private, limits each visitor, and reports when the daily free limit is used up. Profile import shows a saved result for the sample files. Changes last until the tab is closed.
- **Waking up:** While the server can't be reached on load, the app shows a starting screen and keeps retrying, then offers **Try again** after two and a half minutes.

### 5.10 Sample Data and Your Data

- **Sample data:** A complete, fictional job search (all names, companies, URLs, and phone numbers are made up) that gives every feature something to show: every status, upcoming and overdue deadlines, follow-ups due, interviews today and this week, fit analyses, tailored resumes, cover letters, notes (one edited), archived jobs, a duplicate posting, a company without jobs, and a fully filled-in profile. Dates are relative to today.
- **Load:** From the empty Dashboard or Settings. Only allowed when the tracker is empty (no jobs, companies, profile entries, or profile details), so sample and real data are never mixed.
- **Remove sample data:** Deletes only sample rows, with their interviews, notes, and history. Kept: everything the user created, a sample company the user added a job to, and the sample profile once the user has edited it.
- **Delete all data:** Deletes every job, company, interview, note, status change, and the profile, after the user types `DELETE`.
- **Sample files:** A job posting, an interview invitation, a resume (PDF and text), and a LinkedIn data export, for trying autofill and import. Importing the sample files over the sample profile shows both new and skipped entries.
- **Settings page:** Data counts, load or remove sample data, sample-file downloads, whether AI is on (and how to turn it on), and delete all data.

## 6. Data Model

```text
COMPANY 1 ──── * JOBS 1 ──┬── * INTERVIEWS
                          ├── * NOTES
                          └── * STATUS_CHANGES

PROFILE (single row)        PROFILE_ENTRIES
```

### `COMPANY`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `id` | Primary key | Yes | |
| `company_name` | String (255) | Yes | Unique, ignoring case and surrounding spaces |
| `about` | Text | No | Mission, tech stack, contacts, general notes |

### `JOBS`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `id` | Primary key | Yes | |
| `company_id` | Foreign key → `COMPANY.id` | Yes | Blocks deletion of the company |
| `job_title` | String (255) | Yes | |
| `job_description` | Text | No | Saved snapshot of the listing (up to 20,000 characters) |
| `cover_letter` | Text | No | Plain-text copy of the submitted letter (up to 10,000 characters) |
| `applied_status` | Enum | Yes | Values in Section 4; enforced by the database. Defaults to `Wishlist` |
| `applied_date` | Date | No | Follows the rules in Section 4 |
| `deadline` | Date | No | Application deadline. May be earlier than `applied_date` |
| `job_url` | String (2048) | No | Must start with `http://` or `https://` |
| `job_source` | String (100) | No | Suggested: LinkedIn, Indeed, Company site, Referral; other values allowed |
| `salary_range` | String (100) | No | Free text, since listings vary in format |
| `follow_up_date` | Date | No | When to check in; see Section 4 |
| `tailored_resume` | Text | No | Resume tailored to this job (up to 20,000 characters) |
| `fit_analysis` | JSON | No | Latest fit analysis (Section 5.8) |
| `archived` | Boolean | Yes | Defaults to false |
| `created_at` | Timestamp | Yes | Set automatically |

### `INTERVIEWS`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `id` | Primary key | Yes | |
| `job_id` | Foreign key → `JOBS.id` | Yes | Deleted with the job |
| `round_name` | String (100) | Yes | Phone Screen, Technical, System Design, Final, etc. |
| `interview_date` | Date | No | |
| `notes` | Text | No | Questions asked, interviewer names, self-evaluation |

### `NOTES`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `id` | Primary key | Yes | |
| `job_id` | Foreign key → `JOBS.id` | Yes | Deleted with the job |
| `note` | Text | Yes | Up to 5,000 characters |
| `created_at` | Timestamp | Yes | Set automatically |
| `updated_at` | Timestamp | No | Set when the note is edited |

### Sample flag and `APP_SETTINGS`

`COMPANY`, `JOBS`, `PROFILE`, and `PROFILE_ENTRIES` each have a required `sample` flag (default false) marking rows created by "Load sample data". `APP_SETTINGS` is a key-value table (`setting_key`, `setting_value`, `updated_at`); it records when sample data was first loaded, so the `demo` profile does not load it again after the user removed it. Deleting all data keeps it.

### `STATUS_CHANGES`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `id` | Primary key | Yes | |
| `job_id` | Foreign key → `JOBS.id` | Yes | Deleted with the job |
| `from_status` | Enum | No | Empty for the status a job was created with |
| `to_status` | Enum | Yes | |
| `changed_at` | Timestamp | Yes | Set automatically |

### `PROFILE`

A single row (enforced by the database).

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `full_name`, `headline`, `email`, `phone`, `location` | String | No | Never sent to the AI |
| `linkedin_url`, `github_url`, `website_url` | String (2048) | No | Must start with `http://` or `https://` |
| `summary` | Text | No | Up to 5,000 characters |
| `skills` | List of strings | Yes | Defaults to empty |
| `weekly_goal` | Integer | Yes | 0–100, defaults to 10 |

### `PROFILE_ENTRIES`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `id` | Primary key | Yes | |
| `section` | Enum | Yes | `EXPERIENCE`, `PROJECT`, `EDUCATION`, `CERTIFICATION`, `VOLUNTEER` |
| `title` | String (255) | Yes | Job title, project, degree, or certification |
| `organization`, `location` | String (255) | No | |
| `start_date`, `end_date` | Date | No | Month precision (stored as the 1st); end not before start |
| `is_current` | Boolean | Yes | Clears `end_date` |
| `description` | Text | No | One bullet per line |
| `url` | String (2048) | No | |
| `position` | Integer | Yes | Order within the section |

## 7. Non-Functional Requirements

- **Secrets:** API keys, the app password, and database credentials come from environment variables and are never committed.
- **Truthfulness:** AI output never adds facts to a resume. The server builds resumes from profile entries and drops any skill not in the profile.
- **Privacy:** Contact details are never sent to the AI. Uploaded files are not stored.
- **Backup:** The full database can be backed up with `pg_dump` and restored with `pg_restore`, using the commands in the README.
- **Dates:** `deadline`, `applied_date`, and `interview_date` are plain dates with no time zone. The frontend treats them as local dates, never as UTC.
- **Safe display:** Job descriptions, cover letters, and notes are shown as plain text with line breaks preserved. They are never rendered as HTML.
- **Errors:** Every API error returns `{ "status", "error", "message" }`. Invalid input returns 400, a missing record 404, and a conflict (duplicate company name, deleting a company with jobs) 409. Input the server can read but cannot use (an unreadable page or PDF, text that is not a posting) returns 422. AI features return 503 when not configured and 502 when the AI service fails.
- **Performance:** Pages and search results load in under 1 second with 1,000 jobs.
- **Layout:** Designed for desktop (1280px wide) and adapts down to 320px phones: the navigation becomes a menu, tables become lists, and columns and form rows stack.

## 8. Milestones

1. **Core tracking** ✅ — Companies, job CRUD, status workflow, archive, interviews, notes, and the job directory with search, filters, sorting, and pagination.
2. **Stay ahead** ✅ — Dashboard status cards, upcoming and overdue deadlines, upcoming interviews.
3. **AI helpers** ✅ — URL autofill and cover letter drafts.
4. **Data integrity** ✅ — `Withdrawn` status, applied-date rules, unique company names, protected company deletion, duplicate URL warning, documented backup and restore.
5. **Profile and tailoring** ✅ — Profile, PDF / LinkedIn export / text import, fit analysis, tailored resumes, profile-based cover letters, autofill from pasted text.
6. **Job search workflow** ✅ — Status history, follow-ups, weekly progress, note editing, CSV export.
7. **Hosting** ✅ — Docker image, password sign-in, SSRF protection, resettable demo.
8. **Try it, then make it yours** ✅ — Sample data and sample files, remove sample data, delete all data, Settings page, autofill for companies, interviews, and edits, `DATABASE_URL` and Render Blueprint.
9. **Next** — See Section 11.

## 9. Acceptance Checks

Checked items are covered by automated tests (`server/src/test`) or were verified by hand in a browser.

**Status and dates**

- [x] A `Wishlist` job moved straight to `Interview` gets today's date as `applied_date`.
- [x] A `Wishlist` job moved straight to `Withdrawn` has no `applied_date`.
- [x] An `Applied` job moved to `Interview` keeps its original `applied_date`.
- [x] `applied_date` can be cleared on an `Interview` job. An `Applied` job cannot be saved without one.
- [x] A future `applied_date` is rejected. An `applied_date` later than the deadline is saved without a warning.
- [x] A `Wishlist` job never has an `applied_date`, even if one is sent.

**Companies**

- [x] Adding "acme " when "Acme" exists is blocked with an error naming the existing company.
- [x] Renaming "Globex" to " ACME" when "Acme" exists is blocked with an error.
- [x] A company with jobs cannot be deleted. An empty one can.

**Jobs and URLs**

- [x] `https://Jobs.Example.com/view/123/?utm_source=x&trk=y#apply` triggers the duplicate warning for an existing `https://jobs.example.com/view/123`. `https://example.com/jobs?jobId=1` does not trigger it for an existing `https://example.com/jobs?jobId=2`.
- [x] The saved `job_url` is exactly what the user entered.
- [x] A `job_url` that does not start with `http://` or `https://` is rejected.
- [x] Deleting a job leaves no related interviews or notes behind.
- [x] Search treats `%` and `_` literally.

**Dashboard**

- [x] A `Wishlist` job due today or in 3 days is upcoming. One due in 4 days is not. One due yesterday is overdue.
- [x] An `Applied` job due tomorrow is neither upcoming nor overdue.
- [x] An interview today or in 7 days is upcoming. One in 8 days is not.
- [x] Status counts always include all six statuses, even at zero.

- [x] Following up: a job moved to `Applied` gets a follow-up 7 days out; one moved to `Rejected` loses it. A job whose follow-up is today or earlier appears under "Follow-ups due".
- [x] "Applied this week" counts jobs with an `applied_date` from Monday through today; the interview rate counts jobs that ever reached `Interview` or `Offer`.

**Workflow**

- [x] Every status change is recorded, including the initial status, and deleted with its job.
- [x] An edited note keeps its creation time and shows that it was edited.
- [x] The CSV export honors the date range and neutralizes values starting with `=`, `+`, `-`, or `@`.

**Profile and import**

- [x] Skills are saved without case-insensitive duplicates. An entry whose end date precedes its start date is rejected.
- [x] Entries are listed by section and position, and reordering a section persists.
- [x] A LinkedIn export ZIP is imported without calling the AI. A ZIP without LinkedIn data, a non-PDF file, and an image-only PDF are rejected with 422.
- [x] An import preview saves nothing. Applying it keeps existing contact details unless overwrite is chosen, skips entries already in the profile, and sorts each section newest first.

**AI tailoring**

- [x] A tailored resume contains only profile entries and profile skills, even when the AI suggests others.
- [x] The profile's email and phone are never included in any prompt.
- [x] A fit score outside 0–100 is clamped, saved on the job, and shown in the job list.
- [x] Tailoring a job without a description, or with an empty profile, is refused with an explanation.
- [x] Pasted text that is not a job posting is rejected with 422.
- [x] Every AI endpoint returns 503 when `OPENAI_API_KEY` is not set.

**Hosting and security**

- [x] With `APP_PASSWORD` set, the API returns 401 without a session; the health check and sign-in status do not. Signing out ends the session.
- [x] After 5 failed sign-ins, the next attempt returns 429.
- [x] Sign-in from another origin works only for `CORS_ALLOWED_ORIGIN`.
- [x] The browser demo answers like the API, keeps changes across a refresh, and calls a server only for AI.
- [x] The demo's AI function refuses other sites, never reveals the key, and the profile's contact details are not sent. It reads links only from public addresses.
- [x] While the server is asleep, the app shows the starting screen, then opens by itself when the server answers.
- [x] Autofill refuses `localhost`, private, and link-local addresses such as `169.254.169.254`.
- [x] The Docker image serves the app, answers deep links such as `/jobs/3/resume`, and reports healthy.

**Operations**

- [x] A fresh database after the main Flyway migrations contains no sample data.
- [x] The `demo` profile fills an empty database with fictional data that exercises every feature, and does not reload it after all data is deleted.
- [x] A `postgres://` `DATABASE_URL` is converted to JDBC settings (user and password decoded); an explicit `DB_URL` wins.

**Sample data and your data**

- [x] Sample data loads only into an empty tracker (409 otherwise) and fills every dashboard section and status.
- [x] Removing sample data keeps the user's own jobs and companies, a sample company with a user's job, and an edited sample profile; an untouched sample profile is removed.
- [x] Deleting all data requires the confirmation `DELETE` (400 otherwise) and empties every table.
- [x] The sample LinkedIn export and resume PDF are readable; importing the export over the sample profile adds 4 entries and 4 skills and skips 7 entries.
- [x] Without `OPENAI_API_KEY`, AI buttons and autofill boxes are disabled with an explanation, and the import dialog starts on the LinkedIn export.

**Autofill**

- [x] A company website is summarized into a name and notes; an unreadable site returns 422 without calling the AI.
- [x] An interview invitation is read with today's date in the prompt; an unreadable date is dropped, and text that is not an invitation returns 422.
- [x] Edit Job autofill fills only empty fields.
- [x] New Interview autofill selects the matching tracked job.
- [x] A `pg_dump` backup can be restored with `pg_restore` to an empty database.
- [x] Tests run against a throwaway database and never touch the development data.

## 10. Technical Decisions

- **Backend:** Java 21, Spring Boot 3.5, Spring Data JPA, Flyway, Spring Security (single-password sessions), Spring AI (OpenAI), Jsoup, Apache PDFBox.
- **AI boundary:** All model calls go through one `AiClient` interface, so tests use a fake and the model can be swapped (`OPENAI_BASE_URL`, `OPENAI_MODEL`).
- **Database:** PostgreSQL 17 in Docker. Business rules that protect data (allowed statuses, unique company names, cascading deletes) are enforced by the database as well as the code.
- **Frontend:** React 19, TypeScript, Vite, React Router, Tailwind CSS v4, shadcn/ui.
- **Testing:** JUnit 5, MockMvc, and Testcontainers; browser checks with Playwright.
- **Hosting:** A multi-stage Dockerfile builds the frontend into the Spring Boot JAR.

## 11. Future Enhancements

- **Editable status history:** Correct the date of a past status change, and show time spent in each status.
- **Interview prompt:** Logging an interview for a `Wishlist` or `Applied` job offers to move it to `Interview`.
- **Directory state in the URL:** Keep search, filter, and page in the URL so the back button restores the list.
- **Smarter default sort:** `Wishlist` jobs with deadlines first, then everything else by most recently updated.
- **Contacts:** Track recruiters, referrers, and hiring managers, linked to jobs.
- **Interview prep:** Likely questions and talking points generated from the posting and the profile.
- **Resume export to DOCX,** for application systems that reject PDFs.
- **Email or calendar reminders** for follow-ups and interviews.
