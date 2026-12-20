import { request } from './client';

export interface DataSummary {
  jobs: number;
  sampleJobs: number;
  companies: number;
  interviews: number;
  notes: number;
  profileEntries: number;
  profile: boolean;
  /** Rows from "Load sample data" remain. */
  hasSampleData: boolean;
  /** No jobs, companies, profile entries, or profile details. */
  empty: boolean;
}

export type AiFeature = 'posting' | 'fit' | 'resume' | 'coverLetter' | 'interview' | 'company' | 'import';

export interface AppInfo {
  /** OPENAI_API_KEY is set on the server. */
  aiEnabled: boolean;
  /** The only AI features offered. Missing means all of them; only the browser demo limits them. */
  aiFeatures?: AiFeature[];
  /** A hosted demo that resets itself on a schedule. */
  publicDemo: boolean;
  data: DataSummary;
}

export interface SampleRemovalResult {
  jobsRemoved: number;
  companiesRemoved: number;
  profileEntriesRemoved: number;
  profileRemoved: boolean;
  data: DataSummary;
}

export function getAppInfo(): Promise<AppInfo> {
  return request('/app', { errorMessage: 'Failed to load app information' });
}

/** Loads the sample job search. Only allowed when the tracker is empty (409 otherwise). */
export function loadSampleData(): Promise<DataSummary> {
  return request('/app/sample-data', { method: 'POST', errorMessage: 'Failed to load sample data' });
}

/** Deletes only the sample rows, keeping anything the user added. */
export function removeSampleData(): Promise<SampleRemovalResult> {
  return request('/app/sample-data', { method: 'DELETE', errorMessage: 'Failed to remove sample data' });
}

/** Deletes everything. The server requires the literal confirmation "DELETE". */
export function deleteAllData(confirm: string): Promise<DataSummary> {
  return request('/app/delete-all-data', { method: 'POST', body: { confirm }, errorMessage: 'Failed to delete data' });
}
