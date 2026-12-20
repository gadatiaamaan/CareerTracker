// Reads a public web page as text, for autofill from a link. Follows the Java PageFetcher and PublicUrls: every address
// visited, including each redirect, must be public, so the function can't be used to reach internal services.
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import { BlockList, isIP } from 'node:net';

const MAX_REDIRECTS = 5;
const MAX_BYTES = 3_000_000;

const blocked = new BlockList();
for (const [net, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]]) blocked.addSubnet(net, bits, 'ipv4');
const publicV6 = new BlockList();
publicV6.addSubnet('2000::', 3, 'ipv6');
// Ranges that carry an IPv4 address inside, which could be a private one
const tunnels = new BlockList();
tunnels.addSubnet('2002::', 16, 'ipv6');
tunnels.addSubnet('2001::', 32, 'ipv6');

export function isPublicAddress(address) {
  if (isIP(address) === 4) return !blocked.check(address, 'ipv4');
  return isIP(address) === 6 && publicV6.check(address, 'ipv6') && !tunnels.check(address, 'ipv6');
}

// Checked at connection time, so the address that was checked is the one that is used
function publicLookup(host, options, callback) {
  dns.lookup(host, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error);
    if (!addresses.length || !addresses.every(({ address }) => isPublicAddress(address))) return callback(new Error('Not a public address'));
    return options.all ? callback(null, addresses) : callback(null, addresses[0].address, addresses[0].family);
  });
}

function get(url, signal) {
  return new Promise((resolve, reject) => {
    const host = url.hostname.replace(/^\[|\]$/g, '');
    if (!['http:', 'https:'].includes(url.protocol) || url.port || (isIP(host) && !isPublicAddress(host))) {
      throw new Error('Not a public web address');
    }
    const request = (url.protocol === 'https:' ? https : http).get(url, {
      signal,
      lookup: publicLookup,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; MyCareerTrack/1.0)',
        Accept: 'text/html,text/plain',
        'Accept-Encoding': 'identity',
      },
    }, (response) => {
      const { statusCode: status, headers } = response;
      if (status >= 300 && status < 400 && headers.location) {
        response.destroy();
        return resolve({ redirect: new URL(headers.location, url) });
      }
      if (status >= 400 || !/^text\/|xhtml/.test(headers['content-type'] ?? 'text/html')) {
        response.destroy();
        return reject(new Error(`Not a readable page: HTTP ${status}`));
      }
      const chunks = [];
      let size = 0;
      const finish = () => resolve({ html: Buffer.concat(chunks).toString('utf8') });
      response.on('data', (chunk) => {
        chunks.push(chunk);
        size += chunk.length;
        if (size > MAX_BYTES) {
          finish();
          response.destroy();
        }
      });
      response.on('end', finish);
      return response.on('error', reject);
    });
    request.on('error', reject);
  });
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', bull: '•', hellip: '…' };
const HIDDEN = new Set(['script', 'style', 'noscript', 'template', 'svg']);
const INLINE = new Set(['a', 'b', 'em', 'i', 'span', 'strong', 'u', 'code', 'small']);

function decode(text) {
  return text.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (all, name) => {
    if (name[0] !== '#') return ENTITIES[name.toLowerCase()] ?? all;
    const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
}

/** The page's visible text. One pass with no backtracking, so a hostile page can't make it slow. */
export function htmlToText(html) {
  const lower = html.toLowerCase();
  const out = [];
  let at = 0;
  while (at < html.length) {
    const open = html.indexOf('<', at);
    out.push(html.slice(at, open === -1 ? html.length : open));
    if (open === -1) break;
    if (html.startsWith('<!--', open)) {
      const end = html.indexOf('-->', open + 4);
      at = end === -1 ? html.length : end + 3;
      continue;
    }
    const tag = /^<\/?([a-z][a-z0-9]*)/.exec(lower.slice(open, open + 20));
    if (!tag && html[open + 1] !== '!' && html[open + 1] !== '/') {
      out.push('<');
      at = open + 1;
      continue;
    }
    let close = html.indexOf('>', open);
    const name = tag?.[1];
    if (HIDDEN.has(name) && html[open + 1] !== '/') {
      const end = lower.indexOf(`</${name}`, open);
      close = end === -1 ? -1 : html.indexOf('>', end);
    }
    if (name === 'li') out.push('\n- ');
    else if (name && !INLINE.has(name)) out.push('\n');
    at = close === -1 ? html.length : close + 1;
  }
  return decode(out.join('')).split('\n').map((line) => line.replace(/\s+/g, ' ').trim()).filter((line) => line && line !== '-').join('\n');
}

/** The page's text, or null if it can't be read. */
export async function readPage(address, signal) {
  try {
    let url = new URL(address);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const { redirect, html } = await get(url, signal);
      if (!redirect) return htmlToText(html) || null;
      url = redirect;
    }
  } catch (error) {
    console.log('Could not read page:', error.message);
  }
  return null;
}
