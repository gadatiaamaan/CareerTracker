import type { FitAnalysis, InterviewSummary, NoteSummary, StatusChange } from '@/api/jobs';
import type { Company } from '@/api/companies';
import type { ImportPreview, ProfileBasics, ProfileEntry } from '@/api/profile';
import { addDays, daysBetween } from './dates';
import seed from './seed.json';
import resumePreview from './resume-preview.json';

type Sample = { /** From the sample data, so "Remove sample data" deletes it. */ sample: boolean };

export interface JobRow extends Sample {
  id: number;
  jobTitle: string;
  companyId: number;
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
  fitScore: number | null;
  fitAnalysis: FitAnalysis | null;
  tailoredResume: string | null;
  interviews: InterviewSummary[];
  notes: NoteSummary[];
  statusHistory: StatusChange[];
}

export interface ProfileRow extends ProfileBasics, Sample {
  skills: string[];
  weeklyGoal: number;
  updatedAt: string | null;
}

export interface DemoData {
  nextId: number;
  companies: (Company & Sample)[];
  jobs: JobRow[];
  profile: ProfileRow;
  entries: (ProfileEntry & Sample)[];
}

export function emptyData(): DemoData {
  return {
    nextId: 1,
    companies: [],
    jobs: [],
    entries: [],
    profile: {
      fullName: null, headline: null, email: null, phone: null, location: null, linkedinUrl: null,
      githubUrl: null, websiteUrl: null, summary: null, skills: [], weeklyGoal: 10, updatedAt: null, sample: false,
    },
  };
}

/** The sample job search recorded from the real API, moved so its deadlines and interviews are relative to today. */
export function sampleData(today: string): DemoData {
  const days = daysBetween(seed.capturedOn, today);
  const shift = <T extends string | null>(iso: T) => (iso === null ? null : addDays(iso, days)) as T;
  const { entries, ...profile } = seed.profile;
  return {
    nextId: 1000,
    companies: seed.companies.map((c) => ({ ...c, sample: true })),
    jobs: (seed.jobs as Omit<JobRow, 'sample'>[]).map((j) => ({
      ...j,
      sample: true,
      appliedDate: shift(j.appliedDate),
      deadline: shift(j.deadline),
      followUpDate: shift(j.followUpDate),
      createdAt: shift(j.createdAt),
      fitAnalysis: j.fitAnalysis && { ...j.fitAnalysis, analyzedAt: shift(j.fitAnalysis.analyzedAt) },
      interviews: j.interviews.map((i) => ({ ...i, interviewDate: shift(i.interviewDate) })),
      notes: j.notes.map((n) => ({ ...n, createdAt: shift(n.createdAt), updatedAt: shift(n.updatedAt) })),
      statusHistory: j.statusHistory.map((s) => ({ ...s, changedAt: shift(s.changedAt) })),
    })),
    profile: { ...profile, updatedAt: shift(profile.updatedAt), sample: true },
    // Career history keeps its real dates.
    entries: (entries as ProfileEntry[]).map((e) => ({ ...e, sample: true })),
  };
}

/** What the real API reads from the sample LinkedIn export in public/samples. */
export const LINKEDIN_PREVIEW = seed.linkedInPreview as ImportPreview;
export const RESUME_PREVIEW = resumePreview as ImportPreview;
