// Package 6B: functions that only the old admin had. Approving a sign-up, and stopping a build.
import '../helpers/fakeAI.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import prisma from '../../config/database.js';
import { fakeDb } from '../helpers/fakeDb.js';
import { call } from '../helpers/call.js';
import { approveUser } from '../../controllers/admin.controller.js';
import { stopAcademy } from '../../services/course/academy.service.js';
import { listUsers } from '../../services/users/users.service.js';

const ORG = 'org-1';
const boss = { id: 'boss', role: 'super_admin', organization_id: ORG };
const waiting = (id, more) => ({
  id, name: id, email: `${id}@x.com`, role: 'learner', status: 'pending', source: 'self_signup', email_verified_at: new Date(), organization_id: ORG, ...more,
});
const world = (t, users) => fakeDb(t, { organizations: [{ id: ORG, name: 'Client', status: 'active' }], users });
const approve = (user, userId) => call(approveUser, { user, params: { userId } });
const refused = (promise, statusCode) => assert.rejects(promise, { statusCode });

test('approving a sign-up lets the person in and is in the activity log', async (t) => {
  const db = world(t, [waiting('asha')]);
  await approve(boss, 'asha');
  assert.equal(db.rows.users[0].status, 'active');
  assert.equal(db.rows.users[0].approved_by, 'boss');
  const [e] = db.rows.activity_log;
  assert.deepEqual([e.action, e.resource_type, e.resource_id, e.organization_id, e.user_id], ['APPROVE', 'USER', 'asha', ORG, 'boss']);
  assert.deepEqual([e.before_state.status, e.after_state.status], ['pending', 'active']);
});

test('not approved: an email that was never confirmed, and a role above your own', async (t) => {
  const db = world(t, [waiting('asha', { email_verified_at: null }), waiting('peer', { role: 'company_admin', source: 'admin' })]);
  await refused(approve(boss, 'asha'), 409);
  await refused(approve({ id: 'ca', role: 'company_admin', organization_id: ORG }, 'peer'), 403);
  assert.deepEqual(db.rows.users.map((u) => u.status), ['pending', 'pending']);
});

test('the People list says whose email is not confirmed', async (t) => {
  world(t, [waiting('asha', { email_verified_at: null }), waiting('ben'), waiting('invited', { source: 'admin', email_verified_at: null, status: 'active' })]);
  const { users } = await listUsers(boss, { orgId: ORG });
  assert.deepEqual(users.map((u) => [u.id, u.email_unverified]), [['asha', true], ['ben', false], ['invited', false]]);
});

test('a build is asked to stop only while it runs', async (t) => {
  const products = [{ id: 'p1', onboarding: { academy: { state: 'running', heartbeat_at: new Date().toISOString() } } }];
  fakeDb(t, { products });
  const writes = [];
  const real = prisma.$executeRawUnsafe;
  prisma.$executeRawUnsafe = async (...args) => writes.push(args);
  t.after(() => { prisma.$executeRawUnsafe = real; });

  assert.deepEqual(await stopAcademy({ program: { product_id: 'p1' } }), { stopping: true });
  assert.deepEqual(writes[0].slice(1), ['p1', 'academy', '{"stop_requested":true}']);
  products[0].onboarding.academy.state = 'done';
  await assert.rejects(stopAcademy({ program: { product_id: 'p1' } }), /not running/);
});
