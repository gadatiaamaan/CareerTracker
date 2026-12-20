import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { daysFromToday, relativeDayLabel, todayIso } from '@/lib/dates';
import { getCompanies, type Company } from '@/api/companies';
import { autofillFromText, autofillFromUrl, getJob, updateJob } from '@/api/jobs';
import { AutofillPanel } from '@/components/AutofillPanel';
import { SAMPLE_FILES } from '@/api/samples';
import { MarkdownToolbar } from '@/components/MarkdownToolbar';
import { DuplicateUrlWarning } from '@/components/DuplicateUrlWarning';
import { errorMessage } from '@/api/client';
import { Field, FieldCard, OptLabel, ReqStar, Section } from '@/components/form';
import { fieldInputCls, textareaCls } from '@/lib/formStyles';
import { companyAvatar, companyInitial, EMPTY_AVATAR } from '@/lib/avatar';
import { STATUSES, STATUS_SWATCH, type Status } from '@/lib/status';
import { DeadlineHint } from '@/components/DeadlineHint';
import { splitSalaryRange } from '@/lib/salary';
import { sourceOptions } from '@/lib/sources';






interface FormState {
  jobTitle: string;
  companyId: number | null;
  companySearch: string;
  jobUrl: string;
  status: Status;
  appliedDate: string;
  deadline: string;
  source: string;
  salaryMin: string;
  salaryMax: string;
  description: string;
  coverLetter: string;
}

export default function EditJob() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [loadingJob, setLoadingJob] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>({
    jobTitle: '',
    companyId: null,
    companySearch: '',
    jobUrl: '',
    status: 'Applied',
    appliedDate: '',
    deadline: '',
    source: '',
    salaryMin: '',
    salaryMax: '',
    description: '',
    coverLetter: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyDropdownOpen, setCompanyDropdownOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const companyRef = useRef<HTMLDivElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!id) return;
    Promise.all([getJob(Number(id)), getCompanies()])
      .then(([job, comps]) => {
        setCompanies(comps);
        const parts = splitSalaryRange(job.salaryRange);
        setForm({
          jobTitle: job.jobTitle,
          companyId: job.companyId,
          companySearch: job.companyName,
          jobUrl: job.jobUrl ?? '',
          status: job.appliedStatus as Status,
          appliedDate: job.appliedDate ?? '',
          deadline: job.deadline ?? '',
          source: job.jobSource ?? '',
          salaryMin: parts[0] ?? '',
          salaryMax: parts[1] ?? '',
          description: job.jobDescription ?? '',
          coverLetter: job.coverLetter ?? '',
        });
      })
      .catch(() => setLoadError('Failed to load job.'))
      .finally(() => setLoadingJob(false));
  }, [id]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (companyRef.current && !companyRef.current.contains(e.target as Node)) {
        setCompanyDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  }

  const filteredCompanies = form.companySearch
    ? companies.filter((c) => c.companyName.toLowerCase().includes(form.companySearch.toLowerCase()))
    : companies;

  function selectCompany(company: Company) {
    setForm((f) => ({ ...f, companyId: company.id, companySearch: company.companyName }));
    setErrors((e) => ({ ...e, companyId: undefined }));
    setCompanyDropdownOpen(false);
  }

  /**
   * Fills only the fields that are still empty, so nothing already saved is overwritten.
   * Returns a summary of what changed.
   */
  async function autofill(kind: 'url' | 'text', input: string): Promise<string> {
    const r = kind === 'url' ? await autofillFromUrl(input) : await autofillFromText(input);
    const updates: Partial<FormState> = {};
    const filled: string[] = [];
    const fill = <K extends keyof FormState>(key: K, label: string, value: FormState[K] | null | undefined) => {
      if (value && !String(form[key]).trim()) { updates[key] = value; filled.push(label); }
    };
    fill('jobTitle', 'job title', r.jobTitle);
    if (kind === 'url') fill('jobUrl', 'job URL', input);
    fill('description', 'description', r.jobDescription);
    fill('source', 'source', r.jobSource);
    if (!form.salaryMin.trim() && !form.salaryMax.trim() && r.salaryRange) {
      const [min, max] = splitSalaryRange(r.salaryRange);
      updates.salaryMin = min;
      updates.salaryMax = max;
      filled.push('salary');
    }
    setForm((f) => ({ ...f, ...updates }));
    return filled.length
      ? `Filled the empty ${filled.join(', ')}. Fields you'd already filled in were kept.`
      : 'Nothing to fill: every field the posting covers already has a value.';
  }

  function validate() {
    const e: Partial<Record<keyof FormState, string>> = {};
    if (!form.jobTitle.trim()) e.jobTitle = 'Job title is required';
    if (!form.companyId)       e.companyId = 'Company is required';
    return e;
  }

  async function handleSubmit() {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }

    const salaryRange = [form.salaryMin, form.salaryMax].filter(Boolean).join(' - ') || undefined;

    setSubmitting(true);
    setSubmitError(null);
    try {
      await updateJob(Number(id), {
        jobTitle: form.jobTitle.trim(),
        companyId: form.companyId!,
        appliedStatus: form.status,
        jobDescription: form.description || undefined,
        coverLetter: form.coverLetter || undefined,
        appliedDate: form.appliedDate || undefined,
        deadline: form.deadline || undefined,
        jobUrl: form.jobUrl || undefined,
        jobSource: form.source || undefined,
        salaryRange,
      });
      navigate(`/jobs/${id}`, { state: { saved: true } });
    } catch (err) {
      setSubmitError(errorMessage(err, 'Failed to save changes. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  const selectedAvatar = form.companyId ? companyAvatar(form.companyId) : EMPTY_AVATAR;

  if (loadingJob) {
    return (
      <main className="mx-auto max-w-[880px] px-8 py-7 max-md:px-4">
        <div className="text-[14px] text-muted-foreground">Loading…</div>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="mx-auto max-w-[880px] px-8 py-7 max-md:px-4">
        <div className="text-[14px] text-[#94352a]">{loadError}</div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[880px] px-8 py-7 pb-24 max-md:px-4">

      {/* Breadcrumb */}
      <nav className="mb-[22px] flex items-center gap-2 text-[13px] text-muted-foreground">
        <Link to="/jobs" className="text-muted-foreground no-underline transition-colors hover:text-secondary-foreground">
          All Jobs
        </Link>
        <svg className="size-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 4l4 4-4 4" />
        </svg>
        <Link to={`/jobs/${id}`} className="text-muted-foreground no-underline transition-colors hover:text-secondary-foreground">
          {form.jobTitle || 'Job'}
        </Link>
        <svg className="size-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 4l4 4-4 4" />
        </svg>
        <span className="text-secondary-foreground">Edit</span>
      </nav>

      {/* Page header */}
      <section className="mb-7">
        <h1 className="mb-1 text-[30px] font-semibold leading-none tracking-[-0.02em] text-foreground">
          Edit application
        </h1>
        <p className="text-[14px] text-muted-foreground">Update the details for this job application.</p>
      </section>

      {/* Autofill (empty fields only) */}
      <AutofillPanel
        className="mb-8"
        title="Fill in missing details from the posting"
        description="Only empty fields are filled; nothing you've saved is overwritten."
        url={{ placeholder: 'https://…', onSubmit: (u) => autofill('url', u) }}
        text={{
          placeholder: 'Paste the job posting text…',
          ariaLabel: 'Job posting text',
          buttonLabel: 'Fill empty fields',
          onSubmit: (t) => autofill('text', t),
          sampleFile: SAMPLE_FILES.jobPosting,
        }}
      />

      {/* ── ROLE ── */}
      <Section title="Role" aside={<>Required fields marked <span className="text-indigo">*</span></>}>
        <FieldCard>

          {/* Job title */}
          <Field label={<>Job title <ReqStar /></>} error={errors.jobTitle}>
            <input
              type="text"
              value={form.jobTitle}
              onChange={(e) => set('jobTitle', e.target.value)}
              placeholder="e.g. Senior Software Engineer"
              className={fieldInputCls(!!errors.jobTitle)}
            />
          </Field>

          {/* Company */}
          <Field label={<>Company <ReqStar /></>} error={errors.companyId}>
            <div ref={companyRef} className="relative">
              <div
                className={cn(
                  'flex cursor-text items-center gap-2.5 rounded-[8px] border border-transparent px-1 py-1 pr-3 transition-colors',
                  'hover:bg-[#fbfaf6] focus-within:border-indigo focus-within:bg-white focus-within:ring-[3px] focus-within:ring-indigo/10',
                  errors.companyId && 'border-red-400 ring-[3px] ring-red-400/10',
                )}
              >
                <div
                  className="grid size-[30px] shrink-0 place-items-center rounded-[8px] text-[13px] font-semibold"
                  style={{ background: selectedAvatar.bg, color: selectedAvatar.color }}
                >
                  {companyInitial(form.companySearch)}
                </div>
                <input
                  type="text"
                  value={form.companySearch}
                  onChange={(e) => {
                    set('companySearch', e.target.value);
                    setForm((f) => ({ ...f, companyId: null }));
                    setCompanyDropdownOpen(true);
                  }}
                  onFocus={() => setCompanyDropdownOpen(true)}
                  placeholder="Type a company name…"
                  className="flex-1 border-none bg-transparent py-2 text-[14px] text-foreground outline-none placeholder:text-muted-foreground/50"
                />
                <svg className="size-3.5 shrink-0 text-muted-foreground/60" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 6l4 4 4-4" />
                </svg>
              </div>
              {companyDropdownOpen && (
                <div className="absolute left-0 right-0 top-full z-20 mt-1 overflow-hidden rounded-[10px] border border-border bg-card shadow-[0_4px_16px_-8px_rgba(31,29,26,.18)]">
                  {filteredCompanies.length === 0 ? (
                    <div className="px-4 py-3 text-[13px] text-muted-foreground">
                      No companies found.{' '}
                      <Link to="/companies" className="text-indigo underline">Add one first</Link>
                    </div>
                  ) : (
                    <ul className="max-h-48 overflow-y-auto py-1">
                      {filteredCompanies.map((c) => (
                        <li key={c.id}>
                          <button
                            type="button"
                            onMouseDown={() => selectCompany(c)}
                            className={cn(
                              'flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left text-[13.5px] transition-colors hover:bg-background',
                              form.companyId === c.id && 'text-indigo',
                            )}
                          >
                            <div
                              className="grid size-[22px] shrink-0 place-items-center rounded-[6px] text-[11px] font-semibold"
                              style={{ background: companyAvatar(c.id).bg, color: companyAvatar(c.id).color }}
                            >
                              {companyInitial(c.companyName)}
                            </div>
                            {c.companyName}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </Field>

          {/* Job URL */}
          <Field label="Job URL">
            <div className="w-full">
            <div className="relative w-full">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/60">
                <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M7 9l2-2a2.5 2.5 0 0 1 3.5 3.5l-2 2a2.5 2.5 0 0 1-3.5 0" />
                  <path d="M9 7l-2 2a2.5 2.5 0 0 1-3.5-3.5l2-2a2.5 2.5 0 0 1 3.5 0" />
                </svg>
              </span>
              <input
                type="url"
                value={form.jobUrl}
                onChange={(e) => set('jobUrl', e.target.value)}
                placeholder="https://…"
                className={cn(fieldInputCls(), 'pl-9')}
              />
            </div>
            <DuplicateUrlWarning url={form.jobUrl} excludeId={Number(id)} />
            </div>
          </Field>

        </FieldCard>
      </Section>

      {/* ── TIMELINE ── */}
      <Section title="Timeline">
        <FieldCard>

          {/* Status */}
          <Field label="Status">
            <div className="flex flex-wrap gap-1 rounded-[10px] border border-border bg-background p-[3px]">
              {STATUSES.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => set('status', value)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-[7px] border px-3 py-[6px] text-[12.5px] font-medium transition-colors',
                    form.status === value
                      ? 'border-[#ddd7c7] bg-card text-foreground shadow-[0_1px_0_rgba(31,29,26,.04)]'
                      : 'border-transparent bg-transparent text-muted-foreground hover:text-secondary-foreground',
                  )}
                >
                  <span className={cn('size-[7px] shrink-0 rounded-full', STATUS_SWATCH[value])} />
                  {value}
                </button>
              ))}
            </div>
          </Field>

          {/* Applied on */}
          <Field label="Applied on">
            <div className="flex items-center gap-3">
              <div className="relative" style={{ maxWidth: 200 }}>
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/60">
                  <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="3" width="12" height="11" rx="1.5" />
                    <path d="M2 6.5h12M5.5 2v2M10.5 2v2" />
                  </svg>
                </span>
                <input
                  type="date"
                  value={form.status === 'Wishlist' ? '' : form.appliedDate}
                  max={todayIso()}
                  disabled={form.status === 'Wishlist'}
                  onChange={(e) => set('appliedDate', e.target.value)}
                  className={cn(fieldInputCls(), 'pl-9 font-mono text-[13px] disabled:cursor-not-allowed disabled:opacity-50')}
                />
              </div>
              {form.status === 'Wishlist' ? (
                <span className="text-[12.5px] text-muted-foreground">Set automatically when you apply</span>
              ) : form.appliedDate ? (
                <span className="text-[12.5px] text-muted-foreground">
                  {relativeDayLabel(daysFromToday(form.appliedDate))}
                </span>
              ) : null}
            </div>
          </Field>

          {/* Deadline */}
          <Field label={<>Deadline <OptLabel /></>}>
            <div className="flex items-center gap-3">
              <div className="relative" style={{ maxWidth: 200 }}>
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/60">
                  <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="8" cy="8" r="6" />
                    <path d="M8 5v3.2L10 10" />
                  </svg>
                </span>
                <input
                  type="date"
                  value={form.deadline}
                  onChange={(e) => set('deadline', e.target.value)}
                  className={cn(fieldInputCls(), 'pl-9 font-mono text-[13px]')}
                />
              </div>
              {form.deadline && <DeadlineHint date={form.deadline} />}
            </div>
          </Field>

        </FieldCard>
      </Section>

      {/* ── DETAILS ── */}
      <Section title="Details">
        <FieldCard>

          {/* Source */}
          <Field label="Source">
            <div className="relative max-w-[280px]">
              <select
                value={form.source}
                onChange={(e) => set('source', e.target.value)}
                className={cn(
                  fieldInputCls(),
                  'appearance-none pr-8',
                  !form.source && 'text-muted-foreground/50',
                )}
              >
                <option value="" disabled>Select source…</option>
                {sourceOptions(form.source).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <svg className="pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground/60" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 6l4 4 4-4" />
              </svg>
            </div>
          </Field>

          {/* Salary */}
          <Field label={<>Salary <OptLabel /></>}>
            <div className="grid items-center gap-2" style={{ gridTemplateColumns: '64px 1fr 1fr 56px', maxWidth: 400 }}>
              <div className="flex items-center justify-center gap-1 rounded-[8px] border border-[#ddd7c7] bg-[#fbfaf6] px-2.5 py-2 text-[13px] font-medium text-secondary-foreground">
                USD
                <svg className="size-3 text-muted-foreground/60" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 6l4 4 4-4" />
                </svg>
              </div>
              <input
                type="text"
                value={form.salaryMin}
                onChange={(e) => set('salaryMin', e.target.value)}
                placeholder="100,000"
                className={cn(fieldInputCls(), 'text-right font-mono text-[13px]')}
              />
              <input
                type="text"
                value={form.salaryMax}
                onChange={(e) => set('salaryMax', e.target.value)}
                placeholder="150,000"
                className={cn(fieldInputCls(), 'text-right font-mono text-[13px]')}
              />
              <div className="text-center text-[12.5px] text-muted-foreground">/ year</div>
            </div>
          </Field>

        </FieldCard>
      </Section>

      {/* ── CONTENT ── */}
      <Section title="Content" aside="Saved as part of this application">
        <FieldCard>

          {/* Description */}
          <Field label="Description" alignTop>
            <div>
              <MarkdownToolbar textareaRef={descriptionRef} onChange={(v) => set('description', v)} />
              <textarea
                ref={descriptionRef}
                value={form.description}
                onChange={(e) => set('description', e.target.value)}
                placeholder="Paste or write the job description…"
                rows={8}
                className="w-full resize-y rounded-b-[8px] border border-t-0 border-border bg-transparent px-[14px] py-3 text-[14px] leading-[1.55] text-foreground outline-none transition-colors placeholder:text-muted-foreground/50 focus:border-indigo focus:bg-white focus:ring-[3px] focus:ring-indigo/10"
              />
              <div className="mt-1.5 flex items-center justify-between text-[12px] text-muted-foreground">
                <span>Markdown supported</span>
                <span className="font-mono text-muted-foreground/60">{form.description.length} / 5000</span>
              </div>
            </div>
          </Field>

          {/* Cover letter */}
          <Field label={<>Cover letter <OptLabel /></>} alignTop>
            <div>
              <textarea
                value={form.coverLetter}
                onChange={(e) => set('coverLetter', e.target.value)}
                placeholder="Draft your cover letter here. You can copy it into the application later."
                rows={5}
                className={cn(textareaCls)}
              />
            </div>
          </Field>

        </FieldCard>
      </Section>

      {/* Sticky footer */}
      <div className="sticky bottom-4 max-md:bottom-2 mt-8 flex items-center justify-between gap-3 rounded-[12px] border border-[#ddd7c7] bg-card px-[18px] py-3 shadow-[0_4px_16px_-8px_rgba(31,29,26,.16),0_1px_2px_rgba(31,29,26,.04)]">
        <div className={cn('flex items-center gap-2 text-[12.5px] text-muted-foreground', !submitError && 'max-md:hidden')}>
          {submitError ? (
            <span className="text-red-500">{submitError}</span>
          ) : (
            <>
              <span className="size-1.5 rounded-full bg-[#b3afa3]" />
              Update the fields above and save
            </>
          )}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(`/jobs/${id}`)}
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
            {!submitting && <span className="rounded-[4px] bg-white/[0.12] px-[5px] py-px font-mono text-[11px] opacity-70 max-lg:hidden">⌘↵</span>}
          </button>
        </div>
      </div>

    </main>
  );
}

/* ── Sub-components ── */
