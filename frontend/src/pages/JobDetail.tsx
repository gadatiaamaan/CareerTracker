import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useLocation, useParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import {
  getJob, updateJob, deleteJob, archiveJob, addNote, updateNote, deleteNote, generateJobCoverLetter,
  type JobDetail as JobDetailData, type NoteSummary,
} from '@/api/jobs';
import { errorMessage } from '@/api/client';
import { daysFromToday, deadlineUrgency, formatLongDate, formatShortDate, MS_PER_DAY, relativeDayLabel } from '@/lib/dates';
import { companyAvatar, companyInitial } from '@/lib/avatar';
import { CLOSED_STATUSES, PIPELINE, STATUSES, STATUS_SWATCH, type Status } from '@/lib/status';
import { useToasts } from '@/hooks/useToasts';
import { ToastStack } from '@/components/ToastStack';
import { AiButton, Card, CardHead, CardLink } from '@/components/Card';
import { ActivityTimeline } from '@/components/job/ActivityTimeline';
import { FitCard } from '@/components/job/FitCard';
import { FollowUpCard } from '@/components/job/FollowUpCard';
import { TailoredResumeCard } from '@/components/job/TailoredResumeCard';
import { boxTextareaCls } from '@/lib/formStyles';

type Tab = 'Overview' | 'Description' | 'Resume' | 'Cover letter' | 'Interviews' | 'Notes';

const TABS: Tab[] = ['Overview', 'Description', 'Resume', 'Cover letter', 'Interviews', 'Notes'];

/* ── Helpers ── */

function stepState(idx: number, currentIdx: number): 'done' | 'current' | 'pending' {
  if (idx < currentIdx) return 'done';
  if (idx === currentIdx) return 'current';
  return 'pending';
}

function deadlineInfo(iso: string) {
  const days = daysFromToday(iso);
  return { label: relativeDayLabel(days), ...deadlineUrgency(days) };
}



function fmtNoteTime(iso: string): { dateStr: string; ago: string } {
  const d = new Date(iso);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const h = d.getHours() % 12 || 12;
  const min = String(d.getMinutes()).padStart(2, '0');
  const ampm = d.getHours() >= 12 ? 'PM' : 'AM';
  const dateStr = `${months[d.getMonth()]} ${d.getDate()}, ${h}:${min} ${ampm}`;
  const diffDays = Math.round((Date.now() - d.getTime()) / MS_PER_DAY);
  let ago: string;
  if (diffDays === 0) ago = 'Today';
  else if (diffDays === 1) ago = 'Yesterday';
  else if (diffDays < 7) ago = `${diffDays} days ago`;
  else ago = `${Math.floor(diffDays / 7)} week${diffDays >= 14 ? 's' : ''} ago`;
  return { dateStr, ago };
}

function interviewState(dateIso: string | null, isNext: boolean): 'done' | 'next' | 'upcoming' {
  if (!dateIso) return 'upcoming';
  if (daysFromToday(dateIso) < 0) return 'done';
  if (isNext) return 'next';
  return 'upcoming';
}

/* ── Sub-components ── */

function StatusBadge({ status }: { status: Status }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-[3px] text-[12.5px] font-medium leading-[1.4] text-secondary-foreground">
      <span className={cn('size-1.5 shrink-0 rounded-full', STATUS_SWATCH[status])} />
      {status}
    </span>
  );
}

function DeadlineBadge({ iso }: { iso: string }) {
  const { label, urgent, soon } = deadlineInfo(iso);
  return (
    <span className={cn(
      'inline-flex items-center rounded-full border px-2.5 py-[3px] text-[12.5px] font-medium leading-[1.4]',
      urgent && 'border-[#f1cfc6] bg-[#fbeae6] text-[#94352a]',
      soon   && 'border-[#f6e0cf] bg-[#fef3ec] text-[#8a4a1c]',
      !urgent && !soon && 'border-border bg-secondary text-secondary-foreground',
    )}>
      {label}
    </span>
  );
}




function DetailRow({
  icon, label, children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid items-center gap-4 px-[18px] py-[11px]" style={{ gridTemplateColumns: '90px minmax(0, 1fr)' }}>
      <div className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
        <span className="shrink-0 text-[#b3afa3]">{icon}</span>
        {label}
      </div>
      <div className="min-w-0 overflow-hidden">{children}</div>
    </div>
  );
}

/* ── Page ── */

export default function JobDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [job, setJob] = useState<JobDetailData | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const loading = loadedId !== id;
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('Overview');
  const [noteText, setNoteText] = useState('');
  const [localNotes, setLocalNotes] = useState<NoteSummary[]>([]);
  const [notesReady, setNotesReady] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [savedBanner, setSavedBanner] = useState(() => !!(location.state as { saved?: boolean } | null)?.saved);
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const statusDropdownRef = useRef<HTMLDivElement>(null);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [generatingLetter, setGeneratingLetter] = useState(false);
  const [editingNote, setEditingNote] = useState<{ id: number; text: string } | null>(null);
  const { toasts, showToast } = useToasts();

  useEffect(() => {
    if (savedBanner) {
      window.history.replaceState({}, '');
      const t = setTimeout(() => setSavedBanner(false), 3000);
      return () => clearTimeout(t);
    }
  }, [savedBanner]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (statusDropdownRef.current && !statusDropdownRef.current.contains(e.target as Node)) {
        setStatusDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  async function changeStatus(newStatus: Status) {
    if (!job || statusUpdating) return;
    setStatusDropdownOpen(false);
    setStatusUpdating(true);
    setStatusError(null);
    try {
      const updated = await updateJob(Number(id), {
        jobTitle: job.jobTitle,
        companyId: job.companyId,
        appliedStatus: newStatus,
        jobDescription: job.jobDescription ?? undefined,
        coverLetter: job.coverLetter ?? undefined,
        appliedDate: job.appliedDate ?? undefined,
        deadline: job.deadline ?? undefined,
        jobUrl: job.jobUrl ?? undefined,
        jobSource: job.jobSource ?? undefined,
        salaryRange: job.salaryRange ?? undefined,
      });
      // The server may change the applied date, follow-up date, and history as part of the change.
      setJob((prev) => prev ? { ...prev, appliedStatus: updated.appliedStatus, appliedDate: updated.appliedDate, followUpDate: updated.followUpDate } : prev);
      const fresh = await getJob(Number(id));
      setJob((prev) => prev ? { ...prev, statusHistory: fresh.statusHistory } : prev);
    } catch (err) {
      setStatusError(errorMessage(err, 'Failed to update status.'));
      setTimeout(() => setStatusError(null), 3000);
    } finally {
      setStatusUpdating(false);
    }
  }

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    getJob(Number(id))
      .then((data) => {
        if (cancelled) return;
        const normalized = {
          ...data,
          interviews: data.interviews ?? [],
          notes: data.notes ?? [],
          statusHistory: data.statusHistory ?? [],
        };
        setJob(normalized);
        setError(null);
        setLocalNotes(normalized.notes);
        setNotesReady(true);
      })
      .catch((err) => { if (!cancelled) setError(errorMessage(err, 'Failed to load job.')); })
      .finally(() => { if (!cancelled) setLoadedId(id); });
    return () => { cancelled = true; };
  }, [id]);

  if (loading) {
    return (
      <main className="mx-auto max-w-[1180px] px-8 py-7 max-md:px-4">
        <div className="text-[14px] text-muted-foreground">Loading…</div>
      </main>
    );
  }

  if (error || !job) {
    return (
      <main className="mx-auto max-w-[1180px] px-8 py-7 max-md:px-4">
        <div className="text-[14px] text-[#94352a]">{error ?? 'Job not found.'}</div>
      </main>
    );
  }

  const status = job.appliedStatus as Status;
  const isClosed = CLOSED_STATUSES.includes(status);
  // For a closed job, the history shows which steps it reached before it ended.
  const reached = new Set(job.statusHistory.map((c) => c.toStatus));
  const currentIdx = isClosed ? PIPELINE.length : Math.max(PIPELINE.indexOf(status), 0);
  const steps: string[] = [...PIPELINE, isClosed ? status : 'Closed'];
  const dl = job.deadline ? deadlineInfo(job.deadline) : null;
  const avatar = companyAvatar(job.companyId);

  // Determine which interview is "next" — first one that hasn't happened yet
  const firstUpcomingIdx = job.interviews.findIndex(
    (iv) => iv.interviewDate != null && daysFromToday(iv.interviewDate) >= 0,
  );

  async function submitNote() {
    const text = noteText.trim();
    if (!text || savingNote) return;
    setSavingNote(true);
    try {
      const saved = await addNote(Number(id), text);
      setLocalNotes((prev) => [saved, ...prev]);
      setNoteText('');
    } catch (err) {
      showToast('error', errorMessage(err, 'Failed to save note. Please try again.'));
    } finally {
      setSavingNote(false);
    }
  }

  async function removeNote(note: NoteSummary) {
    if (!window.confirm('Delete this note? This cannot be undone.')) return;
    try {
      await deleteNote(Number(id), note.id);
      setLocalNotes((prev) => prev.filter((n) => n.id !== note.id));
    } catch (err) {
      showToast('error', errorMessage(err, 'Failed to delete note. Please try again.'));
    }
  }

  async function generateLetter() {
    if (job?.coverLetter && !window.confirm('Replace the current cover letter with a new draft?')) return;
    setGeneratingLetter(true);
    try {
      const letter = await generateJobCoverLetter(Number(id));
      setJob((prev) => (prev ? { ...prev, coverLetter: letter } : prev));
      showToast('success', 'Cover letter drafted from your profile. Review and personalize it.');
    } catch (err) {
      showToast('error', errorMessage(err, 'Failed to generate the cover letter.'));
    } finally {
      setGeneratingLetter(false);
    }
  }

  async function saveNoteEdit() {
    if (!editingNote || !editingNote.text.trim()) return;
    try {
      const saved = await updateNote(Number(id), editingNote.id, editingNote.text);
      setLocalNotes((prev) => prev.map((n) => (n.id === saved.id ? saved : n)));
      setEditingNote(null);
    } catch (err) {
      showToast('error', errorMessage(err, 'Failed to save the note.'));
    }
  }

  async function handleArchive() {
    if (!job) return;
    const newArchived = !job.archived;
    setArchiving(true);
    try {
      const updated = await archiveJob(Number(id), newArchived);
      setJob((prev) => prev ? { ...prev, archived: updated.archived } : prev);
      showToast('success', newArchived ? 'Application archived.' : 'Application restored to active.');
    } catch {
      showToast('error', 'Failed to update archive status. Please try again.');
    } finally {
      setArchiving(false);
    }
  }

  async function confirmDelete() {
    setShowDeleteConfirm(false);
    setDeleting(true);
    try {
      await deleteJob(Number(id));
      showToast('success', 'Application deleted successfully.');
      setTimeout(() => navigate('/jobs', { replace: true }), 1500);
    } catch {
      setDeleting(false);
      showToast('error', 'Failed to delete. Please try again.');
    }
  }

  const show = (tab: Tab) => activeTab === 'Overview' || activeTab === tab;

  return (
    <>
    <main className="mx-auto max-w-[1180px] px-8 py-7 pb-20 max-md:px-4">

      {job.archived && (
        <div className="mb-5 flex items-center gap-3 rounded-[12px] border border-[#f6c94e] bg-[#fffbeb] px-4 py-3 text-[13.5px] font-medium text-[#854d0e]">
          <div className="grid size-8 shrink-0 place-items-center rounded-[8px] bg-[#fef08a]">
            <svg className="size-4 text-[#854d0e]" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 5h12v1.5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5zM6 8.5v4M10 8.5v4" />
              <path d="M1 5l1.5-2.5h11L15 5" />
            </svg>
          </div>
          <div>
            <span className="font-semibold">Archived</span>
            <span className="mx-1.5 text-[#a16207]/60">·</span>
            This application is hidden from All Jobs and the dashboard.
          </div>
        </div>
      )}

      {savedBanner && (
        <div className="mb-5 flex items-center gap-2.5 rounded-[10px] border border-[#b7dfca] bg-[#edf7f2] px-4 py-2.5 text-[13.5px] font-medium text-[#1e6b46]">
          <svg className="size-4 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="8" cy="8" r="6" />
            <path d="M5.5 8.5l1.8 1.8 3.2-4" />
          </svg>
          Application updated successfully.
        </div>
      )}

      {/* Breadcrumb */}
      <nav className="mb-5.5 flex items-center gap-2 text-[13px] text-muted-foreground max-md:[&>*]:shrink-0">
        <Link to="/jobs" className="text-muted-foreground no-underline transition-colors hover:text-secondary-foreground">
          All Jobs
        </Link>
        <svg className="size-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 4l4 4-4 4" />
        </svg>
        <span className="text-muted-foreground">{job.companyName}</span>
        <svg className="size-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 4l4 4-4 4" />
        </svg>
        <span className="text-secondary-foreground max-md:min-w-0 max-md:shrink! max-md:truncate">{job.jobTitle}</span>
      </nav>

      {/* Header */}
      <section className="mb-7 flex items-start gap-5 max-md:flex-wrap max-md:gap-x-3.5 max-md:gap-y-4">
        <div
          className="grid size-14 shrink-0 place-items-center rounded-[12px] text-[22px] font-semibold tracking-[-0.02em]"
          style={{ background: avatar.bg, color: avatar.color }}
        >
          {companyInitial(job.companyName)}
        </div>

        <div className="flex-1 min-w-0">
          <div className="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground">
            <span className="text-secondary-foreground">{job.companyName}</span>
          </div>
          <h1 className="mb-3 text-[28px] max-md:text-[23px] font-semibold leading-[1.15] tracking-[-0.02em] text-foreground">
            {job.jobTitle}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={status} />
            {job.appliedDate && (
              <span className="inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
                <svg className="size-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="3" width="12" height="11" rx="1.5" />
                  <path d="M2 6.5h12M5.5 2v2M10.5 2v2" />
                </svg>
                Applied {formatShortDate(job.appliedDate)}
              </span>
            )}
            {job.deadline && dl && (
              <>
                <span className="size-[3px] rounded-full bg-[#b3afa3]" />
                <span className="inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
                  <svg className="size-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="8" cy="8" r="6" />
                    <path d="M8 5v3.2L10 10" />
                  </svg>
                  Deadline{' '}
                  <strong className={cn('font-medium', dl.urgent && 'text-[#94352a]', dl.soon && 'text-[#8a4a1c]')}>
                    {dl.label}
                  </strong>
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 max-md:w-full">
          <button
            onClick={() => navigate(`/jobs/${id}/edit`)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[9px] border border-[#ddd7c7] bg-transparent px-3.5 py-2 text-[13.5px] font-medium text-secondary-foreground transition-colors hover:bg-card hover:text-foreground"
          >
            <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 13h2.5L13 5.5 10.5 3 3 10.5z" />
            </svg>
            Edit
          </button>
          <div ref={statusDropdownRef} className="relative">
            <button
              onClick={() => !statusUpdating && setStatusDropdownOpen((o) => !o)}
              disabled={statusUpdating}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 rounded-[9px] border border-[#ddd7c7] bg-transparent px-3.5 py-2 text-[13.5px] font-medium text-secondary-foreground transition-colors hover:bg-card hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60',
                statusError && 'border-red-300 text-[#94352a]',
              )}
            >
              {statusUpdating ? (
                <>
                  <svg className="size-3.5 animate-spin" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M8 2a6 6 0 1 0 6 6" strokeLinecap="round" />
                  </svg>
                  Updating…
                </>
              ) : statusError ? (
                <>
                  <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11v.5" />
                  </svg>
                  {statusError}
                </>
              ) : (
                <>
                  Change status
                  <svg className={cn('size-3 transition-transform', statusDropdownOpen && 'rotate-180')} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 6l4 4 4-4" />
                  </svg>
                </>
              )}
            </button>
            {statusDropdownOpen && (
              <div className="absolute right-0 top-full z-30 mt-1.5 min-w-[168px] overflow-hidden rounded-[11px] border border-border bg-card shadow-[0_4px_16px_-8px_rgba(31,29,26,.18),0_1px_2px_rgba(31,29,26,.06)]">
                <div className="px-2 py-1.5">
                  {STATUSES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => changeStatus(s)}
                      className={cn(
                        'flex w-full cursor-pointer items-center gap-2.5 rounded-[7px] px-2.5 py-[7px] text-[13px] transition-colors hover:bg-background',
                        status === s ? 'font-medium text-foreground' : 'text-secondary-foreground',
                      )}
                    >
                      <span className={cn('size-2 shrink-0 rounded-full', STATUS_SWATCH[s])} />
                      {s}
                      {status === s && (
                        <svg className="ml-auto size-3.5 text-foreground" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3 8l3.5 3.5 6.5-7" />
                        </svg>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <button
            onClick={() => setShowDeleteConfirm(true)}
            disabled={deleting}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[9px] border border-[#f1cfc6] bg-transparent px-3.5 py-2 text-[13.5px] font-medium text-[#94352a] transition-colors hover:bg-[#fbeae6] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {deleting ? (
              <>
                <svg className="size-3.5 animate-spin" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M8 2a6 6 0 1 0 6 6" strokeLinecap="round" />
                </svg>
                Deleting…
              </>
            ) : (
              <>
                <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2.5 4.5h11M6 4.5V3h4v1.5M6.5 11V7M9.5 11V7M3.5 4.5l.75 8.25a.75.75 0 0 0 .75.75h6a.75.75 0 0 0 .75-.75l.75-8.25" />
                </svg>
                Delete
              </>
            )}
          </button>
        </div>
      </section>

      {/* Status stepper */}
      <section className="mb-6 flex items-center gap-2.5 rounded-[14px] border border-border bg-card px-[22px] py-[18px] max-md:px-2 max-md:py-4 shadow-[0_1px_0_rgba(31,29,26,.02),0_1px_2px_rgba(31,29,26,.03)]">
        <span className="mr-2 whitespace-nowrap text-[12px] max-md:hidden font-medium uppercase tracking-[0.06em] text-muted-foreground">
          Pipeline
        </span>
        <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
          {steps.map((s, idx) => {
            const wasReached = (i: number) => i === currentIdx || reached.has(steps[i]);
            const state = isClosed && idx < currentIdx ? (reached.has(s) ? 'done' : 'pending') : stepState(idx, currentIdx);
            const prevState = idx > 0 ? stepState(idx - 1, currentIdx) : null;
            const connectorDark = isClosed
              ? idx > 0 && wasReached(idx) && wasReached(idx - 1)
              : prevState === 'done' || prevState === 'current';
            return (
              <div key={s} className="relative flex flex-col items-center gap-2 px-1.5">
                {idx > 0 && (
                  <div
                    className={cn('absolute top-[7px] h-px', connectorDark ? 'bg-foreground' : 'bg-[#ddd7c7]')}
                    style={{ left: '-50%', right: '50%' }}
                  />
                )}
                <div className={cn(
                  'relative z-10 size-3.5 rounded-full',
                  state === 'done'    && 'border border-foreground bg-foreground',
                  state === 'current' && 'border border-foreground bg-card shadow-[0_0_0_4px_rgba(31,29,26,.08)]',
                  state === 'pending' && 'border border-[#ddd7c7] bg-background',
                )}>
                  {state === 'current' && (
                    <div className="absolute inset-[3px] rounded-full bg-foreground" />
                  )}
                </div>
                <span className={cn(
                  'text-[12.5px] font-medium max-sm:text-[11.5px]',
                  (state === 'done' || state === 'current') ? 'text-foreground' : 'text-muted-foreground',
                )}>
                  {s}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Tabs */}
      <div className="mb-5.5 flex gap-0.5 border-b border-border px-0.5 max-md:overflow-x-auto max-md:[scrollbar-width:none]">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={cn(
              '-mb-px max-md:mb-0 shrink-0 cursor-pointer border-b-2 border-transparent bg-transparent px-3.5 py-2.5 text-[13.5px] font-medium transition-colors',
              activeTab === tab
                ? 'border-foreground text-foreground'
                : 'text-muted-foreground hover:text-secondary-foreground',
            )}
          >
            {tab}
            {tab === 'Interviews' && (
              <span className="ml-1 font-mono text-[11px] text-muted-foreground">{job.interviews.length}</span>
            )}
            {tab === 'Notes' && notesReady && (
              <span className="ml-1 font-mono text-[11px] text-muted-foreground">{localNotes.length}</span>
            )}
          </button>
        ))}
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-[1fr_340px] items-start gap-6 max-lg:grid-cols-[minmax(0,1fr)]">

        {/* Main column */}
        <div className="flex flex-col gap-5">

          {/* Job description */}
          {show('Description') && (
            <Card>
              <CardHead title="Job description" action={<CardLink onClick={() => navigate(`/jobs/${id}/edit`)}>Edit</CardLink>} />
              <div className="px-[22px] pb-[22px] pt-1">
                {job.jobDescription ? (
                  <div className="whitespace-pre-wrap text-[14px] leading-[1.65] text-secondary-foreground">
                    {job.jobDescription}
                  </div>
                ) : (
                  <div className="text-[13.5px] text-muted-foreground italic">No description added yet.</div>
                )}
              </div>
            </Card>
          )}

          {/* Profile match and tailored resume */}
          {(activeTab === 'Overview' || activeTab === 'Resume') && (
            <FitCard
              jobId={job.id}
              analysis={job.fitAnalysis}
              hasDescription={!!job.jobDescription}
              onAnalyzed={(fitAnalysis) => setJob((prev) => (prev ? { ...prev, fitAnalysis, fitScore: fitAnalysis.score } : prev))}
              onError={(message) => showToast('error', message)}
            />
          )}
          {activeTab === 'Resume' && (
            <TailoredResumeCard
              jobId={job.id}
              resume={job.tailoredResume}
              hasDescription={!!job.jobDescription}
              onChange={(tailoredResume) => setJob((prev) => (prev ? { ...prev, tailoredResume } : prev))}
              notify={showToast}
            />
          )}

          {/* Cover letter */}
          {show('Cover letter') && (
            <Card>
              <CardHead
                title="Cover letter"
                action={
                  <>
                    <CardLink onClick={() => navigate(`/jobs/${id}/edit`)}>Edit</CardLink>
                    <AiButton onClick={generateLetter} busy={generatingLetter} busyLabel="Writing…">
                      {job.coverLetter ? 'Regenerate' : 'Draft with AI'}
                    </AiButton>
                  </>
                }
              />
              <div className="px-[22px] pb-[22px] pt-1">
                {job.coverLetter ? (
                  <div className="whitespace-pre-wrap text-[14px] leading-[1.65] text-secondary-foreground">
                    {job.coverLetter}
                  </div>
                ) : (
                  <div className="text-[13.5px] text-muted-foreground italic">No cover letter added yet.</div>
                )}
              </div>
            </Card>
          )}

          {/* Interviews */}
          {show('Interviews') && (
            <Card>
              <CardHead title="Interviews" count={job.interviews.length} action={<CardLink onClick={() => navigate(`/interviews/new?jobId=${id}`)}>+ Add round</CardLink>} />
              <div className="px-[22px] pb-[22px] pt-0">
                {job.interviews.length === 0 ? (
                  <div className="py-4 text-[13.5px] text-muted-foreground italic">No interviews scheduled yet.</div>
                ) : (
                  job.interviews.map((iv, i) => {
                    const isNextUpcoming = i === firstUpcomingIdx;
                    const state = interviewState(iv.interviewDate, isNextUpcoming);
                    return (
                      <div
                        key={iv.id}
                        className={cn(
                          'grid grid-cols-[28px_1fr_auto] items-start gap-3.5 py-3.5',
                          i < job.interviews.length - 1 && 'border-b border-border',
                        )}
                      >
                        <div className={cn(
                          'grid size-7 place-items-center rounded-[8px] border font-mono text-[11px] font-medium',
                          state === 'done'     && 'border-foreground bg-foreground text-background',
                          state === 'next'     && 'border-[1.5px] border-foreground bg-card text-foreground',
                          state === 'upcoming' && 'border-border bg-secondary text-secondary-foreground',
                        )}>
                          {String(i + 1).padStart(2, '0')}
                        </div>
                        <div>
                          <div className="mb-[3px] flex items-center gap-2 text-[14px] font-medium text-foreground">
                            {iv.roundName}
                            {state === 'next' && (
                              <span className="rounded-full border border-[#f3e4c2] bg-[#fdf5e9] px-2 py-[2px] text-[11px] font-medium text-[#6e4a13]">
                                Next up
                              </span>
                            )}
                          </div>
                          {iv.notes && (
                            <div className="text-[13px] leading-[1.55] text-muted-foreground">{iv.notes}</div>
                          )}
                        </div>
                        <div className="shrink-0 text-right">
                          {iv.interviewDate && (
                            <div className="font-mono text-[12.5px] tracking-[-0.01em] text-secondary-foreground">
                              {formatShortDate(iv.interviewDate)}
                            </div>
                          )}
                          <div className="mt-0.5 text-[11.5px] text-muted-foreground">
                            {state === 'done' ? 'Done' : state === 'next' ? 'Upcoming' : 'Scheduled'}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}

                <button
                  type="button"
                  onClick={() => navigate(`/interviews/new?jobId=${id}`)}
                  className="mt-3.5 flex w-full cursor-pointer items-center gap-2 rounded-[9px] border border-dashed border-[#ddd7c7] px-3 py-2 text-[13px] text-muted-foreground transition-colors hover:border-indigo hover:bg-secondary hover:text-indigo"
                >
                  <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                    <path d="M8 3v10M3 8h10" />
                  </svg>
                  Add another round
                </button>
              </div>
            </Card>
          )}

          {/* Notes */}
          {show('Notes') && (
            <Card>
              <CardHead title="Notes" count={localNotes.length} />
              <div className="px-[22px] pb-[22px] pt-0">
                {localNotes.map((note, i) => {
                  const { dateStr, ago } = fmtNoteTime(note.createdAt);
                  return (
                    <div
                      key={note.id}
                      className={cn(
                        'grid grid-cols-[32px_1fr] gap-3.5 py-3.5',
                        i < localNotes.length - 1 && 'border-b border-border',
                      )}
                    >
                      <div className="ml-3 mt-2 size-2 rounded-full bg-[#b3afa3]" />
                      <div className="group">
                        <div className="mb-1 flex items-center gap-2 text-[12px] text-muted-foreground">
                          <span>{dateStr}</span>
                          <span className="text-[#b3afa3]">·</span>
                          <span>{ago}</span>
                          {note.updatedAt && <span className="text-[#b3afa3]">· edited</span>}
                          <span className="ml-auto flex gap-0.5 opacity-0 transition-opacity pointer-coarse:opacity-100 focus-within:opacity-100 group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => setEditingNote({ id: note.id, text: note.note })}
                              aria-label="Edit note"
                              className="cursor-pointer rounded-md px-1.5 py-0.5 text-[11.5px] text-muted-foreground hover:bg-secondary hover:text-foreground"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => removeNote(note)}
                              aria-label="Delete note"
                              className="cursor-pointer rounded-md px-1.5 py-0.5 text-[11.5px] text-muted-foreground hover:bg-secondary hover:text-[#94352a]"
                            >
                              Delete
                            </button>
                          </span>
                        </div>
                        {editingNote?.id === note.id ? (
                          <div>
                            <textarea
                              value={editingNote.text}
                              onChange={(e) => setEditingNote({ id: note.id, text: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) saveNoteEdit();
                                if (e.key === 'Escape') setEditingNote(null);
                              }}
                              rows={3}
                              maxLength={5000}
                              autoFocus
                              aria-label="Edit note"
                              className={boxTextareaCls}
                            />
                            <div className="mt-2 flex justify-end gap-2">
                              <button type="button" onClick={() => setEditingNote(null)} className="cursor-pointer rounded-[8px] px-3 py-1.5 text-[12.5px] text-muted-foreground hover:bg-secondary">Cancel</button>
                              <button type="button" onClick={saveNoteEdit} className="cursor-pointer rounded-[8px] bg-foreground px-3 py-1.5 text-[12.5px] font-medium text-background">Save</button>
                            </div>
                          </div>
                        ) : (
                          <div className="whitespace-pre-wrap text-[13.5px] leading-[1.55] text-secondary-foreground">{note.note}</div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Compose */}
                <div className="mt-1.5 flex items-start gap-3 border-t border-border pt-3.5">
                  <div className="ml-3 mt-2 size-2 shrink-0 rounded-full bg-indigo" />
                  <div className="flex-1">
                    <textarea
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Add a note about this application…"
                      rows={3}
                      className="w-full resize-none rounded-[10px] border border-border bg-secondary px-3.5 py-2.5 text-[13.5px] leading-[1.55] text-foreground outline-none transition-colors placeholder:text-muted-foreground/50 focus:border-indigo focus:bg-card focus:ring-[3px] focus:ring-indigo/8"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submitNote();
                      }}
                    />
                    {noteText.trim() && (
                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={submitNote}
                          disabled={savingNote}
                          className="inline-flex cursor-pointer disabled:cursor-default disabled:opacity-60 items-center gap-1.5 rounded-[8px] bg-foreground px-3 py-1.5 text-[12.5px] font-medium text-background transition-colors hover:bg-[#2d2a26]"
                        >
                          {savingNote ? 'Saving…' : 'Add note'}
                          <span className="font-mono text-[10px] opacity-60">⌘↵</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          )}

        </div>

        {/* Sidebar */}
        <aside className="flex flex-col gap-5">

          {/* Application details */}
          <Card>
            <CardHead title="Application" />
            <div className="pb-3">

              <DetailRow
                icon={
                  <svg className="size-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="8" cy="8" r="6" />
                    <path d="M5.5 8.5l1.8 1.8 3.2-4" />
                  </svg>
                }
                label="Status"
              >
                <StatusBadge status={status} />
              </DetailRow>

              {job.appliedDate && (
                <DetailRow
                  icon={
                    <svg className="size-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="2" y="3" width="12" height="11" rx="1.5" />
                      <path d="M2 6.5h12M5.5 2v2M10.5 2v2" />
                    </svg>
                  }
                  label="Applied"
                >
                  <span className="font-mono text-[12.5px] tracking-[-0.01em] text-foreground">
                    {formatLongDate(job.appliedDate)}
                  </span>
                </DetailRow>
              )}

              {job.deadline && dl && (
                <DetailRow
                  icon={
                    <svg className="size-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="8" cy="8" r="6" />
                      <path d="M8 5v3.2L10 10" />
                    </svg>
                  }
                  label="Deadline"
                >
                  <div className="flex flex-col items-start gap-[3px]">
                    <DeadlineBadge iso={job.deadline} />
                    <span className="text-[11.5px] text-muted-foreground">{formatLongDate(job.deadline)}</span>
                  </div>
                </DetailRow>
              )}

              {job.jobUrl && (
                <DetailRow
                  icon={
                    <svg className="size-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M7 9l2-2a2.5 2.5 0 0 1 3.5 3.5l-2 2a2.5 2.5 0 0 1-3.5 0" />
                      <path d="M9 7l-2 2a2.5 2.5 0 0 1-3.5-3.5l2-2a2.5 2.5 0 0 1 3.5 0" />
                    </svg>
                  }
                  label="Job URL"
                >
                  <a
                    href={job.jobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-full items-center gap-1 truncate text-[13px] text-indigo no-underline hover:underline"
                  >
                    <span className="truncate">{job.jobUrl.replace('https://', '').replace(/\/.*/, '/…')}</span>
                    <svg className="size-3 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M6 3h7v7M13 3L6 10M9 13H3V7" />
                    </svg>
                  </a>
                </DetailRow>
              )}

              {job.jobSource && (
                <DetailRow
                  icon={
                    <svg className="size-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M2 5h12M2 8h12M2 11h8" />
                    </svg>
                  }
                  label="Source"
                >
                  <span className="text-[13px] text-foreground">{job.jobSource}</span>
                </DetailRow>
              )}

              {job.salaryRange && (
                <DetailRow
                  icon={
                    <svg className="size-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M8 2v12M5 5h4.5a1.5 1.5 0 0 1 0 3H6.5a1.5 1.5 0 0 0 0 3H11" />
                    </svg>
                  }
                  label="Salary"
                >
                  <span className="font-mono text-[12.5px] tracking-[-0.01em] text-foreground">{job.salaryRange}</span>
                </DetailRow>
              )}

            </div>
          </Card>

          {/* Follow-up */}
          {!CLOSED_STATUSES.includes(status) && (
            <FollowUpCard
              jobId={job.id}
              date={job.followUpDate}
              onChange={(followUpDate) => setJob((prev) => (prev ? { ...prev, followUpDate } : prev))}
              onError={(message) => showToast('error', message)}
            />
          )}

          {/* Status history */}
          {job.statusHistory.length > 0 && <ActivityTimeline history={job.statusHistory} />}

          {/* Company card */}
          <Card>
            <div className="flex items-center gap-3 px-[22px] pb-3 pt-[18px]">
              <div
                className="grid size-9 shrink-0 place-items-center rounded-[9px] text-[14px] font-semibold"
                style={{ background: avatar.bg, color: avatar.color }}
              >
                {companyInitial(job.companyName)}
              </div>
              <div>
                <div className="text-[14px] font-semibold text-foreground">{job.companyName}</div>
              </div>
            </div>
            {job.companyAbout && (
              <div className="px-[22px] pb-[18px] text-[13px] leading-[1.6] text-secondary-foreground">
                {job.companyAbout}
              </div>
            )}
            <div className="px-[22px] pb-4">
              <Link
                to={`/jobs?companyId=${job.companyId}&companyName=${encodeURIComponent(job.companyName)}`}
                className="inline-flex cursor-pointer items-center gap-1 rounded-[6px] px-0 py-1 text-[12.5px] text-muted-foreground no-underline transition-colors hover:text-secondary-foreground"
              >
                View all jobs at {job.companyName} →
              </Link>
            </div>
          </Card>

          {/* Archive */}
          <Card>
            <div className="flex items-center justify-between gap-3 px-[22px] py-4">
              <div>
                <div className="text-[13px] font-medium text-foreground">
                  {job.archived ? 'Archived application' : 'Archive this application'}
                </div>
                <div className="mt-0.5 text-[12px] text-muted-foreground">
                  {job.archived
                    ? 'Restore to make it visible in main views again.'
                    : 'Hide from main views without deleting.'}
                </div>
              </div>
              <button
                type="button"
                onClick={handleArchive}
                disabled={archiving}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-[9px] border px-2.5 py-1.5 text-[12.5px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                  job.archived
                    ? 'border-[#b7e4c7] bg-[#eefbf3] text-[#1a6637] hover:bg-[#d8f5e7]'
                    : 'border-[#ddd7c7] bg-transparent text-secondary-foreground hover:bg-card hover:text-foreground',
                )}
              >
                {archiving ? (
                  <svg className="size-3.5 animate-spin" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M8 2a6 6 0 1 0 6 6" strokeLinecap="round" />
                  </svg>
                ) : job.archived ? (
                  <>
                    <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M8 12V4M5 7l3-3 3 3" />
                    </svg>
                    Restore
                  </>
                ) : (
                  <>
                    <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M2 5h12v1.5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5zM6 8.5v4M10 8.5v4" />
                      <path d="M1 5l1.5-2.5h11L15 5" />
                    </svg>
                    Archive
                  </>
                )}
              </button>
            </div>
          </Card>

        </aside>
      </div>
    </main>

      {/* Delete confirmation modal */}
      {showDeleteConfirm && job && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
          <div className="mx-4 w-full max-w-[420px] overflow-hidden rounded-[16px] border border-border bg-card shadow-[0_20px_60px_-12px_rgba(0,0,0,.25)]">
            <div className="px-6 pb-2 pt-6">
              <div className="mb-4 grid size-11 place-items-center rounded-[12px] bg-[#fbeae6]">
                <svg className="size-5 text-[#94352a]" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2.5 4.5h11M6 4.5V3h4v1.5M6.5 11V7M9.5 11V7M3.5 4.5l.75 8.25a.75.75 0 0 0 .75.75h6a.75.75 0 0 0 .75-.75l.75-8.25" />
                </svg>
              </div>
              <h2 className="mb-1.5 text-[17px] font-semibold tracking-[-0.01em] text-foreground">
                Delete this application?
              </h2>
              <p className="text-[13.5px] leading-[1.6] text-muted-foreground">
                <strong className="font-medium text-secondary-foreground">{job.jobTitle}</strong> at{' '}
                <strong className="font-medium text-secondary-foreground">{job.companyName}</strong> will be permanently removed,
                including all interviews and notes. This cannot be undone.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 px-6 py-4">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="inline-flex cursor-pointer items-center rounded-[9px] border border-[#ddd7c7] bg-transparent px-4 py-2 text-[13.5px] font-medium text-secondary-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[9px] bg-[#94352a] px-4 py-2 text-[13.5px] font-medium text-white transition-colors hover:bg-[#7a2a21]"
              >
                <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2.5 4.5h11M6 4.5V3h4v1.5M6.5 11V7M9.5 11V7M3.5 4.5l.75 8.25a.75.75 0 0 0 .75.75h6a.75.75 0 0 0 .75-.75l.75-8.25" />
                </svg>
                Yes, delete application
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastStack toasts={toasts} />
    </>
  );
}
