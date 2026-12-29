import http from 'node:http';
import https from 'node:https';
import { buffer } from 'node:stream/consumers';
import { promisify } from 'node:util';
import zlib from 'node:zlib';
import { assertAllowed, publicOnly } from './addressCheck.js';

// Generic client name; never send personal or project details to outside sites.
const USER_AGENT = 'SalesCoachBot/0.1 (+content indexing)';
const MAX_REDIRECTS = 20;
const REDIRECTS = new Set([301, 302, 303, 307, 308]);
const unpack = { gzip: promisify(zlib.gunzip), 'x-gzip': promisify(zlib.gunzip), br: promisify(zlib.brotliDecompress) };

/** GET a URL as text, with a timeout. Throws on non-2xx. */
export async function fetchText(url, options = {}) {
  return (await fetchWithFinalUrl(url, options)).text;
}

/** One request. `agent: false` = a new connection each time, so the guard's name lookup always runs. */
function get(url, { signal, guard }) {
  return new Promise((resolve, reject) => {
    const client = url.protocol === 'https:' ? https : http;
    client.get(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xml;q=0.9,*/*;q=0.8', 'Accept-Encoding': 'gzip, br' },
      agent: false,
      lookup: guard.lookup,
      signal,
    }, resolve).on('error', reject);
  });
}

/**
 * Same as fetchText, plus the address after redirects (G2c: a redirect to another site is not a page of this one).
 * Follows redirects itself, so that each address is checked before it is opened (plan item 10).
 */
export async function fetchWithFinalUrl(url, { timeoutMs = 30_000, guard = publicOnly } = {}) {
  const signal = AbortSignal.timeout(timeoutMs);
  let target = assertAllowed(url, guard);
  for (let hops = 0; ; hops += 1) {
    const res = await get(target, { signal, guard });
    const { location } = res.headers;
    if (REDIRECTS.has(res.statusCode) && location) {
      res.destroy();
      if (hops >= MAX_REDIRECTS) throw new Error(`GET ${url} redirects too often`);
      target = assertAllowed(new URL(location, target), guard);
      continue;
    }
    if (res.statusCode < 200 || res.statusCode > 299) {
      res.destroy();
      throw new Error(`GET ${url} returned ${res.statusCode}`);
    }
    const raw = await buffer(res);
    const decode = unpack[String(res.headers['content-encoding'] || '').trim().toLowerCase()];
    const body = decode && raw.length ? await decode(raw) : raw;
    target.hash = '';
    return { text: new TextDecoder().decode(body), finalUrl: target.href };
  }
}
