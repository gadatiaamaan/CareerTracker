import { request } from './client';

export type ProfileSection = 'EXPERIENCE' | 'PROJECT' | 'EDUCATION' | 'CERTIFICATION' | 'VOLUNTEER';

export interface ProfileEntryInput {
  section: ProfileSection;
  title: string;
  organization?: string | null;
  location?: string | null;
  /** YYYY-MM-DD, always the first of a month. */
  startDate?: string | null;
  endDate?: string | null;
  current: boolean;
  /** One accomplishment per line; each line becomes a resume bullet. */
  description?: string | null;
  url?: string | null;
}

export interface ProfileEntry extends ProfileEntryInput {
  id: number;
  position: number;
}

export interface ProfileBasics {
  fullName: string | null;
  headline: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  websiteUrl: string | null;
  summary: string | null;
}

export interface Profile extends ProfileBasics {
  skills: string[];
  weeklyGoal: number;
  updatedAt: string | null;
  entries: ProfileEntry[];
}

export type ProfileInput = ProfileBasics & { skills: string[]; weeklyGoal: number };

export interface ImportPreview {
  source: 'text' | 'pdf' | 'linkedin';
  basics: ProfileBasics;
  skills: string[];
  entries: ProfileEntryInput[];
  warnings: string[];
}

export interface ImportApply {
  basics: ProfileBasics | null;
  overwriteBasics: boolean;
  skills: string[];
  entries: ProfileEntryInput[];
}

export interface ImportResult {
  profile: Profile;
  entriesAdded: number;
  entriesSkipped: number;
  skillsAdded: number;
}

export function getProfile(): Promise<Profile> {
  return request('/profile', { errorMessage: 'Failed to load your profile' });
}

export function updateProfile(data: ProfileInput): Promise<Profile> {
  return request('/profile', { method: 'PUT', body: data, errorMessage: 'Failed to save your profile' });
}

export function createEntry(data: ProfileEntryInput): Promise<ProfileEntry> {
  return request('/profile/entries', { method: 'POST', body: data, errorMessage: 'Failed to add the entry' });
}

export function updateEntry(id: number, data: ProfileEntryInput): Promise<ProfileEntry> {
  return request(`/profile/entries/${id}`, { method: 'PUT', body: data, errorMessage: 'Failed to save the entry' });
}

export function deleteEntry(id: number): Promise<void> {
  return request(`/profile/entries/${id}`, { method: 'DELETE', errorMessage: 'Failed to delete the entry' });
}

export function reorderSection(section: ProfileSection, ids: number[]): Promise<ProfileEntry[]> {
  return request(`/profile/sections/${section}/order`, { method: 'PUT', body: { ids }, errorMessage: 'Failed to reorder' });
}

export function importFromText(text: string): Promise<ImportPreview> {
  return request('/profile/import/text', { method: 'POST', body: { text }, errorMessage: 'Failed to read that text' });
}

export function importFromFile(kind: 'pdf' | 'linkedin', file: File): Promise<ImportPreview> {
  const form = new FormData();
  form.append('file', file);
  return request(`/profile/import/${kind}`, { method: 'POST', body: form, errorMessage: 'Failed to read that file' });
}

export function applyImport(data: ImportApply): Promise<ImportResult> {
  return request('/profile/import/apply', { method: 'POST', body: data, errorMessage: 'Failed to import' });
}
