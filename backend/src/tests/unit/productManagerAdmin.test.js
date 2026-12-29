// Package 6C (28 Dec 2026): what a Product Manager needs from the server in the new admin.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from '../helpers/fakeDb.js';
import { call } from '../helpers/call.js';
import router from '../../routes/index.js';
import { getProgramSettings } from '../../controllers/products.controller.js';
import { adminOverview } from '../../services/scoring/overview.service.js';

const MINE = '11111111-1111-4111-8111-111111111111';
const OTHER = '33333333-3333-4333-8333-333333333333';
const manager = (id) => ({ id, role: 'product_manager', organization_id: 'org', productIds: [MINE] });
const db = (t) => fakeDb(t, {
  products: [MINE, OTHER].map((id) => ({ id, name: 'Demo', organization_id: 'org', status: 'draft', programs: [{ id: `prog-${id}`, settings: {} }] })),
  'product_companies.findUnique': { product_id: MINE },
});

/** Does the role check of this route let the role in? */
function letsIn(method, path, role) {
  const { route } = router.stack.find((l) => l.route?.path === path && l.route.methods[method]);
  const RoleCheck = route.stack[2].handle; // after authenticate and requireActive
  let error;
  RoleCheck({ user: { role, status: 'active' } }, {}, (e) => { error = e; });
  return !error;
}

test('the certification rules: a Product Manager reads those of an assigned product only', async (t) => {
  db(t);
  const path = '/admin/products/:productId/program-settings';
  assert.equal(letsIn('get', path, 'product_manager'), true);
  assert.equal(letsIn('patch', path, 'product_manager'), false);
  assert.equal(letsIn('get', path, 'sales_manager'), false);
  const res = await call(getProgramSettings, { user: manager('pm-rules'), params: { productId: MINE } });
  assert.equal(res.productId, MINE);
  await assert.rejects(call(getProgramSettings, { user: manager('pm-rules'), params: { productId: OTHER } }), { statusCode: 404 });
});

test('Home does not ask a Product Manager to go live: only a Super Admin can', async (t) => {
  const modules = [{ id: 'm1', title: 'One', sort_order: 1, status: 'published', kind: 'product', approved_at: new Date(), created_at: new Date(), lessons: [{ id: 'l1', status: 'approved' }], questions: [] }];
  fakeDb(t, { 'products.findMany': [{ id: MINE, name: 'Demo', organization_id: 'org', status: 'draft', sources: [], content_updates: [], programs: [{ id: 'prog', settings: {}, modules }] }] });
  const kinds = async (user) => (await adminOverview(user)).actions.map((a) => a.kind);
  assert.ok((await kinds({ id: 'sa-home', role: 'super_admin', organization_id: 'org' })).includes('go_live'));
  assert.ok(!(await kinds(manager('pm-home'))).includes('go_live'));
});
