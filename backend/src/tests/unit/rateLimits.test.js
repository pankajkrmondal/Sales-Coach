import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import config from '../../config/index.js';

config.jwt.secret = 'test-secret';
const limits = await import('../../middleware/rateLimits.js');
const { default: router } = await import('../../routes/index.js');

/** A small server that takes the caller's address from X-Forwarded-For, as behind the real proxy. */
async function server(t, ...handlers) {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  app.use((req, res, next) => { if (req.headers['x-user']) req.user = { id: req.headers['x-user'] }; next(); });
  app.post('/', ...handlers, (req, res) => res.json({ ok: true }));
  const http = app.listen(0, '127.0.0.1');
  await new Promise((r) => { http.once('listening', r); });
  t.after(() => { http.close(); http.closeAllConnections(); });
  const url = `http://127.0.0.1:${http.address().port}/`;
  return async ({ ip = '198.51.100.1', body = {}, headers = {} }) => {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip, ...headers }, body: JSON.stringify(body) });
    await res.text();
    return res.status;
  };
}
const times = async (n, fn) => { const out = []; for (let i = 0; i < n; i += 1) out.push(await fn(i)); return out; };

for (const name of ['loginLimiter', 'verifyLimiter']) {
  test(`${name}: 20 tries per person, 100 per address`, async (t) => {
    const send = await server(t, limits[name]);
    const ip = '198.51.100.7';
    assert.deepEqual(new Set(await times(20, () => send({ ip, body: { email: 'a@x.in' } }))), new Set([200]));
    assert.equal(await send({ ip, body: { email: ' A@X.in ' } }), 429); // the same person, written differently
    assert.equal(await send({ ip, body: { email: 'b@x.in' } }), 200); // a colleague in the same office
    assert.equal(await send({ ip: '198.51.100.8', body: { email: 'a@x.in' } }), 200); // nobody can lock another person out
    const more = await times(85, (i) => send({ ip, body: { email: `c${i}@x.in` } }));
    assert.equal(more.filter((s) => s === 200).length, 79); // 100 in all: 20 + 1 + 79
    assert.equal(more.at(-1), 429);
  });
}

test('assistant, role play and password change count per user, not per address', async (t) => {
  for (const [name, limit] of [['assistantLimiter', 10], ['roleplayLimiter', 15], ['passwordChangeLimiter', 20]]) {
    const send = await server(t, limits[name]);
    const codes = await times(limit + 1, () => send({ headers: { 'X-User': 'u1' } }));
    assert.equal(codes.filter((s) => s === 200).length, limit, name);
    assert.equal(codes.at(-1), 429, name);
    assert.equal(await send({ headers: { 'X-User': 'u2' } }), 200, name);
  }
});

test('the general limit counts per user only when the token is genuine', async (t) => {
  const send = await server(t, limits.apiLimiter);
  const as = (sub, secret = 'test-secret') => ({ Authorization: `Bearer ${jwt.sign({ sub }, secret)}` });
  await times(300, () => send({ headers: as('u1') }));
  assert.equal(await send({ headers: as('u1') }), 429);
  assert.equal(await send({ headers: as('u2') }), 200);
  assert.equal(await send({}), 200);
  // Made-up tokens all count for the address
  const forged = await times(300, (i) => send({ headers: as(`fake${i}`, 'another-secret') }));
  assert.equal(forged.filter((s) => s === 200).length, 299);
  assert.equal(forged.at(-1), 429);
});

test('an IPv6 network counts as one address', () => {
  const { addressKey } = limits;
  assert.equal(addressKey('2001:db8:1:2::1'), addressKey('2001:db8:1:2:aaaa:bbbb:cccc:dddd'));
  assert.equal(addressKey('2001:DB8:0001:2::1'), addressKey('2001:db8:1:2::9'));
  assert.notEqual(addressKey('2001:db8:1:2::1'), addressKey('2001:db8:1:3::1'));
  assert.equal(addressKey('2001:db8::1'), addressKey('2001:db8:0:0:5::'));
  assert.equal(addressKey('::ffff:198.51.100.7'), '198.51.100.7');
  assert.notEqual(addressKey('::ffff:c633:6407'), addressKey('::ffff:c633:6408'));
  assert.equal(addressKey('198.51.100.7'), '198.51.100.7');
  assert.equal(addressKey(undefined), 'unknown');
});

test('a password change is counted after the sign-in check', () => {
  const stack = router.stack.find((l) => l.route?.path === '/auth/change-password').route.stack.map((l) => l.handle);
  assert.ok(stack.indexOf(limits.passwordChangeLimiter) > 0);
  assert.equal(stack[0].name, 'authenticate');
});
