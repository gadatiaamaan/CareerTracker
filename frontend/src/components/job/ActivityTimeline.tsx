import type { StatusChange } from '@/api/jobs';
import { Card, CardHead } from '@/components/Card';
import { statusSwatch } from '@/lib/status';
import { cn } from '@/lib/utils';

/** The job's status history, oldest first. */
export function ActivityTimeline({ history }: { history: StatusChange[] }) {
  return (
    <Card>
      <CardHead title="Activity" count={history.length} />
      <ol className="m-0 list-none px-[22px] pb-4">
        {history.map((change, i) => {
          const when = new Date(change.changedAt);
          return (
            <li key={change.id} className="relative grid grid-cols-[16px_1fr] gap-3 pb-3 last:pb-0">
              {i < history.length - 1 && <span className="absolute left-[7px] top-4 h-[calc(100%-8px)] w-px bg-border" aria-hidden="true" />}
              <span className={cn('mt-1.5 size-[9px] justify-self-center rounded-full', statusSwatch(change.toStatus))} aria-hidden="true" />
              <div>
                <div className="text-[13px] text-foreground">
                  {change.fromStatus ? <>Moved to <strong className="font-medium">{change.toStatus}</strong></> : <>Saved as <strong className="font-medium">{change.toStatus}</strong></>}
                </div>
                <div className="text-[12px] text-muted-foreground">
                  {when.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
