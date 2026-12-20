/**
 * The safeguards that keep AI results truthful, as in the Java services (TailoringService and ResumeFormatter).
 * The model chooses entries and rewords bullets, but the resume is assembled here from real profile entries, so it
 * can't add employers, titles, dates, or skills. Contact details are added here and never sent to the model.
 */
import type { AutofillResult, FitAnalysis } from '@/api/jobs';
import type { Profile, ProfileEntry, ProfileSection } from '@/api/profile';

export interface FitDraft {
  score?: number | null;
  verdict?: string | null;
  matchedSkills?: string[] | null;
  missingSkills?: string[] | null;
  strengths?: string[] | null;
  gaps?: string[] | null;
  suggestions?: string[] | null;
}

export interface ResumeDraft {
  summary?: string | null;
  skills?: (string | null)[] | null;
  entries?: { id?: number | null; bullets?: string[] | null }[] | null;
}

const MAX_BULLETS = 6;
const MAX_BULLET_CHARS = 300;
const MAX_SKILLS = 20;
const MAX_LIST_ITEMS = 8;
const MAX_SUMMARY_CHARS = 700;
const SEPARATOR = ' · ';
/** Listed only when the model picks them. Experience, education, and certifications are always listed. */
const OPTIONAL: ProfileSection[] = ['PROJECT', 'VOLUNTEER'];
const HEADINGS: [ProfileSection, string][] = [
  ['EXPERIENCE', 'Experience'],
  ['PROJECT', 'Projects'],
  ['EDUCATION', 'Education'],
  ['CERTIFICATION', 'Certifications'],
  ['VOLUNTEER', 'Volunteer Experience'],
];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const clean = (value: unknown) => (typeof value === 'string' && value.trim()) || null;
const present = <T,>(value: T | null): value is T => value !== null;

/** One bullet per non-empty line, without leading bullet characters. */
function bulletsOf(description: string | null | undefined): string[] {
  return (description ?? '').split(/\r\n|[\n\r]/).map((line) => line.trim().replace(/^[-*•·▪◦]+\s*/, '').trim()).filter(Boolean);
}

/** "Jan 2021 – Present", "Jan 2019 – Mar 2021", "Mar 2023", or null. */
function dateRange(e: ProfileEntry): string | null {
  const month = (iso: string | null | undefined) => (iso ? `${MONTHS[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}` : null);
  const start = month(e.startDate);
  const end = e.current ? 'Present' : month(e.endDate);
  if (!start) return end;
  return !end || end === start ? start : `${start} – ${end}`;
}

const displayUrl = (url: string | null | undefined) =>
  clean(url)?.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '') ?? null;

export function hasProfileContent(profile: Profile): boolean {
  return profile.entries.length > 0 || profile.skills.length > 0 || clean(profile.summary) !== null;
}

/** The profile as prompt text, without contact details. */
export function profilePrompt(profile: Profile, withIds = true): string {
  const lines = [
    clean(profile.headline) && `Headline: ${profile.headline}`,
    clean(profile.summary) && `Summary: ${profile.summary}`,
    profile.skills.length > 0 && `Skills: ${profile.skills.join(', ')}`,
  ].filter(Boolean);
  let section: string | null = null;
  for (const e of profile.entries) {
    if (e.section !== section) {
      section = e.section;
      lines.push('', section);
    }
    lines.push(`${withIds ? `[${e.id}] ` : ''}${e.title}${e.organization ? ` — ${e.organization}` : ''} (${dateRange(e) ?? 'dates not given'})`);
    lines.push(...bulletsOf(e.description).map((b) => `  - ${b}`));
  }
  return lines.join('\n').trim();
}

export function toFitAnalysis(draft: FitDraft, analyzedAt: string): FitAnalysis {
  const tidy = (items: string[] | null | undefined) => [...new Set((items ?? []).map(clean).filter(present))].slice(0, MAX_LIST_ITEMS);
  return {
    score: Math.min(100, Math.max(0, Math.round(Number(draft.score) || 0))),
    verdict: clean(draft.verdict) ?? '',
    matchedSkills: tidy(draft.matchedSkills),
    missingSkills: tidy(draft.missingSkills),
    strengths: tidy(draft.strengths),
    gaps: tidy(draft.gaps),
    suggestions: tidy(draft.suggestions),
    analyzedAt,
  };
}

export function toAutofillResult(draft: Partial<AutofillResult>): AutofillResult | null {
  if (!clean(draft.jobTitle) && !clean(draft.companyName)) return null;
  return {
    jobTitle: clean(draft.jobTitle),
    companyName: clean(draft.companyName),
    jobDescription: clean(draft.jobDescription),
    salaryRange: clean(draft.salaryRange),
    jobSource: clean(draft.jobSource),
  };
}

/** Builds the resume text from profile data and the model's choices. */
export function assembleResume(profile: Profile, draft: ResumeDraft): string {
  const chosen = new Map<number, string[]>();
  for (const entry of draft.entries ?? []) {
    if (entry?.id == null) continue;
    chosen.set(Number(entry.id), (entry.bullets ?? []).map(clean).filter(present)
      .map((b) => b.replace(/^[-*•]+\s*/, ''))
      .filter((b) => b && b.length <= MAX_BULLET_CHARS)
      .slice(0, MAX_BULLETS));
  }

  // Only skills that exist in the profile, spelled as the profile spells them.
  const known = new Map(profile.skills.toReversed().map((s) => [s.toLowerCase(), s]));
  const picked = (draft.skills ?? []).map((s) => known.get(clean(s)?.toLowerCase() ?? '')).filter((s) => s !== undefined);
  const skills = (picked.length ? [...new Set(picked)] : profile.skills).slice(0, MAX_SKILLS);

  const drafted = clean(draft.summary);
  const summary = drafted && drafted.length <= MAX_SUMMARY_CHARS ? drafted : clean(profile.summary);

  const contact = [profile.location, profile.email, profile.phone, displayUrl(profile.linkedinUrl), displayUrl(profile.githubUrl),
    displayUrl(profile.websiteUrl)].map(clean).filter(present);

  const lines = [`# ${clean(profile.fullName) ?? 'Your Name'}`];
  if (clean(profile.headline)) lines.push(profile.headline!.trim());
  if (contact.length) lines.push(contact.join(SEPARATOR));
  if (summary) lines.push('', '## Summary', summary);
  if (skills.length) lines.push('', '## Skills', skills.join(SEPARATOR));

  for (const [section, heading] of HEADINGS) {
    const entries = profile.entries.filter((e) => e.section === section && (chosen.has(e.id) || !OPTIONAL.includes(section)));
    if (!entries.length) continue;
    lines.push('', `## ${heading}`);
    for (const e of entries) {
      lines.push(`### ${e.title.trim()}${clean(e.organization) ? ` — ${e.organization!.trim()}` : ''}`);
      const meta = [clean(e.location), dateRange(e), displayUrl(e.url)].filter(present);
      if (meta.length) lines.push(meta.join(SEPARATOR));
      const bullets = chosen.get(e.id)?.length ? chosen.get(e.id)! : bulletsOf(e.description).slice(0, MAX_BULLETS);
      lines.push(...bullets.map((b) => `- ${b}`));
    }
  }
  return `${lines.join('\n').trim()}\n`;
}
