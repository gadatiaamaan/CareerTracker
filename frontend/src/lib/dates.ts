/**
 * Date helpers for the backend's `YYYY-MM-DD` date strings.
 *
 * `Date.parse('2026-01-15')` is interpreted as midnight UTC, which is the previous evening in the
 * Americas and makes "today" show up as "yesterday". Always go through these helpers instead.
 */

export const MS_PER_DAY = 86_400_000;

/** Parses `YYYY-MM-DD` as local midnight. */
export function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Local midnight today. */
export function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Whole calendar days from today to `iso`: 0 = today, 1 = tomorrow, -1 = yesterday. */
export function daysFromToday(iso: string): number {
  return Math.round((parseLocalDate(iso).getTime() - startOfToday().getTime()) / MS_PER_DAY);
}

/** "Today", "Tomorrow", "Yesterday", "In 5 days", "3 days ago". */
export function relativeDayLabel(days: number): string {
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  return days > 0 ? `In ${days} days` : `${Math.abs(days)} days ago`;
}

/** Deadline urgency used by badges: due today/tomorrow is urgent, 2–3 days out is soon. */
export function deadlineUrgency(days: number): { urgent: boolean; soon: boolean } {
  return { urgent: days >= 0 && days <= 1, soon: days >= 2 && days <= 3 };
}

/** Today's local date as `YYYY-MM-DD`, e.g. for an `<input type="date" max>`. */
export function todayIso(): string {
  return isoDaysFromToday(0);
}

// ── Formatting ────────────────────────────────────────────────────────────────

/** "Dec 16" */
export function formatShortDate(iso: string): string {
  return parseLocalDate(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** "Wed, Dec 16" */
export function formatWeekdayDate(iso: string): string {
  return parseLocalDate(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

/** "Dec 06, 2026" */
export function formatLongDate(iso: string): string {
  return parseLocalDate(iso).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
}

/** "Dec 16" for a full timestamp such as `createdAt` (these are real instants, so `new Date` is correct). */
export function formatTimestampShort(timestamp: string): string {
  return new Date(timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Deadline countdown: "Today", "Tomorrow", "In 5 days", "3d overdue". */
export function deadlineCountdown(days: number): string {
  if (days < 0) return `${Math.abs(days)}d overdue`;
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

/** "Mar 2021" for a month-precision date such as a profile entry's start date. */
export function formatMonthYear(iso: string): string {
  return parseLocalDate(iso).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

/** "2021-03" for an `<input type="month">`, from "2021-03-01". */
export function toMonthInput(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 7) : '';
}

/** "2021-03-01" for the API, from an `<input type="month">` value; null when empty. */
export function fromMonthInput(value: string): string | null {
  return value ? `${value}-01` : null;
}

/** ISO date `days` from today, in local time. */
export function isoDaysFromToday(days: number): string {
  const d = startOfToday();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
