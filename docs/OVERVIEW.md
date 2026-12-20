# MyCareerTrack at a Glance

**A job search tracker that keeps every application in one place and uses AI to tailor resumes to each job, without ever making anything up.**

---

## In plain terms

Job hunting scatters information across LinkedIn, company career sites, and email. Deadlines slip by, follow-ups get forgotten, and generic AI tools add experience to resumes that the applicant never had.

MyCareerTrack brings it together:

- **One place for everything:** every job, deadline, interview, note, and follow-up, with a dashboard that shows what needs attention today.
- **Less typing:** paste a job posting and the application fills itself in; paste an interview email and the interview is scheduled.
- **Honest tailoring:** a resume and cover letter matched to each job, built only from real experience. The AI can reword and prioritize, never invent.
- **Ready for anyone:** free and open source, runs with one command, and includes sample data to try every feature in a minute.

It was built for, and is used in, a real job search.

## For engineers

A full-stack application: a **Spring Boot 3.5** REST API on **Java 21** with **PostgreSQL 17**, and a **React 19 + TypeScript** frontend, shipped as a single **Docker** image.

- **Provider-agnostic AI:** every model call goes through one interface. Switching from OpenAI to Google Gemini takes configuration only.
- **Model output is not trusted:** the server assembles every resume from real profile records and drops any skill the user doesn't have. Tests verify this, and that contact details never reach a prompt.
- **Tested:** 104 integration tests against real PostgreSQL (Testcontainers), with a fake AI client that records prompts. CI runs on every push.
- **Hardened for hosting:** optional password sign-in with rate limiting and session rotation, protection against server-side request forgery on user-supplied URLs, and bounded timeouts and retries for AI calls.
- **Consistent data:** business rules enforced in the database as well as the code, with versioned Flyway migrations.

---

## A two-minute tour

| Screen | What it shows |
|---|---|
| **Dashboard** | Deadlines, overdue follow-ups, this week's interviews, and progress toward a weekly goal |
| **New application** | Paste a posting: title, company, salary, and description filled in within seconds |
| **Job detail** | Pipeline, status history, a profile-match score with skill gaps, cover letter, interviews, and notes |
| **Tailored resume** | Matched to one posting, built from real experience only, ready to save as a PDF |
| **Schedule interview** | Paste the invitation email: "next Thursday" becomes a date, and the right job is selected |
| **Profile import** | Fill a profile from a LinkedIn data export or a resume, with a preview before saving |

Screenshots of every screen are in the [User Guide](USER_GUIDE.md).

---

## Questions and answers

**Why build it?**
Spreadsheets don't remind anyone about deadlines or follow-ups, and general-purpose AI tools invent experience on resumes. MyCareerTrack does both jobs properly.

**What were the hardest problems?**
- **Keeping the AI honest.** Models make things up, so the model never writes the resume. It selects and rewords; the server builds the resume from real records, and tests enforce it.
- **Dates and time zones.** A date such as `2026-12-17` parses as midnight UTC in JavaScript, which displays as the previous day in the Americas. Date handling is centralized so "today" is always the user's local date, on the server as well.
- **Real-world AI providers.** Models get retired and overloaded. Timeouts and bounded retries make the app fail cleanly instead of hanging, and providers can be swapped through configuration alone.

**How is it tested?**
104 backend integration tests run against a real PostgreSQL database in Docker, using a fake AI client that records every prompt so tests can check exactly what is sent. GitHub Actions runs them, along with frontend linting and a production build, on every push. Browser tests were run against a mock AI server.

**How is it secured?**
With a password set, every route requires a session, sign-in is rate-limited, and the session ID changes on login. Before fetching any user-supplied URL, the server checks that the address is public, on every redirect, so it can't be used to reach internal services. Secrets come from environment variables, never from the code.

**How does the data stay consistent?**
Key rules are enforced by the database as well as the application: allowed statuses, company names unique regardless of capitalization, and cascading deletes. Every schema change is a versioned Flyway migration.

**Can I use it?**
Yes. It's open source under the MIT license. One Docker command runs it locally, and a ready-made Render Blueprint hosts it online. To look around first, open the [live demo](https://mycareertrack.netlify.app), which runs in your browser and includes three of the AI features. It ships with sample data and a one-click way to remove it, so anyone can try it and then start fresh. See the [Setup Guide](SETUP.md).

**How was it built?**
From a written product specification ([prd.md](../prd.md)) with acceptance checks, developed with AI-assisted coding tools, and verified by the automated test suite.

**What's next?**
Email or calendar reminders for follow-ups and interviews, and a mobile-friendly layout.

---

## Key facts

| | |
|---|---|
| **Stack** | Java 21, Spring Boot 3.5, PostgreSQL 17, React 19, TypeScript, Tailwind CSS, Docker |
| **Tests** | 104 backend integration tests; 16 tests for the browser demo and its AI function; CI on every push |
| **AI features** | Posting autofill, company autofill, interview autofill, profile match, tailored resume, cover letter |
| **AI providers** | OpenAI, Google Gemini, or any OpenAI-compatible service; everything else works without AI |
| **Setup** | One command: `docker compose --profile app up -d --build` |
| **License** | MIT |

## Links

- **Live demo:** [mycareertrack.netlify.app](https://mycareertrack.netlify.app)
- **Source code:** [github.com/gadatiaamaan/MyCareerTrack](https://github.com/gadatiaamaan/MyCareerTrack)
- **User Guide, with screenshots:** [docs/USER_GUIDE.md](USER_GUIDE.md)
- **Run it yourself:** [docs/SETUP.md](SETUP.md)
