// Package 8A (29 Dec 2026): the old admin is switched off. What the server allows after that.
import '../helpers/fakeAI.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from '../helpers/fakeDb.js';
import router from '../../routes/index.js';
import { startStep } from '../../services/products/productAdmin.service.js';

const PID = '11111111-1111-4111-8111-111111111111';
const routeOf = (method, path) => router.stack.find((l) => l.route?.path === path && l.route.methods[method]).route;
/** Does the role check of this route let the role in? */
function letsIn(method, path, role) {
  let error;
  routeOf(method, path).stack[2].handle({ user: { role, status: 'active' } }, {}, (e) => { error = e; });
  return !error;
}

test('only a Super Admin builds an AI buyer; the others still read, edit and approve buyers', () => {
  const path = '/admin/products/:productId/personas';
  assert.equal(letsIn('post', path, 'super_admin'), true);
  for (const role of ['company_admin', 'product_manager']) {
    assert.equal(letsIn('post', path, role), false, role);
    assert.equal(letsIn('get', path, role), true, role);
    assert.equal(letsIn('patch', '/admin/personas/:id', role), true, role);
    assert.equal(letsIn('post', '/admin/personas/:id/status', role), true, role);
  }
});

test('building all buyers from the presets is refused as well, before anything is read', async (t) => {
  fakeDb(t, { products: [] });
  for (const role of ['company_admin', 'product_manager']) {
    await assert.rejects(startStep({ id: 'u', role }, PID, 'personas'), { statusCode: 403 }, role);
  }
});

test('the product status can only be set back to draft: going live has its own checks', () => {
  const path = '/admin/products/:productId/status';
  assert.equal(letsIn('patch', path, 'company_admin'), false);
  // The body check is the last step before the controller
  const check = routeOf('patch', path).stack.at(-2).handle;
  const errorFor = (status) => {
    let error;
    try { check({ body: { status }, query: {}, params: { productId: PID } }, {}, (e) => { error = e; }); } catch (e) { error = e; }
    return error;
  };
  assert.equal(errorFor('draft'), undefined);
  assert.ok(errorFor('published'));
});
