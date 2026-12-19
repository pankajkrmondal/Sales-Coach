// F-21 step 7: learners practise only with buyers the admin set up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUYERS_FROM_ADMIN, practiseRoles } from '../../services/roleplay/roleplay.service.js';

const role = (name) => ({ dimension: 'role', name, profile: {} });
const buyer = (r, extra = {}) => ({ id: `b-${r}`, role: r, is_certification: false, status: 'approved', ...extra });

test('practise roles (F-21): only roles with a practice buyer, in the segments order', () => {
  const segments = [role('CEO'), role('CFO'), role('CHRO'), { dimension: 'industry', name: 'CFO', profile: {} }];
  const roles = practiseRoles(segments, [buyer('CHRO'), buyer('CFO')]);
  assert.deepEqual(roles.map((r) => r.name), ['CFO', 'CHRO']);
});

test('practise roles (F-21): a certification buyer does not open a role for practice', () => {
  // MeraWork on 19 Dec: CEO has only a certification buyer, so its card goes
  assert.deepEqual(practiseRoles([role('CEO')], [buyer('CEO', { is_certification: true })]), []);
});

test('practise roles (F-21): no buyers, no roles; the refusal says who sets buyers up', () => {
  assert.deepEqual(practiseRoles([role('CEO')], []), []);
  assert.equal(BUYERS_FROM_ADMIN, 'Buyers are set up by your admin.');
});
