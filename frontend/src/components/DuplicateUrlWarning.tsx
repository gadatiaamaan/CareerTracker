import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { findDuplicateJobs, type Job } from '@/api/jobs';

interface DuplicateUrlWarningProps {
  url: string;
  /** The job being edited, so it isn't reported as its own duplicate. */
  excludeId?: number;
}

/**
 * Warns when another saved job points at the same posting. Saving is still allowed.
 * Matching ignores host case, the fragment, trailing slashes, and tracking parameters.
 */
export function DuplicateUrlWarning({ url, excludeId }: DuplicateUrlWarningProps) {
  const trimmed = url.trim();
  const [result, setResult] = useState<{ url: string; jobs: Job[] }>({ url: '', jobs: [] });

  useEffect(() => {
    if (!/^https?:\/\/\S+$/i.test(trimmed)) return;
    let cancelled = false;
    const t = setTimeout(() => {
      findDuplicateJobs(trimmed, excludeId)
        .then((jobs) => { if (!cancelled) setResult({ url: trimmed, jobs }); })
        .catch(() => {});
    }, 400);
    return () => { cancelled = true; clearTimeout(t); };
  }, [trimmed, excludeId]);

  // Only show results that belong to the URL currently in the field.
  const duplicates = result.url === trimmed ? result.jobs : [];
  if (duplicates.length === 0) return null;

  return (
    <div role="status" className="mt-2 rounded-[8px] border border-[#f6e0cf] bg-[#fef3ec] px-3 py-2 text-[12.5px] text-[#8a4a1c]">
      You've already saved this posting:{' '}
      {duplicates.map((job, i) => (
        <span key={job.id}>
          {i > 0 && ', '}
          <Link to={`/jobs/${job.id}`} target="_blank" className="font-medium underline underline-offset-2">
            {job.jobTitle} at {job.companyName}
          </Link>
          {job.archived && ' (archived)'}
        </span>
      ))}
      . You can still save this one.
    </div>
  );
}
