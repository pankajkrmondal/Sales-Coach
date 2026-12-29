// Plan items 15 and 18: the People status filter, and teams on a course the company was given.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from '../helpers/fakeDb.js';
import { createTeam, listUsers, updateTeam } from '../../services/users/users.service.js';

const OWNER = 'org-owner';
const CLIENT = 'org-client';
const admin = { id: 'boss', role: 'super_admin', organization_id: OWNER };

const user = (id, extra) => ({ id, name: id, email: `${id}@x.com`, role: 'learner', status: 'active', last_login_at: null, organization_id: CLIENT, ...extra });

/** CLIENT was given "given", owns "own", has lost "lost" and never had "other". */
function world(t, team = {}) {
  const product = (id, organization_id, companies = []) => ({ id, name: id, organization_id, companies: companies.map((c) => ({ organization_id: c })) });
  const teams = [{ id: 't1', name: 'North', organization_id: CLIENT, product_id: 'lost', members: [], ...team }];
  const db = fakeDb(t, {
    organizations: [{ id: OWNER, name: 'Owner', status: 'active' }, { id: CLIENT, name: 'Client', status: 'active' }],
    products: [product('given', OWNER, [CLIENT]), product('own', CLIENT), product('lost', OWNER), product('other', OWNER)],
    users: [
      user('signedIn', { last_login_at: new Date() }), user('invited'), user('off', { status: 'disabled' }), user('waiting', { status: 'pending' }),
      user('boss2', { role: 'sales_manager', last_login_at: new Date() }),
    ],
    teams,
    team_members: [],
    // The new team comes back with its (empty) relations
    'teams.create': ({ data }) => { const row = { id: 'new', members: [], ...data }; teams.push(row); return row; },
  });
  return { db, teams };
}

test('the status filter: each person is in exactly one group', async (t) => {
  world(t);
  const ids = async (status) => (await listUsers(admin, { orgId: CLIENT, status })).users.map((u) => u.id).sort();
  assert.deepEqual(await ids('invited'), ['invited']);
  assert.deepEqual(await ids('signed_in'), ['boss2', 'signedIn']);
  assert.deepEqual(await ids('disabled'), ['off']);
  assert.deepEqual(await ids('pending'), ['waiting']);
  assert.deepEqual(await ids('active'), ['boss2', 'invited', 'signedIn'], 'the old admin filters on the stored status');
  assert.equal((await ids()).length, 5);
});

test('a team can be made for a course the company owns or was given, not for another one', async (t) => {
  const { teams } = world(t);
  const make = (name, productId) => createTeam(admin, { organizationId: CLIENT, name, productId, managerIds: [], memberIds: [] });
  await make('A', 'given');
  assert.equal(teams.at(-1).product_id, 'given');
  await assert.rejects(make('B', 'other'), /does not have that course/);
});

test('a team can move to another course of the company', async (t) => {
  const { teams } = world(t);
  await updateTeam(admin, 't1', { productId: 'given' });
  assert.equal(teams[0].product_id, 'given');
  await assert.rejects(updateTeam(admin, 't1', { productId: 'other' }), /does not have that course/);
  assert.equal(teams[0].product_id, 'given');
});

test('a team whose company lost the course can still be renamed', async (t) => {
  const { teams } = world(t);
  await updateTeam(admin, 't1', { name: 'South', productId: 'lost' });
  assert.equal(teams[0].name, 'South');
  assert.equal(teams[0].product_id, 'lost');
});

test('a manager can become a member, and a member a manager', async (t) => {
  const { db } = world(t);
  const roles = () => db.rows.team_members.map((m) => `${m.user_id}:${m.role}`);
  await updateTeam(admin, 't1', { managerIds: ['boss2'], memberIds: ['invited'] });
  assert.deepEqual(roles().sort(), ['boss2:manager', 'invited:member']);
  await updateTeam(admin, 't1', { managerIds: [], memberIds: ['boss2'] });
  assert.deepEqual(roles(), ['boss2:member']);
});
