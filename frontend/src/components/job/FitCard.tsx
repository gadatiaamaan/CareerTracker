import { useState } from 'react';
import { analyzeFit, type FitAnalysis } from '@/api/jobs';
import { errorMessage } from '@/api/client';
import { AiButton, Card, CardHead } from '@/components/Card';
import { cn } from '@/lib/utils';

interface FitCardProps {
  jobId: number;
  analysis: FitAnalysis | null;
  hasDescription: boolean;
  onAnalyzed: (analysis: FitAnalysis) => void;
  onError: (message: string) => void;
}

/** How well the profile matches the posting: a score, matched and missing skills, and what to do about it. */
export function FitCard({ jobId, analysis, hasDescription, onAnalyzed, onError }: FitCardProps) {
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      onAnalyzed(await analyzeFit(jobId));
    } catch (err) {
      onError(errorMessage(err, 'Failed to analyze fit.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHead
        title="Profile match"
        subtitle={analysis
          ? `Analyzed ${new Date(analysis.analyzedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
          : 'See how your profile lines up with this posting before you apply.'}
        action={hasDescription && (
          <AiButton onClick={run} busy={busy} busyLabel="Analyzing…">{analysis ? 'Re-analyze' : 'Analyze fit'}</AiButton>
        )}
      />
      <div className="px-[22px] pb-5">
        {!hasDescription && (
          <p className="text-[13px] italic text-muted-foreground">Add the job description to analyze your fit.</p>
        )}
        {analysis && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-4">
              <ScoreRing score={analysis.score} />
              <p className="m-0 text-[13.5px] leading-[1.55] text-secondary-foreground">{analysis.verdict}</p>
            </div>
            <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
              <ChipList title="Matched skills" items={analysis.matchedSkills} tone="good" />
              <ChipList title="Missing or unclear" items={analysis.missingSkills} tone="gap" />
            </div>
            <BulletList title="Strengths" items={analysis.strengths} />
            <BulletList title="Gaps to address" items={analysis.gaps} />
            <BulletList title="How to strengthen this application" items={analysis.suggestions} />
          </div>
        )}
      </div>
    </Card>
  );
}

function scoreTone(score: number): string {
  if (score >= 75) return 'text-[#1a6637]';
  if (score >= 50) return 'text-[#8a4a1c]';
  return 'text-[#94352a]';
}

function ScoreRing({ score }: { score: number }) {
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className={cn('relative grid size-[60px] shrink-0 place-items-center', scoreTone(score))} aria-label={`Match score ${score} out of 100`}>
      <svg className="absolute inset-0 -rotate-90" viewBox="0 0 60 60" aria-hidden="true">
        <circle cx="30" cy="30" r={radius} fill="none" stroke="var(--border)" strokeWidth="5" />
        <circle cx="30" cy="30" r={radius} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round"
          strokeDasharray={circumference} strokeDashoffset={circumference * (1 - score / 100)} />
      </svg>
      <span className="font-mono text-[16px] font-semibold">{score}</span>
    </div>
  );
}

function ChipList({ title, items, tone }: { title: string; items: string[]; tone: 'good' | 'gap' }) {
  return (
    <div>
      <h3 className="mb-1.5 text-[12px] font-medium uppercase tracking-[0.05em] text-muted-foreground">{title}</h3>
      {items.length === 0 ? (
        <span className="text-[12.5px] text-muted-foreground">None</span>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {items.map((item) => (
            <span key={item} className={cn(
              'rounded-full border px-2.5 py-[2px] text-[12px]',
              tone === 'good' ? 'border-[#b7e4c7] bg-[#eefbf3] text-[#1a6637]' : 'border-[#f6e0cf] bg-[#fef3ec] text-[#8a4a1c]',
            )}>
              {item}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function BulletList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="mb-1.5 text-[12px] font-medium uppercase tracking-[0.05em] text-muted-foreground">{title}</h3>
      <ul className="m-0 list-disc pl-5 text-[13px] leading-[1.6] text-secondary-foreground">
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </div>
  );
}
