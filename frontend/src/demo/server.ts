/**
 * The public demo's stand-in for the Spring Boot API. It answers the same requests with the same rules
 * (prd.md, "Status Workflow", "Follow-ups", and "Dashboard"), but keeps the data in the visitor's browser tab, so the
 * demo opens instantly and needs no server. Only builds with VITE_DEMO=true load it. The real rules live in `server/`;
 * change both together.
 */
import type { Job, JobCreateRequest, JobDetail } from '@/api/jobs';
import type { CompanyRequest } from '@/api/companies';
import type { Interview, InterviewAutofill, InterviewRequest } from '@/api/interviews';
import type { DashboardSummary } from '@/api/dashboard';
import type { DataSummary } from '@/api/app';
import type { ImportApply, Profile, ProfileBasics, ProfileEntry, ProfileEntryInput, ProfileInput } from '@/api/profile';
import { SAMPLE_FILES } from '../api/samples';
import { emptyData, LINKEDIN_PREVIEW, RESUME_PREVIEW, sampleData, type DemoData, type JobRow } from './data';
import { addDays, toIsoDate, toIsoDateTime, weekStart } from './dates';
import { AiUnavailable, type AiRequest, type DemoAi } from './ai';
import { assembleResume, clean, hasProfileContent, profilePrompt, toAutofillResult, toFitAnalysis, type FitDraft, type ResumeDraft } from './tailoring';

const STATUSES = ['Wishlist', 'Applied', 'Interview', 'Offer', 'Rejected', 'Withdrawn'];
const SUBMITTED = ['Applied', 'Interview', 'Offer', 'Rejected'];
const ENDED = ['Wishlist', 'Rejected', 'Withdrawn'];
const SECTIONS = ['EXPERIENCE', 'PROJECT', 'EDUCATION', 'CERTIFICATION', 'VOLUNTEER'];
const BASICS = ['fullName', 'headline', 'email', 'phone', 'location', 'linkedinUrl', 'githubUrl', 'websiteUrl', 'summary'] as const;
const URL_FIELDS = ['linkedinUrl', 'githubUrl', 'websiteUrl'] as const;
const HTTP_URL = /^https?:\/\/\S+$/i;
const AI_OFF = 'AI features are turned off in this demo. The sample jobs include example AI results.';

export interface DemoRequest {
  method: string;
  /** Without the /api prefix. */
  path: string;
  query: URLSearchParams;
  body: unknown;
}

export interface DemoStore {
  load(): string | null;
  save(data: string): void;
}

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

class Csv {
  readonly text: string;
  readonly filename: string;
  constructor(text: string, filename: string) {
    this.text = text;
    this.filename = filename;
  }
}

const bad = (message: string) => new HttpError(400, message);
const notFound = (what: string) => new HttpError(404, `${what} not found`);
const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Ascending, with missing values last (first when descending, like PostgreSQL). */
const compare = (a: string | null, b: string | null) => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a < b ? -1 : 1);

function requireText(field: string, value: unknown, max: number): string {
  if (typeof value !== 'string' || !value.trim()) throw bad(`${field}: must not be blank`);
  checkLength(field, value, max);
  return value;
}

function checkLength(field: string, value: string | null | undefined, max: number) {
  if (value && value.length > max) throw bad(`${field}: size must be between 0 and ${max}`);
}

function checkUrl(field: string, value: string | null | undefined) {
  checkLength(field, value, 2048);
  if (value && !HTTP_URL.test(value)) throw bad(`${field}: must start with http:// or https://`);
}

/** Links to the same posting compare equal: ignores host case, fragments, trailing slashes, and tracking parameters. */
export function normalizeUrl(url: string | null): string | null {
  const trimmed = url?.trim();
  if (!trimmed) return null;
  if (!URL.canParse(trimmed)) return trimmed;
  const { protocol, host, pathname, search } = new URL(trimmed);
  const query = search.slice(1).split('&')
    .filter((p) => p && !/^(utm_.*|trk|trackingid|refid|gclid|fbclid)$/i.test(p.split('=')[0]))
    .join('&');
  return `${protocol}//${host}${pathname.replace(/\/+$/, '')}${query && `?${query}`}`;
}

/** Quotes a CSV value when needed, and stops spreadsheets from running it as a formula. */
export function csvValue(value: string | null): string {
  let v = value ?? '';
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  return /[,"\n\r]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v;
}

function normalizeSkills(skills: string[]): string[] {
  const seen = new Set<string>();
  return skills.map((s) => s.trim()).filter((s) => {
    const key = s.toLowerCase();
    return s !== '' && !seen.has(key) && seen.add(key);
  });
}

export function createDemoServer(store: DemoStore, ai: DemoAi, now: () => Date = () => new Date()) {
  const today = () => toIsoDate(now());
  let db = restore();

  /** Keeps a visitor's changes across page refreshes. Anything unreadable starts over with the sample. */
  function restore(): DemoData {
    try {
      const saved = store.load();
      if (saved) return JSON.parse(saved) as DemoData;
    } catch { /* fall through */ }
    return sampleData(today());
  }

  const newId = () => db.nextId++;

  // ── Lookups ────────────────────────────────────────────────────────────────

  function find<T extends { id: number }>(rows: T[], id: number, what: string): T {
    const row = rows.find((r) => r.id === id);
    if (!row) throw notFound(what);
    return row;
  }
  const findJob = (id: number) => find(db.jobs, id, 'Job');
  const findCompany = (id: number) => find(db.companies, id, 'Company');
  const companyName = (job: JobRow) => findCompany(job.companyId).companyName;

  function findInterview(id: number) {
    for (const job of db.jobs) {
      const interview = job.interviews.find((i) => i.id === id);
      if (interview) return { job, interview };
    }
    throw notFound('Interview');
  }

  // ── Response shapes ────────────────────────────────────────────────────────

  function toJob(job: JobRow): Job {
    return {
      id: job.id, jobTitle: job.jobTitle, companyId: job.companyId, companyName: companyName(job),
      appliedStatus: job.appliedStatus, jobDescription: job.jobDescription, coverLetter: job.coverLetter,
      appliedDate: job.appliedDate, deadline: job.deadline, jobUrl: job.jobUrl, jobSource: job.jobSource,
      salaryRange: job.salaryRange, createdAt: job.createdAt, archived: job.archived,
      followUpDate: job.followUpDate, fitScore: job.fitScore,
    };
  }

  function toDetail(job: JobRow): JobDetail {
    return {
      ...toJob(job),
      companyAbout: findCompany(job.companyId).about,
      interviews: job.interviews.toSorted((a, b) => compare(a.interviewDate, b.interviewDate)),
      notes: job.notes.toSorted((a, b) => compare(b.createdAt, a.createdAt) || b.id - a.id),
      tailoredResume: job.tailoredResume,
      fitAnalysis: job.fitAnalysis,
      statusHistory: job.statusHistory.toSorted((a, b) => compare(a.changedAt, b.changedAt) || a.id - b.id),
    };
  }

  const interviewsOf = (job: JobRow): Interview[] => job.interviews.map((i) => ({
    ...i, jobId: job.id, jobTitle: job.jobTitle, companyId: job.companyId, companyName: companyName(job),
  }));

  function allInterviews(): Interview[] {
    return db.jobs.flatMap(interviewsOf).sort((a, b) => compare(a.interviewDate, b.interviewDate) || a.id - b.id);
  }

  function withoutSample<T extends { sample: boolean }>(row: T): Omit<T, 'sample'> {
    const copy: Partial<T> = { ...row };
    delete copy.sample;
    return copy as Omit<T, 'sample'>;
  }

  function sectionEntries(section: string) {
    return db.entries.filter((e) => e.section === section).sort((a, b) => a.position - b.position || a.id - b.id);
  }

  function toProfile(): Profile {
    return { ...withoutSample(db.profile), entries: SECTIONS.flatMap(sectionEntries).map(withoutSample) as ProfileEntry[] };
  }

  function summary(): DataSummary {
    const count = (pick: (j: JobRow) => unknown[]) => db.jobs.reduce((n, j) => n + pick(j).length, 0);
    const profile = BASICS.some((key) => db.profile[key] !== null) || db.profile.skills.length > 0;
    return {
      jobs: db.jobs.length,
      sampleJobs: db.jobs.filter((j) => j.sample).length,
      companies: db.companies.length,
      interviews: count((j) => j.interviews),
      notes: count((j) => j.notes),
      profileEntries: db.entries.length,
      profile,
      hasSampleData: [...db.jobs, ...db.companies, ...db.entries, db.profile].some((row) => row.sample),
      empty: !db.jobs.length && !db.companies.length && !db.entries.length && !profile,
    };
  }

  // ── Jobs ───────────────────────────────────────────────────────────────────

  function listJobs(q: URLSearchParams) {
    const search = q.get('search')?.trim().toLowerCase();
    const status = q.get('status');
    if (status && !STATUSES.includes(status)) throw bad(`Invalid status: ${status}`);
    const companyId = Number(q.get('companyId')) || null;
    const field = q.get('sortBy') === 'createdAt' ? 'createdAt' : 'deadline';
    const direction = q.get('sortDir')?.toLowerCase() === 'desc' ? -1 : 1;
    const size = Math.min(Math.max(Number(q.get('size') ?? 10), 1), 500);
    const number = Math.max(Number(q.get('page') ?? 0), 0);

    const rows = db.jobs
      .filter((j) => j.archived === (q.get('archived') === 'true'))
      .filter((j) => !status || j.appliedStatus === status)
      .filter((j) => !companyId || j.companyId === companyId)
      .filter((j) => !search || j.jobTitle.toLowerCase().includes(search) || companyName(j).toLowerCase().includes(search))
      .sort((a, b) => direction * compare(a[field], b[field]) || b.id - a.id);
    return {
      content: rows.slice(number * size, (number + 1) * size).map(toJob),
      totalElements: rows.length,
      totalPages: Math.ceil(rows.length / size),
      number,
      size,
    };
  }

  function statusCounts() {
    const active = db.jobs.filter((j) => !j.archived);
    return Object.fromEntries(STATUSES.map((s) => [s, active.filter((j) => j.appliedStatus === s).length]));
  }

  function duplicates(url: string | null, excludeId: number | null): Job[] {
    const key = normalizeUrl(url);
    if (!key) return [];
    return db.jobs
      .filter((j) => j.id !== excludeId && normalizeUrl(j.jobUrl) === key)
      .sort((a, b) => compare(b.createdAt, a.createdAt))
      .map(toJob);
  }

  function saveJob(existing: JobRow | null, input: JobCreateRequest): Job {
    requireText('jobTitle', input.jobTitle, 255);
    if (!STATUSES.includes(input.appliedStatus)) throw bad('appliedStatus: must not be null');
    checkLength('jobDescription', input.jobDescription, 20_000);
    checkLength('coverLetter', input.coverLetter, 10_000);
    checkUrl('jobUrl', input.jobUrl);
    checkLength('jobSource', input.jobSource, 100);
    checkLength('salaryRange', input.salaryRange, 100);
    findCompany(input.companyId);

    const status = input.appliedStatus;
    const previous = existing?.appliedStatus ?? null;
    const changed = status !== previous;
    const date = today();

    // Applied date: never on a wishlist job, filled in with today when an application is first sent.
    let appliedDate: string | null = null;
    if (status !== 'Wishlist') {
      if (input.appliedDate) appliedDate = input.appliedDate;
      else if (changed && SUBMITTED.includes(status)) appliedDate = date;
      else if (status === 'Applied') throw bad('appliedDate: is required when the status is Applied');
    }
    if (appliedDate && appliedDate > date) throw bad('appliedDate: cannot be in the future');

    const job: JobRow = existing ?? {
      id: newId(), createdAt: toIsoDateTime(now()), archived: false, followUpDate: null, fitScore: null, fitAnalysis: null,
      tailoredResume: null, interviews: [], notes: [], statusHistory: [], sample: false,
    } as unknown as JobRow;
    Object.assign(job, {
      jobTitle: input.jobTitle, companyId: input.companyId, appliedStatus: status, appliedDate,
      jobDescription: input.jobDescription ?? null, coverLetter: input.coverLetter ?? null,
      deadline: input.deadline ?? null, jobUrl: input.jobUrl ?? null, jobSource: input.jobSource ?? null,
      salaryRange: input.salaryRange ?? null,
    });
    if (changed) {
      job.statusHistory.push({ id: newId(), fromStatus: previous, toStatus: status, changedAt: toIsoDateTime(now()) });
      if (ENDED.includes(status)) job.followUpDate = null;
      else if (status === 'Applied' && !job.followUpDate) job.followUpDate = addDays(date, 7);
    }
    if (!existing) db.jobs.push(job);
    return toJob(job);
  }

  function exportCsv(q: URLSearchParams): Csv {
    const from = q.get('from');
    const to = q.get('to');
    if (from && to && to < from) throw bad('to: cannot be before from');
    const header = ['Applied Date', 'Company', 'Job Title', 'Status', 'Source', 'Job URL', 'Salary Range', 'Deadline',
      'Follow-up Date', 'Interviews', 'Archived', 'Saved On'];
    const rows = db.jobs
      .filter((j) => q.get('includeArchived') !== 'false' || !j.archived)
      .filter((j) => (!from || (j.appliedDate ?? '') >= from) && (!to || (j.appliedDate !== null && j.appliedDate <= to)))
      .sort((a, b) => compare(a.appliedDate, b.appliedDate) || compare(a.createdAt, b.createdAt))
      .map((j) => [j.appliedDate, companyName(j), j.jobTitle, j.appliedStatus, j.jobSource, j.jobUrl, j.salaryRange,
        j.deadline, j.followUpDate, String(j.interviews.length), j.archived ? 'Yes' : 'No', j.createdAt.slice(0, 10)]);
    const text = [header, ...rows].map((row) => `${row.map(csvValue).join(',')}\r\n`).join('');
    return new Csv(text, `mycareertrack-applications-${today()}.csv`);
  }

  function dashboard(): DashboardSummary {
    const date = today();
    const active = db.jobs.filter((j) => !j.archived);
    const wishlist = active.filter((j) => j.appliedStatus === 'Wishlist' && j.deadline)
      .sort((a, b) => compare(a.deadline, b.deadline) || a.id - b.id);
    const applied = db.jobs.filter((j) => j.appliedDate);
    const reached = (j: JobRow, statuses: string[]) =>
      statuses.includes(j.appliedStatus) || j.statusHistory.some((c) => statuses.includes(c.toStatus));
    const interviewed = applied.filter((j) => reached(j, ['Interview', 'Offer'])).length;
    const monday = weekStart(date);
    return {
      statusCounts: statusCounts(),
      upcomingDeadlines: wishlist.filter((j) => j.deadline! >= date && j.deadline! <= addDays(date, 3)).map(toJob),
      overdueDeadlines: wishlist.filter((j) => j.deadline! < date).map(toJob),
      upcomingInterviews: allInterviews()
        .filter((i) => i.interviewDate && i.interviewDate >= date && i.interviewDate <= addDays(date, 7))
        .map((i) => ({
          id: i.id, roundName: i.roundName, interviewDate: i.interviewDate!, jobId: i.jobId, jobTitle: i.jobTitle,
          companyId: i.companyId, companyName: i.companyName,
        })),
      followUpsDue: active.filter((j) => j.followUpDate && j.followUpDate <= date)
        .sort((a, b) => compare(a.followUpDate, b.followUpDate) || a.id - b.id).map(toJob),
      stats: {
        weekStart: monday,
        appliedThisWeek: applied.filter((j) => j.appliedDate! >= monday && j.appliedDate! <= date).length,
        weeklyGoal: db.profile.weeklyGoal,
        totalApplied: applied.length,
        interviewed,
        interviewRatePercent: applied.length ? Math.round((100 * interviewed) / applied.length) : 0,
        offers: db.jobs.filter((j) => reached(j, ['Offer'])).length,
      },
    };
  }

  // ── Companies, interviews, profile ─────────────────────────────────────────

  function checkCompany(input: CompanyRequest, currentId: number | null) {
    const name = requireText('companyName', input.companyName, 255).trim();
    const other = db.companies.find((c) => c.id !== currentId && sameText(c.companyName, name));
    if (other) throw new HttpError(409, `A company named "${other.companyName}" already exists`);
    return { companyName: name, about: input.about ?? null };
  }

  function saveInterview(id: number | null, input: InterviewRequest): Interview {
    requireText('roundName', input.roundName, 100);
    const existing = id === null ? null : findInterview(id);
    const job = findJob(input.jobId);
    const interview = {
      id: id ?? newId(), roundName: input.roundName, interviewDate: input.interviewDate ?? null, notes: input.notes ?? null,
    };
    if (existing) existing.job.interviews = existing.job.interviews.filter((i) => i.id !== id);
    job.interviews.push(interview);
    return interviewsOf(job).find((i) => i.id === interview.id)!;
  }

  function saveProfile(input: ProfileInput): Profile {
    for (const key of BASICS) checkLength(key, input[key], key === 'summary' ? 5000 : key === 'phone' ? 50 : 2048);
    for (const key of URL_FIELDS) checkUrl(key, input[key]);
    if (input.email && !/^\S+@\S+$/.test(input.email)) throw bad('email: must be a well-formed email address');
    if (input.weeklyGoal < 0 || input.weeklyGoal > 100) throw bad('weeklyGoal: must be between 0 and 100');
    for (const key of BASICS) db.profile[key] = clean(input[key]);
    db.profile.skills = normalizeSkills(input.skills);
    db.profile.weeklyGoal = input.weeklyGoal;
    db.profile.updatedAt = toIsoDateTime(now());
    db.profile.sample = false;
    return toProfile();
  }

  function toEntry(input: ProfileEntryInput) {
    requireText('title', input.title, 255);
    checkLength('description', input.description, 5000);
    checkUrl('url', input.url);
    if (input.startDate && input.endDate && input.endDate < input.startDate) {
      throw bad('endDate: cannot be before the start date');
    }
    const month = (iso: string | null | undefined) => (iso ? `${iso.slice(0, 8)}01` : null);
    return {
      section: input.section, title: input.title.trim(), organization: clean(input.organization),
      location: clean(input.location), startDate: month(input.startDate), endDate: input.current ? null : month(input.endDate),
      current: input.current, description: clean(input.description), url: clean(input.url),
    };
  }

  const nextPosition = (section: string) => Math.max(-1, ...sectionEntries(section).map((e) => e.position)) + 1;

  function addEntry(input: ProfileEntryInput): ProfileEntry {
    const values = toEntry(input);
    const entry = { id: newId(), ...values, position: nextPosition(values.section), sample: false };
    db.entries.push(entry);
    return withoutSample(entry);
  }

  function reorder(section: string, ids: number[]) {
    const entries = sectionEntries(section);
    if (ids.length !== entries.length || entries.some((e) => !ids.includes(e.id))) {
      throw bad(`ids: must list every entry in the ${section} section exactly once`);
    }
    ids.forEach((id, i) => { find(entries, id, 'Profile entry').position = i; });
    return sectionEntries(section).map(withoutSample);
  }

  /** Same section, title, organization, and start month. Education compares only the start year. */
  function duplicateKey(e: ProfileEntryInput): string {
    const start = (e.startDate ?? '').slice(0, e.section === 'EDUCATION' ? 4 : 7);
    return [e.section, e.title, e.organization ?? '', start].map((s) => s.trim().toLowerCase()).join('|');
  }

  function applyImport(input: ImportApply) {
    const basics: Partial<ProfileBasics> = input.basics ?? {};
    for (const key of BASICS) {
      const value = clean(basics[key]);
      const usable = value && (!(URL_FIELDS as readonly string[]).includes(key) || HTTP_URL.test(value));
      if (usable && (input.overwriteBasics || !db.profile[key])) db.profile[key] = value;
    }
    const skillsBefore = db.profile.skills.length;
    db.profile.skills = normalizeSkills([...db.profile.skills, ...(input.skills ?? [])]);
    db.profile.updatedAt = toIsoDateTime(now());

    const seen = new Set(db.entries.map(duplicateKey));
    const changed = new Set<string>();
    let added = 0;
    for (const item of input.entries ?? []) {
      const key = duplicateKey(toEntry(item));
      if (seen.has(key)) continue;
      seen.add(key);
      addEntry(item);
      changed.add(item.section);
      added++;
    }
    // Newest first: current roles, then by end date, then by start date.
    const recency = (e: ProfileEntryInput) => (e.current ? '9999' : e.endDate ?? e.startDate ?? '');
    for (const section of changed) {
      sectionEntries(section)
        .sort((a, b) => compare(recency(b), recency(a)) || compare(b.startDate ?? '', a.startDate ?? ''))
        .forEach((e, i) => { e.position = i; });
    }
    return {
      profile: toProfile(), entriesAdded: added, entriesSkipped: (input.entries ?? []).length - added,
      skillsAdded: db.profile.skills.length - skillsBefore,
    };
  }

  /** Saved results for the sample files. A visitor's own resume is never sent to the AI. */
  function previewImport(body: unknown) {
    const file = body instanceof FormData ? body.get('file') : null;
    if (file instanceof File && file.name === SAMPLE_FILES.linkedInExport) return LINKEDIN_PREVIEW;
    if (file instanceof File && file.name === SAMPLE_FILES.resumePdf) return RESUME_PREVIEW;
    throw new HttpError(422, 'This demo can only read the sample files. Use the sample to try it.');
  }

  function previewTextImport(text: string) {
    if (text?.includes(RESUME_PREVIEW.basics.email!)) return { ...RESUME_PREVIEW, source: 'text' };
    throw new HttpError(422, 'This demo can only read the sample resume. Use the sample to try it.');
  }

  // ── AI ─────────────────────────────────────────────────────────────────────

  async function ask<T>(request: AiRequest): Promise<Partial<T>> {
    if (!(await ai.available())) throw new HttpError(503, AI_OFF);
    return await ai.ask(request) as Partial<T>;
  }

  const webAddress = (url: string) => {
    if (!HTTP_URL.test(clean(url) ?? '')) throw bad('url: Must start with http:// or https://');
    return url.trim();
  };

  async function extractPosting(request: AiRequest) {
    const result = toAutofillResult(await ask(request));
    if (!result) throw new HttpError(422, "That doesn't look like a job posting. Check the text and try again.");
    return result;
  }

  async function describeCompany(url: string) {
    const result = await ask<{ companyName: string; about: string }>({ feature: 'company', url: webAddress(url) });
    const company = { companyName: clean(result.companyName), about: clean(result.about) };
    if (!company.companyName && !company.about) {
      throw new HttpError(422, "Couldn't find company details on that page. Try the company's About page.");
    }
    return company;
  }

  async function extractInterview(text: string): Promise<InterviewAutofill> {
    const invite = requireText('text', text, 50_000);
    const weekday = now().toLocaleDateString('en-US', { weekday: 'long' });
    const result = await ask<InterviewAutofill>({ feature: 'interview', invite, today: `${today()} (${weekday})` });
    const date = clean(result.interviewDate);
    const interview = {
      roundName: clean(result.roundName),
      interviewDate: date && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) ? date : null,
      companyName: clean(result.companyName),
      jobTitle: clean(result.jobTitle),
      notes: clean(result.notes),
    };
    if (!interview.roundName && !interview.companyName && !interview.interviewDate) {
      throw new HttpError(422, "That doesn't look like an interview invitation. Check the text and try again.");
    }
    return interview;
  }

  async function writeLetter(title: string, company: string, posting: string | null | undefined) {
    const profile = toProfile();
    const { letter } = await ask<{ letter: string }>({
      feature: 'letter', title, company, posting: clean(posting) ?? '',
      profile: hasProfileContent(profile) ? profilePrompt(profile, false) : '',
    });
    if (!clean(letter)) throw new HttpError(502, 'The AI service returned an empty answer. Please try again.');
    return { coverLetter: clean(letter)! };
  }

  async function writeJobLetter(id: number) {
    const job = findJob(id);
    const result = await writeLetter(job.jobTitle, companyName(job), job.jobDescription);
    findJob(id).coverLetter = result.coverLetter;
    return result;
  }

  /** Asks about one job and the profile. Looks the job up again afterwards, because the visitor may have changed it. */
  async function askAboutJob(id: number, feature: 'fit' | 'resume') {
    const job = findJob(id);
    const profile = toProfile();
    if (!clean(job.jobDescription)) {
      throw bad("Add the job description first: tailoring needs the posting's requirements.");
    }
    if (!hasProfileContent(profile)) throw bad('Add your experience and skills on the Profile page first.');
    const draft = await ask({
      feature, title: job.jobTitle, company: companyName(job), posting: job.jobDescription!, profile: profilePrompt(profile),
    });
    return { job: findJob(id), profile, draft };
  }

  async function analyzeFit(id: number) {
    const { job, draft } = await askAboutJob(id, 'fit');
    job.fitAnalysis = toFitAnalysis(draft as FitDraft, toIsoDateTime(now()));
    job.fitScore = job.fitAnalysis.score;
    return job.fitAnalysis;
  }

  async function tailorResume(id: number) {
    const { job, profile, draft } = await askAboutJob(id, 'resume');
    job.tailoredResume = assembleResume(profile, draft as ResumeDraft);
    return { content: job.tailoredResume };
  }

  // ── Sample data ────────────────────────────────────────────────────────────

  function loadSample() {
    if (!summary().empty) {
      throw new HttpError(409, 'Sample data can only be loaded into an empty tracker. Delete all data first, or keep using your own.');
    }
    db = sampleData(today());
    return summary();
  }

  function removeSample() {
    const before = { jobs: db.jobs.length, companies: db.companies.length, entries: db.entries.length };
    const profileRemoved = db.profile.sample;
    db.jobs = db.jobs.filter((j) => !j.sample);
    // A sample company with one of the visitor's own jobs is theirs now.
    for (const job of db.jobs) findCompany(job.companyId).sample = false;
    db.companies = db.companies.filter((c) => !c.sample);
    db.entries = db.entries.filter((e) => !e.sample);
    if (profileRemoved) db.profile = emptyData().profile;
    return {
      jobsRemoved: before.jobs - db.jobs.length,
      companiesRemoved: before.companies - db.companies.length,
      profileEntriesRemoved: before.entries - db.entries.length,
      profileRemoved,
      data: summary(),
    };
  }

  // ── Routes ─────────────────────────────────────────────────────────────────

  type Handler = (ids: number[], body: never, query: URLSearchParams, section: string) => unknown;

  const routes: [string, Handler][] = [
    ['GET /auth/status', () => ({ authEnabled: false, authenticated: true })],
    ['GET /app', async () => ({ aiEnabled: await ai.available(), publicDemo: true, data: summary() })],
    ['POST /app/sample-data', loadSample],
    ['DELETE /app/sample-data', removeSample],
    ['POST /app/delete-all-data', (_, body: { confirm: string }) => {
      if (body.confirm !== 'DELETE') throw bad('confirm: Type DELETE to confirm');
      db = emptyData();
      return summary();
    }],
    ['GET /dashboard/summary', dashboard],

    ['GET /jobs', (_, __, q) => listJobs(q)],
    ['GET /jobs/status/count', statusCounts],
    ['GET /jobs/archived/count', () => ({ count: db.jobs.filter((j) => j.archived).length })],
    ['GET /jobs/duplicates', (_, __, q) => duplicates(q.get('url'), Number(q.get('excludeId')) || null)],
    ['GET /jobs/by-url', (_, __, q) => {
      const [match] = duplicates(q.get('url'), null);
      if (!match) throw new HttpError(404, 'No job found for this URL');
      return match;
    }],
    ['GET /jobs/export', (_, __, q) => exportCsv(q)],
    ['GET /jobs/:id', ([id]) => toDetail(findJob(id))],
    ['POST /jobs', (_, body: JobCreateRequest) => saveJob(null, body)],
    ['PUT /jobs/:id', ([id], body: JobCreateRequest) => saveJob(findJob(id), body)],
    ['DELETE /jobs/:id', ([id]) => { findJob(id); db.jobs = db.jobs.filter((j) => j.id !== id); }],
    ['PATCH /jobs/:id/archive', ([id], body: { archived: boolean }) => {
      const job = findJob(id);
      job.archived = body.archived;
      return toJob(job);
    }],
    ['PATCH /jobs/:id/follow-up', ([id], body: { followUpDate: string | null }) => {
      const job = findJob(id);
      job.followUpDate = body.followUpDate;
      return toJob(job);
    }],
    ['PUT /jobs/:id/resume', ([id], body: { content: string }) => {
      const job = findJob(id);
      checkLength('content', body.content, 20_000);
      job.tailoredResume = body.content?.trim() ? `${body.content.trim()}\n` : null;
      return { content: job.tailoredResume };
    }],
    ['POST /jobs/:id/notes', ([id], body: { note: string }) => {
      const job = findJob(id);
      const note = { id: newId(), note: requireText('note', body.note, 5000).trim(), createdAt: toIsoDateTime(now()), updatedAt: null };
      job.notes.push(note);
      return note;
    }],
    ['PUT /jobs/:id/notes/:id', ([id, noteId], body: { note: string }) => {
      const note = find(findJob(id).notes, noteId, 'Note');
      note.note = requireText('note', body.note, 5000).trim();
      note.updatedAt = toIsoDateTime(now());
      return note;
    }],
    ['DELETE /jobs/:id/notes/:id', ([id, noteId]) => {
      const job = findJob(id);
      find(job.notes, noteId, 'Note');
      job.notes = job.notes.filter((n) => n.id !== noteId);
    }],

    ['GET /companies', () => db.companies.toSorted((a, b) => a.companyName.localeCompare(b.companyName)).map(withoutSample)],
    ['POST /companies', (_, body: CompanyRequest) => {
      const company = { id: newId(), ...checkCompany(body, null), sample: false };
      db.companies.push(company);
      return withoutSample(company);
    }],
    ['PUT /companies/:id', ([id], body: CompanyRequest) => {
      const company = findCompany(id);
      return withoutSample(Object.assign(company, checkCompany(body, id)));
    }],
    ['DELETE /companies/:id', ([id]) => {
      findCompany(id);
      if (db.jobs.some((j) => j.companyId === id)) {
        throw new HttpError(409, 'This company still has job applications. Delete or move them first.');
      }
      db.companies = db.companies.filter((c) => c.id !== id);
    }],

    ['GET /interviews', (_, __, q) => {
      const jobId = Number(q.get('jobId')) || null;
      if (jobId) findJob(jobId);
      return allInterviews().filter((i) => !jobId || i.jobId === jobId);
    }],
    ['GET /interviews/:id', ([id]) => interviewsOf(findInterview(id).job).find((i) => i.id === id)],
    ['POST /interviews', (_, body: InterviewRequest) => saveInterview(null, body)],
    ['PUT /interviews/:id', ([id], body: InterviewRequest) => saveInterview(id, body)],
    ['DELETE /interviews/:id', ([id]) => {
      const { job } = findInterview(id);
      job.interviews = job.interviews.filter((i) => i.id !== id);
    }],

    ['GET /profile', toProfile],
    ['PUT /profile', (_, body: ProfileInput) => saveProfile(body)],
    ['POST /profile/entries', (_, body: ProfileEntryInput) => addEntry(body)],
    ['PUT /profile/entries/:id', ([id], body: ProfileEntryInput) => {
      const entry = find(db.entries, id, 'Profile entry');
      const values = toEntry(body);
      const position = values.section === entry.section ? entry.position : nextPosition(values.section);
      return withoutSample(Object.assign(entry, values, { position }));
    }],
    ['DELETE /profile/entries/:id', ([id]) => {
      find(db.entries, id, 'Profile entry');
      db.entries = db.entries.filter((e) => e.id !== id);
    }],
    ['PUT /profile/sections/:section/order', (_, body: { ids: number[] }, __, section) => reorder(section, body.ids)],
    ['POST /profile/import/linkedin', (_, body) => previewImport(body)],
    ['POST /profile/import/apply', (_, body: ImportApply) => applyImport(body)],

    ['POST /jobs/extract', (_, body: { text: string }) => extractPosting({ feature: 'posting', posting: requireText('text', body.text, 50_000) })],
    ['POST /jobs/autofill', (_, body: { url: string }) => extractPosting({ feature: 'posting', url: webAddress(body.url) })],
    ['POST /jobs/:id/fit', ([id]) => analyzeFit(id)],
    ['POST /jobs/:id/resume', ([id]) => tailorResume(id)],
    ['POST /jobs/:id/cover-letter', ([id]) => writeJobLetter(id)],
    ['POST /jobs/cover-letter', (_, body: { jobTitle: string; companyName?: string; jobDescription?: string }) =>
      writeLetter(requireText('jobTitle', body.jobTitle, 255), clean(body.companyName) ?? 'the company', body.jobDescription)],
    ['POST /companies/autofill', (_, body: { url: string }) => describeCompany(body.url)],
    ['POST /interviews/extract', (_, body: { text: string }) => extractInterview(body.text)],
    ['POST /profile/import/text', (_, body: { text: string }) => previewTextImport(body.text)],
    ['POST /profile/import/pdf', (_, body) => previewImport(body)],
  ];
  const matchers = routes.map(([route, handler]) => ({
    pattern: new RegExp(`^${route.replace(':section', '(?<section>[A-Z]+)').replaceAll(':id', '(\\d+)')}$`),
    handler,
  }));

  /** Answers one request the way the API would. */
  return async function handle({ method, path, query, body }: DemoRequest): Promise<Response> {
    for (const { pattern, handler } of matchers) {
      const match = pattern.exec(`${method} ${path}`);
      if (!match) continue;
      const before = JSON.stringify(db);
      let waited = false;
      try {
        const section = match.groups?.section ?? '';
        let result = handler(section ? [] : match.slice(1).map(Number), body as never, query, section);
        if (result instanceof Promise) {
          waited = true;
          result = await result;
        }
        if (method !== 'GET') store.save(JSON.stringify(db));
        if (result instanceof Csv) {
          return new Response(result.text, {
            headers: { 'Content-Type': 'text/csv', 'Content-Disposition': `attachment; filename="${result.filename}"` },
          });
        }
        return result === undefined ? new Response(null, { status: 204 }) : Response.json(result);
      } catch (err) {
        if (!(err instanceof HttpError || err instanceof AiUnavailable)) throw err;
        // Like a rolled-back transaction: a refused request changes nothing. AI requests change data only once they
        // succeed, and undoing one could lose what the visitor did while waiting.
        if (method !== 'GET' && !waited) db = JSON.parse(before) as DemoData;
        return Response.json({ status: err.status, message: err.message }, { status: err.status });
      }
    }
    return Response.json({ status: 404, message: 'Not found' }, { status: 404 });
  };
}
