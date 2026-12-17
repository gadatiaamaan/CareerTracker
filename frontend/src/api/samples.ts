/** Sample files shipped with the frontend (public/samples), for trying imports and autofill. */
export const SAMPLE_FILES = {
  jobPosting: 'job-posting.txt',
  interviewInvite: 'interview-invite.txt',
  linkedInExport: 'linkedin-data-export-morgan-ellis.zip',
  resumePdf: 'resume-morgan-ellis.pdf',
  resumeText: 'resume-morgan-ellis.txt',
} as const;

export function sampleFileUrl(name: string): string {
  return `${import.meta.env.BASE_URL}samples/${name}`;
}

/** Reads a text sample, to paste into an autofill or import box. */
export async function getSampleText(name: string): Promise<string> {
  const res = await fetch(sampleFileUrl(name));
  if (!res.ok) throw new Error('Could not load the sample file.');
  return res.text();
}

/** Downloads a binary sample as a File, to drop into an upload box. */
export async function getSampleFile(name: string, type: string): Promise<File> {
  const res = await fetch(sampleFileUrl(name));
  if (!res.ok) throw new Error('Could not load the sample file.');
  return new File([await res.blob()], name, { type });
}
