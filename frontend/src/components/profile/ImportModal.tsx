import { useRef, useState } from 'react';
import { applyImport, importFromFile, importFromText, type ImportPreview, type ImportResult, type ProfileBasics } from '@/api/profile';
import { BROWSER_DEMO, errorMessage } from '@/api/client';
import { Modal } from '@/components/Modal';
import { Spinner } from '@/components/Card';
import { boxTextareaCls, primaryButtonCls, secondaryButtonCls } from '@/lib/formStyles';
import { entryDates, SECTION_META } from '@/lib/profile';
import { cn } from '@/lib/utils';
import { aiDisabledReason, useAppInfo } from '@/hooks/useAppInfo';
import { getSampleFile, getSampleText, SAMPLE_FILES } from '@/api/samples';

type Source = 'pdf' | 'linkedin' | 'text';

const SOURCES: { key: Source; label: string; usesAi: boolean }[] = [
  { key: 'pdf', label: 'Resume or LinkedIn PDF', usesAi: true },
  { key: 'linkedin', label: 'LinkedIn data export', usesAi: false },
  { key: 'text', label: 'Paste text', usesAi: true },
];

const BASICS_LABELS: [keyof ProfileBasics, string][] = [
  ['fullName', 'Name'], ['headline', 'Headline'], ['email', 'Email'], ['phone', 'Phone'], ['location', 'Location'],
  ['linkedinUrl', 'LinkedIn'], ['githubUrl', 'GitHub'], ['websiteUrl', 'Website'], ['summary', 'Summary'],
];

interface ImportModalProps {
  onClose: () => void;
  onImported: (result: ImportResult) => void;
}

/**
 * Imports a profile in two steps: read a source into a preview, then save only what the user keeps.
 * Entries already in the profile are skipped by the server, so importing twice is safe.
 */
export function ImportModal({ onClose, onImported }: ImportModalProps) {
  const { aiEnabled: aiOn, publicDemo } = useAppInfo();
  // The browser demo imports only the sample files, from saved results, so it needs no AI.
  const aiEnabled = aiOn || BROWSER_DEMO;
  // Without AI only the LinkedIn export works, so start there.
  const [source, setSource] = useState<Source>(aiEnabled ? 'pdf' : 'linkedin');
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [reading, setReading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [keepBasics, setKeepBasics] = useState(true);
  const [overwrite, setOverwrite] = useState(false);
  const [keepSkills, setKeepSkills] = useState(true);
  const [keptEntries, setKeptEntries] = useState<boolean[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);

  async function read() {
    setReading(true);
    setError(null);
    try {
      const result = source === 'text'
        ? await importFromText(text)
        : await importFromFile(source, file as File);
      setPreview(result);
      setKeptEntries(result.entries.map(() => true));
    } catch (err) {
      setError(errorMessage(err, 'Could not read that. Please try again.'));
    } finally {
      setReading(false);
    }
  }

  async function apply() {
    if (!preview) return;
    setApplying(true);
    setError(null);
    try {
      onImported(await applyImport({
        basics: keepBasics ? preview.basics : null,
        overwriteBasics: overwrite,
        skills: keepSkills ? preview.skills : [],
        entries: preview.entries.filter((_, i) => keptEntries[i]),
      }));
    } catch (err) {
      setError(errorMessage(err, 'Import failed. Please try again.'));
      setApplying(false);
    }
  }

  const sourceUsesAi = SOURCES.find((s) => s.key === source)?.usesAi ?? false;
  const canRead = (aiEnabled || !sourceUsesAi) && (source === 'text' ? text.trim().length > 20 : file !== null);

  /** Fills the current source with the matching sample (Morgan Ellis), for trying the import. */
  async function useSample() {
    setError(null);
    try {
      if (source === 'text') setText(await getSampleText(SAMPLE_FILES.resumeText));
      else if (source === 'pdf') setFile(await getSampleFile(SAMPLE_FILES.resumePdf, 'application/pdf'));
      else setFile(await getSampleFile(SAMPLE_FILES.linkedInExport, 'application/zip'));
    } catch (err) {
      setError(errorMessage(err, 'Could not load the sample.'));
    }
  }
  const basicsFound = preview ? BASICS_LABELS.filter(([key]) => preview.basics[key]) : [];

  return (
    <Modal
      title={preview ? 'Review import' : 'Import your profile'}
      subtitle={preview
        ? 'Uncheck anything you don’t want. Entries you already have are skipped automatically.'
        : 'Bring in your experience, education, and skills instead of typing them.'}
      onClose={onClose}
      widthClass="w-[680px]"
      footer={
        <>
          {error && <span role="alert" className="mr-auto max-w-[360px] text-[12.5px] text-destructive">{error}</span>}
          {preview ? (
            <>
              <button type="button" onClick={() => setPreview(null)} className={secondaryButtonCls}>Back</button>
              <button type="button" onClick={apply} disabled={applying} className={primaryButtonCls}>
                {applying ? 'Importing…' : 'Import selected'}
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={onClose} className={secondaryButtonCls}>Cancel</button>
              <button type="button" onClick={read} disabled={!canRead || reading} className={primaryButtonCls}>
                {reading && <Spinner />}
                {reading ? 'Reading…' : 'Preview import'}
              </button>
            </>
          )}
        </>
      }
    >
      {!preview ? (
        <>
          <div role="tablist" aria-label="Import source" className="mb-4 flex gap-1 rounded-[10px] bg-secondary p-1">
            {SOURCES.map((s) => (
              <button
                key={s.key}
                role="tab"
                type="button"
                aria-selected={source === s.key}
                onClick={() => { setSource(s.key); setError(null); setFile(null); }}
                className={cn(
                  'flex-1 cursor-pointer rounded-[8px] px-3 py-1.5 text-[13px] transition-colors',
                  source === s.key ? 'bg-card font-medium text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {s.label}
              </button>
            ))}
          </div>

          <SourceHelp source={source} />

          {sourceUsesAi && !aiEnabled && (
            <p className="mb-3 rounded-[9px] border border-[#f6e0cf] bg-[#fef3ec] px-3 py-2 text-[12.5px] text-[#8a4a1c]">
              {aiDisabledReason(publicDemo)} The LinkedIn data export works without AI.
            </p>
          )}

          {source === 'text' ? (
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              readOnly={BROWSER_DEMO}
              rows={10}
              placeholder={BROWSER_DEMO ? 'Use the sample below to try this.' : 'Paste your resume, or copy everything from your LinkedIn profile page.'}
              aria-label="Resume text"
              className={boxTextareaCls}
            />
          ) : (
            <div
              className="flex flex-col items-center gap-2 rounded-[12px] border border-dashed border-[#ddd7c7] bg-secondary/50 px-6 py-8 text-center"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); setFile(e.dataTransfer.files[0] ?? null); }}
            >
              <div className="text-[13.5px] font-medium text-foreground">
                {file ? file.name : source === 'pdf' ? 'Drop a PDF here' : 'Drop the LinkedIn ZIP here'}
              </div>
              <div className="text-[12px] text-muted-foreground">
                {file ? `${(file.size / 1024).toFixed(0)} KB` : source === 'pdf' ? 'Up to 5 MB' : 'Up to 25 MB'}
              </div>
              <button type="button" onClick={() => fileInput.current?.click()} className={cn(secondaryButtonCls, 'mt-1')}>
                {file ? 'Choose a different file' : 'Choose file'}
              </button>
              <input
                ref={fileInput}
                type="file"
                hidden
                aria-label="Import file"
                accept={source === 'pdf' ? 'application/pdf,.pdf' : 'application/zip,.zip'}
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </div>
          )}
          <button type="button" onClick={useSample} className="mt-2.5 cursor-pointer text-[12.5px] text-indigo hover:underline">
            No file handy? Use the sample {source === 'linkedin' ? 'LinkedIn export' : source === 'pdf' ? 'resume PDF' : 'resume text'}
          </button>
        </>
      ) : (
        <div className="flex flex-col gap-4 pb-2">
          {preview.warnings.length > 0 && (
            <ul className="rounded-[10px] border border-[#f6e0cf] bg-[#fef3ec] px-4 py-3 text-[12.5px] text-[#8a4a1c]">
              {preview.warnings.map((w) => <li key={w}>{w}</li>)}
            </ul>
          )}

          {basicsFound.length > 0 && (
            <PreviewGroup
              title="Contact details and summary"
              checked={keepBasics}
              onToggle={setKeepBasics}
              extra={keepBasics && (
                <label className="flex cursor-pointer items-center gap-1.5 text-[12px] font-normal text-muted-foreground">
                  <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} />
                  Replace what I already have
                </label>
              )}
            >
              <dl className="grid grid-cols-[90px_1fr] gap-x-3 gap-y-1 text-[12.5px]">
                {basicsFound.map(([key, label]) => (
                  <div key={key} className="contents">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="m-0 line-clamp-2 text-secondary-foreground">{preview.basics[key]}</dd>
                  </div>
                ))}
              </dl>
            </PreviewGroup>
          )}

          {preview.skills.length > 0 && (
            <PreviewGroup title={`Skills (${preview.skills.length})`} checked={keepSkills} onToggle={setKeepSkills}>
              <div className="flex flex-wrap gap-1.5">
                {preview.skills.map((s) => (
                  <span key={s} className="rounded-full border border-border bg-secondary px-2.5 py-[2px] text-[12px] text-secondary-foreground">{s}</span>
                ))}
              </div>
            </PreviewGroup>
          )}

          {preview.entries.length > 0 && (
            <section>
              <h3 className="mb-2 text-[13px] font-semibold text-foreground">Entries ({keptEntries.filter(Boolean).length} of {preview.entries.length} selected)</h3>
              <ul className="divide-y divide-border rounded-[10px] border border-border">
                {preview.entries.map((entry, i) => (
                  <li key={i}>
                    <label className="flex cursor-pointer items-start gap-3 px-3.5 py-2.5">
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={keptEntries[i]}
                        onChange={(e) => setKeptEntries((prev) => prev.map((v, j) => (j === i ? e.target.checked : v)))}
                      />
                      <span className="min-w-0">
                        <span className="block text-[13px] font-medium text-foreground">
                          {entry.title}{entry.organization && <span className="font-normal text-muted-foreground"> · {entry.organization}</span>}
                        </span>
                        <span className="block text-[12px] text-muted-foreground">
                          {SECTION_META[entry.section].label}{entryDates(entry) && ` · ${entryDates(entry)}`}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {basicsFound.length === 0 && preview.skills.length === 0 && preview.entries.length === 0 && (
            <p className="text-[13px] text-muted-foreground">Nothing was found to import.</p>
          )}
        </div>
      )}
    </Modal>
  );
}

function SourceHelp({ source }: { source: Source }) {
  const usesAi = SOURCES.find((s) => s.key === source)?.usesAi;
  return (
    <div className="mb-4 text-[12.5px] leading-[1.6] text-muted-foreground">
      {source === 'pdf' && (
        <p>Upload any resume PDF. For LinkedIn, open your profile and choose <strong className="font-medium text-secondary-foreground">More → Save to PDF</strong>. That PDF includes your experience, education, and top skills.</p>
      )}
      {source === 'linkedin' && (
        <p>The most complete option. On LinkedIn go to <strong className="font-medium text-secondary-foreground">Settings → Data privacy → Get a copy of your data</strong>, request the archive, and upload the ZIP LinkedIn emails you. It can take up to a day to arrive.</p>
      )}
      {source === 'text' && <p>Paste a resume, or select everything on your LinkedIn profile page and paste it here.</p>}
      <p className="mt-1.5 text-[11.5px]">
        {BROWSER_DEMO
          ? 'This demo imports the sample files only, so your own resume stays private. Nothing is saved until you confirm.'
          : usesAi
          ? 'The text is sent to OpenAI to organize it. Nothing is saved until you confirm.'
          : 'Read on this server without AI. Nothing is saved until you confirm.'}
      </p>
    </div>
  );
}

function PreviewGroup({ title, checked, onToggle, extra, children }: {
  title: string;
  checked: boolean;
  onToggle: (checked: boolean) => void;
  extra?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className={cn('rounded-[10px] border border-border px-3.5 py-3', !checked && 'opacity-60')}>
      <div className="mb-2 flex items-center justify-between gap-3">
        <label className="flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-foreground">
          <input type="checkbox" checked={checked} onChange={(e) => onToggle(e.target.checked)} />
          {title}
        </label>
        {extra}
      </div>
      {children}
    </section>
  );
}
