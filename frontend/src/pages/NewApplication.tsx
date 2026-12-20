import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { daysFromToday, relativeDayLabel, todayIso } from '@/lib/dates';
import { getCompanies, type Company } from '@/api/companies';
import { autofillFromText, autofillFromUrl, createJob, generateCoverLetter, type AutofillResult } from '@/api/jobs';
import { AddCompanyModal } from '@/components/AddCompanyModal';
import { MarkdownToolbar } from '@/components/MarkdownToolbar';
import { DuplicateUrlWarning } from '@/components/DuplicateUrlWarning';
import { BROWSER_DEMO, errorMessage } from '@/api/client';
import { Field, FieldCard, OptLabel, ReqStar, Section } from '@/components/form';
import { fieldInputCls, textareaCls } from '@/lib/formStyles';
import { companyAvatar, companyInitial, EMPTY_AVATAR } from '@/lib/avatar';
import { STATUSES, STATUS_SWATCH, type Status } from '@/lib/status';
import { DeadlineHint } from '@/components/DeadlineHint';
import { AutofillPanel } from '@/components/AutofillPanel';
import { SAMPLE_FILES } from '@/api/samples';
import { findCompany } from '@/lib/companies';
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

export default function NewApplication() {
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState<FormState>({
    jobTitle: '',
    companyId: null,
    companySearch: '',
    jobUrl: '',
    status: 'Wishlist',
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
  const [generatingCoverLetter, setGeneratingCoverLetter] = useState(false);
  const [coverLetterError, setCoverLetterError] = useState<string | null>(null);
  const [showAddCompany, setShowAddCompany] = useState(false);
  const companyRef = useRef<HTMLDivElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);

  // Autofill data passed from the Dashboard "Paste URL" flow, captured once on mount.
  const [initialNavState] = useState(() => location.state as {
    autofill?: { jobTitle?: string; companyName?: string; jobDescription?: string; jobSource?: string; salaryRange?: string };
    url?: string;
  } | null);

  useEffect(() => {
    getCompanies().then((list) => {
      setCompanies(list);
      // Apply autofill data passed from Dashboard "Paste URL" flow
      const state = initialNavState;
      if (state?.autofill) {
        applyAutofill(state.autofill, state.url, list);
        // Clear state so a refresh doesn't re-apply
        window.history.replaceState({}, '');
      }
    }).catch(() => {});
  }, [initialNavState]);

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

  function handleCompanyAdded(company: Company) {
    setCompanies((prev) => [...prev, company]);
    selectCompany(company);
    setShowAddCompany(false);
  }

  function validate() {
    const e: Partial<Record<keyof FormState, string>> = {};
    if (!form.jobTitle.trim()) e.jobTitle = 'Job title is required';
    if (!form.companyId)       e.companyId = 'Company is required';
    return e;
  }

  /** Fills the form from extracted posting details; the company is selected if it already exists. */
  function applyAutofill(result: Partial<AutofillResult>, url: string | undefined, companyList: Company[]) {
    const [salaryMin, salaryMax] = result.salaryRange ? splitSalaryRange(result.salaryRange) : [null, null];
    setForm((f) => ({
      ...f,
      jobTitle: result.jobTitle ?? f.jobTitle,
      jobUrl: url ?? f.jobUrl,
      description: result.jobDescription ?? f.description,
      source: result.jobSource ?? f.source,
      salaryMin: salaryMin ?? f.salaryMin,
      salaryMax: salaryMax ?? f.salaryMax,
    }));
    if (result.companyName) {
      const name = result.companyName;
      const match = findCompany(companyList, name);
      if (match) {
        setForm((f) => ({ ...f, companyId: match.id, companySearch: match.companyName }));
      } else {
        setForm((f) => ({ ...f, companySearch: name, companyId: null }));
        setCompanyDropdownOpen(true);
      }
    }
  }

  /** Runs AI autofill and fills the form. Returns a note when the company still needs to be added. */
  async function autofill(kind: 'url' | 'text', input: string): Promise<string | void> {
    const result = kind === 'url' ? await autofillFromUrl(input) : await autofillFromText(input);
    applyAutofill(result, kind === 'url' ? input : undefined, companies);
    if (result.companyName && !findCompany(companies, result.companyName)) {
      return `Filled in. ${result.companyName} isn't in your companies yet: choose "Add" in the company list to create it.`;
    }
  }

  async function handleGenerateCoverLetter() {
    if (!form.jobTitle.trim()) return;
    setGeneratingCoverLetter(true);
    setCoverLetterError(null);
    try {
      const draft = await generateCoverLetter({
        jobTitle: form.jobTitle.trim(),
        companyName: form.companySearch.trim() || undefined,
        jobDescription: form.description.trim() || undefined,
      });
      set('coverLetter', draft);
    } catch (err) {
      setCoverLetterError(err instanceof Error ? err.message : 'Failed to generate. Try again.');
    } finally {
      setGeneratingCoverLetter(false);
    }
  }

  async function handleSubmit() {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }

    const salaryRange = [form.salaryMin, form.salaryMax].filter(Boolean).join(' - ') || undefined;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const job = await createJob({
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
      navigate(`/jobs/${job.id}`);
    } catch (err) {
      setSubmitError(errorMessage(err, 'Failed to save application. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  const selectedAvatar = form.companyId ? companyAvatar(form.companyId) : EMPTY_AVATAR;

  return (
    <>
    <main className="mx-auto max-w-[880px] px-8 py-7 pb-24">

      {/* Breadcrumb */}
      <nav className="mb-[22px] flex items-center gap-2 text-[13px] text-muted-foreground">
        <Link to="/jobs" className="text-muted-foreground no-underline transition-colors hover:text-secondary-foreground">
          All Jobs
        </Link>
        <svg className="size-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 4l4 4-4 4" />
        </svg>
        <span className="text-secondary-foreground">New application</span>
      </nav>

      {/* Page header */}
      <section className="mb-7">
        <h1 className="mb-1 text-[30px] font-semibold leading-none tracking-[-0.02em] text-foreground">
          New application
        </h1>
        <p className="text-[14px] text-muted-foreground">Add a job to your tracker. Takes about 20 seconds.</p>
      </section>

      {/* Autofill */}
      <AutofillPanel
        feature="posting"
        className="mb-8"
        title="Autofill from the posting"
        description={BROWSER_DEMO
          ? 'Paste a job posting and AI fills in the form below.'
          : 'Paste the link, or paste the posting text for sites that block automated access (like LinkedIn).'}
        url={{ placeholder: 'https://boards.greenhouse.io/…', onSubmit: (u) => autofill('url', u) }}
        text={{
          placeholder: 'Paste the full job posting: title, company, description, requirements…',
          ariaLabel: 'Job posting text',
          buttonLabel: 'Autofill from text',
          onSubmit: (t) => autofill('text', t),
          sampleFile: SAMPLE_FILES.jobPosting,
        }}
      />

      {/* Divider */}
      <div className="mb-6 flex items-center gap-3.5 text-[12px] uppercase tracking-[0.08em] text-muted-foreground before:h-px before:flex-1 before:bg-[#ddd7c7] after:h-px after:flex-1 after:bg-[#ddd7c7]">
        Or fill in manually
      </div>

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
                      <button
                        type="button"
                        onMouseDown={(e) => { e.preventDefault(); setCompanyDropdownOpen(false); setShowAddCompany(true); }}
                        className="cursor-pointer text-indigo underline"
                      >
                        Add one now
                      </button>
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
            <DuplicateUrlWarning url={form.jobUrl} />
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
              <div className="mt-1.5 flex items-center justify-between text-[12px] text-muted-foreground">
                <span>
                  {coverLetterError
                    ? <span className="text-red-500">{coverLetterError}</span>
                    : 'Generate a first draft from the job title and description.'}
                </span>
                <button
                  type="button"
                  onClick={handleGenerateCoverLetter}
                  disabled={generatingCoverLetter || !form.jobTitle.trim()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[7px] border border-transparent px-2 py-1 text-[12px] text-muted-foreground transition-colors hover:bg-background hover:text-secondary-foreground disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {generatingCoverLetter ? (
                    <svg className="size-3 animate-spin" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="M8 2a6 6 0 1 1-4.24 1.76" strokeLinecap="round" />
                    </svg>
                  ) : (
                    <svg className="size-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M8 2l1.5 4L14 7.5l-4.5 1.5L8 13l-1.5-4L2 7.5 6.5 6z" />
                    </svg>
                  )}
                  {generatingCoverLetter ? 'Generating…' : 'Generate draft'}
                </button>
              </div>
            </div>
          </Field>

        </FieldCard>
      </Section>

      {/* Sticky footer */}
      <div className="sticky bottom-4 mt-8 flex items-center justify-between gap-3 rounded-[12px] border border-[#ddd7c7] bg-card px-[18px] py-3 shadow-[0_4px_16px_-8px_rgba(31,29,26,.16),0_1px_2px_rgba(31,29,26,.04)]">
        <div className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
          {submitError ? (
            <span className="text-red-500">{submitError}</span>
          ) : (
            <>
              <span className="size-1.5 rounded-full bg-offer" />
              Fill in the details above
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/jobs')}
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
            {submitting ? 'Saving…' : 'Save application'}
            {!submitting && <span className="rounded-[4px] bg-white/[0.12] px-[5px] py-px font-mono text-[11px] opacity-70">⌘↵</span>}
          </button>
        </div>
      </div>

    </main>

    {showAddCompany && (
      <AddCompanyModal
        initialName={form.companySearch}
        onClose={() => setShowAddCompany(false)}
        onSave={handleCompanyAdded}
      />
    )}
    </>
  );
}

/* ── Sub-components ── */
