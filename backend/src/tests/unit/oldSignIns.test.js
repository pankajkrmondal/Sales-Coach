/** Item 46: a password change ends the older sign-ins, and new Super Admins choose their own password. */
import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import config from '../../config/index.js';
import { fakeDb } from '../helpers/fakeDb.js';
import { call } from '../helpers/call.js';

config.jwt.secret = 'test-secret';
const { authenticate, signToken } = await import('../../middleware/auth.js');
const { changePassword } = await import('../../controllers/auth.controller.js');
const { resetPassword, resendInvite } = await import('../../services/users/users.service.js');

const now = () => Math.floor(Date.now() / 1000);
const person = (more = {}) => ({
  id: 'u1', email: 'asha@acme.in', name: 'Asha', role: 'learner', status: 'active', organization_id: 'o1',
  organization: { name: 'Acme', status: 'active' }, password_hash: bcrypt.hashSync('Old-password-1', 4), must_change_password: false, ...more,
});
const boss = { id: 'admin', role: 'super_admin', organization_id: 'o0' };

/** What `authenticate` answers: 'in', or the status of its refusal. */
const signIn = (token) => new Promise((resolve) => {
  authenticate({ headers: { authorization: `Bearer ${token}` }, originalUrl: '/api/auth/me' }, {}, (err) => resolve(err ? err.statusCode : 'in'));
});
const issued = (iat) => jwt.sign({ sub: 'u1', role: 'learner', iat }, config.jwt.secret, { expiresIn: '8h' });

test('a sign-in from before the password change is refused, a later one is not', async (t) => {
  const changed = now() - 60;
  fakeDb(t, { users: [person({ password_changed_at: new Date(changed * 1000 + 900) })] });
  assert.equal(await signIn(issued(changed - 1)), 401);
  assert.equal(await signIn(issued(changed)), 'in'); // the same second: a token has no milliseconds
  assert.equal(await signIn(issued(changed + 1)), 'in');
});

test('somebody who never changed the password stays signed in', async (t) => {
  fakeDb(t, { users: [person({ password_changed_at: null })] });
  assert.equal(await signIn(issued(now() - 3600)), 'in');
});

test('changing your own password ends the old sign-in and returns a new one', async (t) => {
  const db = fakeDb(t, { users: [person()] });
  const old = issued(now() - 60);
  assert.equal(await signIn(old), 'in');
  const { token, user } = await call(changePassword, { user: db.rows.users[0], body: { currentPassword: 'Old-password-1', newPassword: 'New-password-22' } });
  assert.equal(user.must_change_password, false);
  assert.equal(await signIn(old), 401);
  assert.equal(await signIn(token), 'in');
});

for (const [name, reset] of [['a password reset by an admin', resetPassword], ['a new invite', resendInvite]]) {
  test(`${name} ends the old sign-ins`, async (t) => {
    const db = fakeDb(t, { users: [person()], organizations: [{ id: 'o1', name: 'Acme' }] });
    const old = issued(now() - 60);
    await reset(boss, 'u1');
    assert.equal(db.rows.users[0].must_change_password, true);
    assert.equal(await signIn(old), 401);
    assert.equal(await signIn(signToken(db.rows.users[0])), 'in');
  });
}

/** Runs a script against the fake database and waits until it has closed the connection. */
async function run(t, file, args = []) {
  const { default: prisma } = await import('../../config/database.js');
  const { argv } = process;
  process.argv = ['node', file, ...args];
  t.after(() => { process.argv = argv; });
  t.mock.method(console, 'log', () => {});
  const { $disconnect } = prisma;
  t.after(() => { prisma.$disconnect = $disconnect; });
  const done = new Promise((resolve) => { prisma.$disconnect = async () => resolve(); });
  await import(`../../../${file}?${Math.random()}`);
  await done;
  assert.ok(!process.exitCode, 'the script failed');
}

test('create-superadmin: a new account must choose its own password', async (t) => {
  const db = fakeDb(t, { organizations: [{ id: 'o1' }] });
  await run(t, 'scripts/create-superadmin.mjs', ['new@acme.in', 'First-password-1']);
  assert.equal(db.rows.users[0].must_change_password, true);
});

test('create-superadmin: --reset-password asks for a new password and ends old sign-ins; without it nothing changes', async (t) => {
  const db = fakeDb(t, { users: [person()] });
  await run(t, 'scripts/create-superadmin.mjs', ['asha@acme.in', 'First-password-1']);
  assert.equal(db.rows.users[0].must_change_password, false);
  assert.ok(!db.rows.users[0].password_changed_at);
  await run(t, 'scripts/create-superadmin.mjs', ['asha@acme.in', 'First-password-1', '--reset-password']);
  assert.equal(db.rows.users[0].must_change_password, true);
  assert.equal(await signIn(issued(now() - 60)), 401);
});

test('seed: a new Super Admin must choose their own password, an existing one keeps theirs', async (t) => {
  const { adminEmails, adminPassword } = config.seed;
  Object.assign(config.seed, { adminEmails: ['asha@acme.in', 'new@acme.in'], adminPassword: 'First-password-1' });
  t.after(() => Object.assign(config.seed, { adminEmails, adminPassword }));
  const db = fakeDb(t, { users: [person()] });
  await run(t, 'prisma/seed.js');
  const [asha, added] = ['asha@acme.in', 'new@acme.in'].map((email) => db.rows.users.find((u) => u.email === email));
  assert.equal(asha.must_change_password, false);
  assert.equal(added.must_change_password, true);
});
