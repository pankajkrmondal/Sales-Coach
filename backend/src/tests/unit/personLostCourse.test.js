// Plan item 11: a person whose company lost their course can still be edited.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from '../helpers/fakeDb.js';
import { updateUser } from '../../services/users/users.service.js';

const OWNER = 'org-owner';
const CLIENT = 'org-client';
const admin = { id: 'boss', role: 'super_admin', organization_id: OWNER };

/** Asha (CLIENT) is on "lost", which CLIENT no longer has. "open" is still open to CLIENT, "other" never was. */
function world(t) {
  const enrollments = [{ id: 'e1', user_id: 'asha', program_id: 'lost' }];
  const program = (id, companies) => ({
    id, name: id, organization_id: OWNER, product: { companies: companies.map((organization_id) => ({ organization_id })) },
    enrollments: enrollments.filter((e) => e.program_id === id),
  });
  const users = [{ id: 'asha', name: 'Asha', role: 'learner', status: 'active', organization_id: CLIENT }];
  fakeDb(t, { users, enrollments, programs: [program('lost', []), program('open', [CLIENT]), program('other', [])], product_assignments: [], team_members: [] });
  return { users, courses: () => enrollments.map((e) => e.program_id).sort() };
}

test('the name changes and the lost course stays', async (t) => {
  const { users, courses } = world(t);
  await updateUser(admin, 'asha', { name: 'Asha Rao', programIds: ['lost'] });
  assert.equal(users[0].name, 'Asha Rao');
  assert.deepEqual(courses(), ['lost']);
});

test('a course of the company can be added next to it, and the lost one can be taken away', async (t) => {
  const { courses } = world(t);
  await updateUser(admin, 'asha', { programIds: ['lost', 'open'] });
  assert.deepEqual(courses(), ['lost', 'open']);
  await updateUser(admin, 'asha', { programIds: ['open'] });
  assert.deepEqual(courses(), ['open']);
});

test('a course that is not open to the company and that they never had is refused', async (t) => {
  const { courses } = world(t);
  await assert.rejects(updateUser(admin, 'asha', { programIds: ['lost', 'other'] }), /One of the courses was not found/);
  assert.deepEqual(courses(), ['lost']);
});
