/** Application statuses, in pipeline order. Mirrors the backend `AppliedStatus` enum (see prd.md, Section 4). */
export const STATUSES = ['Wishlist', 'Applied', 'Interview', 'Offer', 'Rejected', 'Withdrawn'] as const;

export type Status = (typeof STATUSES)[number];

/** The usual path. `Rejected` and `Withdrawn` end it. */
export const PIPELINE: readonly Status[] = ['Wishlist', 'Applied', 'Interview', 'Offer'];
export const CLOSED_STATUSES: readonly Status[] = ['Rejected', 'Withdrawn'];

/** Tailwind background class for each status dot (colors defined in index.css). */
export const STATUS_SWATCH: Record<Status, string> = {
  Wishlist: 'bg-wish',
  Applied: 'bg-applied',
  Interview: 'bg-intv',
  Offer: 'bg-offer',
  Rejected: 'bg-rej',
  Withdrawn: 'bg-wd',
};

/** Swatch for a status string from the API, with a neutral fallback for unknown values. */
export function statusSwatch(status: string): string {
  return STATUS_SWATCH[status as Status] ?? 'bg-muted';
}
