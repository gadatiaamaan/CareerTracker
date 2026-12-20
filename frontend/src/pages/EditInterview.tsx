import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { getJobs, type Job } from '@/api/jobs';
import { getInterview, updateInterview, deleteInterview } from '@/api/interviews';
import { errorMessage } from '@/api/client';
import { Field, FieldCard, OptLabel, ReqStar, Section } from '@/components/form';
import { fieldInputCls, textareaCls } from '@/lib/formStyles';

const QUICK_ROUNDS = ['Phone Screen', 'Technical', 'System Design', 'Hiring Manager', 'Portfolio', 'Onsite / Final'];

interface FormState {
  roundName: string;
  interviewDate: string;
  notes: string;
  jobId: number | null;
  jobSearch: string;
}

function jobLabel(job: Job) {
  return `${job.jobTitle} — ${job.companyName}`;
}

export default function EditInterview() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [form, setForm] = useState<FormState>({
    roundName: '',
    interviewDate: '',
    notes: '',
    jobId: null,
    jobSearch: '',
  });
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobDropdownOpen, setJobDropdownOpen] = useState(false);
  const [jobDropdownPos, setJobDropdownPos] = useState({ top: 0, left: 0, width: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ roundName?: string; jobId?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const inputWrapperRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    Promise.all([
      getInterview(Number(id)),
      getJobs({ size: 200 }),
    ]).then(([interview, page]) => {
      setJobs(page.content);
      const matchedJob = page.content.find((j) => j.id === interview.jobId);
      setForm({
        roundName: interview.roundName,
        interviewDate: interview.interviewDate ?? '',
        notes: interview.notes ?? '',
        jobId: interview.jobId,
        jobSearch: matchedJob ? jobLabel(matchedJob) : `Job #${interview.jobId}`,
      });
    }).catch((e) => setLoadError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        inputWrapperRef.current && !inputWrapperRef.current.contains(target) &&
        dropdownRef.current && !dropdownRef.current.contains(target)
      ) {
        setJobDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function openDropdown() {
    if (inputWrapperRef.current) {
      const rect = inputWrapperRef.current.getBoundingClientRect();
      setJobDropdownPos({ top: rect.bottom + 4, left: rect.left, width: rect.width });
    }
    setJobDropdownOpen(true);
  }

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    if (key in errors) setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function selectJob(job: Job) {
    setForm((f) => ({ ...f, jobId: job.id, jobSearch: jobLabel(job) }));
    setErrors((e) => ({ ...e, jobId: undefined }));
    setJobDropdownOpen(false);
  }

  const filteredJobs = form.jobSearch && !form.jobId
    ? jobs.filter((j) => jobLabel(j).toLowerCase().includes(form.jobSearch.toLowerCase()))
    : jobs;

  function validate() {
    const e: typeof errors = {};
    if (!form.roundName.trim()) e.roundName = 'Round name is required';
    if (!form.jobId) e.jobId = 'Job is required';
    return e;
  }

  async function handleSubmit() {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setSubmitting(true);
    setSubmitError(null);
    try {
      await updateInterview(Number(id), {
        roundName: form.roundName.trim(),
        interviewDate: form.interviewDate || null,
        notes: form.notes || null,
        jobId: form.jobId!,
      });
      navigate('/interviews');
    } catch (err) {
      setSubmitError(errorMessage(err, 'Failed to save changes. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteInterview(Number(id));
      navigate('/interviews');
    } catch {
      setSubmitError('Failed to delete interview. Please try again.');
      setShowDeleteConfirm(false);
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-[880px] px-8 py-7 max-md:px-4">
        <div className="h-8 w-48 animate-pulse rounded bg-card" />
        <div className="mt-6 space-y-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-14 animate-pulse rounded-[14px] bg-card border border-border" />)}
        </div>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="mx-auto max-w-[880px] px-8 py-7 max-md:px-4">
        <p className="text-[14px] text-red-500">Failed to load interview: {loadError}</p>
        <Link to="/interviews" className="mt-4 text-[13px] text-indigo underline">← Back to interviews</Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[880px] px-8 py-7 pb-24 max-md:px-4">

      {/* Breadcrumb */}
      <nav className="mb-[22px] flex items-center gap-2 text-[13px] text-muted-foreground">
        <Link to="/interviews" className="text-muted-foreground no-underline transition-colors hover:text-secondary-foreground">
          Interviews
        </Link>
        <svg className="size-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 4l4 4-4 4" />
        </svg>
        <span className="text-secondary-foreground">Edit interview</span>
      </nav>

      {/* Page header */}
      <section className="mb-7 flex items-start justify-between gap-4">
        <div>
          <h1 className="mb-1 text-[30px] font-semibold leading-none tracking-[-0.02em] text-foreground">
            Edit interview
          </h1>
          <p className="text-[14px] text-muted-foreground">Update the details for this round.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowDeleteConfirm(true)}
          className="mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-[9px] border border-[#f3d0cc] bg-[#fef2f2] px-3 py-2 text-[13px] font-medium text-[#b04a3f] transition-colors hover:bg-[#fde8e6]"
        >
          <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 5h10M6 5V3.5a.5.5 0 0 1 .5-.5h3a.5.5 0 0 1 .5.5V5M6 8v4M10 8v4M4.5 5l.5 8h6l.5-8" />
          </svg>
          Delete
        </button>
      </section>

      {/* Delete confirmation */}
      {showDeleteConfirm && (
        <div className="mb-6 flex items-center justify-between gap-4 rounded-[12px] border border-[#f3d0cc] bg-[#fef2f2] px-5 py-4">
          <p className="text-[13.5px] text-[#7c2d2d]">
            Delete this interview? This cannot be undone.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(false)}
              className="cursor-pointer rounded-[8px] border border-[#f3d0cc] bg-transparent px-3 py-1.5 text-[13px] font-medium text-[#7c2d2d] transition-colors hover:bg-[#fde8e6]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="cursor-pointer rounded-[8px] bg-[#b04a3f] px-3 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-[#8f3a31] disabled:opacity-60"
            >
              {deleting ? 'Deleting…' : 'Yes, delete'}
            </button>
          </div>
        </div>
      )}

      {/* ── JOB ── */}
      <Section title="Application" aside={<>Required fields marked <span className="text-indigo">*</span></>}>
        <FieldCard>
          <Field label={<>Job <ReqStar /></>} error={errors.jobId}>
            <div ref={inputWrapperRef}>
              <div className={cn(
                'flex cursor-text items-center gap-2.5 rounded-[8px] border border-transparent px-3 py-1 transition-colors',
                'hover:bg-[#fbfaf6] focus-within:border-indigo focus-within:bg-white focus-within:ring-[3px] focus-within:ring-indigo/10',
                errors.jobId && 'border-red-400 ring-[3px] ring-red-400/10',
              )}>
                <input
                  type="text"
                  value={form.jobSearch}
                  onChange={(e) => {
                    set('jobSearch', e.target.value);
                    setForm((f) => ({ ...f, jobId: null }));
                    openDropdown();
                  }}
                  onFocus={openDropdown}
                  placeholder="Search by job title or company…"
                  className="flex-1 border-none bg-transparent py-1.5 text-[14px] text-foreground outline-none placeholder:text-muted-foreground/50"
                />
                <svg className="size-3.5 shrink-0 text-muted-foreground/60" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 6l4 4 4-4" />
                </svg>
              </div>
            </div>
            {jobDropdownOpen && createPortal(
              <div
                ref={dropdownRef}
                style={{ position: 'fixed', top: jobDropdownPos.top, left: jobDropdownPos.left, width: jobDropdownPos.width, zIndex: 50 }}
                className="overflow-hidden rounded-[10px] border border-border bg-card shadow-[0_4px_16px_-8px_rgba(31,29,26,.18)]"
              >
                {filteredJobs.length === 0 ? (
                  <div className="px-4 py-3 text-[13px] text-muted-foreground">No jobs found.</div>
                ) : (
                  <ul className="max-h-52 overflow-y-auto py-1">
                    {filteredJobs.map((j) => (
                      <li key={j.id}>
                        <button
                          type="button"
                          onMouseDown={() => selectJob(j)}
                          className={cn(
                            'flex w-full cursor-pointer flex-col px-4 py-2.5 text-left transition-colors hover:bg-background',
                            form.jobId === j.id && 'text-indigo',
                          )}
                        >
                          <span className="text-[13.5px] font-medium text-foreground">{j.jobTitle}</span>
                          <span className="text-[12px] text-muted-foreground">{j.companyName}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>,
              document.body,
            )}
          </Field>
        </FieldCard>
      </Section>

      {/* ── ROUND ── */}
      <Section title="Round">
        <FieldCard>
          <Field label={<>Round name <ReqStar /></>} alignTop error={errors.roundName}>
            <div>
              <div className="mb-2.5 flex flex-wrap gap-1.5">
                {QUICK_ROUNDS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => set('roundName', r)}
                    className={cn(
                      'inline-flex cursor-pointer items-center rounded-full border px-3 py-[5px] text-[12.5px] font-medium transition-colors',
                      form.roundName === r
                        ? 'border-foreground bg-foreground text-background'
                        : 'border-[#ddd7c7] bg-card text-secondary-foreground hover:bg-[#fbfaf6]',
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={form.roundName}
                onChange={(e) => set('roundName', e.target.value)}
                placeholder="Or type a custom round name…"
                maxLength={100}
                className={fieldInputCls(!!errors.roundName)}
              />
            </div>
          </Field>
        </FieldCard>
      </Section>

      {/* ── WHEN ── */}
      <Section title="When">
        <FieldCard>
          <Field label={<>Date <OptLabel /></>}>
            <div className="relative max-w-[200px]">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/60">
                <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="3" width="12" height="11" rx="1.5" />
                  <path d="M2 6.5h12M5.5 2v2M10.5 2v2" />
                </svg>
              </span>
              <input
                type="date"
                value={form.interviewDate}
                onChange={(e) => set('interviewDate', e.target.value)}
                className={cn(fieldInputCls(), 'pl-9 font-mono text-[13px]')}
              />
            </div>
          </Field>
        </FieldCard>
      </Section>

      {/* ── NOTES ── */}
      <Section title="Notes">
        <FieldCard>
          <Field label={<>Notes <OptLabel /></>} alignTop>
            <div>
              <textarea
                value={form.notes}
                onChange={(e) => set('notes', e.target.value)}
                placeholder="Topics to prepare, questions to ask, links to study materials…"
                rows={5}
                className={cn(textareaCls, 'min-h-[110px]')}
              />
              <div className="mt-1.5 text-right font-mono text-[12px] text-muted-foreground/60">
                {form.notes.length} / 5000
              </div>
            </div>
          </Field>
        </FieldCard>
      </Section>

      {/* Sticky footer */}
      <div className="sticky bottom-4 max-md:bottom-2 mt-8 flex items-center justify-between gap-3 rounded-[12px] border border-[#ddd7c7] bg-card px-[18px] py-3 shadow-[0_4px_16px_-8px_rgba(31,29,26,.16),0_1px_2px_rgba(31,29,26,.04)]">
        <div className={cn('text-[12.5px]', !submitError && 'max-md:hidden')}>
          {submitError ? (
            <span className="text-red-500">{submitError}</span>
          ) : (
            <span className="text-muted-foreground">Update the details above</span>
          )}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/interviews')}
            disabled={submitting}
            className="cursor-pointer rounded-[9px] border border-transparent px-2.5 py-2 text-[13.5px] text-muted-foreground transition-colors hover:bg-background hover:text-secondary-foreground disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="inline-flex cursor-pointer items-center gap-2 rounded-[9px] bg-foreground px-3.5 py-2 text-[13.5px] font-medium text-background transition-colors hover:bg-[#2d2a26] disabled:opacity-60"
          >
            {submitting ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>

    </main>
  );
}
