import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getDashboardSummary, type DashboardSummary, type SearchStats } from '@/api/dashboard';
import { type Job } from '@/api/jobs';
import { AutofillModal } from '@/components/AutofillModal';
import { DataBanner } from '@/components/DataBanner';
import { errorMessage } from '@/api/client';
import { daysFromToday, deadlineCountdown, formatShortDate, formatWeekdayDate } from '@/lib/dates';
import { companyAvatar } from '@/lib/avatar';
import { STATUSES, STATUS_SWATCH, statusSwatch } from '@/lib/status';

const TODAY = new Date();
const DATE_LABEL = TODAY.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });









function interviewWhen(interviewDate: string): string {
  const days = daysFromToday(interviewDate);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return formatWeekdayDate(interviewDate);
}

function pad(n: number) {
  return n < 10 ? `0${n}` : `${n}`;
}

function CompanyAvatar({ companyId, companyName }: { companyId: number; companyName: string }) {
  const { bg, color } = companyAvatar(companyId);
  return (
    <div
      className="grid size-[38px] shrink-0 place-items-center rounded-[9px] border text-[14px] font-semibold tracking-[-0.01em]"
      style={{ background: bg, color, borderColor: bg }}
    >
      {companyName.charAt(0).toUpperCase()}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className="inline-flex items-center gap-[5px] rounded-full border border-border bg-secondary px-2 py-px text-[11.5px] font-medium text-secondary-foreground">
      <span className={cn('size-[5px] shrink-0 rounded-full', statusSwatch(status))} />
      {status}
    </span>
  );
}

function StatCardSkeleton() {
  return (
    <div className="rounded-[14px] border border-border bg-card p-[20px_22px_22px] max-md:p-3.5">
      <div className="mb-4 h-3 w-20 animate-pulse rounded bg-secondary" />
      <div className="h-9 w-12 animate-pulse rounded bg-secondary" />
      <div className="mt-2.5 h-3 w-24 animate-pulse rounded bg-secondary" />
    </div>
  );
}

function WeeklyGoalPill({ applied, goal }: { applied: number; goal: number }) {
  const met = goal > 0 && applied >= goal;
  return (
    <div className={cn(
      'flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px]',
      met ? 'border-[#b7e4c7] bg-[#eefbf3] text-[#1a6637]' : 'border-border bg-card text-secondary-foreground',
    )}>
      <span className="font-mono font-medium">{applied}{goal > 0 && ` / ${goal}`}</span>
      applied this week{met && ' · goal met'}
    </div>
  );
}

function ProgressStrip({ stats }: { stats: SearchStats }) {
  const pct = stats.weeklyGoal > 0 ? Math.min(100, Math.round((stats.appliedThisWeek / stats.weeklyGoal) * 100)) : 0;
  const items = [
    { label: 'Applied in total', value: stats.totalApplied, hint: 'archived included' },
    { label: 'Interview rate', value: `${stats.interviewRatePercent}%`, hint: `${stats.interviewed} of ${stats.totalApplied} reached interviews` },
    { label: 'Offers', value: stats.offers, hint: 'all time' },
  ];
  return (
    <section className="mb-6 grid grid-cols-[1.4fr_1fr_1fr_1fr] max-md:grid-cols-3 overflow-hidden rounded-[14px] border border-border bg-card shadow-[0_1px_0_rgba(31,29,26,.02),0_1px_2px_rgba(31,29,26,.03)]">
      <div className="px-[22px] py-4 max-md:col-span-3 max-md:border-b max-md:border-border max-md:px-4">
        <div className="flex items-baseline justify-between text-[12.5px] font-medium text-secondary-foreground">
          This week
          <Link to="/profile" className="text-[12px] font-normal text-muted-foreground no-underline hover:text-foreground">
            {stats.weeklyGoal > 0 ? `Goal: ${stats.weeklyGoal}` : 'Set a weekly goal'}
          </Link>
        </div>
        <div className="mt-1.5 font-mono text-[24px] font-medium leading-none text-foreground">{stats.appliedThisWeek}</div>
        <div
          className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-secondary"
          role="progressbar"
          aria-label="Weekly goal progress"
          aria-valuenow={stats.appliedThisWeek}
          aria-valuemin={0}
          aria-valuemax={stats.weeklyGoal}
        >
          <div className="h-full rounded-full bg-indigo transition-[width]" style={{ width: `${pct}%` }} />
        </div>
      </div>
      {items.map((item) => (
        <div key={item.label} className="border-l border-border px-[22px] py-4 max-md:px-3 max-md:nth-2:border-l-0">
          <div className="text-[12.5px] font-medium text-secondary-foreground">{item.label}</div>
          <div className="mt-1.5 font-mono text-[24px] font-medium leading-none text-foreground">{item.value}</div>
          <div className="mt-2 text-[11.5px] text-muted-foreground">{item.hint}</div>
        </div>
      ))}
    </section>
  );
}

function FollowUpRow({ job }: { job: Job }) {
  const days = job.followUpDate ? daysFromToday(job.followUpDate) : 0;
  return (
    <Link
      to={`/jobs/${job.id}`}
      className="grid grid-cols-[44px_1fr_auto] items-center gap-3.5 rounded-[10px] px-3.5 py-3 no-underline transition-colors hover:bg-secondary"
    >
      <CompanyAvatar companyId={job.companyId} companyName={job.companyName} />
      <div className="min-w-0">
        <div className="truncate text-[14px] font-medium text-foreground">{job.jobTitle}</div>
        <div className="mt-0.5 flex items-center gap-2 text-[12.5px] text-muted-foreground">
          <span className="truncate">{job.companyName}</span>
          <span className="text-muted-foreground/40">·</span>
          <StatusBadge status={job.appliedStatus} />
        </div>
      </div>
      <div className="text-right font-mono text-[12.5px] text-[#8a4a1c]">
        {days === 0 ? 'Today' : `${Math.abs(days)}d overdue`}
      </div>
    </Link>
  );
}

function DeadlineRow({ job, overdue = false }: { job: Job; overdue?: boolean }) {
  return (
    <Link
      to={`/jobs/${job.id}`}
      className="grid grid-cols-[44px_1fr_auto] items-center gap-3.5 rounded-[10px] px-3.5 py-3.5 no-underline transition-colors hover:bg-secondary [&:not(:first-child)]:border-t [&:not(:first-child)]:border-border"
    >
      <CompanyAvatar companyId={job.companyId} companyName={job.companyName} />
      <div className="min-w-0">
        <div className="truncate text-[14px] font-medium leading-snug text-foreground">{job.jobTitle}</div>
        <div className="mt-0.5 flex items-center gap-2 text-[12.5px] text-muted-foreground">
          <span className="truncate">{job.companyName}</span>
          <span className="text-muted-foreground/40">·</span>
          <StatusBadge status={job.appliedStatus} />
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className={cn('font-mono text-[12.5px] tracking-[-0.01em]', overdue ? 'text-[#94352a]' : 'text-secondary-foreground')}>
          {job.deadline ? deadlineCountdown(daysFromToday(job.deadline)) : '—'}
        </span>
        <span className="text-[11.5px] text-muted-foreground">
          {job.deadline ? formatShortDate(job.deadline) : ''}
        </span>
      </div>
    </Link>
  );
}

export default function Dashboard() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showAutofill, setShowAutofill] = useState(false);

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    getDashboardSummary()
      .then((s) => { setSummary(s); setLoadError(null); })
      .catch((err) => setLoadError(errorMessage(err, 'Failed to load the dashboard.')))
      .finally(() => setLoading(false));
  }, [reloadKey]);

  const totalApps = summary
    ? Object.values(summary.statusCounts).reduce((a, b) => a + b, 0)
    : 0;

  return (
    <>
    <main className="mx-auto max-w-[1180px] px-8 py-[44px] pb-20 max-md:px-4 max-md:pt-6">

      {/* Page header */}
      <section className="mb-9 flex items-end justify-between gap-6 max-md:flex-col max-md:items-start max-md:gap-4">
        <div>
          <h1 className="mb-1 text-[30px] font-semibold leading-none tracking-[-0.02em] text-foreground">
            Dashboard
          </h1>
          <p className="flex flex-wrap items-center gap-0 text-[14px] text-muted-foreground">
            {DATE_LABEL}
            <span className="mx-2 inline-block size-[3px] rounded-full bg-muted-foreground/40" />
            {loading ? '—' : totalApps} active applications
            <span className="mx-2 inline-block size-[3px] rounded-full bg-muted-foreground/40" />
            {loading ? '—' : summary?.upcomingDeadlines.length ?? 0} due in the next 3 days
          </p>
        </div>
        {summary && <WeeklyGoalPill applied={summary.stats.appliedThisWeek} goal={summary.stats.weeklyGoal} />}
      </section>

      <DataBanner onDataChanged={() => setReloadKey((k) => k + 1)} onError={setLoadError} />

      {loadError && (
        <div role="alert" className="mb-6 rounded-[10px] border border-[#f1cfc6] bg-[#fbeae6] px-4 py-2.5 text-[13.5px] font-medium text-[#94352a]">
          {loadError}
        </div>
      )}

      {/* Stats row */}
      <section className="mb-10 grid grid-cols-6 gap-3 max-lg:grid-cols-3 max-md:mb-6 max-md:gap-2">
        {loading
          ? Array.from({ length: STATUSES.length }).map((_, i) => <StatCardSkeleton key={i} />)
          : STATUSES.map((status) => (
            <div
              key={status}
              className="rounded-[14px] border border-border bg-card p-[20px_22px_22px] max-md:p-3.5 shadow-[0_1px_0_rgba(31,29,26,.02),0_1px_2px_rgba(31,29,26,.03)] transition-colors hover:border-[#ddd7c7]"
            >
              <div className="mb-4 flex items-center gap-2 text-[12.5px] max-md:mb-2.5 max-md:gap-1.5 font-medium tracking-[0.005em] text-secondary-foreground">
                <span className={cn('size-[7px] shrink-0 rounded-full', STATUS_SWATCH[status])} />
                {status}
              </div>
              <div className="font-mono text-[34px] max-md:text-[26px] font-medium leading-none tracking-[-0.03em] text-foreground">
                {pad(summary?.statusCounts[status] ?? 0)}
              </div>
              <div className="mt-2.5 text-[12px] text-muted-foreground">
                applications
              </div>
            </div>
          ))
        }
      </section>

      {/* Search progress */}
      {summary && <ProgressStrip stats={summary.stats} />}

      {/* Follow-ups due */}
      {summary && summary.followUpsDue.length > 0 && (
        <article className="mb-5 rounded-[14px] border border-[#f6e0cf] bg-card shadow-[0_1px_0_rgba(31,29,26,.02),0_1px_2px_rgba(31,29,26,.03)]">
          <header className="flex items-center justify-between px-[22px] pb-1 pt-[18px]">
            <div>
              <h2 className="text-[15px] font-semibold text-foreground">Follow-ups due</h2>
              <p className="mt-0.5 text-[12.5px] text-muted-foreground">A short, polite check-in keeps your application top of mind.</p>
            </div>
            <span className="rounded-full bg-[#fef3ec] px-2.5 py-0.5 font-mono text-[12px] text-[#8a4a1c]">{summary.followUpsDue.length}</span>
          </header>
          <div className="px-2 pb-2">
            {summary.followUpsDue.map((job) => <FollowUpRow key={job.id} job={job} />)}
          </div>
        </article>
      )}

      {/* Two-column grid */}
      <section className="grid grid-cols-2 gap-5 max-lg:grid-cols-[minmax(0,1fr)]">

        {/* Upcoming deadlines */}
        <article className="overflow-hidden rounded-[14px] border border-border bg-card shadow-[0_1px_0_rgba(31,29,26,.02),0_1px_2px_rgba(31,29,26,.03)]">
          <header className="flex items-center justify-between px-[22px] pb-3 pt-5">
            <div>
              <h2 className="flex items-center gap-2.5 text-[15px] font-semibold tracking-[-0.005em] text-foreground">
                <svg className="size-3.5 text-secondary-foreground" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="8" cy="8" r="6" />
                  <path d="M8 5v3.2L10 10" />
                </svg>
                Upcoming deadlines
              </h2>
              <p className="mt-1 text-[12.5px] text-muted-foreground">Closing in the next 3 days</p>
            </div>
            <Link to="/jobs" className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12.5px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground">
              View all →
            </Link>
          </header>

          <div className="px-2 pb-3">
            {loading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="grid grid-cols-[44px_1fr_auto] items-center gap-3.5 rounded-[10px] px-3.5 py-3.5">
                  <div className="size-[38px] animate-pulse rounded-[9px] bg-secondary" />
                  <div className="space-y-2">
                    <div className="h-3.5 w-3/4 animate-pulse rounded bg-secondary" />
                    <div className="h-3 w-1/2 animate-pulse rounded bg-secondary" />
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-3 w-16 animate-pulse rounded bg-secondary" />
                    <div className="h-3 w-10 animate-pulse rounded bg-secondary" />
                  </div>
                </div>
              ))
            ) : (
              <>
                {summary?.upcomingDeadlines.length === 0 ? (
                  <p className="px-4 py-6 text-center text-[13px] text-muted-foreground">Nothing on your wishlist closes in the next 3 days.</p>
                ) : (
                  summary?.upcomingDeadlines.map((job) => <DeadlineRow key={job.id} job={job} />)
                )}

                {(summary?.overdueDeadlines.length ?? 0) > 0 && (
                  <div className="mt-2 border-t border-border pt-2">
                    <div className="flex items-center gap-2 px-3.5 pb-1 pt-2 text-[11.5px] font-medium uppercase tracking-[0.06em] text-[#94352a]">
                      Overdue
                      <span className="font-mono">{summary?.overdueDeadlines.length}</span>
                      <span className="font-normal normal-case tracking-normal text-muted-foreground">· apply late or mark as withdrawn</span>
                    </div>
                    {summary?.overdueDeadlines.map((job) => <DeadlineRow key={job.id} job={job} overdue />)}
                  </div>
                )}
              </>
            )}
          </div>

          <footer className="flex items-center justify-between border-t border-border px-[22px] py-3 text-[12px] text-muted-foreground">
            <span>
              {summary?.upcomingDeadlines.length ?? 0} upcoming · {summary?.overdueDeadlines.length ?? 0} overdue
            </span>
            <span>Wishlist jobs only · sorted by deadline</span>
          </footer>
        </article>

        {/* Upcoming interviews */}
        <article className="overflow-hidden rounded-[14px] border border-border bg-card shadow-[0_1px_0_rgba(31,29,26,.02),0_1px_2px_rgba(31,29,26,.03)]">
          <header className="flex items-center justify-between px-[22px] pb-3 pt-5">
            <div>
              <h2 className="flex items-center gap-2.5 text-[15px] font-semibold tracking-[-0.005em] text-foreground">
                <svg className="size-3.5 text-secondary-foreground" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="3" width="12" height="11" rx="1.5" />
                  <path d="M2 6.5h12M5.5 2v2M10.5 2v2" />
                </svg>
                Upcoming interviews
              </h2>
              <p className="mt-1 text-[12.5px] text-muted-foreground">Next 7 days</p>
            </div>
            <Link to="/interviews" className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12.5px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground">
              View all →
            </Link>
          </header>

          <div className="px-2 pb-3">
            {loading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="grid grid-cols-[44px_1fr_auto] items-center gap-3.5 rounded-[10px] px-3.5 py-3.5">
                  <div className="size-[38px] animate-pulse rounded-[9px] bg-secondary" />
                  <div className="space-y-2">
                    <div className="h-3.5 w-3/4 animate-pulse rounded bg-secondary" />
                    <div className="h-3 w-1/2 animate-pulse rounded bg-secondary" />
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-3 w-16 animate-pulse rounded bg-secondary" />
                    <div className="h-3 w-10 animate-pulse rounded bg-secondary" />
                  </div>
                </div>
              ))
            ) : summary?.upcomingInterviews.length === 0 ? (
              <p className="px-4 py-6 text-center text-[13px] text-muted-foreground">No interviews in the next 7 days.</p>
            ) : (
              (summary?.upcomingInterviews ?? []).map((iv) => (
                <Link
                  key={iv.id}
                  to={`/jobs/${iv.jobId}`}
                  className="grid grid-cols-[44px_1fr_auto] items-center gap-3.5 rounded-[10px] px-3.5 py-3.5 no-underline transition-colors hover:bg-secondary [&:not(:first-child)]:border-t [&:not(:first-child)]:border-border"
                >
                  <CompanyAvatar companyId={iv.companyId} companyName={iv.companyName} />
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-medium leading-snug text-foreground">
                      {iv.roundName} — {iv.companyName}
                    </div>
                    <div className="mt-0.5 truncate text-[12.5px] text-muted-foreground">{iv.jobTitle}</div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="font-mono text-[12.5px] tracking-[-0.01em] text-secondary-foreground">
                      {iv.interviewDate ? interviewWhen(iv.interviewDate) : '—'}
                    </span>
                    <span className="text-[11.5px] text-muted-foreground">
                      {iv.interviewDate ? formatShortDate(iv.interviewDate) : ''}
                    </span>
                  </div>
                </Link>
              ))
            )}
          </div>

          <footer className="flex items-center justify-between border-t border-border px-[22px] py-3 text-[12px] text-muted-foreground">
            <span>Showing {summary?.upcomingInterviews.length ?? 0}</span>
            <span>Sorted by date</span>
          </footer>
        </article>

      </section>

      {/* Quick add */}
      <section className="mt-6 grid grid-cols-[1fr_auto] items-center gap-5 max-md:grid-cols-1 max-md:px-4 rounded-[14px] border border-border bg-card px-[22px] py-5 shadow-[0_1px_0_rgba(31,29,26,.02),0_1px_2px_rgba(31,29,26,.03)]">
        <div className="flex items-center gap-3.5">
          <div className="grid size-[38px] shrink-0 place-items-center rounded-[10px] bg-accent text-accent-foreground">
            <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
              <path d="M8 3v10M3 8h10" />
            </svg>
          </div>
          <div>
            <h3 className="text-[14.5px] font-semibold text-foreground">Track a new opportunity</h3>
            <p className="mt-0.5 text-[12.5px] text-muted-foreground">
              Paste a job link or the posting text, or fill in the details manually.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => setShowAutofill(true)} className="gap-[7px] rounded-[9px] px-[14px] text-[13.5px]">
            <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 9l2-2a2.5 2.5 0 0 1 3.5 3.5l-2 2a2.5 2.5 0 0 1-3.5 0" />
              <path d="M9 7l-2 2a2.5 2.5 0 0 1-3.5-3.5l2-2a2.5 2.5 0 0 1 3.5 0" />
            </svg>
            Paste a posting
          </Button>
          <Link to="/jobs/new">
            <Button className="gap-[7px] rounded-[9px] px-[14px] text-[13.5px]">
              <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                <path d="M8 3v10M3 8h10" />
              </svg>
              New application
            </Button>
          </Link>
        </div>
      </section>

    </main>

    {showAutofill && <AutofillModal onClose={() => setShowAutofill(false)} />}
    </>
  );
}
