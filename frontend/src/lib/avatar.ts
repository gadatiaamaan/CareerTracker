/** Company avatar colors. Keyed by company id, so a company looks the same on every page. */
const AVATAR_PALETTE = [
  { bg: '#635bff', color: '#fff' },
  { bg: '#0d0d0d', color: '#fff' },
  { bg: '#6f3bcc', color: '#fff' },
  { bg: '#fef2ee', color: '#dc4a26' },
  { bg: '#eef9f1', color: '#1e7a4a' },
  { bg: '#f5f3ee', color: '#c96442' },
  { bg: '#fff7e6', color: '#b88416' },
] as const;

/** Neutral avatar for a company that hasn't been chosen yet. */
export const EMPTY_AVATAR = { bg: '#b3afa3', color: '#fff' } as const;

export function companyAvatar(companyId: number): { bg: string; color: string } {
  return AVATAR_PALETTE[Math.abs(companyId) % AVATAR_PALETTE.length];
}

export function companyInitial(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?';
}
