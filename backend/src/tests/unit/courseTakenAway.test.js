// A company loses a course that its learners are on. Home and Team readiness must keep working (plan item 1), and a
// Super Admin can open the learners that Team readiness lists for them (plan item 41).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from '../helpers/fakeDb.js';
import { openEnrollment, programOpenTo } from '../../services/users/policy.js';
import { adminOverview } from '../../services/scoring/overview.service.js';
import { learnerDetail, teamReadiness } from '../../services/scoring/team.service.js';
import { certificateFile } from '../../controllers/scoring.controller.js';

const OWNER = 'org-owner';
const CLIENT = 'org-client';
const DAY = 24 * 60 * 60 * 1000;

/** A course of OWNER's product, open to `companies` too. */
const course = (id, companies = []) => ({
  id, name: `Course ${id}`, settings: {}, organization_id: OWNER, product_id: `product-${id}`, type: 'sales', rubric_dimensions: [],
  product: { id: `product-${id}`, name: 'Acme', slug: 'acme', companies: [OWNER, ...companies].map((organization_id) => ({ organization_id })) },
});
const learner = (id, org, courses) => ({
  id, name: `Learner ${id}`, email: `${id}@example.com`, role: 'learner', status: 'active', organization_id: org, organization: { name: org },
  last_login_at: new Date(), created_at: new Date(Date.now() - 10 * DAY),
  enrollments: courses.map((c) => ({ program_id: c.id, program: c })),
});

/** Answers like the database: a course is found only for a company it is open to. */
function world(t, { courses, learners, ...answers }) {
  const open = (c, where) => {
    const org = where?.OR?.[0]?.organization_id;
    return !org || c.product.companies.some((x) => x.organization_id === org);
  };
  return fakeDb(t, {
    'users.findMany': learners,
    'users.findFirst': ({ where }) => learners.find((l) => l.id === where.id && (!where.organization_id || where.organization_id === l.organization_id)) || null,
    'programs.findFirst': ({ where }) => courses.find((c) => c.id === where.AND[0].id && open(c, where.AND[1])) || null,
    'enrollments.findUnique': ({ where }) => ({ id: 'e', ...where.user_id_program_id }),
    ...answers,
  });
}
const admin = (id, role = 'super_admin', org = OWNER) => ({ id, role, organization_id: org });

test('programOpenTo: the owner and the companies the product is assigned to, nobody else', () => {
  const c = course('c1', [CLIENT]);
  assert.equal(programOpenTo(c, OWNER), true);
  assert.equal(programOpenTo(c, CLIENT), true);
  assert.equal(programOpenTo(c, 'org-other'), false);
  assert.equal(programOpenTo({ ...c, organization_id: OWNER, product: {} }, OWNER), true);
  assert.equal(programOpenTo(null, OWNER), false);
  assert.equal(programOpenTo(c, null), false);
});

test('openEnrollment: the first course still open to the learner\'s company, or null', () => {
  const closed = course('c1');
  const open = course('c2', [CLIENT]);
  assert.equal(openEnrollment(learner('l1', CLIENT, [closed, open])).program_id, 'c2');
  assert.equal(openEnrollment(learner('l1', CLIENT, [closed])), null);
  assert.equal(openEnrollment(learner('l1', CLIENT, [])), null);
  assert.equal(openEnrollment({ organization_id: CLIENT }), null);
});

test('Home: a learner whose only course was taken away counts as without a course; the others are not affected', async (t) => {
  const closed = course('c1');
  const open = course('c2', [CLIENT]);
  world(t, { courses: [closed, open], learners: [learner('l1', CLIENT, [closed]), learner('l2', CLIENT, [closed, open])] });
  for (const user of [admin('s-1'), admin('ca-1', 'company_admin', CLIENT)]) {
    const ov = await adminOverview(user);
    assert.deepEqual(ov.stageByUser, { l1: 'not_started', l2: 'not_started' });
    // Only learners who can still open the course are counted for its product
    assert.deepEqual(ov.learnersByProduct, { 'product-c2': 1 });
    const l1 = ov.help.find((h) => h.id === 'l1');
    assert.equal(l1.programId, null);
    assert.equal(l1.reason, 'Has no course');
    assert.equal(ov.help.find((h) => h.id === 'l2').programId, 'c2');
  }
});

test('Home: quizzes failed in a course that was taken away are not a reason to help', async (t) => {
  const closed = course('c1');
  const open = course('c2', [CLIENT]);
  const failed = (id, program) => ({ user_id: 'l1', module_id: id, passed: false, submitted_at: new Date(Date.now() - 20 * DAY), module: { sort_order: 1, program_id: program } });
  const l1 = learner('l1', CLIENT, [closed, open]);
  const attempts = [failed('m1', 'c1'), failed('m1', 'c1'), failed('m1', 'c1')];
  world(t, { courses: [closed, open], learners: [l1], 'quiz_attempts.findMany': () => attempts });
  const reason = async (id) => (await adminOverview(admin(id))).help.find((h) => h.id === 'l1')?.reason;
  assert.equal(await reason('s-5'), 'Signed in but has not started in 10 days');
  attempts.push(failed('m9', 'c2'), failed('m9', 'c2'));
  assert.equal(await reason('s-6'), 'Module 1 quiz not passed after 2 tries');
});

test('Team readiness: learners of a company that lost the course are not listed; nothing fails', async (t) => {
  const c = course('c1', []);
  world(t, { courses: [c], learners: [learner('l1', CLIENT, [c]), learner('l2', OWNER, [c])] });
  const { rows, summary } = await teamReadiness(admin('s-2'), 'c1');
  assert.deepEqual(rows.map((r) => r.user.id), ['l2']);
  assert.equal(summary.learners, 1);
});

test('a Super Admin opens a learner of any company that has the course; others stay in their own company', async (t) => {
  const c = course('c1', [CLIENT]);
  world(t, { courses: [c], learners: [learner('l1', CLIENT, [c])] });
  const detail = await learnerDetail(admin('s-3'), 'c1', 'l1');
  assert.equal(detail.learner.id, 'l1');
  // A Company Admin of the product's owner does not see another company's learner
  await assert.rejects(learnerDetail(admin('ca-3', 'company_admin', OWNER), 'c1', 'l1'), { statusCode: 404, message: 'Learner not found.' });
});

test('an old link to a learner whose company lost the course says so', async (t) => {
  const c = course('c1');
  world(t, { courses: [c], learners: [learner('l1', CLIENT, [c])] });
  await assert.rejects(learnerDetail(admin('s-4'), 'c1', 'l1'), { statusCode: 404, message: 'This course is no longer open to the learner\'s company.' });
});

test('the certificate of another company\'s learner: a Super Admin downloads it, a Company Admin does not', async (t) => {
  const cert = {
    id: 'cert-1', code: 'SC-AAAA-BBBB-CCCC', title: 'Certified Acme Sales Professional', status: 'valid', user_id: 'l1', overall: 91, is_pilot: true,
    issued_at: new Date(), details: { dimensions: [] },
    user: { name: 'Learner l1', organization_id: CLIENT }, program: { name: 'Course c1', product_id: 'product-c1', product: { name: 'Acme' } },
  };
  fakeDb(t, { 'certificates.findUnique': cert });
  const download = (user) => new Promise((resolve, reject) => {
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, send(body) { resolve({ ...this.headers, body }); } };
    certificateFile({ user, params: { certificateId: 'cert-1' } }, res, reject);
  });
  const file = await download(admin('s-7'));
  assert.equal(file['Content-Type'], 'application/pdf');
  assert.equal(file.body.subarray(0, 4).toString(), '%PDF');
  await assert.rejects(download(admin('ca-7', 'company_admin', OWNER)), { statusCode: 404, message: 'Certificate not found.' });
  // The learner's own admin still gets it
  assert.equal((await download(admin('ca-8', 'company_admin', CLIENT)))['Content-Type'], 'application/pdf');
});
