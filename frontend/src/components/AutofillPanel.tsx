import { useState, type ReactNode } from 'react';
import type { AiFeature } from '@/api/app';
import { BROWSER_DEMO, errorMessage } from '@/api/client';
import { getSampleText } from '@/api/samples';
import { Spinner, SparkleIcon } from '@/components/Card';
import { aiDisabledReason, DEMO_AI_NOTICE, useAppInfo } from '@/hooks/useAppInfo';
import { cn } from '@/lib/utils';

type Mode = 'url' | 'text';

export interface AutofillPanelProps {
  feature: AiFeature;
  title: string;
  description: ReactNode;
  /** Offer a link box. Omit for text-only panels (such as interview invitations). */
  url?: {
    placeholder: string;
    /** Fills the form; may return a short confirmation. Throw to show an error. */
    onSubmit: (url: string) => Promise<string | void>;
  };
  text: {
    tabLabel?: string;
    placeholder: string;
    ariaLabel: string;
    buttonLabel: string;
    onSubmit: (text: string) => Promise<string | void>;
    /** A file in public/samples to paste with one click, for trying the feature. */
    sampleFile?: string;
  };
  className?: string;
}

const MIN_TEXT = 40;

/**
 * "Fill this form for me" box: paste a link or text, and AI fills in the fields. Shown on New Application,
 * Edit Job, and New Interview. When AI isn't configured, it explains why instead of offering the inputs.
 */
export function AutofillPanel({ feature, title, description, url: urlOption, text, className }: AutofillPanelProps) {
  const { aiEnabled, publicDemo } = useAppInfo(feature);
  // Reading another site's page takes a server, so the browser demo offers only pasted text.
  const url = BROWSER_DEMO ? undefined : urlOption;
  const [mode, setMode] = useState<Mode>(url ? 'url' : 'text');
  const [link, setLink] = useState('');
  const [pasted, setPasted] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const value = mode === 'url' ? link.trim() : pasted.trim();
  const ready = mode === 'url' ? value.length > 0 : value.length >= MIN_TEXT;

  async function run() {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const message = mode === 'url' ? await url!.onSubmit(value) : await text.onSubmit(value);
      setDone(message || 'Filled in. Review the fields below before saving.');
    } catch (err) {
      setError(errorMessage(err, 'Autofill failed. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  async function pasteSample() {
    if (!text.sampleFile) return;
    try {
      setPasted(await getSampleText(text.sampleFile));
      setMode('text');
      setError(null);
    } catch (err) {
      setError(errorMessage(err, 'Could not load the sample.'));
    }
  }

  const inputCls = 'rounded-[10px] border border-[#dadcfa] bg-white px-[14px] py-2.5 text-[13px] text-foreground outline-none placeholder:text-muted-foreground/50 focus:border-indigo focus:ring-[3px] focus:ring-indigo/10 disabled:opacity-60';
  const buttonCls = 'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-indigo px-4 py-2.5 text-[13px] font-medium text-white transition-colors hover:bg-[#4338ca] disabled:cursor-not-allowed disabled:opacity-60';

  return (
    <section className={cn('rounded-[14px] border border-[#d8dafd] bg-gradient-to-b from-[#eef0ff] to-white p-[18px_20px]', className)}>
      <div className="flex items-start gap-4">
        <div className="grid size-[38px] shrink-0 place-items-center rounded-[10px] border border-[#dadcfa] bg-white text-indigo">
          <SparkleIcon className="size-[18px]" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="m-0 text-[14px] font-semibold text-foreground">{title}</h3>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">{description}</p>
        </div>
        {url && aiEnabled && (
          <div role="tablist" aria-label="Autofill from" className="flex shrink-0 gap-1 rounded-[9px] bg-white/70 p-0.5">
            {(['url', 'text'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => { setMode(m); setError(null); }}
                className={cn(
                  'cursor-pointer rounded-[7px] px-2.5 py-1 text-[12.5px] transition-colors',
                  mode === m ? 'bg-indigo font-medium text-white' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {m === 'url' ? 'Link' : text.tabLabel ?? 'Paste text'}
              </button>
            ))}
          </div>
        )}
      </div>

      {!aiEnabled ? (
        <p className="mt-3 rounded-[9px] bg-white/70 px-3 py-2 text-[12.5px] text-muted-foreground">{aiDisabledReason(publicDemo)}</p>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          {mode === 'url' && url ? (
            <div className="flex gap-2">
              <input
                type="url"
                value={link}
                onChange={(e) => { setLink(e.target.value); setError(null); }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void run(); } }}
                placeholder={url.placeholder}
                aria-label="Posting link"
                disabled={busy}
                className={cn(inputCls, 'flex-1 font-mono placeholder:font-sans')}
              />
              <button type="button" onClick={run} disabled={busy || !ready} className={buttonCls}>
                {busy && <Spinner />}
                {busy ? 'Filling…' : 'Autofill'}
              </button>
            </div>
          ) : (
            <>
              <textarea
                value={pasted}
                onChange={(e) => { setPasted(e.target.value); setError(null); }}
                rows={6}
                placeholder={text.placeholder}
                aria-label={text.ariaLabel}
                disabled={busy}
                className={cn(inputCls, 'w-full resize-y leading-[1.55]')}
              />
              <div className="flex items-center justify-between gap-3">
                {text.sampleFile ? (
                  <button type="button" onClick={pasteSample} className="cursor-pointer text-[12.5px] text-indigo hover:underline">
                    Paste a sample to try it
                  </button>
                ) : <span />}
                <button type="button" onClick={run} disabled={busy || !ready} className={buttonCls}>
                  {busy && <Spinner />}
                  {busy ? 'Reading…' : text.buttonLabel}
                </button>
              </div>
            </>
          )}
          {BROWSER_DEMO && <p className="text-[11.5px] text-muted-foreground">{DEMO_AI_NOTICE}</p>}
          {error && <p role="alert" className="text-[12.5px] text-[#94352a]">{error}</p>}
          {done && !error && <p role="status" className="text-[12.5px] text-[#1a6637]">{done}</p>}
        </div>
      )}
    </section>
  );
}
