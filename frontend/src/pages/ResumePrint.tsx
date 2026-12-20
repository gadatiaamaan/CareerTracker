import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getJob, type JobDetail } from '@/api/jobs';
import { errorMessage } from '@/api/client';
import { ResumeDocument } from '@/components/ResumeDocument';
import { primaryButtonCls, secondaryButtonCls } from '@/lib/formStyles';

/** A clean, letter-sized page for printing the tailored resume or saving it as PDF. Rendered without the navbar. */
export default function ResumePrint() {
  const { id } = useParams<{ id: string }>();
  const [job, setJob] = useState<JobDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getJob(Number(id))
      .then((data) => { if (!cancelled) setJob(data); })
      .catch((err) => { if (!cancelled) setError(errorMessage(err, 'Failed to load the resume.')); });
    return () => { cancelled = true; };
  }, [id]);

  useEffect(() => {
    if (job) document.title = `Resume – ${job.jobTitle} at ${job.companyName}`;
  }, [job]);

  if (error) return <main className="p-10 text-[14px] text-[#94352a]">{error}</main>;
  if (!job) return <main className="p-10 text-[14px] text-muted-foreground">Loading…</main>;

  return (
    <div className="min-h-screen bg-[#e9e6df] py-8 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-5 flex max-w-[8.5in] items-center justify-between gap-4 px-2 max-md:flex-col max-md:items-start max-md:px-4">
        <div className="text-[13px] text-secondary-foreground">
          Tailored for <strong className="font-medium text-foreground">{job.jobTitle}</strong> at {job.companyName}.
          Choose “Save as PDF” as the printer to get a file.
        </div>
        <div className="flex gap-2">
          <Link to={`/jobs/${id}`} className={secondaryButtonCls}>Back</Link>
          <button type="button" onClick={() => window.print()} className={`${primaryButtonCls} whitespace-nowrap`} disabled={!job.tailoredResume}>
            Print / Save as PDF
          </button>
        </div>
      </div>
      <article className="mx-auto min-h-[11in] max-w-[8.5in] bg-white px-[0.6in] py-[0.55in] max-md:px-5 max-md:py-7 shadow-[0_8px_30px_rgba(31,29,26,.18)] print:min-h-0 print:max-w-none print:p-0 print:shadow-none">
        {job.tailoredResume
          ? <ResumeDocument text={job.tailoredResume} />
          : <p className="text-[14px] text-muted-foreground">No tailored resume yet. Generate one from the job’s Resume tab.</p>}
      </article>
    </div>
  );
}
