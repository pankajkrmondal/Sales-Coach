import test from 'node:test';
import assert from 'node:assert/strict';
import { cacheKey, goLiveItems, perLearner, scopeFor, stageOf } from '../../services/scoring/overview.service.js';

test('stageOf follows the learner through the three stages', () => {
  const base = { lessonsComplete: 0, courseComplete: false, overall: null, passMark: 80, certified: false };
  assert.equal(stageOf(base), 'not_started');
  assert.equal(stageOf({ ...base, lessonsComplete: 3 }), 'learning');
  assert.equal(stageOf({ ...base, lessonsComplete: 30, courseComplete: true }), 'practise');
  assert.equal(stageOf({ ...base, lessonsComplete: 30, courseComplete: true, overall: 79 }), 'practise');
  assert.equal(stageOf({ ...base, lessonsComplete: 30, courseComplete: true, overall: 80 }), 'certification');
  assert.equal(stageOf({ ...base, certified: true }), 'certified');
});

test('stageOf puts learners with Sales training left in the sales stage', () => {
  const base = { lessonsComplete: 30, courseComplete: true, overall: null, passMark: 80, certified: false };
  assert.equal(stageOf({ ...base, salesComplete: false }), 'sales');
  assert.equal(stageOf({ ...base, salesComplete: true }), 'practise');
  assert.equal(stageOf({ ...base, courseComplete: false, salesComplete: false }), 'learning');
  assert.equal(stageOf(base), 'practise');
});

// ── F-23: the admin Home on /admin/overview ──────────────────────────

test('scopeFor: a Super Admin sees every company or the one chosen; a Company Admin only their own', async () => {
  const superAdmin = { id: 's1', role: 'super_admin', organization_id: 'own' };
  assert.deepEqual(await scopeFor(superAdmin), { isSuper: true, orgIds: null, productIds: null });
  assert.deepEqual(await scopeFor(superAdmin, 'org-b'), { isSuper: true, orgIds: ['org-b'], productIds: null });
  const companyAdmin = { id: 'c1', role: 'company_admin', organization_id: 'org-a' };
  assert.deepEqual(await scopeFor(companyAdmin), { isSuper: false, orgIds: ['org-a'], productIds: null });
  // A Company Admin asking for another company still gets their own
  assert.deepEqual(await scopeFor(companyAdmin, 'org-b'), { isSuper: false, orgIds: ['org-a'], productIds: null });
});

test('goLiveItems lists only products whose every module is approved, waiting since the last approval', () => {
  const items = goLiveItems([
    { id: 'p1', name: 'Ready one', step: 'ready', modules: [{ readyAt: new Date('2026-12-10') }, { readyAt: new Date('2026-12-12') }] },
    { id: 'p2', name: 'In review', step: 'review', modules: [{ readyAt: new Date('2026-12-11') }] },
    { id: 'p3', name: 'Live', step: 'live', modules: [] },
    { id: 'p4', name: 'Ready, no dates', step: 'ready', modules: [{ readyAt: null }] },
  ]);
  assert.equal(items.length, 2);
  assert.deepEqual(items.map((i) => [i.kind, i.productId, i.product]), [['go_live', 'p1', 'Ready one'], ['go_live', 'p4', 'Ready, no dates']]);
  assert.deepEqual(items[0].since, new Date('2026-12-12'));
  assert.equal(items[1].since, null);
});

test('perLearner divides the spend by active learners, to the cent, and gives null with nobody active', () => {
  assert.equal(perLearner(10, 4), 2.5);
  assert.equal(perLearner(10, 3), 3.33);
  assert.equal(perLearner(0, 5), 0);
  assert.equal(perLearner(12.5, 0), null);
});

test('cacheKey keeps users and chosen companies apart', () => {
  const a = { id: 'u1' };
  const b = { id: 'u2' };
  assert.equal(cacheKey(a), 'u1:all');
  assert.equal(cacheKey(a, undefined), cacheKey(a, null));
  assert.notEqual(cacheKey(a), cacheKey(a, 'org-b'));
  assert.notEqual(cacheKey(a, 'org-b'), cacheKey(b, 'org-b'));
});
