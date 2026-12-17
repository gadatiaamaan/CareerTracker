import { useEffect, useRef, useState } from 'react';
import { exportJobsCsv } from '@/api/jobs';
import { errorMessage } from '@/api/client';
import { isoDaysFromToday, startOfToday } from '@/lib/dates';
import { secondaryButtonCls } from '@/lib/formStyles';

/** Monday of the week `weeksAgo` weeks back, and the Sunday after it, as ISO dates. */
function weekRange(weeksAgo: number): { from: string; to: string } {
  const sinceMonday = (startOfToday().getDay() + 6) % 7;
  const start = -sinceMonday - 7 * weeksAgo;
  return { from: isoDaysFromToday(start), to: isoDaysFromToday(start + 6) };
}

const RANGES: { label: string; range: () => { from?: string; to?: string } }[] = [
  { label: 'All applications', range: () => ({}) },
  { label: 'Applied this week', range: () => weekRange(0) },
  { label: 'Applied last week', range: () => weekRange(1) },
  { label: 'Applied in the last 30 days', range: () => ({ from: isoDaysFromToday(-30), to: isoDaysFromToday(0) }) },
];

/**
 * Downloads applications as CSV. The weekly ranges double as a work-search log, which many unemployment
 * programs require (date, employer, position, how you applied).
 */
export function ExportMenu({ onError }: { onError: (message: string) => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  async function run(range: { from?: string; to?: string }) {
    setOpen(false);
    setBusy(true);
    try {
      await exportJobsCsv(range);
    } catch (err) {
      onError(errorMessage(err, 'Export failed.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} disabled={busy} aria-haspopup="menu" aria-expanded={open} className={secondaryButtonCls}>
        <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 2v8M5 7l3 3 3-3M3 12.5h10" />
        </svg>
        {busy ? 'Exporting…' : 'Export CSV'}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-30 mt-1.5 min-w-[230px] overflow-hidden rounded-[11px] border border-border bg-card p-1.5 shadow-[0_4px_16px_-8px_rgba(31,29,26,.18),0_1px_2px_rgba(31,29,26,.06)]">
          {RANGES.map((r) => (
            <button
              key={r.label}
              type="button"
              role="menuitem"
              onClick={() => run(r.range())}
              className="block w-full cursor-pointer rounded-[7px] px-3 py-2 text-left text-[13px] text-secondary-foreground hover:bg-secondary hover:text-foreground"
            >
              {r.label}
            </button>
          ))}
          <p className="border-t border-border px-3 pb-1 pt-2 text-[11.5px] leading-[1.5] text-muted-foreground">
            Weekly exports work as an unemployment work-search log.
          </p>
        </div>
      )}
    </div>
  );
}
