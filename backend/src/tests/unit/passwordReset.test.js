/** G-08: "Forgot password?" by email. No email leaves this computer: Microsoft Graph is a pretend one. */
import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import config from '../../config/index.js';
import logger from '../../config/logger.js';
import { fakeDb } from '../helpers/fakeDb.js';
import { call } from '../helpers/call.js';

config.jwt.secret = 'test-secret';
const { authenticate } = await import('../../middleware/auth.js');
const { forgotPassword, resetPassword, signupStatus } = await import('../../controllers/auth.controller.js');
const { sendResetCode } = await import('../../services/auth/passwordReset.service.js');
const { checkCode, createCode, PURPOSE } = await import('../../services/auth/emailCode.service.js');
const { verifyEmail } = await import('../../services/auth/signup.service.js');

const NEW = 'New-password-22';
const person = (more = {}) => ({
  id: 'u1', email: 'asha@acme.in', name: 'Asha', role: 'learner', status: 'active', source: 'admin', organization_id: 'o1', email_verified_at: null,
  organization: { name: 'Acme', status: 'active' }, password_hash: bcrypt.hashSync('Old-password-1', 4), must_change_password: true, password_changed_at: null, ...more,
});
/** Rows as the database makes them, with its default for attempts. */
const withDefaults = (db) => db.rows.email_verifications.forEach((r) => { r.attempts ??= 0; r.used_at ??= null; });

/** Turns the pretend mail server on; returns the emails that were sent. */
function mail(t, send = async () => ({ ok: true, status: 202, json: async () => ({}) })) {
  const [before, realFetch] = [{ ...config.email }, globalThis.fetch];
  Object.assign(config.email, { msTenantId: 't', msClientId: 'c', msClientSecret: 's', sender: 'coach@acme.in', redirectTo: '' });
  const sent = [];
  globalThis.fetch = async (url, options) => {
    if (String(url).includes('/oauth2/')) return { ok: true, json: async () => ({ access_token: 'x', expires_in: 3600 }) };
    const { message } = JSON.parse(options.body);
    sent.push({ to: message.toRecipients[0].emailAddress.address, subject: message.subject, text: message.body.content });
    return send();
  };
  t.after(() => { Object.assign(config.email, before); globalThis.fetch = realFetch; });
  return sent;
}
const codeIn = (email) => email.text.match(/\b\d{6}\b/)[0];
const other = (code) => (code === '000000' ? '111111' : '000000');
const reset = (code, more = {}) => call(resetPassword, { body: { email: 'asha@acme.in', code, newPassword: NEW, ...more } });
const REFUSED = { statusCode: 400, message: /not correct or has expired/ };
const signIn = (token) => new Promise((resolve) => {
  authenticate({ headers: { authorization: `Bearer ${token}` }, originalUrl: '/api/auth/me' }, {}, (err) => resolve(err ? err.statusCode : 'in'));
});
async function withCode(t, more) {
  const sent = mail(t);
  const db = fakeDb(t, { users: [person(more)] });
  await sendResetCode(' ASHA@acme.in ');
  withDefaults(db);
  return { db, sent, code: codeIn(sent[0]) };
}

test('the code sets a new password, signs in, ends old sign-ins and works once', async (t) => {
  const { db, sent, code } = await withCode(t);
  assert.equal(sent[0].to, 'asha@acme.in');
  assert.ok(!sent[0].subject.includes(code));
  assert.equal(db.rows.email_verifications[0].purpose, 'password_reset');
  const old = jwt.sign({ sub: 'u1', role: 'learner', iat: Math.floor(Date.now() / 1000) - 60 }, config.jwt.secret, { expiresIn: '8h' });

  const { token, user } = await reset(code);
  assert.equal(user.must_change_password, false);
  assert.ok(await bcrypt.compare(NEW, db.rows.users[0].password_hash));
  assert.equal(await signIn(token), 'in');
  assert.equal(await signIn(old), 401);

  const [entry] = db.rows.activity_log;
  assert.equal(entry.changes_summary, 'password reset with a code by email');
  assert.ok(!JSON.stringify(entry).includes(code) && !JSON.stringify(entry).includes(NEW));
  await assert.rejects(reset(code, { newPassword: 'Another-one-3' }), REFUSED);
});

test('the answer is the same for every email, and does not wait for the mail server', async (t) => {
  let release;
  const sent = mail(t, () => new Promise((r) => { release = () => r({ ok: true, status: 202, json: async () => ({}) }); }));
  fakeDb(t, { users: [person()] });
  const known = await call(forgotPassword, { body: { email: 'asha@acme.in' } });
  const unknown = await call(forgotPassword, { body: { email: 'nobody@acme.in' } });
  assert.deepEqual(known, unknown);
  for (let i = 0; i < 50 && !release; i += 1) await new Promise((r) => { setTimeout(r, 5); });
  assert.equal(sent.length, 1);
  release();
});

for (const [who, more] of [
  ['a person who is turned off', { status: 'disabled' }],
  ['a person who waits for approval', { status: 'pending' }],
  ['a person of a company that is off', { organization: { name: 'Acme', status: 'disabled' } }],
  ['a sign-up that never verified the email', { source: 'self_signup' }],
]) {
  test(`no email and no code for ${who}`, async (t) => {
    const sent = mail(t);
    const db = fakeDb(t, { users: [person(more)] });
    await sendResetCode('asha@acme.in');
    assert.equal(sent.length, 0);
    assert.equal(db.rows.email_verifications.length, 0);
  });
}

test('a person who is turned off after the email cannot use the code', async (t) => {
  const { db, code } = await withCode(t);
  db.rows.users[0].status = 'disabled';
  await assert.rejects(reset(code), REFUSED);
});

test('wrong, expired and unknown read the same; after 5 wrong codes the right one is refused too', async (t) => {
  const { db, code } = await withCode(t);
  await assert.rejects(reset(code, { email: 'nobody@acme.in' }), REFUSED);
  const row = db.rows.email_verifications[0];
  const expires = row.expires_at;
  row.expires_at = new Date(Date.now() - 1000);
  await assert.rejects(reset(code), REFUSED);
  row.expires_at = expires;
  for (let i = 0; i < 5; i += 1) await assert.rejects(reset(other(code)), REFUSED);
  await assert.rejects(reset(code), REFUSED);
  assert.ok(await bcrypt.compare('Old-password-1', db.rows.users[0].password_hash));
});

test('a weak or an unchanged password is refused, and the code can still be used', async (t) => {
  const { code } = await withCode(t);
  await assert.rejects(reset(code, { newPassword: 'onlyletters' }), /number/);
  await assert.rejects(reset(code, { newPassword: 'Old-password-1' }), /different/);
  assert.equal((await reset(code)).status, 200);
});

test('a second request within a minute sends nothing; a later code ends the first one', async (t) => {
  const { db, sent, code } = await withCode(t);
  await sendResetCode('asha@acme.in');
  assert.equal(sent.length, 1);
  db.rows.email_verifications[0].created_at = new Date(Date.now() - 61_000);
  await sendResetCode('asha@acme.in');
  withDefaults(db);
  assert.equal(sent.length, 2);
  if (codeIn(sent[1]) !== code) await assert.rejects(reset(code), REFUSED);
  assert.equal((await reset(codeIn(sent[1]))).status, 200);
});

test('a sign-up code never resets a password, and a reset code never verifies an email', async (t) => {
  const db = fakeDb(t, { users: [person()] });
  const signup = await createCode('u1', PURPOSE.SIGNUP);
  withDefaults(db);
  await assert.rejects(reset(signup), REFUSED);
  const forReset = await createCode('u1', PURPOSE.PASSWORD_RESET); // the sign-up code neither blocks nor ends
  withDefaults(db);
  if (forReset !== signup) await assert.rejects(verifyEmail({ email: 'asha@acme.in', code: forReset }), REFUSED);
  assert.ok(await checkCode('u1', PURPOSE.SIGNUP, signup));
});

test('sign-up still verifies an email with its code', async (t) => {
  const db = fakeDb(t, { users: [person({ source: 'self_signup', status: 'pending' })] });
  const code = await createCode('u1', PURPOSE.SIGNUP);
  withDefaults(db);
  await verifyEmail({ email: 'asha@acme.in', code });
  assert.ok(db.rows.users[0].email_verified_at);
  assert.ok(db.rows.email_verifications[0].used_at);
});

test('a mail server that fails: the answer stays the same, and the log has neither the code nor the email', async (t) => {
  const sent = mail(t, async () => ({ ok: false, status: 500, json: async () => ({}), text: async () => '' }));
  fakeDb(t, { users: [person()] });
  const lines = [];
  t.mock.method(logger, 'error', (...args) => { lines.push(JSON.stringify(args)); });
  assert.equal((await call(forgotPassword, { body: { email: 'asha@acme.in' } })).status, 200);
  const done = () => lines.some((l) => l.includes('Password reset email not sent'));
  for (let i = 0; i < 100 && !done(); i += 1) await new Promise((r) => { setTimeout(r, 5); });
  assert.ok(done());
  assert.ok(!lines.join().includes(codeIn(sent[0])) && !lines.join().includes('asha@acme.in'));
});

test('without a mail server the sign-in screen is told, and nothing is promised', async (t) => {
  const before = { ...config.email };
  Object.assign(config.email, { msTenantId: '', msClientId: '', msClientSecret: '', sender: '' });
  t.after(() => Object.assign(config.email, before));
  fakeDb(t, { users: [person()] });
  assert.equal((await call(signupStatus)).passwordReset, false);
  await assert.rejects(call(forgotPassword, { body: { email: 'asha@acme.in' } }), { statusCode: 503, message: /Ask your admin/ });
});
