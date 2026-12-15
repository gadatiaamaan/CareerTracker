# Product Requirements Document (PRD): Career Tracker

## 1. Problem

Job hunting across LinkedIn, Indeed, and company portals scatters information. Original job descriptions disappear when listings close, tailored cover letters and URLs get lost, and it is hard to remember where each application stands. Jobs saved for later slip past their deadlines.

## 2. Solution

A personal web application that serves as the single source of truth for a job search. It stores each opportunity and its materials, tracks progress from saved to closed, and shows what needs attention next.

### Success criteria

- A job can be saved in under a minute, with only a title and company required.
- No `Wishlist` job passes its deadline without having appeared on the dashboard first.
- The job description and cover letter for any application can be found within a few clicks, even after the original listing is gone.

## 3. Users & Scope

- **Users:** The owner, plus one shared demo account. There is no sign-up page, no roles, and no sharing between accounts.
- **Owner account:** Created at startup from environment variables if it does not exist. Changing those variables later does not change an existing account.
- **Sign-in:** Email and password. Passwords are stored only as hashes. Signing in creates a server-side session stored in PostgreSQL with Spring Session JDBC, and the session ID changes at sign-in. Flyway creates the session tables; Spring Session does not create them itself. The session cookie is `HttpOnly`, `Secure`, and `SameSite`, and every state-changing request needs a CSRF token. A session expires after 7 days without use. Signing out ends only that session; the user's other sessions stay signed in.
- **Sign-in throttling:** After 5 failed sign-ins for the same email and IP address within 15 minutes, every sign-in for that email from that IP returns 429 for the next 15 minutes, even with the correct password. Unknown emails are counted the same way, so the limit does not reveal which emails exist. On Render, the IP address is the visitor's real address as recorded by Render's proxy, never a forwarded-for value the visitor can set.
- **Password changes:** There is no in-app password or email change in v1. The owner resets their password with a documented command that hashes the new password before saving it and ends all of the owner's sessions. The command refuses the demo account.
- **Data isolation:** Companies and jobs belong to a user. Interviews, notes, and status changes belong to a user through their job. Every query is limited to the signed-in user, and a request for another user's record returns 404, exactly as if it did not exist.
- **Demo account:** Holds fake data only. Visitors enter it with a "Try the demo" button on the sign-in page, without a password. Password sign-in is disabled for the demo account: it has no password, and signing in with its email fails the same way as an unknown email. Its email cannot be changed. The sign-in page says demo data is shared and reset daily, so visitors should not enter real information.
- **Demo reset:** The first demo sign-in on a new UTC date resets the demo data before the session starts, so the reset works even if the hosted app was asleep. The reset runs in one transaction: if it fails, the demo data is left unchanged and the sign-in fails. If two visitors sign in at the same time, the reset runs only once and both see the reset data. Everyone signed in to the demo on the same day shares one copy and sees each other's changes. Demo data is never added by the main Flyway migrations, and a reset never touches other users' data.
- **Not in v1:** Self sign-up, email password reset, AI features, URL autofill, scraping or auto-importing listings, CSV import, email or calendar integration, push or email reminders, file uploads, and a native mobile app.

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
- When a job is created in or changed to `Applied`, `Interview`, `Offer`, or `Rejected`, `applied_date` is set to the date of that status change (today by default) if it is empty.
- `applied_date` cannot be in the future. `deadline` may be earlier than `applied_date`, with no warning, since late applications happen.
- `applied_date` can be edited in any status except `Wishlist`, where it is always empty. It can be cleared in any status except `Applied`, where it is required. Clearing it on an `Interview`, `Offer`, or `Rejected` job is intentional: it means the user never formally applied, so the job does not count in Applications Submitted.
- Changing to `Withdrawn` never sets or clears `applied_date`.
- Changing back to `Wishlist` clears `applied_date`.
- Every status change is recorded in `STATUS_CHANGES`, including the initial status. A job's `applied_status` always equals its latest entry.
- The date of a status change defaults to now and can be edited, so existing jobs can be entered by hand with their real dates. It cannot be in the future, before the previous entry, or after the next entry. Editing it later does not change `applied_date`.
- Deleting the latest entry returns the job to the previous entry's status and applies the `applied_date` rules above, using the previous entry's date. This does not record a new change.
- Deleting an earlier entry does not affect the current status. A job's only entry cannot be deleted.
- Logging an interview for a `Wishlist` or `Applied` job prompts the user to move it to `Interview`. It does not change the status silently.

## 5. Core Features

### 5.1 Dashboard (Home)

**Summary cards**

| Card | Definition |
| --- | --- |
| Applications Submitted | Jobs with an `applied_date`, whatever their current status |
| Active Interviews | Jobs currently in `Interview` |
| Offers Received | Jobs that have ever reached `Offer`, based on `STATUS_CHANGES` |
| Rejections | Jobs currently in `Rejected` |
| Urgent Deadlines | `Wishlist` jobs with a deadline from today through 3 days from now, inclusive |

**Needs attention**

- **Urgent:** The same jobs counted by the Urgent Deadlines card, soonest first.
- **Overdue:** `Wishlist` jobs whose deadline has passed, shown as a separate group so they can be applied to late or withdrawn.
- **Upcoming interviews:** Interviews dated from today through 7 days from now, inclusive, soonest first.

Each row links to its job. Empty groups show a short message rather than a blank space.

### 5.2 Job Directory (All Jobs)

- **List:** Shows job title, company, status, deadline, and applied date.
- **Pagination:** 10 jobs per page.
- **Default sort:**
  1. `Wishlist` jobs with a deadline, soonest first. Overdue jobs appear at the top.
  2. All other jobs, most recently updated first.
- **Search:** Filters as the user types. Case-insensitive partial match on `job_title` and `company_name` only.
- **Status filter:** Select one or more statuses. Combines with search.
- Changing the search or filter returns to page 1. Search, filter, and page are kept in the URL, so the browser's back button restores the list.

### 5.3 Job Detail & Management

- **Create, view, edit, and delete jobs.** Only `job_title` and company are required.
- **Company selection:** Pick an existing company or type a new name to create one without leaving the job form. An existing job can be moved to a different company.
- **Duplicate warning:** Warn if another of the user's jobs has the same `job_url`, but allow saving. The comparison ignores the host's letter case, the fragment (`#…`), trailing slashes, and known tracking parameters (`utm_*`, `trk`, `trackingId`, `refId`, `gclid`, `fbclid`). All other parameters are kept, because some sites put the job ID there. The URL is saved as entered, and the comparison is done in code, with no extra column.
- **Quick status change:** Available from the detail page without opening the edit form.
- **Interviews:** Add, edit, and delete interview rounds, listed by date.
- **Activity log:** Notes and status changes in one timeline, newest first. Notes can be added, edited, and deleted. Status changes can be re-dated and deleted within the rules in Section 4.

### 5.4 Companies

- View and edit a company's details and see all jobs tracked there.
- Renaming a company to a name the user already has, ignoring case and surrounding spaces, is blocked with an error. There is no merge: move the jobs to the other company, then delete the empty one.
- A company can be deleted only when it has no jobs.

### 5.5 Deletion

- All deletions ask for confirmation and are permanent.
- Deleting a job also deletes its interviews, notes, and status changes. The confirmation says so.
- When deleting a job's latest status change, the confirmation names the status the job will return to.

## 6. Data Model

```text
USERS 1 ──┬── * COMPANIES 1 ──── * JOBS 1 ──┬── * INTERVIEWS
          │                          │       ├── * NOTES
          └──────────────────────── *┘       └── * STATUS_CHANGES
```

A job and its company must have the same owner. The database enforces this, not just the application: a job references its company by both company ID and owner.

Sessions are stored in Spring Session JDBC's own tables, which Flyway creates. They are not described here.

### `USERS`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `id` | Primary key | Yes | |
| `email` | String | Yes | Unique, ignoring case and surrounding spaces |
| `password_hash` | String | No | Required for every account except the demo account, which has none. Never the plain password |
| `is_demo` | Boolean | Yes | True only for the demo account, which signs in only through "Try the demo". Its email cannot be changed |
| `demo_reset_on` | Date | No | UTC date of the last demo reset. Used only by the demo account |
| `created_at` | Timestamp | Yes | Set automatically |
| `updated_at` | Timestamp | Yes | Set automatically |

### `COMPANIES`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `id` | Primary key | Yes | |
| `user_id` | Foreign key → `USERS.id` | Yes | Owner |
| `company_name` | String | Yes | Unique per user, ignoring case and surrounding spaces |
| `about` | Text | No | Mission, tech stack, general notes |
| `created_at` | Timestamp | Yes | Set automatically |
| `updated_at` | Timestamp | Yes | Set automatically |

### `JOBS`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `id` | Primary key | Yes | |
| `user_id` | Foreign key → `USERS.id` | Yes | Owner. Must match the company's owner, enforced by a database foreign key on (`company_id`, `user_id`) to the company's ID and owner |
| `company_id` | Foreign key → `COMPANIES.id` | Yes | Blocks deletion of the company |
| `job_title` | String | Yes | |
| `job_description` | Text | No | Saved snapshot of the listing |
| `cover_letter` | Text | No | Plain text copy of the submitted letter |
| `applied_status` | Enum | Yes | Values in Section 4. Defaults to `Wishlist`. Always matches the latest `STATUS_CHANGES` entry |
| `applied_date` | Date | No | Cannot be in the future. Follows the rules in Section 4 |
| `deadline` | Date | No | Application deadline. May be earlier than `applied_date` |
| `job_url` | String | No | Must start with `http://` or `https://` |
| `job_source` | String | No | Suggest LinkedIn, Indeed, Company Site, and Referral; allow other values |
| `salary_range` | String | No | Free text, since listings vary in format |
| `created_at` | Timestamp | Yes | Set automatically |
| `updated_at` | Timestamp | Yes | Set automatically. Also updated when the job's status, interviews, or notes change |

### `INTERVIEWS`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `id` | Primary key | Yes | |
| `job_id` | Foreign key → `JOBS.id` | Yes | Deleted with the job |
| `round_name` | String | Yes | Recruiter Screen, Technical, System Design, Final, etc. |
| `interview_date` | DateTime | Yes | |
| `notes` | Text | No | Questions asked, interviewer names, self-evaluation |
| `created_at` | Timestamp | Yes | Set automatically |
| `updated_at` | Timestamp | Yes | Set automatically |

### `NOTES`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `id` | Primary key | Yes | |
| `job_id` | Foreign key → `JOBS.id` | Yes | Deleted with the job |
| `note` | Text | Yes | |
| `created_at` | Timestamp | Yes | Set automatically |
| `updated_at` | Timestamp | Yes | Set automatically |

### `STATUS_CHANGES`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `id` | Primary key | Yes | |
| `job_id` | Foreign key → `JOBS.id` | Yes | Deleted with the job |
| `to_status` | Enum | Yes | The previous status is read from the entry before it, not stored |
| `changed_at` | Timestamp | Yes | Defaults to now. Editable within the limits in Section 4. Entries with the same time keep the order they were added |

## 7. Non-Functional Requirements

- **Security:** The hosted app is served only over HTTPS. Local development listens on `localhost`. The session cookie's `Secure` flag may be turned off only in the local development profile; every other profile keeps it on.
- **Secrets:** Secrets, such as the database credentials and the owner's initial credentials, come only from environment variables. They are never committed or put in migrations.
- **Backup:** The full database can be backed up with `pg_dump` and restored with `pg_restore`, using documented commands that work for both local Docker and Neon.
- **Dates:** `deadline` and `applied_date` are plain dates with no time zone. DateTimes and timestamps are stored in UTC and shown in local time. "Today" means the date in the browser's time zone, not the server's. This applies to urgent and overdue deadlines, upcoming interviews, and the default and future-date checks for `applied_date` and status changes.
- **Safe display:** Pasted job descriptions, cover letters, and notes are shown as plain text with line breaks preserved. They are never rendered as HTML.
- **Performance:** Pages and search results load in under 1 second with 1,000 jobs per user. This does not apply to the first request after the hosted app or database has been idle and is waking up. The sign-in page and the README say the first load may take about a minute.
- **Layout:** Usable on desktop and phone-width browsers.

## 8. Milestones

Each milestone leaves a usable app.

1. **Track jobs:** Database with the `USERS` table, ownership columns, and the same-owner foreign key in the first migration, Flyway-created session tables, the owner account, session sign-in and sign-out, sign-in throttling, the password reset command, companies, job create/view/edit/delete, status workflow, status history with editable dates, and a basic job list. *Done when real jobs can replace the current tracking method, and the Milestone 1 acceptance checks pass.*
2. **Find and follow up:** Search, status filter, default sort, pagination, interviews, and the activity log. *Done when any job and its history can be found from the directory, and the Milestone 2 acceptance checks pass.*
3. **Stay ahead:** Dashboard cards, the needs-attention lists, and documented backup and restore. *Done when the Milestone 3 acceptance checks pass.*
4. **Go live:** Deploy to Render and Neon over HTTPS, read the visitor's real IP behind Render's proxy, add the demo account with its "Try the demo" button and daily reset, and add the sign-in page notices and the README's first-load note. *Done when every acceptance check below passes in the test suite or by a documented manual check, and the checks that depend on hosting (HTTPS, the `Secure` cookie, the real visitor IP, demo sign-in, and the first-load notices) are also verified on the hosted app.*

## 9. Acceptance Checks

These cover the cases most likely to go wrong.

**Status, dates, and companies (Milestone 1)**

- [ ] A `Wishlist` job moved straight to `Interview` gets today's date as `applied_date`.
- [ ] A `Wishlist` job moved straight to `Withdrawn` has no `applied_date`.
- [ ] An `Applied` job moved to `Interview` keeps its original `applied_date`.
- [ ] `applied_date` can be cleared on an `Interview` job. An `Applied` job cannot be saved without one.
- [ ] A future `applied_date` is rejected. An `applied_date` later than the deadline is saved without a warning.
- [ ] A status change can be backdated, but not to a future date, before the previous entry, or after the next entry.
- [ ] Deleting the latest status change on an `Applied` → `Interview` job returns it to `Applied` without adding an entry. A job's only entry cannot be deleted.
- [ ] Adding "acme " when the user already has "Acme" uses the existing company.
- [ ] Renaming "Globex" to "acme " when the user already has "Acme" is blocked with an error.
- [ ] A company with jobs cannot be deleted.
- [ ] Deleting a job leaves no related status changes behind.
- [ ] `https://Jobs.Example.com/view/123/?utm_source=x&trk=y#apply` triggers the duplicate warning for an existing `https://jobs.example.com/view/123`. `https://example.com/jobs?jobId=1` does not trigger it for an existing `https://example.com/jobs?jobId=2`.
- [ ] The saved `job_url` is exactly what the user entered.

**Sign-in (Milestone 1, using test users)**

Test users are created by the test suite, never by migrations or the app.

- [ ] A wrong password is rejected with the same message as an unknown email.
- [ ] A signed-out request to any API returns 401, and a signed-out page visit goes to the sign-in page.
- [ ] Signing in issues a new session ID.
- [ ] The session cookie is `HttpOnly`, `Secure`, and `SameSite`. `Secure` can be turned off only in the local development profile.
- [ ] A state-changing request without a valid CSRF token is rejected.
- [ ] Signing out ends that session, and its cookie no longer works. The same user's session in another browser still works.
- [ ] A session unused for 7 days has expired. A session used within the last 7 days still works.
- [ ] After 5 failed sign-ins for one email from one IP within 15 minutes, sign-in for that email from that IP returns 429 for 15 minutes, even with the correct password. The same email from another IP, and another email from the same IP, are not blocked. Unknown emails are throttled the same way.
- [ ] The password reset command changes the owner's password, stores only its hash, and ends all of the owner's sessions.
- [ ] A fresh database after the Flyway migrations has the session tables, and Spring Session's own table creation is turned off.
- [ ] There is no sign-up page.

**User isolation (Milestone 1, using test users)**

- [ ] Requesting, editing, or deleting another user's company, job, or status change by ID returns 404.
- [ ] Creating or moving a job onto another user's company returns 404.
- [ ] The database rejects a job whose company has a different owner, even when written directly with SQL.
- [ ] The job list and company list show only the signed-in user's data.
- [ ] Two users can each have a company named "Acme".
- [ ] The duplicate `job_url` warning ignores other users' jobs.

**Directory, interviews, and notes (Milestone 2)**

- [ ] A rejected job with an old deadline does not appear above open `Wishlist` jobs with deadlines.
- [ ] Deleting a job leaves no related interviews or notes behind.

**Dashboard and backup (Milestone 3)**

- [ ] A `Wishlist` job due today or in 3 days is urgent. One due in 4 days is not. One due yesterday is overdue.
- [ ] An `Applied` job due tomorrow is neither urgent nor overdue.
- [ ] At 8 PM in Chicago, when it is already tomorrow in UTC, a `Wishlist` job due today in Chicago is urgent, not overdue.
- [ ] An interview today or in 7 days is upcoming. One in 8 days is not.
- [ ] A job that goes from `Offer` to `Withdrawn` still counts in Offers Received.
- [ ] A job that goes from `Applied` to `Rejected` still counts in Applications Submitted.
- [ ] A `Wishlist` job moved straight to `Interview` counts in Applications Submitted. It stops counting if its `applied_date` is cleared.
- [ ] A `Wishlist` job moved straight to `Withdrawn` does not count in Applications Submitted.
- [ ] A `pg_dump` backup can be restored with `pg_restore` to an empty database with all data intact.

**User isolation (later milestones)**

- [ ] Milestone 2: Requesting, editing, or deleting another user's interview or note by ID returns 404. Search shows only the signed-in user's jobs.
- [ ] Milestone 3: The dashboard cards and needs-attention lists count only the signed-in user's data.

**Demo account and hosting (Milestone 4)**

- [ ] A fresh database after the main Flyway migrations contains no demo data.
- [ ] "Try the demo" signs in to the demo account without a password. Signing in with the demo email and any password fails the same way as an unknown email.
- [ ] The first demo sign-in on a new UTC date restores the demo data. The owner's data is unchanged.
- [ ] Two demo sign-ins at the same moment on a new UTC date reset the data once, and both visitors see the reset data.
- [ ] A reset that fails partway leaves the demo data as it was, and the sign-in fails.
- [ ] The password reset command refuses the demo account, and the demo account's email cannot be changed.
- [ ] The sign-in page says demo data is shared and reset daily, and that the first load may take about a minute. The README also has the first-load note.
- [ ] On Render, throttling uses the visitor's real IP. Sending a made-up `X-Forwarded-For` header does not get around it.
- [ ] The hosted app is reachable only over HTTPS, and its session cookie is `Secure`.
- [ ] The app reads every secret from environment variables, and none are committed.

## 10. Technical Decisions

### Stack

- **Backend:** Java 21, Spring Boot 3, Spring Data JPA, Spring Security, Spring Session JDBC for server-side sessions, and Flyway for schema migrations.
- **Database:** PostgreSQL. Docker locally, Neon when hosted.
- **Frontend:** React, TypeScript, Vite, React Router, TanStack Query, Tailwind CSS v4, and shadcn/ui.
- **Serving:** Spring Boot serves the built React app, so the app and its API share one origin.
- **Hosting:** One Docker web service on Render, over HTTPS.

## 11. Future Enhancements

- **Resume versioning:** Record which resume version was used for each application.
- **More sorting:** Sort the directory by `applied_date` or `company_name`.
- **Data export:** Export job history to CSV for analysis.
- **Follow-up reminders:** Flag `Applied` jobs with no activity for a set number of days.
- **Email password reset:** Let users reset a forgotten password by email.
- **Self sign-up:** Let other people create their own accounts.
- **Contacts:** Track recruiters, referrers, and hiring managers as their own records, linked to jobs.
- **Search insights:** Show response rates by `job_source` and time spent in each status, using `STATUS_CHANGES`.