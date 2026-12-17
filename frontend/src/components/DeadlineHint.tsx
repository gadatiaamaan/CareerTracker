import { cn } from '@/lib/utils';
import { daysFromToday, deadlineUrgency, relativeDayLabel } from '@/lib/dates';

/** Relative-day pill shown next to a deadline input: red when due within a day, amber within 3. */
export function DeadlineHint({ date }: { date: string }) {
  const days = daysFromToday(date);
  const { urgent, soon } = deadlineUrgency(days);
  return (
    <span className={cn(
      'whitespace-nowrap rounded-full border px-[9px] py-0.5 text-[12px] font-medium',
      urgent && 'border-[#f1cfc6] bg-[#fbeae6] text-[#94352a]',
      soon && 'border-[#f6e0cf] bg-[#fef3ec] text-[#8a4a1c]',
      !urgent && !soon && 'border-border bg-secondary text-secondary-foreground',
    )}>
      {relativeDayLabel(days)}
    </span>
  );
}
