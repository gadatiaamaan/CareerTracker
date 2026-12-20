import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { autofillFromText, autofillFromUrl } from '@/api/jobs';
import { BROWSER_DEMO, errorMessage } from '@/api/client';
import { Modal } from '@/components/Modal';
import { Spinner } from '@/components/Card';
import { boxInputCls, boxTextareaCls, primaryButtonCls, secondaryButtonCls } from '@/lib/formStyles';
import { cn } from '@/lib/utils';
import { aiDisabledReason, DEMO_AI_NOTICE, useAppInfo } from '@/hooks/useAppInfo';
import { getSampleText, SAMPLE_FILES } from '@/api/samples';

type Mode = 'url' | 'text';

/**
 * Extracts a posting's details with AI, then opens New Application prefilled. Pasting the text works for any
 * site, including those that block automated access (LinkedIn, Workday) and postings that are already closed.
 */
export function AutofillModal({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const { aiEnabled, publicDemo } = useAppInfo('posting');
  const [mode, setMode] = useState<Mode>(BROWSER_DEMO ? 'text' : 'url');
  const [url, setUrl] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ready = mode === 'url' ? url.trim().length > 0 : text.trim().length >= 40;

  async function run() {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = mode === 'url' ? await autofillFromUrl(url.trim()) : await autofillFromText(text.trim());
      navigate('/jobs/new', { state: { autofill: result, url: mode === 'url' ? url.trim() : undefined } });
    } catch (err) {
      setError(errorMessage(err, 'Could not extract job details. Try pasting the posting text instead.'));
      setBusy(false);
    }
  }

  async function pasteSample() {
    try {
      setText(await getSampleText(SAMPLE_FILES.jobPosting));
      setError(null);
    } catch (err) {
      setError(errorMessage(err, 'Could not load the sample.'));
    }
  }

  if (!aiEnabled) {
    return (
      <Modal
        title="Add a job from its posting"
        onClose={onClose}
        footer={
          <>
            <button type="button" onClick={onClose} className={secondaryButtonCls}>Cancel</button>
            <button type="button" onClick={() => navigate('/jobs/new')} className={primaryButtonCls}>Fill in manually</button>
          </>
        }
      >
        <p className="text-[13.5px] leading-[1.6] text-secondary-foreground">{aiDisabledReason(publicDemo)}</p>
      </Modal>
    );
  }

  return (
    <Modal
      title="Add a job from its posting"
      subtitle="We’ll fill in the title, company, description, and salary for you to review."
      onClose={onClose}
      footer={
        <>
          {error && <span role="alert" className="mr-auto max-w-[300px] text-[12.5px] text-destructive">{error}</span>}
          <button type="button" onClick={onClose} className={secondaryButtonCls}>Cancel</button>
          <button type="button" onClick={run} disabled={!ready || busy} className={primaryButtonCls}>
            {busy && <Spinner />}
            {busy ? 'Extracting…' : 'Autofill & open form'}
          </button>
        </>
      }
    >
      {!BROWSER_DEMO && <div role="tablist" aria-label="Autofill from" className="mb-4 flex gap-1 rounded-[10px] bg-secondary p-1">
        {(['url', 'text'] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => { setMode(m); setError(null); }}
            className={cn(
              'flex-1 cursor-pointer rounded-[8px] px-3 py-1.5 text-[13px] transition-colors',
              mode === m ? 'bg-card font-medium text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {m === 'url' ? 'Job link' : 'Paste posting text'}
          </button>
        ))}
      </div>}
      {mode === 'url' ? (
        <>
          <input
            type="url"
            autoFocus
            value={url}
            onChange={(e) => { setUrl(e.target.value); setError(null); }}
            onKeyDown={(e) => e.key === 'Enter' && run()}
            placeholder="https://boards.greenhouse.io/…"
            aria-label="Job posting URL"
            className={boxInputCls}
          />
          <p className="mt-2 text-[12px] text-muted-foreground">
            LinkedIn and some other sites block automated access. If the link fails, switch to “Paste posting text”.
          </p>
        </>
      ) : (
        <>
          <textarea
            autoFocus
            value={text}
            onChange={(e) => { setText(e.target.value); setError(null); }}
            rows={9}
            placeholder="Select everything on the job posting page, copy, and paste it here."
            aria-label="Job posting text"
            className={boxTextareaCls}
          />
          <p className="mt-2 text-[12px] text-muted-foreground">
            Works for any site, and for jobs you applied to before you started using MyCareerTrack.{' '}
            <button type="button" onClick={pasteSample} className="cursor-pointer text-indigo hover:underline">Paste a sample posting</button>
          </p>
          {BROWSER_DEMO && <p className="mt-2 text-[12px] text-muted-foreground">{DEMO_AI_NOTICE}</p>}
        </>
      )}
    </Modal>
  );
}
