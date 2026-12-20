import { useState } from 'react';
import { generateTailoredResume, saveTailoredResume } from '@/api/jobs';
import { errorMessage } from '@/api/client';
import { AiButton, Card, CardHead, CardLink } from '@/components/Card';
import { ResumeDocument } from '@/components/ResumeDocument';
import { boxTextareaCls, primaryButtonCls, secondaryButtonCls } from '@/lib/formStyles';
import { cn } from '@/lib/utils';

interface TailoredResumeCardProps {
  jobId: number;
  resume: string | null;
  hasDescription: boolean;
  onChange: (resume: string | null) => void;
  notify: (type: 'success' | 'error', message: string) => void;
}

/** Generates a resume tailored to this posting from the profile; it can be edited, copied, or printed to PDF. */
export function TailoredResumeCard({ jobId, resume, hasDescription, onChange, notify }: TailoredResumeCardProps) {
  const [generating, setGenerating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);

  async function generate() {
    if (resume && !window.confirm('Replace the current tailored resume with a new one? Your edits will be lost.')) return;
    setGenerating(true);
    try {
      onChange(await generateTailoredResume(jobId));
      setEditing(false);
      notify('success', 'Resume tailored. Review it before you send it.');
    } catch (err) {
      notify('error', errorMessage(err, 'Failed to tailor the resume.'));
    } finally {
      setGenerating(false);
    }
  }

  async function save() {
    setSaving(true);
    try {
      onChange(await saveTailoredResume(jobId, draft));
      setEditing(false);
      notify('success', 'Resume saved.');
    } catch (err) {
      notify('error', errorMessage(err, 'Failed to save the resume.'));
    } finally {
      setSaving(false);
    }
  }

  async function copy() {
    if (!resume) return;
    try {
      await navigator.clipboard.writeText(resume);
      notify('success', 'Copied to the clipboard.');
    } catch {
      notify('error', 'Copy failed. Select the text and copy it manually.');
    }
  }

  return (
    <Card>
      <CardHead
        title="Tailored resume"
        subtitle="Built only from your profile, reworded for this posting."
        action={
          <>
            {resume && !editing && (
              <>
                <CardLink onClick={() => { setDraft(resume); setEditing(true); }}>Edit</CardLink>
                <CardLink onClick={copy}>Copy</CardLink>
                <CardLink onClick={() => window.open(`/jobs/${jobId}/resume`, '_blank', 'noopener')} label="Open printable resume">Print / PDF</CardLink>
              </>
            )}
            {hasDescription && !editing && (
              <AiButton onClick={generate} busy={generating} busyLabel="Tailoring…">{resume ? 'Regenerate' : 'Tailor resume'}</AiButton>
            )}
          </>
        }
      />
      <div className="px-[22px] pb-5">
        {editing ? (
          <>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={24}
              maxLength={20000}
              aria-label="Tailored resume text"
              className={cn(boxTextareaCls, 'font-mono text-[12.5px]')}
            />
            <p className="mt-1.5 text-[11.5px] text-muted-foreground">
              Formatting: <code># Name</code>, <code>## Section</code>, <code>### Role — Company</code>, and <code>- bullet</code>.
            </p>
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(false)} className={secondaryButtonCls}>Cancel</button>
              <button type="button" onClick={save} disabled={saving} className={primaryButtonCls}>{saving ? 'Saving…' : 'Save resume'}</button>
            </div>
          </>
        ) : resume ? (
          <div className="max-h-[560px] overflow-y-auto rounded-[10px] border border-border bg-white px-8 py-7 max-md:px-4 max-md:py-5 shadow-inner">
            <ResumeDocument text={resume} />
          </div>
        ) : (
          <p className="text-[13px] italic text-muted-foreground">
            {hasDescription
              ? 'No tailored resume yet. Fill in your Profile, then tailor one for this job.'
              : 'Add the job description to tailor a resume.'}
          </p>
        )}
      </div>
    </Card>
  );
}
