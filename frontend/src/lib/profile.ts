import type { Profile, ProfileEntryInput, ProfileSection } from '@/api/profile';
import { formatMonthYear } from '@/lib/dates';

interface SectionMeta {
  label: string;
  singular: string;
  titleLabel: string;
  titlePlaceholder: string;
  orgLabel: string;
  startLabel: string;
  endLabel: string;
  /** Whether "I currently do this" makes sense. */
  canBeCurrent: boolean;
  descriptionPlaceholder: string;
}

/** Resume order, matching the backend. */
export const SECTIONS: ProfileSection[] = ['EXPERIENCE', 'PROJECT', 'EDUCATION', 'CERTIFICATION', 'VOLUNTEER'];

export const SECTION_META: Record<ProfileSection, SectionMeta> = {
  EXPERIENCE: {
    label: 'Experience', singular: 'experience', titleLabel: 'Job title', titlePlaceholder: 'Senior Software Engineer',
    orgLabel: 'Company', startLabel: 'Start', endLabel: 'End', canBeCurrent: true,
    descriptionPlaceholder: 'One accomplishment per line. Lead with impact and numbers:\nCut API latency 70% by redesigning database indexes\nLed a team of 4 rebuilding the tracking platform',
  },
  PROJECT: {
    label: 'Projects', singular: 'project', titleLabel: 'Project name', titlePlaceholder: 'Open-source rate limiter',
    orgLabel: 'Organization', startLabel: 'Start', endLabel: 'End', canBeCurrent: true,
    descriptionPlaceholder: 'What you built, with what, and the result. One point per line.',
  },
  EDUCATION: {
    label: 'Education', singular: 'education', titleLabel: 'Degree', titlePlaceholder: 'B.S. Computer Science',
    orgLabel: 'School', startLabel: 'Start', endLabel: 'Graduated', canBeCurrent: true,
    descriptionPlaceholder: 'Honors, relevant coursework, activities (optional)',
  },
  CERTIFICATION: {
    label: 'Certifications', singular: 'certification', titleLabel: 'Certification', titlePlaceholder: 'AWS Certified Developer – Associate',
    orgLabel: 'Issuer', startLabel: 'Issued', endLabel: 'Expires', canBeCurrent: false,
    descriptionPlaceholder: 'Credential ID or details (optional)',
  },
  VOLUNTEER: {
    label: 'Volunteering', singular: 'volunteer role', titleLabel: 'Role', titlePlaceholder: 'Coding mentor',
    orgLabel: 'Organization', startLabel: 'Start', endLabel: 'End', canBeCurrent: true,
    descriptionPlaceholder: 'What you did and the impact. One point per line.',
  },
};

/** "Mar 2021 – Present", "2019 – 2021"-style range, or null when there are no dates. */
export function entryDates(entry: Pick<ProfileEntryInput, 'startDate' | 'endDate' | 'current'>): string | null {
  const start = entry.startDate ? formatMonthYear(entry.startDate) : null;
  const end = entry.current ? 'Present' : entry.endDate ? formatMonthYear(entry.endDate) : null;
  if (!start) return end;
  if (!end || end === start) return start;
  return `${start} – ${end}`;
}

/** Checklist that tells the user what would make tailoring work better. */
export function profileChecklist(profile: Profile): { label: string; done: boolean }[] {
  const has = (s: ProfileSection) => profile.entries.some((e) => e.section === s);
  return [
    { label: 'Name and headline', done: !!profile.fullName && !!profile.headline },
    { label: 'Email or phone', done: !!profile.email || !!profile.phone },
    { label: 'Professional summary', done: !!profile.summary },
    { label: 'At least 5 skills', done: profile.skills.length >= 5 },
    { label: 'Experience with accomplishments', done: profile.entries.some((e) => e.section === 'EXPERIENCE' && !!e.description) },
    { label: 'Education or certifications', done: has('EDUCATION') || has('CERTIFICATION') },
  ];
}
