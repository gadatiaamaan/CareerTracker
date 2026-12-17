/** Common places a job is found. Any other value (from autofill or an older entry) is still shown and kept. */
export const JOB_SOURCES = ['LinkedIn', 'Indeed', 'Company site', 'Referral', 'Wellfound', 'Glassdoor', 'Built In', 'Recruiter', 'Other'];

/** The dropdown's options, plus the current value when it isn't one of them, so the select shows what will be saved. */
export function sourceOptions(current: string): string[] {
  const value = current.trim();
  return value && !JOB_SOURCES.includes(value) ? [value, ...JOB_SOURCES] : JOB_SOURCES;
}
