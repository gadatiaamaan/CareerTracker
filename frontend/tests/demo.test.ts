/** The in-browser demo (src/demo) must follow the same rules as the API. Run with `bun test`. */
import { beforeEach, expect, test } from 'bun:test';
import { AiUnavailable, type AiRequest } from '../src/demo/ai';
import { createDemoServer } from '../src/demo/server';

let saved: string | null;
let now: Date;
let answer: ((request: AiRequest) => unknown) | null;
let handle: ReturnType<typeof createDemoServer>;
const ai = { available: async () => answer !== null, ask: async (request: AiRequest) => answer!(request) };
const start = () => createDemoServer({ load: () => saved, save: (data) => { saved = data; } }, ai, () => now);

beforeEach(() => {
  saved = null;
  answer = null;
  now = new Date(2027, 2, 3, 15, 0); // a Wednesday, long after the sample was recorded
  handle = start();
});

async function call(route: string, body?: unknown) {
  const [method, url] = route.split(' ');
  const { pathname, searchParams } = new URL(url, 'http://demo');
  const res = await handle({ method, path: pathname, query: searchParams, body });
  const text = await res.text();
  return { status: res.status, data: res.headers.get('content-type')?.includes('json') ? JSON.parse(text) : text };
}

const job = (over = {}) => ({ jobTitle: 'Engineer', companyId: 1, appliedStatus: 'Wishlist', ...over });

test('sample dates move with the calendar, so the dashboard always has something due', async () => {
  const { data } = await call('GET /dashboard/summary');
  expect(data.upcomingDeadlines[0].deadline).toBe('2027-03-03');
  expect(data.upcomingInterviews.length).toBeGreaterThan(0);
  expect(data.followUpsDue.length).toBeGreaterThan(0);
  expect(data.stats.weekStart).toBe('2027-03-01');
});

test('applying fills in the date and plans a follow-up; withdrawing clears the follow-up', async () => {
  const { data: created } = await call('POST /jobs', job());
  expect(created.appliedDate).toBeNull();
  const { data: applied } = await call(`PUT /jobs/${created.id}`, job({ appliedStatus: 'Applied' }));
  expect(applied).toMatchObject({ appliedDate: '2027-03-03', followUpDate: '2027-03-10' });
  expect((await call(`PUT /jobs/${created.id}`, job({ appliedStatus: 'Applied' }))).status).toBe(400);
  const { data: withdrawn } = await call(`PUT /jobs/${created.id}`, job({ appliedStatus: 'Withdrawn', appliedDate: '2027-03-03' }));
  expect(withdrawn.followUpDate).toBeNull();
  expect((await call(`GET /jobs/${created.id}`)).data.statusHistory).toHaveLength(3);
});

test('refused requests explain why and change nothing', async () => {
  const before = (await call('GET /app')).data;
  expect((await call('POST /jobs', job({ jobUrl: 'ftp://x' }))).status).toBe(400);
  expect((await call('POST /companies', { companyName: ' lattice LANE ' })).status).toBe(409);
  expect((await call('DELETE /companies/2')).status).toBe(409);
  expect((await call('POST /jobs/1/fit')).status).toBe(503);
  expect((await call('GET /jobs/999')).status).toBe(404);
  expect((await call('GET /app')).data).toEqual(before);
});

test('changes survive a page refresh', async () => {
  const { data } = await call('POST /jobs', job({ jobTitle: 'Kept' }));
  handle = start();
  expect((await call(`GET /jobs/${data.id}`)).data.jobTitle).toBe('Kept');
});

test('removing sample data keeps what the visitor added, and it can be loaded again', async () => {
  await call('POST /jobs', job({ jobTitle: 'Mine' }));
  const { data } = await call('DELETE /app/sample-data');
  expect(data.data).toMatchObject({ jobs: 1, companies: 1, hasSampleData: false });
  expect((await call('POST /app/sample-data')).status).toBe(409);
  await call('POST /app/delete-all-data', { confirm: 'DELETE' });
  expect((await call('POST /app/sample-data')).data.jobs).toBe(19);
});

test('CSV export is safe to open in a spreadsheet', async () => {
  await call('POST /jobs', job({ jobTitle: '=1+1, "x"', appliedStatus: 'Offer' }));
  expect((await call('GET /jobs/export')).data).toContain(`"'=1+1, ""x"""`);
});

test('a tailored resume contains only what is in the profile', async () => {
  const { data: profile } = await call('GET /profile');
  const experience = profile.entries.filter((e: { section: string }) => e.section === 'EXPERIENCE');
  let sent: AiRequest | null = null;
  answer = (request) => {
    sent = request;
    return {
      summary: 'A tailored summary.',
      skills: ['Telepathy', profile.skills[0].toUpperCase()],
      entries: [{ id: experience[0].id, bullets: ['- Led a thing', 'x'.repeat(301)] }, { id: 9999, bullets: ['Invented job'] }],
    };
  };
  const { data } = await call('POST /jobs/3/resume');
  expect(data.content).toContain(`## Skills\n${profile.skills[0]}\n`);
  expect(data.content).toContain('- Led a thing\n');
  expect(data.content).not.toMatch(/Telepathy|Invented job|xxx|## Projects/);
  for (const e of experience) expect(data.content).toContain(`### ${e.title} — ${e.organization}`);
  expect(data.content).toContain(profile.email);
  for (const contact of [profile.fullName, profile.email, profile.phone]) expect(JSON.stringify(sent)).not.toContain(contact);
  expect((await call('GET /jobs/3')).data.tailoredResume).toBe(data.content);
});

test('a match score is kept within 0 to 100 and saved on the job', async () => {
  answer = () => ({ score: 140, verdict: ' Good ', matchedSkills: ['React', ' React', ''], missingSkills: null });
  expect((await call('POST /jobs/3/fit')).data).toMatchObject({ score: 100, verdict: 'Good', matchedSkills: ['React'], missingSkills: [], gaps: [] });
  expect((await call('GET /jobs/3')).data.fitAnalysis.score).toBe(100);
  expect((await call('POST /jobs/6/fit')).status).toBe(400); // no description
});

test('autofill refuses text that is not a job posting', async () => {
  answer = () => ({ jobTitle: 'Engineer', companyName: ' Acme ' });
  expect((await call('POST /jobs/extract', { text: 'posting' })).data).toMatchObject({ jobTitle: 'Engineer', companyName: 'Acme', salaryRange: null });
  answer = () => ({ jobTitle: null, companyName: ' ' });
  expect((await call('POST /jobs/extract', { text: 'a recipe' })).status).toBe(422);
});

test('a failed AI request keeps what the visitor did while waiting', async () => {
  answer = async () => {
    await call('POST /jobs', job({ jobTitle: 'Added meanwhile' }));
    throw new AiUnavailable(429, 'Limit used up');
  };
  expect(await call('POST /jobs/3/fit')).toMatchObject({ status: 429, data: { message: 'Limit used up' } });
  expect((await call('GET /app')).data.data.jobs).toBe(20);
});

test('a cover letter uses the profile without contact details and is saved on the job', async () => {
  const { data: profile } = await call('GET /profile');
  let sent = '';
  answer = (request) => { sent = JSON.stringify(request); return { letter: ' Dear team ' }; };
  expect((await call('POST /jobs/3/cover-letter')).data).toEqual({ coverLetter: 'Dear team' });
  expect((await call('GET /jobs/3')).data.coverLetter).toBe('Dear team');
  expect(sent).toContain(profile.skills[0]);
  for (const contact of [profile.fullName, profile.email, profile.phone]) expect(sent).not.toContain(contact);
  expect((await call('POST /jobs/cover-letter', { jobTitle: 'Engineer' })).status).toBe(200);
  expect(sent).toContain('"company":"the company"');
});

test('interviews, companies, and links are filled in, and bad answers are refused', async () => {
  let sent: unknown;
  answer = (request) => { sent = request; return { roundName: 'Phone Screen', interviewDate: 'soon', companyName: 'Acme' }; };
  expect((await call('POST /interviews/extract', { text: 'invite' })).data).toMatchObject({ roundName: 'Phone Screen', interviewDate: null });
  expect(sent).toMatchObject({ today: '2027-03-03 (Wednesday)' });
  expect((await call('POST /companies/autofill', { url: 'https://acme.test' })).data).toEqual({ companyName: 'Acme', about: null });
  expect((await call('POST /jobs/autofill', { url: 'https://acme.test/job' })).data.companyName).toBe('Acme');
  expect((await call('POST /jobs/autofill', { url: 'ftp://acme.test' })).status).toBe(400);
  answer = () => ({});
  expect((await call('POST /interviews/extract', { text: 'a recipe' })).status).toBe(422);
  expect((await call('POST /companies/autofill', { url: 'https://acme.test' })).status).toBe(422);
});

test('resume import shows the sample and never sends a resume to the AI', async () => {
  let asked = 0;
  answer = () => { asked += 1; return {}; };
  const form = (name: string) => { const f = new FormData(); f.append('file', new File(['x'], name)); return f; };
  const { data } = await call('POST /profile/import/pdf', form('resume-morgan-ellis.pdf'));
  expect(data.entries).toHaveLength(9);
  expect((await call('POST /profile/import/apply', { ...data, overwriteBasics: false })).status).toBe(200);
  expect((await call('POST /profile/import/pdf', form('mine.pdf'))).status).toBe(422);
  expect((await call('POST /profile/import/text', { text: 'My own resume' })).status).toBe(422);
  expect(asked).toBe(0);
});
