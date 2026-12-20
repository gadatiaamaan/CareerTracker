/** Reading a page for autofill must not reach private addresses, and must cope with messy pages. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { htmlToText, isPublicAddress, readPage } from '../netlify/lib/page.mjs';

let server: Server;
let port: number;
let visits = 0;
beforeAll(async () => {
  server = createServer((_, res) => { visits += 1; res.end('secret'); });
  await new Promise<void>((done) => { server.listen(0, '127.0.0.1', done); });
  port = (server.address() as AddressInfo).port;
});
afterAll(() => { server.close(); });

test('knows public addresses from private ones', () => {
  for (const address of ['8.8.8.8', '172.32.0.1', '2606:4700::1111']) expect([address, isPublicAddress(address)]).toEqual([address, true]);
  for (const address of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1',
    '::1', '::ffff:127.0.0.1', 'fd00::1', 'fe80::1', '2002:7f00:1::', 'localhost']) expect([address, isPublicAddress(address)]).toEqual([address, false]);
});

test('refuses private addresses, however they are written', async () => {
  for (const url of [`http://127.0.0.1:${port}/`, `http://localhost:${port}/`, 'http://localhost/', 'http://2130706433/', 'http://0x7f.1/',
    'http://[::1]/', 'http://[::ffff:127.0.0.1]/', 'http://169.254.169.254/latest/meta-data/', 'file:///etc/passwd', 'not a url']) {
    expect([url, await readPage(url, AbortSignal.timeout(3000))]).toEqual([url, null]);
  }
  expect(visits).toBe(0);
});

test('keeps the visible text of a page', () => {
  const html = '<!doctype html><head><title>Job</title><style>p{}</style><script>var a = "<p>no</p>";</script></head><!-- no -->'
    + '<h1>Senior&nbsp;Engineer</h1><p>Build <b>great</b> things &amp; more: 1 < 2</p><ul><li>React</li><li>Node&#39;s</li></ul>';
  expect(htmlToText(html)).toBe("Job\nSenior Engineer\nBuild great things & more: 1 < 2\n- React\n- Node's");
});

test('a hostile page cannot make it slow', () => {
  const start = performance.now();
  for (const piece of ['<script ', '<!--', '<', '<li', '&', '<svg>']) htmlToText(piece.repeat(300_000));
  expect(performance.now() - start).toBeLessThan(3000);
});
