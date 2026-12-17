import { download, request } from './client';

export interface Job {
  id: number;
  jobTitle: string;
  companyId: number;
  companyName: string;
  appliedStatus: string;
  jobDescription: string | null;
  coverLetter: string | null;
  appliedDate: string | null;
  deadline: string | null;
  jobUrl: string | null;
  jobSource: string | null;
  salaryRange: string | null;
  createdAt: string;
  archived: boolean;
  followUpDate: string | null;
  /** 0–100 from the last fit analysis, or null if never analyzed. */
  fitScore: number | null;
}

export interface InterviewSummary {
  id: number;
  roundName: string;
  interviewDate: string | null;
  notes: string | null;
}

export interface NoteSummary {
  id: number;
  note: string;
  createdAt: string;
  updatedAt: string | null;
}

export interface StatusChange {
  id: number;
  /** null for the status the job was created with. */
  fromStatus: string | null;
  toStatus: string;
  changedAt: string;
}

export interface FitAnalysis {
  score: number;
  verdict: string;
  matchedSkills: string[];
  missingSkills: string[];
  strengths: string[];
  gaps: string[];
  suggestions: string[];
  analyzedAt: string;
}

export interface JobDetail extends Job {
  companyAbout: string | null;
  interviews: InterviewSummary[];
  notes: NoteSummary[];
  /** Resume text in the format described in `lib/resume.ts`. */
  tailoredResume: string | null;
  fitAnalysis: FitAnalysis | null;
  statusHistory: StatusChange[];
}

export interface JobPage {
  content: Job[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export type StatusCounts = Record<string, number>;

export interface JobCreateRequest {
  jobTitle: string;
  companyId: number;
  appliedStatus: string;
  jobDescription?: string;
  coverLetter?: string;
  appliedDate?: string;
  deadline?: string;
  jobUrl?: string;
  jobSource?: string;
  salaryRange?: string;
}

export interface AutofillResult {
  jobTitle: string | null;
  companyName: string | null;
  jobDescription: string | null;
  salaryRange: string | null;
  jobSource: string | null;
}

export interface JobListParams {
  page?: number;
  size?: number;
  search?: string;
  status?: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  companyId?: number;
  archived?: boolean;
}

// ── Queries ──────────────────────────────────────────────────────────────────

export function getJobs(params: JobListParams): Promise<JobPage> {
  return request('/jobs', {
    query: { ...params, archived: params.archived || undefined },
    errorMessage: 'Failed to fetch jobs',
  });
}

export function getJob(id: number): Promise<JobDetail> {
  return request(`/jobs/${id}`, { errorMessage: 'Failed to fetch job' });
}

export function getJobByUrl(url: string): Promise<Job> {
  return request('/jobs/by-url', { query: { url }, errorMessage: 'No job found for this URL' });
}

/** Other jobs saved with a URL for the same posting (tracking parameters etc. ignored). */
export function findDuplicateJobs(url: string, excludeId?: number): Promise<Job[]> {
  return request('/jobs/duplicates', { query: { url, excludeId }, errorMessage: 'Failed to check for duplicates' });
}

export function getStatusCounts(): Promise<StatusCounts> {
  return request('/jobs/status/count', { errorMessage: 'Failed to fetch status counts' });
}

export async function getArchivedCount(): Promise<number> {
  const data = await request<{ count: number }>('/jobs/archived/count', { errorMessage: 'Failed to fetch archived count' });
  return data.count;
}

// ── Mutations ────────────────────────────────────────────────────────────────

export function createJob(data: JobCreateRequest): Promise<Job> {
  return request('/jobs', { method: 'POST', body: data, errorMessage: 'Failed to create job' });
}

export function updateJob(id: number, data: JobCreateRequest): Promise<Job> {
  return request(`/jobs/${id}`, { method: 'PUT', body: data, errorMessage: 'Failed to update job' });
}

export function deleteJob(id: number): Promise<void> {
  return request(`/jobs/${id}`, { method: 'DELETE', errorMessage: 'Failed to delete job' });
}

export function archiveJob(id: number, archived: boolean): Promise<Job> {
  return request(`/jobs/${id}/archive`, {
    method: 'PATCH',
    body: { archived },
    errorMessage: 'Failed to update archive status',
  });
}

// ── Notes ────────────────────────────────────────────────────────────────────

export function addNote(jobId: number, note: string): Promise<NoteSummary> {
  return request(`/jobs/${jobId}/notes`, { method: 'POST', body: { note }, errorMessage: 'Failed to save note' });
}

export function updateNote(jobId: number, noteId: number, note: string): Promise<NoteSummary> {
  return request(`/jobs/${jobId}/notes/${noteId}`, { method: 'PUT', body: { note }, errorMessage: 'Failed to save note' });
}

export function deleteNote(jobId: number, noteId: number): Promise<void> {
  return request(`/jobs/${jobId}/notes/${noteId}`, { method: 'DELETE', errorMessage: 'Failed to delete note' });
}

// ── Follow-ups and export ────────────────────────────────────────────────────

/** Sets the follow-up date, or clears it with null. */
export function setFollowUp(id: number, followUpDate: string | null): Promise<Job> {
  return request(`/jobs/${id}/follow-up`, { method: 'PATCH', body: { followUpDate }, errorMessage: 'Failed to update the follow-up' });
}

/** Downloads applications as CSV, optionally limited to an applied-date range (YYYY-MM-DD, inclusive). */
export function exportJobsCsv(range: { from?: string; to?: string } = {}): Promise<void> {
  return download('/jobs/export', { query: range, errorMessage: 'Failed to export' }, 'careertracker-applications.csv');
}

// ── AI helpers ───────────────────────────────────────────────────────────────

export function autofillFromUrl(url: string): Promise<AutofillResult> {
  return request('/jobs/autofill', { method: 'POST', body: { url }, errorMessage: 'Failed to autofill' });
}

/** Extracts job details from posting text the user pasted (for sites that block automated access). */
export function autofillFromText(text: string): Promise<AutofillResult> {
  return request('/jobs/extract', { method: 'POST', body: { text }, errorMessage: 'Failed to read the posting' });
}

export function analyzeFit(jobId: number): Promise<FitAnalysis> {
  return request(`/jobs/${jobId}/fit`, { method: 'POST', errorMessage: 'Failed to analyze fit' });
}

/** Generates a resume tailored to the job and saves it on the job. */
export async function generateTailoredResume(jobId: number): Promise<string> {
  const data = await request<{ content: string }>(`/jobs/${jobId}/resume`, { method: 'POST', errorMessage: 'Failed to tailor the resume' });
  return data.content;
}

export async function saveTailoredResume(jobId: number, content: string): Promise<string | null> {
  const data = await request<{ content: string | null }>(`/jobs/${jobId}/resume`, {
    method: 'PUT', body: { content }, errorMessage: 'Failed to save the resume',
  });
  return data.content;
}

/** Generates a cover letter from the saved job and the profile, and saves it on the job. */
export async function generateJobCoverLetter(jobId: number): Promise<string> {
  const data = await request<{ coverLetter: string }>(`/jobs/${jobId}/cover-letter`, {
    method: 'POST', errorMessage: 'Failed to generate the cover letter',
  });
  return data.coverLetter;
}

export async function generateCoverLetter(params: {
  jobTitle: string;
  companyName?: string;
  jobDescription?: string;
}): Promise<string> {
  const data = await request<{ coverLetter: string }>('/jobs/cover-letter', {
    method: 'POST',
    body: params,
    errorMessage: 'Failed to generate cover letter',
  });
  return data.coverLetter;
}
