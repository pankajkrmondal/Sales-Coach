/**
 * Plan item 10: a website address may never lead into the server's own network
 * (this machine, private networks, or a cloud provider's internal address such as 169.254.169.254).
 *
 *   hostProblem / isPublicWebUrl   the address as typed, without a name lookup (input rules, each redirect)
 *   guardedLookup                  the name lookup of the connection itself. What was checked is what is connected to,
 *                                  so a name cannot answer with one address for the check and another for the request.
 *   startGuardProxy                the same check for the headless browser: its redirects, scripts and frames too
 */
import dns from 'node:dns';
import http from 'node:http';
import net from 'node:net';

export const PRIVATE_ADDRESS = 'This address is not a public website. Use the address people open in their browser.';

const blocked = new net.BlockList();
for (const [address, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]) blocked.addSubnet(address, bits, 'ipv4');
// Inside the public IPv6 range: test, tunnel and IPv4-in-IPv6 addresses
for (const [address, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]]) blocked.addSubnet(address, bits, 'ipv6');
const publicV6 = new net.BlockList();
publicV6.addSubnet('2000::', 3, 'ipv6');

/** Is this IP address on the public internet? */
export function isPublicIp(ip) {
  const family = net.isIP(ip);
  if (family === 4) return !blocked.check(ip, 'ipv4');
  if (family === 6) return publicV6.check(ip, 'ipv6') && !blocked.check(ip, 'ipv6');
  return false;
}

/** Why this host may not be opened, or null. Host as in URL.hostname, which also turns 2130706433 and 0x7f.1 into 127.0.0.1. */
export function hostProblem(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (net.isIP(host)) return isPublicIp(host) ? null : PRIVATE_ADDRESS;
  if (!host.includes('.') || /\.(localhost|local|internal)$/.test(host)) return PRIVATE_ADDRESS;
  return null;
}

/** For the input rules: an http(s) address whose host is not a private one. Names are looked up when the page is read. */
export function isPublicWebUrl(value) {
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) && !hostProblem(url.hostname);
  } catch {
    return false;
  }
}

/** dns.lookup that fails when any answer is private. Give it to every connection as its `lookup`. */
export function guardedLookup(hostname, options, callback) {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err);
    if (!addresses.length || addresses.some((a) => !isPublicIp(a.address))) return callback(new Error(PRIVATE_ADDRESS));
    return options.all ? callback(null, addresses) : callback(null, addresses[0].address, addresses[0].family);
  });
}

/** The two checks together. Tests pass their own guard, because their servers run on this computer. */
export const publicOnly = Object.freeze({ hostProblem: (url) => hostProblem(url.hostname), lookup: guardedLookup });

/** The address as a URL, or an error that says why it may not be opened. */
export function assertAllowed(value, guard = publicOnly) {
  const url = new URL(value);
  const problem = /^https?:$/.test(url.protocol) ? guard.hostProblem(url) : PRIVATE_ADDRESS;
  if (problem) throw new Error(`${url.origin === 'null' ? url.protocol : url.origin}: ${problem}`);
  return url;
}

/**
 * A small proxy on this computer that the headless browser sends everything through. It opens public addresses only.
 * @returns {Promise<{ url: string, close: () => void }>}
 */
export async function startGuardProxy(guard = publicOnly) {
  const server = http.createServer((req, res) => {
    const refuse = (status) => { if (res.headersSent) res.destroy(); else res.writeHead(status).end(); };
    let url;
    try {
      url = assertAllowed(req.url, guard);
    } catch {
      return refuse(403);
    }
    const headers = { ...req.headers };
    delete headers['proxy-connection'];
    const out = http.request(url, { method: req.method, headers, lookup: guard.lookup, agent: false }, (answer) => {
      res.writeHead(answer.statusCode, answer.headers);
      answer.on('error', () => res.destroy());
      answer.pipe(res);
    });
    out.on('error', () => refuse(502));
    res.on('close', () => out.destroy());
    return req.pipe(out);
  });
  // https and web sockets: the browser asks for a tunnel to host:port
  server.on('connect', (req, socket, head) => {
    socket.on('error', () => {});
    let url;
    try {
      url = assertAllowed(`https://${req.url}`, guard);
    } catch {
      return socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    }
    const host = url.hostname.replace(/^\[|\]$/g, '');
    let open = false;
    const out = net.connect({ host, port: Number(url.port) || 443, lookup: guard.lookup }, () => {
      open = true;
      socket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      if (head.length) out.write(head);
      out.pipe(socket);
      socket.pipe(out);
    });
    out.on('error', () => { if (open) socket.destroy(); else socket.end('HTTP/1.1 502 Bad Gateway\r\n\r\n'); });
    return socket.on('close', () => out.destroy());
  });
  await new Promise((resolve, reject) => { server.once('error', reject).listen(0, '127.0.0.1', resolve); });
  server.unref();
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => { server.close(); server.closeAllConnections(); } };
}
