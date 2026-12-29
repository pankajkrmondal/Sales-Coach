// Package 2C (28 Dec 2026): self sign-up is off unless somebody turns it on (item 19), and the product overview answers (item 24).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from '../helpers/fakeDb.js';
import { call } from '../helpers/call.js';
import config from '../../config/index.js';
import router from '../../routes/index.js';
import { getProductOverview } from '../../controllers/admin.controller.js';
import { signupEnabled } from '../../services/auth/signup.service.js';
import { adminOverview } from '../../services/scoring/overview.service.js';

const PID = '11111111-1111-4111-8111-111111111111';
const pending = { id: 'u9', name: 'Nina New', role: 'learner', status: 'pending', source: 'self_signup', email_verified_at: new Date(), created_at: new Date(), organization_id: 'org', organization: { name: 'Org' }, enrollments: [] };
const signups = async (userId) => (await adminOverview({ id: userId, role: 'super_admin', organization_id: 'org' })).actions.filter((a) => a.kind === 'signup');

test('sign-up is off by default, and the switch in the database wins', async (t) => {
  assert.equal(config.signup.enabledDefault, false);
  const db = fakeDb(t, { app_settings: [] });
  assert.equal(await signupEnabled(), false);
  db.rows.app_settings.push({ key: 'signup_enabled', value: true });
  assert.equal(await signupEnabled(), true);
});

test('Home lists no sign-ups while sign-up is off', async (t) => {
  fakeDb(t, { users: [{ ...pending }], app_settings: [] });
  assert.deepEqual(await signups('admin-off'), []);
});

test('Home lists waiting sign-ups while sign-up is on', async (t) => {
  fakeDb(t, { users: [{ ...pending }], app_settings: [{ key: 'signup_enabled', value: true }] });
  assert.equal((await signups('admin-on'))[0]?.userId, 'u9');
});

test('the product overview: the route gives the name that its access check and its answer read', async (t) => {
  const paths = router.stack.map((l) => l.route?.path).filter((p) => /^\/admin\/products\/:\w+\/overview$/.test(p || ''));
  assert.deepEqual(paths, ['/admin/products/:productId/overview']);
  fakeDb(t, { products: [{ id: PID, organization_id: 'org', name: 'Demo', status: 'draft', programs: [], sources: [] }] });
  const res = await call(getProductOverview, { user: { role: 'super_admin' }, params: { productId: PID } });
  assert.equal(res.status, 200);
  assert.equal(res.product.id, PID);
});
