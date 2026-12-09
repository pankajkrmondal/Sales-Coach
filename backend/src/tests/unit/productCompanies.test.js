// Doc 15, Phase 3: products assigned to several companies, and text / JSON sources.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROLES } from '../../config/roles.js';
import { canPreviewProgram, programsAvailableTo } from '../../services/users/policy.js';
import { jsonToText } from '../../services/products/documents.service.js';

const OWNER = 'org-internal';
const CLIENT = 'org-client';
const user = (role, org, extra = {}) => ({ id: `${role}-${org}`, role, organization_id: org, status: 'active', ...extra });
const program = { product_id: 'p1', organization_id: OWNER };

test('programs open to a company: owned, or the product assigned to it', () => {
  assert.deepEqual(programsAvailableTo(CLIENT), {
    OR: [{ organization_id: CLIENT }, { product: { companies: { some: { organization_id: CLIENT } } } }],
  });
});

test('owner admins and assigned product managers preview the course', () => {
  assert.ok(canPreviewProgram(user(ROLES.COMPANY_ADMIN, OWNER), program, true));
  assert.ok(canPreviewProgram(user(ROLES.PRODUCT_MANAGER, OWNER, { productIds: ['p1'] }), program, true));
  assert.ok(!canPreviewProgram(user(ROLES.PRODUCT_MANAGER, OWNER, { productIds: ['p2'] }), program, true));
});

test('a company the product is assigned to: its admins preview, its learners and managers learn', () => {
  assert.ok(canPreviewProgram(user(ROLES.COMPANY_ADMIN, CLIENT), program, true));
  assert.ok(!canPreviewProgram(user(ROLES.LEARNER, CLIENT), program, true));
  assert.ok(!canPreviewProgram(user(ROLES.SALES_MANAGER, CLIENT), program, true));
  // A product manager of the client company is not assigned the owner's product
  assert.ok(!canPreviewProgram(user(ROLES.PRODUCT_MANAGER, CLIENT, { productIds: ['p1'] }), program, true));
});

test('a company the product is not assigned to previews nothing', () => {
  assert.ok(!canPreviewProgram(user(ROLES.COMPANY_ADMIN, CLIENT), program, false));
});

test('JSON sources become readable lines with their context', () => {
  const text = jsonToText(JSON.stringify({
    product: 'HR One',
    plans: [{ name: 'Basic', price_inr: 499, features: ['Payroll', 'Leave'] }, { name: 'Pro', price_inr: 999, notes: null }],
  }));
  assert.match(text, /^Product: HR One$/m);
  assert.match(text, /^Plans > 1 > Name: Basic$/m);
  assert.match(text, /^Plans > 1 > Price inr: 499$/m);
  assert.match(text, /^Plans > 1 > Features: Payroll, Leave$/m);
  assert.match(text, /^Plans > 2 > Name: Pro$/m);
  assert.doesNotMatch(text, /Notes/);
});

test('invalid JSON is refused with a clear message', () => {
  assert.throws(() => jsonToText('{ not json'), (err) => err.statusCode === 422 && /not valid JSON/.test(err.message));
});
