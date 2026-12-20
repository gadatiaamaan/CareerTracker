import { BROWSER_DEMO } from '@/api/client';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { DataSummary } from '@/api/app';
import { SAMPLE_FILES, sampleFileUrl } from '@/api/samples';
import { Card, CardHead } from '@/components/Card';
import { DeleteAllModal, LoadSampleButton, RemoveSampleModal } from '@/components/SampleDataActions';
import { ToastStack } from '@/components/ToastStack';
import { useAppInfo } from '@/hooks/useAppInfo';
import { useToasts } from '@/hooks/useToasts';
import { secondaryButtonCls } from '@/lib/formStyles';

const SAMPLE_DOWNLOADS: { file: string; label: string; use: ReactNode }[] = [
  { file: SAMPLE_FILES.jobPosting, label: 'Job posting', use: <>Paste into <strong>New Application → Autofill</strong></> },
  { file: SAMPLE_FILES.interviewInvite, label: 'Interview invitation', use: <>Paste into <strong>New Interview → Autofill</strong></> },
  { file: SAMPLE_FILES.linkedInExport, label: 'LinkedIn data export (ZIP)', use: <>Upload in <strong>Profile → Import</strong> (works without AI)</> },
  { file: SAMPLE_FILES.resumePdf, label: 'Resume (PDF)', use: <>Upload in <strong>Profile → Import</strong></> },
  { file: SAMPLE_FILES.resumeText, label: 'Resume (text)', use: <>Paste in <strong>Profile → Import</strong></> },
];

export default function Settings() {
  const { info, refresh, aiEnabled, publicDemo } = useAppInfo();
  const { toasts, showToast } = useToasts();
  const [modal, setModal] = useState<'remove' | 'delete' | null>(null);
  const data = info?.data ?? null;

  async function changed(message: string) {
    setModal(null);
    await refresh();
    showToast('success', message);
  }

  return (
    <main className="mx-auto max-w-[880px] px-8 py-[44px] pb-20 max-md:px-4 max-md:pt-6">
      <header className="mb-8">
        <h1 className="mb-1 text-[30px] font-semibold leading-none tracking-[-0.02em] text-foreground">Settings</h1>
        <p className="text-[14px] text-muted-foreground">Your data, sample data, and AI features.</p>
      </header>

      {publicDemo && (
        <div className="mb-6 rounded-[12px] border border-[#d8dafd] bg-[#eef0ff] px-4 py-3 text-[13.5px] text-[#3730a3]">
          {BROWSER_DEMO
            ? 'This is a demo. Your changes stay in this browser tab, and closing it brings the sample data back.'
            : 'This is a public demo. Anyone can see and change this data, and it resets to the sample data on a schedule.'}
        </div>
      )}

      <div className="flex flex-col gap-5">
        {/* Your data */}
        <Card>
          <CardHead title="Your data" subtitle={BROWSER_DEMO ? 'In this demo, everything is stored in your browser tab.' : "Everything is stored in this app's own database."} />
          <div className="grid grid-cols-5 gap-3 px-[22px] pb-5 max-md:grid-cols-3">
            <Count label="Jobs" value={data?.jobs} />
            <Count label="Companies" value={data?.companies} />
            <Count label="Interviews" value={data?.interviews} />
            <Count label="Notes" value={data?.notes} />
            <Count label="Profile entries" value={data?.profileEntries} />
          </div>
          <p className="border-t border-border px-[22px] py-3.5 text-[12.5px] text-muted-foreground">
            To keep a copy of your applications, use <Link to="/jobs" className="text-indigo hover:underline">Export CSV on All Jobs</Link>.
          </p>
        </Card>

        {/* Sample data */}
        <Card>
          <CardHead
            title="Sample data"
            subtitle="A complete, fictional job search (Morgan Ellis, a full-stack engineer) for trying every feature."
          />
          <div className="px-[22px] pb-5 text-[13.5px] leading-[1.6] text-secondary-foreground">
            <SampleStatus data={data} />
            <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
              {data?.hasSampleData && (
                <button type="button" onClick={() => setModal('remove')} className={secondaryButtonCls}>
                  Remove sample data
                </button>
              )}
              {data?.empty && (
                <LoadSampleButton
                  onLoaded={() => changed('Sample data loaded. Open the Dashboard to explore.')}
                  onError={(m) => showToast('error', m)}
                />
              )}
            </div>
          </div>
        </Card>

        {/* Sample files */}
        <Card>
          <CardHead title="Sample files" subtitle="For trying autofill and profile import. They match the sample persona." />
          <ul className="px-[22px] pb-4">
            {SAMPLE_DOWNLOADS.map(({ file, label, use }) => (
              <li key={file} className="flex items-center justify-between gap-4 border-t border-border py-2.5 first:border-t-0">
                <div>
                  <div className="text-[13.5px] font-medium text-foreground">{label}</div>
                  <div className="text-[12.5px] text-muted-foreground [&_strong]:font-medium [&_strong]:text-secondary-foreground">{use}</div>
                </div>
                <a href={sampleFileUrl(file)} download className="shrink-0 text-[13px] text-indigo hover:underline">Download</a>
              </li>
            ))}
          </ul>
        </Card>

        {/* AI */}
        <Card>
          <CardHead title="AI features" />
          <div className="px-[22px] pb-5 text-[13.5px] leading-[1.6] text-secondary-foreground">
            <p className="mb-2 flex items-center gap-2 font-medium text-foreground">
              <span className={aiEnabled ? 'size-2 rounded-full bg-[#2f9e5b]' : 'size-2 rounded-full bg-[#b9b2a4]'} />
              {aiEnabled ? 'On' : 'Off'}
            </p>
            {BROWSER_DEMO && aiEnabled ? (
              <p>
                Autofill, profile match, tailored resumes, and cover letters use Google Gemini's free tier, so there's a daily
                limit, and Google may use what you enter to improve its products. Your job and profile text is sent, but never
                the profile's name, email, phone, or links. Profile import shows a saved example.
              </p>
            ) : aiEnabled ? (
              <p>Autofill, fit analysis, tailored resumes, cover letters, and resume import are available. They use OpenAI with your API key.</p>
            ) : publicDemo ? (
              <p>AI features are turned off in this public demo. The sample jobs include example fit analyses, tailored resumes, and cover letters.</p>
            ) : (
              <p>
                Set <code className="rounded bg-secondary px-1 font-mono text-[12.5px]">OPENAI_API_KEY</code> on the server
                (in <code className="rounded bg-secondary px-1 font-mono text-[12.5px]">server/.env</code> when running locally) and restart it.
                Everything else, including the LinkedIn export import, works without it.
              </p>
            )}
          </div>
        </Card>

        {/* Danger zone */}
        <Card className="border-[#f1cfc6]">
          <CardHead title="Delete all data" subtitle="Start fresh: removes every job, company, interview, note, and your profile." />
          <div className="px-[22px] pb-5">
            <button
              type="button"
              onClick={() => setModal('delete')}
              disabled={data?.empty}
              className="inline-flex cursor-pointer items-center rounded-[9px] border border-[#e8b4aa] bg-card px-3.5 py-2 text-[13px] font-medium text-[#b3261e] transition-colors hover:bg-[#fbeae6] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Delete all data…
            </button>
          </div>
        </Card>
      </div>

      {modal === 'remove' && (
        <RemoveSampleModal
          onClose={() => setModal(null)}
          onRemoved={(r) => changed(`Sample data removed: ${r.jobsRemoved} jobs, ${r.companiesRemoved} companies, ${r.profileEntriesRemoved} profile entries.`)}
        />
      )}
      {modal === 'delete' && (
        <DeleteAllModal data={data} onClose={() => setModal(null)} onDeleted={() => changed('All data deleted. The tracker is empty.')} />
      )}
      <ToastStack toasts={toasts} />
    </main>
  );
}

function Count({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div className="rounded-[10px] border border-border bg-background px-3.5 py-3">
      <div className="font-mono text-[22px] font-medium leading-none tracking-[-0.02em] text-foreground">{value ?? '—'}</div>
      <div className="mt-1.5 text-[12px] text-muted-foreground">{label}</div>
    </div>
  );
}

function SampleStatus({ data }: { data: DataSummary | null }) {
  if (!data) return <p>Loading…</p>;
  if (data.hasSampleData) {
    return (
      <p>
        Sample data is loaded ({data.sampleJobs} sample jobs). When you're ready to use the tracker for your own search,
        remove it. Anything you've added yourself is kept.
      </p>
    );
  }
  if (data.empty) return <p>The tracker is empty. Load the sample data to see every feature with realistic content.</p>;
  return <p>No sample data is loaded. Sample data can only be loaded into an empty tracker, so it never mixes with your own.</p>;
}
