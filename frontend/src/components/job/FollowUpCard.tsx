import { useState } from 'react';
import { setFollowUp } from '@/api/jobs';
import { errorMessage } from '@/api/client';
import { Card, CardHead } from '@/components/Card';
import { boxInputCls } from '@/lib/formStyles';
import { daysFromToday, formatLongDate, isoDaysFromToday, relativeDayLabel } from '@/lib/dates';
import { cn } from '@/lib/utils';

interface FollowUpCardProps {
  jobId: number;
  date: string | null;
  onChange: (date: string | null) => void;
  onError: (message: string) => void;
}

/** When to check in on this application. Planned automatically a week after applying; editable here. */
export function FollowUpCard({ jobId, date, onChange, onError }: FollowUpCardProps) {
  const [saving, setSaving] = useState(false);

  async function update(next: string | null) {
    setSaving(true);
    try {
      onChange((await setFollowUp(jobId, next)).followUpDate);
    } catch (err) {
      onError(errorMessage(err, 'Failed to update the follow-up.'));
    } finally {
      setSaving(false);
    }
  }

  const days = date ? daysFromToday(date) : null;
  const due = days !== null && days <= 0;

  return (
    <Card>
      <CardHead title="Follow-up" subtitle={date ? undefined : 'No follow-up planned.'} />
      <div className="px-[22px] pb-4">
        {date && days !== null && (
          <div className={cn(
            'mb-3 rounded-[10px] border px-3 py-2 text-[13px]',
            due ? 'border-[#f6e0cf] bg-[#fef3ec] text-[#8a4a1c]' : 'border-border bg-secondary text-secondary-foreground',
          )}>
            <span className="font-medium">{due ? (days < 0 ? 'Overdue' : 'Due today') : relativeDayLabel(days)}</span>
            <span className="text-muted-foreground"> · {formatLongDate(date)}</span>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          {date && (
            <QuickButton onClick={() => update(null)} disabled={saving}>✓ Done</QuickButton>
          )}
          <QuickButton onClick={() => update(isoDaysFromToday(3))} disabled={saving}>In 3 days</QuickButton>
          <QuickButton onClick={() => update(isoDaysFromToday(7))} disabled={saving}>In 1 week</QuickButton>
        </div>
        <input
          type="date"
          value={date ?? ''}
          onChange={(e) => e.target.value && update(e.target.value)}
          disabled={saving}
          aria-label="Follow-up date"
          className={cn(boxInputCls, 'mt-2.5')}
        />
      </div>
    </Card>
  );
}

function QuickButton({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="cursor-pointer rounded-[8px] border border-[#ddd7c7] bg-card px-2.5 py-1 text-[12.5px] text-secondary-foreground transition-colors hover:text-foreground disabled:opacity-60"
    >
      {children}
    </button>
  );
}
