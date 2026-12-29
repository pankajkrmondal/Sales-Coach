// Plan item 10: a website address may not lead into the server's own network. No request leaves this computer: the
// servers below run here, and a test guard treats one of them as "public".
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import zlib from 'node:zlib';
import {
  assertAllowed, guardedLookup, hostProblem, isPublicIp, isPublicWebUrl, PRIVATE_ADDRESS, startGuardProxy,
} from '../../services/ingestion/addressCheck.js';
import { fetchText, fetchWithFinalUrl } from '../../services/ingestion/fetchPage.js';
import { fetchRenderedHtml } from '../../services/ingestion/browserFetch.js';
import { fetchSitemapUrls } from '../../services/ingestion/sitemap.js';

/** A server on this computer; counts what reaches it. */
async function serve(t, handler) {
  const hits = [];
  const server = http.createServer((req, res) => { hits.push(req.url); handler(req, res); });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  t.after(() => { server.closeAllConnections(); server.close(); });
  return { hits, port: server.address().port, url: `http://127.0.0.1:${server.address().port}` };
}
/** Only this server counts as public. */
const only = (site) => ({ hostProblem: (url) => (url.port === String(site.port) ? null : PRIVATE_ADDRESS), lookup: guardedLookup });
const refused = (err) => err.message.includes(PRIVATE_ADDRESS);

test('isPublicIp: private, local and reserved addresses are refused', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '255.255.255.255',
    '::1', '::', 'fe80::1', 'fc00::1', 'fd00:ec2::254', 'ff02::1', '::ffff:127.0.0.1', '::ffff:10.0.0.1', '64:ff9b::7f00:1', '2002:7f00:1::', '2001:db8::1', 'not an ip']) {
    assert.equal(isPublicIp(ip), false, ip);
  }
  for (const ip of ['8.8.8.8', '172.32.0.1', '100.128.0.1', '1.1.1.1', '2606:4700:4700::1111', '2a00:1450:4001::1']) assert.equal(isPublicIp(ip), true, ip);
});

test('the input rule: public names pass, private ones and other ways to write them do not', () => {
  for (const url of ['https://example.com', 'http://www.example.co.uk/path?x=1', 'https://8.8.8.8/']) assert.equal(isPublicWebUrl(url), true, url);
  for (const url of ['http://169.254.169.254/latest/meta-data', 'http://localhost:5000', 'http://localhost./', 'http://app.localhost', 'http://redis', 'http://db.internal', 'http://printer.local',
    'http://2130706433/', 'http://0x7f.1/', 'http://0177.0.0.1/', 'http://[::1]/', 'http://[::ffff:127.0.0.1]/', 'http://user@127.0.0.1/', 'ftp://example.com', 'http://', 'nonsense']) {
    assert.equal(isPublicWebUrl(url), false, url);
  }
  assert.equal(hostProblem('127.0.0.1'), PRIVATE_ADDRESS);
  assert.throws(() => assertAllowed('file:///etc/passwd'), refused);
});

test('a name that resolves to a private address is refused by the connection itself', async (t) => {
  const site = await serve(t, (req, res) => res.end('secret'));
  // The name check is skipped here, so only the lookup can refuse
  const guard = { hostProblem: () => null, lookup: guardedLookup };
  await assert.rejects(fetchText(`http://localhost:${site.port}/`, { guard }), refused);
  assert.deepEqual(site.hits, []);
});

test('pages, sitemaps and the browser refuse a private address before any request', async (t) => {
  const site = await serve(t, (req, res) => res.end('secret'));
  await assert.rejects(fetchText(site.url), refused);
  await assert.rejects(fetchSitemapUrls(`${site.url}/sitemap.xml`), refused);
  await assert.rejects(fetchRenderedHtml(site.url), refused);
  assert.deepEqual(site.hits, []);
});

test('a redirect into the private network is refused, a redirect within the site is followed', async (t) => {
  const inside = await serve(t, (req, res) => res.end('secret'));
  const site = await serve(t, (req, res) => {
    if (req.url === '/out') return res.writeHead(302, { location: `${inside.url}/admin` }).end();
    if (req.url === '/old') return res.writeHead(301, { location: '/new#part' }).end();
    if (req.url === '/loop') return res.writeHead(302, { location: '/loop' }).end();
    if (req.url === '/missing') return res.writeHead(404).end();
    res.writeHead(200, { 'content-encoding': 'gzip' });
    return res.end(zlib.gzipSync('Hello, grüß dich'));
  });
  const guard = only(site);
  await assert.rejects(fetchWithFinalUrl(`${site.url}/out`, { guard }), refused);
  assert.deepEqual(inside.hits, []);
  assert.deepEqual(await fetchWithFinalUrl(`${site.url}/old`, { guard }), { text: 'Hello, grüß dich', finalUrl: `${site.url}/new` });
  await assert.rejects(fetchWithFinalUrl(`${site.url}/loop`, { guard }), /redirects too often/);
  await assert.rejects(fetchWithFinalUrl(`${site.url}/missing`, { guard }), /returned 404/);
});

test('a site that does not answer in time is given up', async (t) => {
  const site = await serve(t, () => {});
  await assert.rejects(fetchText(site.url, { guard: only(site), timeoutMs: 100 }), /timeout|abort/i);
});

test('the proxy of the headless browser opens the public site and refuses the rest, also as a tunnel', async (t) => {
  const inside = await serve(t, (req, res) => res.end('secret'));
  const site = await serve(t, (req, res) => res.end('page'));
  const proxy = await startGuardProxy(only(site));
  t.after(proxy.close);
  const { port } = new URL(proxy.url);
  const viaProxy = (url) => new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path: url, agent: false }, async (res) => {
      let body = '';
      for await (const part of res) body += part;
      resolve([res.statusCode, body]);
    }).on('error', reject);
  });
  const tunnel = (target) => new Promise((resolve, reject) => {
    const socket = net.connect(Number(port), '127.0.0.1', () => socket.write(`CONNECT ${target} HTTP/1.1\r\nHost: ${target}\r\n\r\n`));
    socket.once('data', (d) => { resolve(String(d).split('\r\n')[0]); socket.destroy(); }).on('error', reject);
  });
  assert.deepEqual(await viaProxy(`${site.url}/a`), [200, 'page']);
  assert.deepEqual(await viaProxy(`${inside.url}/a`), [403, '']);
  assert.match(await tunnel(`127.0.0.1:${site.port}`), /200/);
  assert.match(await tunnel(`127.0.0.1:${inside.port}`), /403/);
  assert.deepEqual(inside.hits, []);
});
