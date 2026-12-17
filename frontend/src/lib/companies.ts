import type { Company } from '@/api/companies';

/** Lowercases and drops punctuation and legal suffixes, so "Acme, Inc." matches "acme". */
export function normalizeCompanyName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[.,]/g, ' ')
    .replace(/\b(inc|llc|ltd|corp|corporation|co|company|gmbh)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The saved company an extracted name refers to, if any. */
export function findCompany(companies: Company[], name: string | null | undefined): Company | undefined {
  if (!name?.trim()) return undefined;
  const wanted = normalizeCompanyName(name);
  return companies.find((c) => normalizeCompanyName(c.companyName) === wanted);
}

interface JobLike {
  id: number;
  jobTitle: string;
  companyName: string;
}

/**
 * The tracked job an interview invitation refers to: the only job at that company, or the one whose title
 * matches best. Undefined when there is no confident match.
 */
export function findJob<T extends JobLike>(jobs: T[], companyName: string | null | undefined,
                                           jobTitle: string | null | undefined): T | undefined {
  const title = jobTitle?.trim().toLowerCase();
  const atCompany = companyName?.trim()
    ? jobs.filter((j) => normalizeCompanyName(j.companyName) === normalizeCompanyName(companyName))
    : [];
  const byTitle = (list: T[]) =>
    title
      ? list.find((j) => j.jobTitle.toLowerCase() === title)
        ?? list.find((j) => j.jobTitle.toLowerCase().includes(title) || title.includes(j.jobTitle.toLowerCase()))
      : undefined;
  if (atCompany.length === 1) return atCompany[0];
  if (atCompany.length > 1) return byTitle(atCompany);
  const titled = title ? jobs.filter((j) => j.jobTitle.toLowerCase() === title) : [];
  return titled.length === 1 ? titled[0] : undefined;
}
