# MyCareerTrack User Guide

Everything MyCareerTrack does, screen by screen. To install it, see the [Setup Guide](SETUP.md).

The screenshots show the built-in sample data: the job search of Morgan Ellis, a fictional full-stack engineer. Every name, company, and phone number in it is made up.

**Contents**

1. [First run: sample data or your own](#1-first-run-sample-data-or-your-own)
2. [Dashboard](#2-dashboard)
3. [Adding an application](#3-adding-an-application)
4. [Working an application (Job Detail)](#4-working-an-application-job-detail)
5. [All Jobs, search, archive, and export](#5-all-jobs-search-archive-and-export)
6. [Interviews](#6-interviews)
7. [Companies](#7-companies)
8. [Your profile](#8-your-profile)
9. [Tailored resumes and cover letters](#9-tailored-resumes-and-cover-letters)
10. [Settings: your data](#10-settings-your-data)
11. [How the AI features work](#11-how-the-ai-features-work)
12. [Tips for a real job search](#12-tips-for-a-real-job-search)

---

## 1. First run: sample data or your own

On an empty tracker, the Dashboard offers three ways to start:

- **Add an application** or **Set up your profile** to begin your own search right away.
- **Load sample data** to explore every feature with realistic content first.

While sample data is loaded, a banner says so. When you're ready, choose **Remove sample data** in the banner or in Settings. Only the sample is removed; anything you've added in the meantime is kept. See [Settings](#10-settings-your-data).

## 2. Dashboard

![Dashboard](screenshots/dashboard.png)

Your search at a glance:

- **Status cards:** how many active applications are in each stage: Wishlist, Applied, Interview, Offer, Rejected, Withdrawn.
- **Search progress:** applications this week against your weekly goal (set it on your Profile), total applications, interview rate (how many applications reached an interview), and offers.
- **Follow-ups due:** applications you planned to check in on today or earlier.
- **Upcoming deadlines:** Wishlist jobs closing in the next 3 days, plus any whose deadline has already passed, so nothing slips by.
- **Upcoming interviews:** rounds in the next 7 days.
- **Track a new opportunity:** paste a posting or open the full form.

Archived jobs never appear on the Dashboard.

## 3. Adding an application

![New Application with autofill](screenshots/new-application-autofill.png)

Choose **New application** in the top bar. The fastest way is **Autofill from the posting**:

- **Link:** paste the job's URL and MyCareerTrack reads the page.
- **Paste text:** for sites that block automated reading (LinkedIn, Workday) or postings that have closed, select the whole posting, copy it, and paste it here.

The title, company, description, salary, and source are filled in for you. Review them before saving. If the company isn't in your list yet, the company box offers **Add one now**, and the Add Company dialog opens with the name already filled in. There you can also paste the company's website and choose **Fill details** to get a short summary of what the company does.

Other things worth knowing:

- **Status** starts at Wishlist. Choosing Applied (or later) fills in today as the applied date, and an applied date can't be in the future.
- **Deadline** shows how many days are left as you type.
- **Duplicate warning:** if you've already saved the same posting, even with different tracking parameters in the link, a warning links to it. It never blocks saving.
- **Description** has a small formatting toolbar, and the **Cover letter** box can generate a first draft.
- Press **⌘/Ctrl + Enter** to save.

## 4. Working an application (Job Detail)

![Job Detail](screenshots/job-detail.png)

Open any job to see everything about it in one place:

- **Pipeline:** Wishlist → Applied → Interview → Offer, with Rejected and Withdrawn shown as "Closed". Use **Change status** to move the job; any status can change to any other.
- **Status side effects:** moving to Applied plans a follow-up 7 days out (unless you've set one). Moving to Wishlist, Rejected, or Withdrawn clears it.
- **Follow-up:** set a date, or use **In 3 days** and **In 1 week**. Mark it done when you've checked in.
- **Activity:** every status change with its date.
- **Profile match (AI):** a 0–100 score with matched and missing skills, strengths, gaps, and what to emphasize. The score also appears in the job list.
- **Tailored resume (AI)** and **Cover letter (AI):** see [section 9](#9-tailored-resumes-and-cover-letters).
- **Interviews:** the rounds for this job, with the next one highlighted.
- **Notes:** a running log, newest first. Notes can be edited (they're marked "edited") and deleted.
- **Archive:** hides the job from the Dashboard and main list without deleting it. **Delete** removes the job with its interviews and notes.

The tabs (Description, Resume, Cover letter, Interviews, Notes) focus on one part at a time.

## 5. All Jobs, search, archive, and export

![All Jobs](screenshots/all-jobs.png)

- 10 jobs per page, sorted by deadline (soonest first) or by date added.
- **Search** matches job titles and company names. Filter by status or company.
- **Archived jobs** have their own page, where you can restore them.
- **Export CSV:** all applications, or those applied to this week, last week, or in the last 30 days. Each row includes the employer, position, dates, status, source, link, salary, and interview rounds, so a weekly export works as an unemployment work-search log.

## 6. Interviews

![Interviews](screenshots/interviews.png)

All rounds across all applications, grouped by date, with **Upcoming**, **Past**, and **All** tabs and an "Up next" callout for the closest one. Open a round to edit its notes in place.

![Scheduling an interview from an invitation](screenshots/new-interview-autofill.png)

**Schedule interview** has its own autofill: paste the invitation email or calendar invite and choose **Autofill from invitation**. It fills in:

- the round (for example "Phone Screen" or "Onsite / Final"),
- the date, including relative wording like "next Thursday",
- notes with the time, format, meeting link, interviewers, and anything to prepare,
- and the matching job from your tracker, chosen by company and title.

Without AI, you can still paste a job's link to pick the job automatically.

## 7. Companies

![Companies](screenshots/companies.png)

Each company has notes (what they do, who you know there) and a list of its jobs. Names are unique regardless of capitals or extra spaces. A company with jobs, active or archived, can't be deleted, so no application is ever left without its company.

## 8. Your profile

![Profile](screenshots/profile.png)

The profile is what tailored resumes, cover letters, and fit analysis are built from, so the more complete it is, the better they get. It holds:

- contact details, a headline, a summary, skills, and your weekly application goal;
- experience, projects, education, certifications, and volunteering, each reorderable, with one resume bullet per line;
- a checklist of what tailoring still needs.

Your email and phone appear on resumes you print, but they are **never sent to the AI**.

### Importing instead of typing

![Reviewing a LinkedIn import](screenshots/profile-import-preview.png)

Choose **Import from resume or LinkedIn**:

| Source | How to get it | Uses AI? |
|---|---|---|
| **LinkedIn data export (ZIP)** | LinkedIn → Settings → Data privacy → *Get a copy of your data*. It arrives by email, sometimes after a day. The most complete option. | No |
| **Resume or LinkedIn PDF** | Any resume PDF, or LinkedIn's *More → Save to PDF* on your profile. | Yes |
| **Paste text** | Paste a resume, or everything on your LinkedIn profile page. | Yes |

Nothing is saved until you review the preview: uncheck anything you don't want, then **Import selected**. Entries you already have are skipped, existing contact details are kept unless you choose to replace them, and each section is sorted newest first. Importing the same file twice adds nothing.

Each source has a "use the sample" link if you want to see how it works first.

## 9. Tailored resumes and cover letters

![A tailored resume, ready to print](screenshots/tailored-resume.png)

On a job with a saved description:

- **Tailored resume:** the AI chooses which experience and skills matter most for this posting and rewrites the bullets to emphasize them. It **cannot add facts**: the resume is assembled by the app from your real profile entries, every experience, education, and certification entry is always included, and any skill not on your profile is dropped. You can edit the result, then **Print / Save as PDF** for a clean, letter-size resume.
- **Cover letter:** a 3–4 paragraph draft from the posting and your profile, saved on the job. Edit it freely; regenerating asks first.
- **Profile match:** run it before applying to see where you're strong and what to address.

## 10. Settings: your data

![Settings](screenshots/settings.png)

- **Your data:** counts of jobs, companies, interviews, notes, and profile entries.
- **Sample data:** load it into an empty tracker, or remove it. Removing keeps everything you added, including a sample company you added a job to and the sample profile if you edited it.
- **Sample files:** a job posting, an interview invitation, a resume (PDF and text), and a LinkedIn export, for trying autofill and import.
- **AI features:** whether AI is on, and how to turn it on.
- **Delete all data:** empties the tracker completely. Type `DELETE` to confirm. Export a CSV first if you want a copy.

## 11. How the AI features work

AI is optional. Without a key, the AI buttons are disabled with a note explaining why, and everything else works, including the LinkedIn export import.

- **Providers:** OpenAI by default (`gpt-4o-mini`, about a fraction of a cent per action), or any OpenAI-compatible service, such as Google Gemini's free tier. Setup is in the [Setup Guide](SETUP.md#turn-on-the-ai-features).
- **What is sent:** the job posting and the relevant parts of your profile (experience, skills, summary). Your email address and phone number are never sent.
- **Truthfulness:** every prompt forbids inventing facts, and resumes are assembled from your real entries on the server, so nothing invented can reach them.
- **When something fails:** a page that can't be read, or text that isn't a job posting or invitation, gets a clear message instead of a guess. If the provider is busy, the app retries briefly and then asks you to try again.

## 12. Tips for a real job search

- **Save jobs as Wishlist the moment you see them**, with the deadline. The Dashboard will remind you before they close.
- **Paste the description in even after you apply.** Postings disappear, and you'll want it before the interview.
- **Set a weekly goal** on your Profile and check the progress bar on Monday.
- **Do your follow-ups** when they show up on the Dashboard; one short, polite check-in is enough.
- **Log every round and a few notes right after each interview**: names, questions, how it went.
- **Export a CSV each week** if you need a work-search log for unemployment benefits.
