/** The demo's Netlify function must protect the key and the free quota. Gemini itself is never called here. */
import { afterEach, beforeEach, expect, test } from 'bun:test';
import handler from '../netlify/functions/ai.mjs';

const realFetch = globalThis.fetch;
let calls: { url: string; init: RequestInit }[];
let gemini: () => Response;

beforeEach(() => {
  process.env.DEMO_GEMINI_KEY = 'test-key';
  calls = [];
  gemini = () => answer('{"score":80}');
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return gemini();
  }) as unknown as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.DEMO_GEMINI_KEY;
});

const answer = (text: string, finishReason = 'STOP') => Response.json({ candidates: [{ finishReason, content: { parts: [{ text }] } }] });
const fit = { feature: 'fit', title: 'Engineer', company: 'Acme', posting: 'React', profile: 'Skills: React' };
const post = (body: unknown, origin = 'https://demo.test') => handler(new Request('https://demo.test/api/ai', {
  method: 'POST', headers: origin ? { origin } : {}, body: JSON.stringify(body),
}));

test('reports whether AI is on without revealing the key', async () => {
  const ask = async () => (await handler(new Request('https://demo.test/api/ai'))).json();
  expect(await ask()).toEqual({ available: true });
  delete process.env.DEMO_GEMINI_KEY;
  expect(await ask()).toEqual({ available: false });
  expect((await post(fit)).status).toBe(503);
});

test('sends the key in a header and returns the answer', async () => {
  const res = await post(fit);
  expect(await res.json()).toEqual({ score: 80 });
  expect(calls[0].url).not.toContain('test-key');
  expect(new Headers(calls[0].init.headers).get('x-goog-api-key')).toBe('test-key');
});

test('refuses other sites, unknown features, and missing text without calling Gemini', async () => {
  expect((await post(fit, 'https://other.test')).status).toBe(403);
  expect((await post(fit, '')).status).toBe(403);
  expect((await post({ ...fit, feature: 'constructor' })).status).toBe(400);
  expect((await post({ ...fit, posting: ' ' })).status).toBe(400);
  expect(calls).toHaveLength(0);
});

test('shortens very long text', async () => {
  await post({ feature: 'posting', posting: 'x'.repeat(100_000) });
  expect(String(calls[0].init.body).length).toBeLessThan(15_000);
});

test('reports the daily limit, and retries a brief overload once', async () => {
  gemini = () => new Response('{}', { status: 429 });
  expect((await post(fit)).status).toBe(429);
  expect(calls).toHaveLength(1);
  gemini = () => (calls.length === 2 ? new Response('busy', { status: 503 }) : answer('{"score":1}'));
  expect((await post(fit)).status).toBe(200);
});

test('refuses an answer that was cut off', async () => {
  gemini = () => answer('{"score":', 'MAX_TOKENS');
  expect((await post(fit)).status).toBe(502);
});

test('a letter can be written without a posting or profile, and a bad link is refused', async () => {
  gemini = () => answer('{"letter":"Hello"}');
  expect((await post({ feature: 'letter', title: 'Engineer', company: 'Acme' })).status).toBe(200);
  expect(String(calls[0].init.body)).toContain('No candidate profile is available');
  expect((await post({ feature: 'letter', title: '', company: 'Acme' })).status).toBe(400);
  expect((await post({ feature: 'posting', url: 'http://169.254.169.254/' })).status).toBe(422);
  expect((await post({ feature: 'company', url: 'http://localhost/' })).status).toBe(422);
  expect((await post({ feature: 'company' })).status).toBe(400);
  expect(calls).toHaveLength(1);
});
