// The Companies page says how many learners are on a course before it is taken away from their company (item 14, D8).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from '../helpers/fakeDb.js';
import { listCompanies } from '../../services/users/users.service.js';

const org = (id) => ({ id, name: id, slug: id, status: 'active', created_at: new Date(0), _count: { users: 3, products: 0, teams: 0 } });
const on = (company, product, role = 'learner') => ({ user: { organization_id: company, role }, program: { product_id: product } });

test('listCompanies: the learners on each course, per company', async (t) => {
  fakeDb(t, {
    'organizations.findMany': [org('a'), org('b')],
    'users.findMany': [{ id: 'u', name: 'Ann', email: 'a@e.com', status: 'active', organization_id: 'a' }],
    enrollments: [on('a', 'p1'), on('a', 'p1'), on('a', 'p2'), on('b', 'p1'), on('b', 'p1', 'company_admin')],
  });
  const [a, b] = await listCompanies();
  assert.deepEqual(a.learners, { p1: 2, p2: 1 });
  assert.deepEqual(b.learners, { p1: 1 });
  assert.equal(a.admins[0].name, 'Ann');
  assert.equal(a.users, 3);
});
