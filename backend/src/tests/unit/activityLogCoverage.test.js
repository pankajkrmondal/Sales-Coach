// Plan item 23 (package 3C): every admin action is in the activity log, under the company it belongs to.
import '../helpers/fakeAI.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from '../helpers/fakeDb.js';
import { call } from '../helpers/call.js';
import { capture, istDayRange } from '../../services/activity-log/activity-log.service.js';
import * as users from '../../services/users/users.service.js';
import * as admin from '../../controllers/admin.controller.js';
import { reviewObjections } from '../../controllers/content.controller.js';
import { approveModule } from '../../controllers/course.controller.js';
import { setPersonaStatus } from '../../controllers/persona.controller.js';
import { revokeCertificate } from '../../controllers/scoring.controller.js';
import { removeDocument, saveSettings, setCompanies } from '../../controllers/products.controller.js';

const HOME = 'org-admin';
const CLIENT = 'org-client';
const boss = { id: 'boss', role: 'super_admin', organization_id: HOME };

function world(t, more = {}) {
  const teams = [{ id: 't1', name: 'North', organization_id: CLIENT, product_id: null, members: [] }];
  const db = fakeDb(t, {
    organizations: [{ id: HOME, name: 'Home', slug: 'home', status: 'active' }, { id: CLIENT, name: 'Client', slug: 'client', status: 'active' }],
    products: [{ id: 'p1', name: 'Payroll', status: 'draft', organization_id: CLIENT, settings: {}, companies: [] }],
    users: [{ id: 'u1', name: 'Asha', email: 'asha@x.com', role: 'learner', status: 'active', organization_id: CLIENT }],
    teams,
    'teams.create': ({ data }) => { const row = { id: 't2', members: [], ...data }; teams.push(row); return row; },
    ...more,
  });
  return {
    db,
    /** The one new entry, short: action, type, company, thing. */
    entry() {
      assert.equal(db.rows.activity_log.length, 1, 'exactly one entry');
      const [e] = db.rows.activity_log.splice(0);
      assert.equal(e.user_id, 'boss');
      assert.doesNotMatch(JSON.stringify(e), /password_hash|\$2[aby]\$/, 'no password');
      return { is: [e.action, e.resource_type, e.organization_id, e.resource_id].join(' '), ...e };
    },
  };
}

test('from and to are days in India, both included', () => {
  const { fromDate, toDate } = istDayRange('2026-12-14', '2026-12-21');
  assert.equal(fromDate.toISOString(), '2026-12-13T18:30:00.000Z');
  assert.equal(toDate.toISOString(), '2026-12-21T18:29:59.999Z');
});

test('an entry can always be stored: long names are cut, a missing name is allowed', async () => {
  const db = { activity_log: { create: async ({ data }) => data } };
  const gone = await capture('o', 'u', 'DELETE', 'LESSON', 'l', 'x'.repeat(400), { a: 1 }, null, db);
  assert.equal(gone.resource_name.length, 255);
  const made = await capture('o', 'u', 'CREATE', 'LESSON', 'l', null, null, { event: 'made' }, db);
  assert.equal(made.resource_name, '');
  assert.equal(made.changes_summary, 'made');
});

test('people: added, changed, password reset', async (t) => {
  const { entry } = world(t);
  const { user, temporaryPassword } = await users.createUser(boss, { organizationId: CLIENT, email: 'new@x.com', name: 'New', role: 'learner' });
  const added = entry();
  assert.equal(added.is, `CREATE USER ${CLIENT} ${user.id}`);
  assert.ok(!JSON.stringify(added).includes(temporaryPassword));

  await users.updateUser(boss, 'u1', { status: 'disabled' });
  const changed = entry();
  assert.equal(changed.is, `UPDATE USER ${CLIENT} u1`);
  assert.equal(changed.changes_summary, 'status');
  assert.deepEqual([changed.before_state.status, changed.after_state.status], ['active', 'disabled']);

  const reset = await users.resetPassword(boss, 'u1');
  const pw = entry();
  assert.equal(pw.changes_summary, 'password reset');
  assert.ok(!JSON.stringify(pw).includes(reset.temporaryPassword));
});

test('teams: added, changed, deleted', async (t) => {
  const { entry } = world(t);
  await users.createTeam(boss, { organizationId: CLIENT, name: 'South', managerIds: [], memberIds: [] });
  assert.equal(entry().is, `CREATE TEAM ${CLIENT} t2`);
  await users.updateTeam(boss, 't1', { name: 'West' });
  const e = entry();
  assert.deepEqual([e.is, e.before_state.name, e.after_state.name, e.changes_summary], [`UPDATE TEAM ${CLIENT} t1`, 'North', 'West', 'name']);
  await users.deleteTeam(boss, 't1');
  assert.equal(entry().is, `DELETE TEAM ${CLIENT} t1`);
});

test('companies: added, turned off, courses given', async (t) => {
  const { entry } = world(t);
  const { company } = await users.createCompany(boss, { name: 'Gamma', admin: { email: 'g@g.com', name: 'G' } });
  assert.equal(entry().is, `CREATE COMPANY ${company.id} ${company.id}`);
  await users.updateCompany(boss, CLIENT, { status: 'disabled' });
  const e = entry();
  assert.deepEqual([e.is, e.changes_summary], [`UPDATE COMPANY ${CLIENT} ${CLIENT}`, 'status']);
});

test('the companies of a course', async (t) => {
  let reads = 0;
  const { entry } = world(t, {
    'product_companies.findMany': (a) => (a.select?.organization ? [{ organization: { id: CLIENT, name: 'Client' } }, ...(reads++ ? [{ organization: { id: HOME, name: 'Home' } }] : [])] : []),
  });
  await call(setCompanies, { user: boss, params: { productId: 'p1' }, body: { organizationIds: [CLIENT, HOME] } });
  const e = entry();
  assert.deepEqual([e.is, e.before_state, e.after_state], [`UPDATE PRODUCT ${CLIENT} p1`, { companies: ['Client'] }, { companies: ['Client', 'Home'] }]);
});

test('settings: public sign-up, product status, product settings', async (t) => {
  const { entry } = world(t, { app_settings: [{ key: 'signup_enabled', value: true }] });
  await call(admin.updateSignupSetting, { user: boss, body: { enabled: false } });
  const e = entry();
  assert.deepEqual([e.is, e.before_state, e.after_state], [`UPDATE SETTINGS ${HOME} ${HOME}`, { enabled: true }, { enabled: false }]);
  await call(admin.updateProductStatus, { user: boss, params: { productId: 'p1' }, body: { status: 'published' } });
  assert.equal(entry().is, `UPDATE PRODUCT ${CLIENT} p1`);
  await call(saveSettings, { user: boss, params: { productId: 'p1' }, body: { course: { exclude_paths: ['/careers/'] } } }).catch(() => {}); // the answer needs more tables
  const s = entry();
  assert.deepEqual([s.is, s.changes_summary], [`UPDATE SETTINGS ${CLIENT} p1`, 'course']);
});

test('content updates: under the company of the product, also when rejected', async (t) => {
  const { entry, db } = world(t, {
    content_updates: ['c1', 'c2', 'c3'].map((id) => ({
      id, product_id: 'p1', status: 'pending', change_type: 'changed', url: 'https://x.com/a', summary: 'Price changed', proposal: {}, product: { organization_id: CLIENT },
    })),
    lesson_revisions: [{ id: 'r1', content_update_id: 'c2', lesson_id: 'l1', status: 'draft', created_at: new Date(0) }],
  });
  await call(admin.approveUpdate, { user: boss, params: { id: 'c1' }, body: { revisionIds: [] } });
  assert.equal(entry().is, `APPROVE CONTENT_UPDATE ${CLIENT} c1`);
  await call(admin.rejectUpdate, { user: boss, params: { id: 'c2' } });
  const e = entry();
  assert.equal(e.is, `REJECT CONTENT_UPDATE ${CLIENT} c2`);
  assert.deepEqual(e.after_state, { status: 'rejected', rejectedRevisions: 1 });
  await call(admin.reviewContentUpdate, { user: { ...boss, organization_id: CLIENT }, params: { id: 'c3' }, body: { decision: 'rejected' } });
  assert.equal(entry().is, `REJECT CONTENT_UPDATE ${CLIENT} c3`);
  assert.equal(db.rows.activity_log.length, 0);
});

test('modules, buyers, objections, certificates and documents', async (t) => {
  const { entry } = world(t, {
    modules: [{ id: 'm1', title: 'Basics', status: 'outline_approved', organization_id: CLIENT, lessons: [{ id: 'l1', title: 'One', status: 'draft', content_md: 'Text' }] }],
    questions: Array.from({ length: 8 }, (_, i) => ({ id: `q${i}`, module_id: 'm1', status: 'verified' })),
    personas: [{ id: 'b1', name: 'Lena', role: 'CFO', status: 'draft', organization_id: CLIENT, card: { hidden_objections: [1, 2, 3] } }],
    objections: ['o1', 'o2'].map((id) => ({ id, product_id: 'p1', organization_id: CLIENT, status: 'draft' })),
    certificates: [{ id: 'k1', code: 'AB12', title: 'Payroll', status: 'valid', program_id: 'g1', overall: 80 }],
    programs: [{ id: 'g1', organization_id: CLIENT }],
    kb_sources: [{ id: 'd1', title: 'Price list', source_type: 'document', product_id: 'p1', status: 'active' }],
  });
  await call(approveModule, { user: boss, params: { id: 'm1' } });
  const m = entry();
  assert.deepEqual([m.is, m.after_state.status], [`APPROVE MODULE ${CLIENT} m1`, 'published']);

  await call(setPersonaStatus, { user: boss, params: { id: 'b1' }, body: { status: 'approved' } });
  const b = entry();
  assert.deepEqual([b.is, b.resource_name], [`APPROVE BUYER ${CLIENT} b1`, 'Lena (CFO)']);
  await call(setPersonaStatus, { user: boss, params: { id: 'b1' }, body: { status: 'retired' } });
  assert.equal(entry().is, `UPDATE BUYER ${CLIENT} b1`);

  await call(reviewObjections, { user: boss, body: { ids: ['o1', 'o2'], decision: 'rejected' } });
  const o = entry();
  assert.deepEqual([o.is, o.resource_name], [`REJECT OBJECTION ${CLIENT} p1`, '2 objections · Payroll']);

  await call(revokeCertificate, { user: boss, params: { certificateId: 'k1' } });
  assert.equal(entry().is, `UPDATE CERTIFICATE ${CLIENT} k1`);

  await call(removeDocument, { user: boss, params: { sourceId: 'd1' } });
  assert.equal(entry().is, `DELETE DOCUMENT ${CLIENT} d1`);
});
