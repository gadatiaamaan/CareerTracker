import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getJobs, archiveJob, type Job } from '@/api/jobs';
import { companyAvatar } from '@/lib/avatar';
import { statusSwatch } from '@/lib/status';
import { useToasts } from '@/hooks/useToasts';
import { ToastStack } from '@/components/ToastStack';
import { formatShortDate, formatTimestampShort } from '@/lib/dates';

const PAGE_SIZE = 10;

type SortField = 'deadline' | 'createdAt';
type SortDir = 'asc' | 'desc';

const CELL = 'flex min-w-0 items-center px-4 py-[14px]';
/** Below 1100px each row becomes a compact list item: role, company, and deadline on the left, then status and actions. */
const ROW = 'contents max-[1100px]:grid max-[1100px]:grid-cols-[minmax(0,1fr)_auto_44px]';
const WIDE_ONLY = 'max-[1100px]:hidden';
const GRID_COLS = 'minmax(220px,1.4fr) minmax(140px,1fr) 112px 92px 116px 104px 112px 92px 44px';




function StatusBadge({ status }: { status: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-[9px] py-[3px] text-[12px] font-medium leading-[1.4] text-secondary-foreground">
      <span className={cn('size-[6px] shrink-0 rounded-full', statusSwatch(status))} />
      {status}
    </span>
  );
}

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className={ROW}>
          {Array.from({ length: 9 }).map((_, j) => (
            <div key={j} className={cn(CELL, 'border-b border-border', j > 2 && WIDE_ONLY)}>
              <div className="h-4 w-full animate-pulse rounded bg-secondary" />
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

const SORT_LABELS: Record<SortField, string> = {
  deadline: 'Deadline',
  createdAt: 'Entry Date',
};

export default function ArchivedJobs() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(0);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loadedQuery, setLoadedQuery] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<SortField>('createdAt');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const { toasts, showToast } = useToasts();

  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(search); setPage(0); }, 400);
    return () => clearTimeout(t);
  }, [search]);

  // `loading` stays true until the response for the current query arrives; stale responses are ignored.
  const query = JSON.stringify([page, debouncedSearch, sortBy, sortDir]);
  const loading = loadedQuery !== query;
  useEffect(() => {
    let cancelled = false;
    getJobs({ page, size: PAGE_SIZE, search: debouncedSearch || undefined, sortBy, sortDir, archived: true })
      .then((data) => {
        if (cancelled) return;
        setJobs(data.content);
        setTotalElements(data.totalElements);
        setTotalPages(data.totalPages);
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoadedQuery(query); });
    return () => { cancelled = true; };
  }, [query, page, debouncedSearch, sortBy, sortDir]);

  useEffect(() => {
    if (openMenuId === null) return;
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpenMenuId(null);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [openMenuId]);

  async function handleRestore(job: Job) {
    setOpenMenuId(null);
    try {
      await archiveJob(job.id, false);
      setJobs(prev => prev.filter(j => j.id !== job.id));
      setTotalElements(n => n - 1);
      showToast('success', `"${job.jobTitle}" restored to active.`);
    } catch {
      showToast('error', 'Failed to restore. Please try again.');
    }
  }

  function handleSort(field: SortField) {
    if (sortBy === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortBy(field); setSortDir(field === 'createdAt' ? 'desc' : 'asc'); }
    setPage(0);
  }

  const firstItem = page * PAGE_SIZE + 1;
  const lastItem = Math.min(page * PAGE_SIZE + jobs.length, totalElements);

  function pageNumbers(): (number | '…')[] {
    if (totalPages <= 5) return Array.from({ length: totalPages }, (_, i) => i);
    if (page < 3) return [0, 1, 2, 3, '…', totalPages - 1];
    if (page >= totalPages - 3) return [0, '…', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1];
    return [0, '…', page - 1, page, page + 1, '…', totalPages - 1];
  }

  return (
    <>
    <main className="mx-auto max-w-[1180px] px-8 py-11 pb-20 max-md:px-4 max-md:pt-6">

      {/* Page header */}
      <section className="mb-7 flex items-end justify-between gap-6 max-md:flex-col max-md:items-start max-md:gap-4">
        <div>
          <h1 className="mb-1 text-[30px] font-semibold leading-none tracking-[-0.02em] text-foreground">
            All Jobs
          </h1>
          <p className="text-[14px] text-muted-foreground">
            <strong className="font-medium text-secondary-foreground">{totalElements}</strong> archived applications
            &nbsp;·&nbsp;Sorted by {SORT_LABELS[sortBy]}, {sortBy === 'deadline' ? (sortDir === 'asc' ? 'soonest first' : 'latest first') : (sortDir === 'asc' ? 'oldest first' : 'newest first')}
          </p>
          <div className="mt-3 flex items-center gap-1">
            <Link
              to="/jobs"
              className="inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[13px] font-medium text-muted-foreground no-underline transition-colors hover:bg-secondary hover:text-secondary-foreground"
            >
              Active
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-foreground px-3 py-1.5 text-[13px] font-medium text-background">
              <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 5h12v1.5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5zM6 8.5v4M10 8.5v4" />
                <path d="M1 5l1.5-2.5h11L15 5" />
              </svg>
              Archived
              <span className="rounded-[5px] bg-white/15 px-1.5 py-px font-mono text-[11px]">{totalElements}</span>
            </span>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => handleSort(sortBy)} className="gap-[7px] rounded-[9px] px-[14px] text-[13.5px]">
            <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 4h10M5 8h6M7 12h2" />
            </svg>
            Sort: {SORT_LABELS[sortBy]} {sortDir === 'asc' ? '↑' : '↓'}
          </Button>
        </div>
      </section>

      {/* Search */}
      <section className="mb-4">
        <div className="relative max-w-[420px] max-[1100px]:max-w-none">
          <svg className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground/60" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5L13.5 13.5" />
          </svg>
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by job title or company…"
            className="h-[38px] w-full rounded-[10px] border border-[#ddd7c7] bg-card pl-9 pr-4 text-[13.5px] text-foreground outline-none transition-colors placeholder:text-muted-foreground/50 focus:border-[#4f46e5] focus:ring-[3px] focus:ring-[#4f46e5]/10"
          />
        </div>
      </section>

      {/* Table */}
      <section className="overflow-hidden rounded-[14px] border border-border bg-card shadow-[0_1px_0_rgba(31,29,26,.02),0_1px_2px_rgba(31,29,26,.03)]">
        <div className="grid max-[1100px]:block" style={{ gridTemplateColumns: GRID_COLS }}>

          {/* Header: on small screens, only the two sort buttons */}
          <div className="contents max-[1100px]:flex">
          {(['Role', 'Company', 'Status', 'Applied', 'Deadline', 'Source', 'Salary', 'Entry Date', ''] as const).map((label, i) => {
            const field: SortField | null = label === 'Deadline' ? 'deadline' : label === 'Entry Date' ? 'createdAt' : null;
            const isActive = field !== null && sortBy === field;
            return (
              <div
                key={i}
                onClick={field ? () => handleSort(field) : undefined}
                onKeyDown={field ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSort(field); } } : undefined}
                role={field ? 'button' : undefined}
                tabIndex={field ? 0 : undefined}
                aria-label={field ? `Sort by ${label}` : undefined}
                className={cn(
                  CELL, 'whitespace-nowrap border-b border-border bg-secondary text-[11.5px] font-medium uppercase tracking-[0.06em] max-[1100px]:flex-1',
                  !field && WIDE_ONLY,
                  field ? 'cursor-pointer select-none gap-[5px] hover:text-foreground' : 'text-muted-foreground',
                  isActive ? 'text-foreground' : 'text-muted-foreground',
                )}
              >
                {label}
                {isActive && (
                  <span className="font-mono text-[#4f46e5] normal-case tracking-normal">
                    {sortDir === 'asc' ? '↑' : '↓'}
                  </span>
                )}
              </div>
            );
          })}
          </div>

          {/* Rows */}
          {loading ? (
            <SkeletonRows />
          ) : jobs.length === 0 ? (
            <div className="col-span-9 py-16 text-center text-[14px] text-muted-foreground">
              No archived jobs found.
            </div>
          ) : (
            jobs.map((job) => {
              const av = companyAvatar(job.companyId);
              const letter = job.companyName.charAt(0).toUpperCase();

              return (
                <div key={job.id} className={ROW}>

                  {/* Role */}
                  <div className={cn(CELL, 'gap-3 border-b border-border opacity-75')}>
                    <div
                      className="grid size-[34px] shrink-0 place-items-center rounded-[9px] border text-[13px] font-semibold tracking-[-0.01em]"
                      style={{ background: av.bg, color: av.color, borderColor: av.bg }}
                    >
                      {letter}
                    </div>
                    <div className="min-w-0">
                      <Link
                        to={`/jobs/${job.id}`}
                        className="line-clamp-2 text-[14px] font-medium leading-[1.3] min-[1100px]:block min-[1100px]:truncate text-foreground no-underline hover:text-[#4f46e5]"
                      >
                        {job.jobTitle}
                      </Link>
                      <div className="mt-0.5 text-[12.5px] text-muted-foreground min-[1100px]:hidden">
                        {job.companyName}{job.appliedDate ? ` · Applied ${formatShortDate(job.appliedDate)}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className={cn(CELL, WIDE_ONLY, 'border-b border-border opacity-75')}>
                    <span className="truncate text-[13.5px] text-secondary-foreground">{job.companyName}</span>
                  </div>

                  <div className={cn(CELL, 'max-[1100px]:px-0', 'border-b border-border opacity-75')}>
                    <StatusBadge status={job.appliedStatus} />
                  </div>

                  <div className={cn(CELL, WIDE_ONLY, 'border-b border-border font-mono text-[12.5px] tracking-[-0.01em] opacity-75', job.appliedDate ? 'text-secondary-foreground' : 'text-muted-foreground')}>
                    {job.appliedDate ? formatShortDate(job.appliedDate) : '—'}
                  </div>

                  <div className={cn(CELL, WIDE_ONLY, 'border-b border-border opacity-75')}>
                    <span className="text-[12.5px] text-muted-foreground">{job.deadline ? formatShortDate(job.deadline) : '—'}</span>
                  </div>

                  <div className={cn(CELL, WIDE_ONLY, 'border-b border-border opacity-75')}>
                    {job.jobSource ? (
                      <span className="rounded-[6px] border border-border bg-background px-2 py-[2px] text-[11.5px] text-muted-foreground">
                        {job.jobSource}
                      </span>
                    ) : (
                      <span className="text-[12.5px] text-muted-foreground">—</span>
                    )}
                  </div>

                  <div className={cn(CELL, WIDE_ONLY, 'border-b border-border font-mono text-[12.5px] tracking-[-0.01em] opacity-75', job.salaryRange ? 'text-secondary-foreground' : 'text-muted-foreground')}>
                    {job.salaryRange ?? '—'}
                  </div>

                  <div className={cn(CELL, WIDE_ONLY, 'border-b border-border font-mono text-[12.5px] tracking-[-0.01em] text-secondary-foreground opacity-75')}>
                    {formatTimestampShort(job.createdAt)}
                  </div>

                  {/* Actions */}
                  <div className={cn(CELL, 'relative justify-center border-b border-border')}>
                    <button
                      aria-label="Job actions"
                      aria-haspopup="menu"
                      aria-expanded={openMenuId === job.id}
                      onClick={() => setOpenMenuId(openMenuId === job.id ? null : job.id)}
                      className="inline-flex cursor-pointer rounded-[6px] p-[6px] text-[#b3afa3] transition-colors hover:bg-background hover:text-secondary-foreground"
                    >
                      <svg className="size-3.5" viewBox="0 0 16 16" fill="currentColor">
                        <circle cx="3" cy="8" r="1.3" /><circle cx="8" cy="8" r="1.3" /><circle cx="13" cy="8" r="1.3" />
                      </svg>
                    </button>
                    {openMenuId === job.id && (
                      <div
                        ref={menuRef}
                        className="absolute right-0 top-full z-20 mt-1 min-w-[148px] overflow-hidden rounded-[10px] border border-border bg-card shadow-[0_4px_16px_rgba(0,0,0,.10)]"
                      >
                        <button
                          onClick={() => { setOpenMenuId(null); navigate(`/jobs/${job.id}`); }}
                          className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] text-secondary-foreground hover:bg-secondary"
                        >
                          <svg className="size-3.5 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M1.5 8s2.5-5 6.5-5 6.5 5 6.5 5-2.5 5-6.5 5-6.5-5-6.5-5z" />
                            <circle cx="8" cy="8" r="1.75" />
                          </svg>
                          View detail
                        </button>
                        <div className="mx-3 h-px bg-border" />
                        <button
                          onClick={() => handleRestore(job)}
                          className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] text-[#1a6637] hover:bg-[#eefbf3]"
                        >
                          <svg className="size-3.5 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M8 12V4M5 7l3-3 3 3" />
                          </svg>
                          Restore
                        </button>
                      </div>
                    )}
                  </div>

                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Pagination */}
      {totalPages > 1 && (
        <section className="mt-[18px] flex items-center justify-between text-[13px] text-muted-foreground">
          <div>
            Showing{' '}
            <span className="font-mono text-[12.5px] tracking-[-0.01em] text-secondary-foreground">{firstItem}–{lastItem}</span>
            {' '}of{' '}
            <span className="font-mono text-[12.5px] tracking-[-0.01em] text-secondary-foreground">{totalElements}</span>
          </div>
          <div className="flex items-center gap-1">
            <button aria-label="Previous page" disabled={page === 0} onClick={() => setPage(p => p - 1)}
              className="inline-flex h-8 min-w-[32px] items-center justify-center rounded-lg border border-transparent px-2 font-mono text-[12.5px] disabled:cursor-not-allowed disabled:text-[#b3afa3] enabled:cursor-pointer enabled:text-secondary-foreground enabled:hover:border-[#ddd7c7] enabled:hover:bg-card">
              <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3L5 8l5 5" /></svg>
            </button>
            {pageNumbers().map((p, i) =>
              p === '…' ? (
                <span key={`e-${i}`} className="px-1 text-[#b3afa3]">…</span>
              ) : (
                <button key={p} onClick={() => setPage(p)}
                  className={cn('inline-flex h-8 min-w-[32px] cursor-pointer items-center justify-center rounded-lg border px-2 font-mono text-[12.5px] transition-[background-color,border-color]',
                    p === page ? 'border-foreground bg-foreground text-background' : 'border-transparent text-secondary-foreground hover:border-[#ddd7c7] hover:bg-card')}>
                  {p + 1}
                </button>
              )
            )}
            <button aria-label="Next page" disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}
              className="inline-flex h-8 min-w-[32px] items-center justify-center rounded-lg border border-transparent px-2 font-mono text-[12.5px] disabled:cursor-not-allowed disabled:text-[#b3afa3] enabled:cursor-pointer enabled:text-secondary-foreground enabled:hover:border-[#ddd7c7] enabled:hover:bg-card">
              <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3l5 5-5 5" /></svg>
            </button>
          </div>
        </section>
      )}

    </main>

    <ToastStack toasts={toasts} />
    </>
  );
}
