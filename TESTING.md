# Testing MyCareerTrack by Hand

A walkthrough of every feature using the built-in sample data. It takes about 20 minutes, and it doubles as a demo script for interviews.

Automated tests cover the same ground: `cd server && ./mvnw test` (backend, real PostgreSQL via Testcontainers), and `cd frontend && bun run lint && bun run build`.

## Setup

1. Start the database and the app (see the README, "Getting Started").
2. On the empty Dashboard, choose **Load sample data**. You can also do this in **Settings**.

The sample data is the job search of **Morgan Ellis**, a fictional full-stack engineer in Denver. All companies, people, URLs (`.example`), and phone numbers (`555`) are made up. Dates are relative to today, so deadlines and interviews are always current.

AI features need `OPENAI_API_KEY`. Without it, the steps marked **(AI)** show a disabled button that explains why, which is itself worth checking. The sample jobs already contain AI results (fit analyses, tailored resumes, cover letters), so those screens can be checked without a key.

## Dashboard

| Check | Where to look in the sample data |
|---|---|
| Sample-data banner with "Remove sample data" | Top of the Dashboard |
| Counts for all six statuses | Stats row (every status has at least one job) |
| Deadlines in the next 3 days | Lattice Lane (today), Kitebird Learning (+2), Juniper Ridge Outdoors (+3) |
| Overdue deadline | Saltbox Media, React Developer (yesterday) |
| Not shown: deadline 5 days out | Aurora Grid Energy |
| Interviews in the next 7 days | Meadowlark Games (today), Copperhill Civic Tech (+2). Meadowlark's +9 round is not shown |
| Follow-ups due | Sundial Payments (2 days overdue), Ironleaf Security (today) |
| Weekly goal and progress | Goal of 6; applications this week include Fernwood Health (today) and 100% Remote Labs (yesterday) |
| **(AI)** Add a job from its posting | "Autofill" button: choose **Paste a sample posting** (Halcyon Maps, a company not yet tracked) |

## Jobs

| Check | How |
|---|---|
| Paging (10 per page) | All Jobs shows 17 active jobs over 2 pages |
| Search is literal | Search `100%`: only 100% Remote Labs matches |
| Filter and sort | Filter by status or company; sort by deadline or date added |
| Fit scores in the list | Copperhill 95, Fernwood 91, Lattice 88, Sundial 72, Ironleaf 64, Glassbeam 41 |
| Archived jobs | Archived Jobs: an old Pebblestone posting (Rejected) and an old Saltbox posting. Unarchive one, then archive it again |
| Duplicate posting warning | Edit Pebblestone Insurance, Software Engineer II: the warning links to the archived copy (same URL with tracking parameters and different capitals) |
| CSV export | All Jobs → Export CSV, with and without archived jobs and a date range |
| Delete a job | Delete Quarry Hill Ventures (Withdrawn): its note goes with it |

## Job Detail

Open **Fernwood Health, Senior Full-Stack Engineer**:

- Pipeline at Applied; status history (Wishlist → Applied); a follow-up 7 days out.
- Two notes, one marked edited. Edit and delete a note; ⌘/Ctrl + Enter saves.
- Fit analysis (91), a saved tailored resume (open the print view and save as PDF), and a cover letter.
- Change the status to Interview: the history gains a row. Change it to Rejected: the follow-up is cleared.

Also worth opening:

- **Copperhill Civic Tech**: a past and an upcoming interview, plus all three AI results.
- **Bramble Bank**: an Offer after three interview rounds.
- **Fjordline Travel**: Rejected after an interview.
- **Pebblestone Insurance, Software Engineer II**: a Wishlist job with no description or deadline (empty states). **(AI)** Edit it, paste the sample posting into "Fill in missing details", and only the empty fields are filled.
- **(AI)** On Lattice Lane, generate a fit analysis, a tailored resume, and a cover letter. The resume includes only facts from Morgan's profile.

## New Application

- **(AI)** Paste a link, or choose **Paste text → Paste a sample to try it**. The Halcyon Maps company isn't tracked yet, so the company box opens with "Add": the Add Company dialog arrives with the name filled in.
- Type a deadline and check the relative-day hint; paste a URL already tracked (`https://careers.fernwood-health.example/jobs/senior-full-stack-engineer`) to see the duplicate warning.

## Companies

- 18 companies with notes. **Wren Analytics** has no jobs and can be deleted; deleting **Fernwood Health** is refused because it has jobs.
- Renaming a company to an existing name (in any capitalization) is refused.
- **(AI)** Add Company → "Fill from website" with any public company About page.

## Interviews

- Upcoming, Past, and All tabs; the up-next callout; editing notes in place on the detail page.
- **(AI)** New Interview → **Paste a sample to try it** (an invitation from Meadowlark Games for "next Thursday"). The round, date, and notes are filled in, and the Meadowlark Games job is selected automatically.
- Without AI: paste a tracked job's URL in New Interview to match the job.

## Profile

- Every section is filled in: 3 jobs, 2 projects, education, 2 certifications, and volunteering. Reorder entries, edit one, and check the profile-strength checklist.
- **Import → LinkedIn data export → Use the sample LinkedIn export** (works without AI). The preview lists everything, and applying it adds only what Morgan's profile lacks: 4 new entries (a freelance job, a CLI project, a Meta certificate, a search-and-rescue volunteer role) and 4 new skills. The 7 entries already in the profile are skipped.
- **(AI)** Import the sample resume PDF or text the same way.

## Settings and Clearing Data

1. **Settings** shows the data counts, the sample files (downloadable), and whether AI is on.
2. Add something of your own: a company, a job at **Wren Analytics** (a sample company), and a note on a sample job.
3. **Remove sample data**: the sample jobs, companies, and profile entries go; your company, your job, and Wren Analytics (which now has your job) stay.
4. **Delete all data**: the button stays disabled until you type `DELETE`. Afterwards the Dashboard shows the welcome screen again.
5. Sample data can only be loaded into an empty tracker, so it never mixes with real data.

## Sign-in and Hosting

- Start the server with `APP_PASSWORD=something`: every page asks for the password, a wrong one is refused, and repeated failures are rate-limited.
- Start with `SPRING_PROFILES_ACTIVE=demo` and `DEMO_RESET_CRON=0 */5 * * * *`: the sample data loads on start, a public-demo notice appears, and changes are reset every 5 minutes.
- `docker compose --profile app up -d --build` runs the production image at http://localhost:8080, and `GET /api/health` returns `{"status":"UP"}`.
