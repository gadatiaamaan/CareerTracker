/** Calendar helpers for the demo. Dates are YYYY-MM-DD and times are local ISO strings, as the real API sends them. */

const pad = (n: number) => String(n).padStart(2, '0');

export function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toIsoDateTime(d: Date): string {
  return `${toIsoDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

const utcDay = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000;

export function daysBetween(from: string, to: string): number {
  return utcDay(to) - utcDay(from);
}

/** Moves a date, or the date part of a date-time, by whole days. */
export function addDays(iso: string, days: number): string {
  return new Date((utcDay(iso) + days) * 86_400_000).toISOString().slice(0, 10) + iso.slice(10);
}

/** Monday of the week containing `iso`. */
export function weekStart(iso: string): string {
  const weekday = new Date(utcDay(iso) * 86_400_000).getUTCDay();
  return addDays(iso, -((weekday + 6) % 7));
}
