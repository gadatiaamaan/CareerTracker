/** The in-browser demo (src/demo) must follow the same rules as the API. Run with `bun test`. */
import { beforeEach, expect, test } from 'bun:test';
import { createDemoServer } from '../src/demo/server';

let saved: string | null;
let now: Date;
let handle: ReturnType<typeof createDemoServer>;
const start = () => createDemoServer({ load: () => saved, save: (data) => { saved = data; } }, () => now);

beforeEach(() => {
  saved = null;
  now = new Date(2027, 2, 3, 15, 0); // a Wednesday, long after the sample was recorded
  handle = start();
});

async function call(route: string, body?: unknown) {
  const [method, url] = route.split(' ');
  const { pathname, searchParams } = new URL(url, 'http://demo');
  const res = handle({ method, path: pathname, query: searchParams, body });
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
