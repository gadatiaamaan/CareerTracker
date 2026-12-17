import { request } from './client';

export interface Interview {
  id: number;
  roundName: string;
  interviewDate: string | null;
  notes: string | null;
  jobId: number;
  jobTitle: string;
  companyId: number;
  companyName: string;
}

export interface InterviewRequest {
  roundName: string;
  interviewDate?: string | null;
  notes?: string | null;
  jobId: number;
}

export function getInterviews(jobId?: number): Promise<Interview[]> {
  return request('/interviews', { query: { jobId }, errorMessage: 'Failed to fetch interviews' });
}

export function getInterview(id: number): Promise<Interview> {
  return request(`/interviews/${id}`, { errorMessage: 'Failed to fetch interview' });
}

export function createInterview(data: InterviewRequest): Promise<Interview> {
  return request('/interviews', { method: 'POST', body: data, errorMessage: 'Failed to create interview' });
}

export function updateInterview(id: number, data: InterviewRequest): Promise<Interview> {
  return request(`/interviews/${id}`, { method: 'PUT', body: data, errorMessage: 'Failed to update interview' });
}

export function deleteInterview(id: number): Promise<void> {
  return request(`/interviews/${id}`, { method: 'DELETE', errorMessage: 'Failed to delete interview' });
}

export interface InterviewAutofill {
  roundName: string | null;
  interviewDate: string | null;
  companyName: string | null;
  jobTitle: string | null;
  notes: string | null;
}

/** Reads a pasted interview invitation with AI to prefill the New Interview form. Nothing is saved. */
export function extractInterview(text: string): Promise<InterviewAutofill> {
  return request('/interviews/extract', {
    method: 'POST',
    body: { text },
    errorMessage: 'Could not read that invitation',
  });
}
