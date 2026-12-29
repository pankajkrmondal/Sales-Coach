// G-06, package 6E: a live course given to a company later (P5), and Sales modules that learners never see (P8).
import { fakeAI } from '../helpers/fakeAI.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Queue } from 'bullmq';
import Redis from 'ioredis';
import { ROLES } from '../../config/roles.js';
import { fakeDb } from '../helpers/fakeDb.js';
import { withStatusFields } from '../../services/admin/productStatus.service.js';
import { generateCourseOutline } from '../../services/course/outline.service.js';
import { goLive, sendLiveEmails } from '../../services/products/goLive.service.js';
import { setProductCompanies } from '../../services/products/productAdmin.service.js';
import { listCompanies } from '../../services/users/users.service.js';

Redis.prototype.connect = () => new Promise(() => {}); // no test here looks for a Redis server

const ADMIN = { id: 'sa', role: ROLES.SUPER_ADMIN, organization_id: 'own' };
const learner = (id, org, extra = {}) => ({ id, email: `${id}@test.example`, organization_id: org, role: ROLES.LEARNER, status: 'active', ...extra });

function world(t, { status = 'published', modules = [{ kind: 'product', status: 'published' }], notified = [], beta = 'active', given = ['own'] } = {}) {
  const program = { id: 'c1', type: 'sales', product_id: 'p1', organization_id: 'own', settings: { overall_pass_mark: 75, go_live: { at: 'then', notified_user_ids: notified } } };
  const ORGS = [{ id: 'own', name: 'Own', status: 'active' }, { id: 'beta', name: 'Beta', status: beta }];
  const db = fakeDb(t, {
    products: [{ id: 'p1', name: 'Demo', organization_id: 'own', status, organization: { name: 'Own' }, programs: [program] }],
    programs: [program],
    organizations: ORGS,
    product_companies: given.map((id) => ({ product_id: 'p1', organization_id: id })),
    modules: modules.map((m, i) => ({ id: `m${i}`, program_id: 'c1', sort_order: i + 1, ...m })),
    users: [learner('l1', 'beta'), learner('l2', 'beta'), learner('off', 'beta', { status: 'disabled' }), learner('boss', 'beta', { role: ROLES.COMPANY_ADMIN }), learner('l9', 'own')],
    enrollments: [{ user_id: 'l1', program_id: 'c1' }],
    'product_companies.findMany': () => db.rows.product_companies.map((c) => ({ ...c, organization: ORGS.find((o) => o.id === c.organization_id) })),
    // the lock on the course while a sent email is noted
    $queryRaw: [],
  });
  return db;
}
/** The job queue: what was added. `broken`: Redis is down. */
function queue(t, broken = false) {
  const jobs = [];
  const real = Queue.prototype.add;
  Queue.prototype.add = async (name, data) => {
    if (broken) throw new Error('no redis');
    jobs.push({ name, data });
    return { id: '1' };
  };
  t.after(() => { Queue.prototype.add = real; });
  return jobs;
}
const outbox = () => { const to = []; return { to, send: async (m) => { to.push(m.to); } }; };

test('P5: a live course given with "enrol and tell" enrols the learners and queues their emails', async (t) => {
  const db = world(t);
  const jobs = queue(t);
  const r = await setProductCompanies(ADMIN, 'p1', ['beta'], ['beta']);
  assert.equal(r.enrolled, 1); // l1 was enrolled before
  assert.equal(r.invited, 2);
  assert.deepEqual(db.rows.enrollments.map((e) => e.user_id), ['l1', 'l2']);
  assert.deepEqual(jobs, [{ name: 'live-emails', data: { productId: 'p1', userIds: ['l1', 'l2'] } }]);
});

test('P5: without the tick nobody is enrolled and nothing is sent', async (t) => {
  const db = world(t);
  const jobs = queue(t);
  const r = await setProductCompanies(ADMIN, 'p1', ['beta']);
  assert.equal(r.enrolled + r.invited, 0);
  assert.equal(db.rows.enrollments.length, 1);
  assert.deepEqual(jobs, []);
});

test('P5: refused, with nothing changed, for a course that is not live, a company that is off or one not on the list', async (t) => {
  for (const [options, ids, tell, message] of [
    [{ status: 'draft' }, ['beta'], ['beta'], /not live/],
    [{ beta: 'disabled' }, ['beta'], ['beta'], /turned off/],
    [{}, [], ['beta'], /does not have this course/],
  ]) {
    await t.test(String(message), async (t2) => {
      const db = world(t2, options);
      const jobs = queue(t2);
      await assert.rejects(setProductCompanies(ADMIN, 'p1', ids, tell), message);
      assert.equal(db.rows.product_companies.length, 1);
      assert.deepEqual(jobs, []);
    });
  }
});

test('P5: go live does not wait for its emails', async (t) => {
  const db = world(t, { status: 'draft' });
  db.rows.teams.push({ id: 't1', organization_id: 'beta', members: [{ user_id: 'l1' }, { user_id: 'boss' }] });
  const jobs = queue(t);
  const r = await goLive(ADMIN, 'p1', { organizationIds: ['beta'], inviteTeamIds: ['t1'] });
  assert.equal(r.invited, 1);
  assert.deepEqual(jobs.map((j) => j.data.userIds), [['l1']]);
});

test('P5: the emails: each learner once, only who can open the course, and the rules stay', async (t) => {
  const db = world(t, { given: ['own', 'beta'], notified: ['l9'] });
  const box = outbox();
  await sendLiveEmails({ productId: 'p1', userIds: ['l1', 'l2', 'off', 'l9'] }, box.send);
  await sendLiveEmails({ productId: 'p1', userIds: ['l1', 'l2'] }, box.send);
  assert.deepEqual(box.to, ['l1@test.example', 'l2@test.example']);
  assert.deepEqual(db.rows.programs[0].settings, { overall_pass_mark: 75, go_live: { at: 'then', notified_user_ids: ['l9', 'l1', 'l2'] } });
});

test('P5: nobody is told once the company lost the course', async (t) => {
  world(t);
  const box = outbox();
  await sendLiveEmails({ productId: 'p1', userIds: ['l1'] }, box.send);
  assert.deepEqual(box.to, []);
});

test('P5: one failed email stops no other, and only that one is tried again', async (t) => {
  world(t, { given: ['own', 'beta'] });
  const to = [];
  let broken = true;
  const send = async (m) => {
    if (broken && m.to.startsWith('l1')) throw new Error('mail server');
    to.push(m.to);
  };
  const job = { productId: 'p1', userIds: ['l1', 'l2'] };
  await assert.rejects(sendLiveEmails(job, send), /1 of 2/);
  broken = false;
  await sendLiveEmails(job, send);
  assert.deepEqual(to, ['l2@test.example', 'l1@test.example']);
});

test('P5: the company list says how many active learners each company has', async (t) => {
  const users = [learner('l1', 'beta'), learner('l2', 'beta'), learner('off', 'beta', { status: 'disabled' }), learner('boss', 'beta', { role: ROLES.COMPANY_ADMIN })];
  fakeDb(t, { users, organizations: [{ id: 'beta', name: 'Beta', status: 'active', _count: { users: 4, products: 0, teams: 0 } }] });
  const orgs = await listCompanies();
  assert.equal(orgs.find((o) => o.id === 'beta').active_learners, 2);
});

test('P8: a Sales module that is not approved does not block go live; a Product knowledge module does', async (t) => {
  await t.test('sales', async (t2) => {
    world(t2, { status: 'draft', modules: [{ kind: 'product', status: 'published' }, { kind: 'skills', status: 'draft' }] });
    queue(t2);
    assert.equal((await goLive(ADMIN, 'p1', { organizationIds: [], inviteTeamIds: [] })).status, 'published');
  });
  for (const modules of [[{ kind: 'segment', status: 'draft' }, { kind: 'skills', status: 'published' }], [{ kind: 'skills', status: 'published' }]]) {
    await t.test(`${modules.length} modules`, async (t2) => {
      world(t2, { status: 'draft', modules });
      await assert.rejects(goLive(ADMIN, 'p1', { organizationIds: [], inviteTeamIds: [] }), /Approve every module/);
    });
  }
});

test('P8: the step and the counts of a product leave its Sales modules out', () => {
  const module = (id, kind, status) => ({ id, kind, status, sort_order: 1, created_at: new Date(), lessons: [{ status: 'approved' }] });
  const step = (...modules) => withStatusFields({ status: 'draft', onboarding: {}, programs: [{ modules }] });
  const ready = step(module('a', 'product', 'published'), module('b', 'skills', 'outline_approved'));
  assert.equal(ready.step, 'ready');
  assert.equal(ready.modules.length, 1);
  assert.equal(step(module('a', 'product', 'outline_approved'), module('b', 'skills', 'draft')).step, 'review');
});

test('P8: a new course plan has no Sales modules, also when the AI proposes one', async (t) => {
  const product = { id: 'p1', name: 'Demo', slug: 'demo', settings: {}, organization_id: 'own' };
  const db = fakeDb(t, { programs: [{ id: 'c1', name: 'Demo path', organization_id: 'own', product, rubric_dimensions: [] }] });
  const plan = (title, kind) => ({ title, kind, summary: 'S', objectives: ['O'], concepts: [{ name: 'C', description: 'D' }], segment_tags: [], lessons: [{ title: 'L', focus: 'F', source_pages: [], objection_categories: [] }] });
  const ai = fakeAI(t, ({ body }) => ({ modules: JSON.stringify(body).includes('"skills"') ? [plan('Closing', 'skills')] : [plan('Basics', 'product')] }));
  await generateCourseOutline({ programId: 'c1' });
  assert.deepEqual(db.rows.modules.map((m) => [m.title, m.kind]), [['Basics', 'product']]);
  const sent = JSON.stringify(ai.requests[0].body);
  assert.match(sent, /never plan a module about sales technique/i);
});
