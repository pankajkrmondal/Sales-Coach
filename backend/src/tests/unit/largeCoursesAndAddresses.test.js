// Package 4D: a quiz whose question was deleted (38), "Check the website now" without Redis or clicked twice (44),
// saves of a large course (45), and addresses with a malformed id (48).
import { fakeAI } from '../helpers/fakeAI.js'; // first: it sets the key before the configuration loads
import test from 'node:test';
import assert from 'node:assert/strict';
import { Queue } from 'bullmq';
import Redis from 'ioredis';
import { call } from '../helpers/call.js';
import { fakeDb } from '../helpers/fakeDb.js';
import prisma from '../../config/database.js';
import router from '../../routes/index.js';
import { runSyncNow } from '../../controllers/admin.controller.js';
import { startAttempt, submitAttempt } from '../../services/quiz/quiz.service.js';
import { approveModule } from '../../services/course/courseState.service.js';
import { addLesson, deleteLesson, deleteModule, moveLesson } from '../../services/course/structure.service.js';
import { draftModule, moveModule } from '../../services/course/tracks.service.js';
import { renameWebsitePage } from '../../services/sync/pageMoves.service.js';
import { goLive } from '../../services/products/goLive.service.js';

Redis.prototype.connect = () => new Promise(() => {}); // no test here looks for a Redis server

const ORG = 'org-1';
const LEARNER = { id: 'u1', role: 'learner', organization_id: ORG };
const ADMIN = { id: 'sa', role: 'super_admin', organization_id: ORG };

// ── 38: a question of an open attempt is gone ──
const OPTIONS = ['In one place', 'By email', 'On paper', 'Nowhere'];
const question = (id) => ({
  id, lesson_id: 'l1', module_id: 'm1', status: 'verified', type: 'mcq', concept_id: 'C1', stem: `Question ${id}?`,
  options: OPTIONS, correct_option_text: OPTIONS[0], explanation: 'One place.', times_served: 0,
});
function quizWorld(t, questions) {
  const program = { id: 'c1', name: 'Acme course', type: 'sales', settings: {}, organization_id: ORG, product_id: 'p1', product: { id: 'p1', name: 'Acme', organization_id: ORG, companies: [] } };
  const module = { id: 'm1', program_id: 'c1', program, organization_id: ORG, sort_order: 1, title: 'Module 1', kind: 'product', status: 'published', outline: { concepts: [{ id: 'C1', name: 'Basics' }] } };
  const lesson = { id: 'l1', module_id: 'm1', sort_order: 1, title: 'Lesson 1', status: 'approved', content_md: 'Text' };
  module.lessons = [lesson];
  program.modules = [module];
  return fakeDb(t, {
    programs: [program], modules: [module], lessons: [lesson], questions,
    enrollments: [{ user_id: 'u1', program_id: 'c1' }],
    lesson_progress: [{ user_id: 'u1', lesson_id: 'l1', completed_at: new Date() }],
    quiz_attempts: [{
      id: 'a1', user_id: 'u1', module_id: 'm1', submitted_at: null, started_at: new Date(),
      questions: ['q1', 'q2', 'q3', 'q4', 'q5'].map((id) => ({ question_id: id, options_order: [0, 1, 2, 3] })),
    }],
  });
}
const all = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7'].map(question);

test('38: an open quiz that is still whole is resumed', async (t) => {
  quizWorld(t, [...all]);
  assert.equal((await startAttempt(LEARNER, 'm1')).attemptId, 'a1');
});

for (const [what, questions] of [
  ['deleted', all.filter((q) => q.id !== 'q3')],
  ['given fewer answers', all.map((q) => (q.id === 'q3' ? { ...q, options: OPTIONS.slice(0, 3) } : q))],
]) {
  test(`38: a question was ${what}: opening the quiz gives five fresh questions`, async (t) => {
    const db = quizWorld(t, [...questions]);
    const attempt = await startAttempt(LEARNER, 'm1');
    assert.notEqual(attempt.attemptId, 'a1');
    assert.equal(attempt.questions.length, 5);
    assert.ok(attempt.questions.every((q) => q.stem && q.options.every(Boolean)));
    assert.equal(db.rows.quiz_attempts.length, 1);
  });

  test(`38: a question was ${what}: handing in says so, counts no try, and a new quiz can start`, async (t) => {
    const db = quizWorld(t, [...questions]);
    await assert.rejects(submitAttempt(LEARNER, 'a1', { q1: 0 }), (e) => e.statusCode === 409 && /changed while you were taking it.*does not count/.test(e.message));
    assert.equal(db.rows.quiz_attempts.length, 0);
    assert.equal((await startAttempt(LEARNER, 'm1')).questions.length, 5);
  });
}

// ── 44: Check the website now ──
const PRODUCT = { id: 'p1', name: 'Acme', organization_id: ORG };
function queue(t, add) {
  const real = Queue.prototype.add;
  Queue.prototype.add = add;
  t.after(() => { Queue.prototype.add = real; });
}
const check = (body = {}) => call(runSyncNow, { user: ADMIN, params: { productId: 'p1' }, body });

test('44: without Redis the check answers with a clear message instead of hanging', async (t) => {
  fakeDb(t, { products: [PRODUCT] });
  queue(t, () => new Promise(() => {}));
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const pause = () => new Promise((r) => { setImmediate(r); });
  let answer = 'still waiting';
  check().catch((e) => { answer = e.statusCode; });
  await pause();
  t.mock.timers.tick(5000);
  await pause();
  assert.equal(answer, 503);
});

test('44: a second click joins the check that waits or runs; a moved website is checked once more after it', async (t) => {
  fakeDb(t, { products: [PRODUCT] });
  const jobs = [];
  queue(t, async (name, data, opts) => { jobs.push(opts); return { id: opts.jobId }; });
  assert.equal((await check()).status, 202);
  await check();
  await check({ moved_from: 'https://old.test' });
  assert.deepEqual(jobs.map((o) => o.deduplication), [{ id: 'sync-p1' }, { id: 'sync-p1' }, { id: 'sync-p1', keepLastIfActive: true }]);
});

// ── 45: the time limit of large saves ──
test('45: every save of a course gets 60 seconds', async (t) => {
  const product = { id: 'p1', name: 'Acme', slug: 'acme', organization_id: ORG };
  const program = { id: 'c1', name: 'Acme course', type: 'sales', settings: {}, organization_id: ORG, product_id: 'p1' };
  fakeDb(t, {
    products: [{ ...product, programs: [program] }],
    programs: [{ ...program, product }],
    organizations: [{ id: ORG, name: 'Acme', status: 'active' }],
    modules: [{ id: 'm1', program_id: 'c1', status: 'published' }, { id: 'm2', program_id: 'c2', status: 'draft', sort_order: 2, title: 'New', outline: {}, program: { ...program, product } }],
  });
  fakeAI(t, () => ({ summary: 'About it.', objectives: ['Know it'], concepts: [{ name: 'Basics', description: 'The basics' }], lessons: [{ title: 'One', focus: 'First', source_urls: [] }] }));
  const limits = [];
  const stop = new Error('stop');
  prisma.$transaction = async (work, options) => { limits.push(options); throw stop; }; // fakeDb puts the real one back
  const ids = { moduleId: 'm1', lessonId: 'l1', user: ADMIN, direction: 'up' };
  const saves = {
    approveModule: () => approveModule({ moduleId: 'm1', userId: 'sa' }),
    addLesson: () => addLesson({ ...ids, title: 'New lesson' }),
    deleteLesson: () => deleteLesson(ids),
    moveLesson: () => moveLesson(ids),
    deleteModule: () => deleteModule(ids),
    moveModule: () => moveModule(ids),
    draftModule: () => draftModule({ moduleId: 'm2' }),
    goLive: () => goLive(ADMIN, 'p1', { organizationIds: [], inviteTeamIds: [] }),
    renameWebsitePage: () => renameWebsitePage({ id: 'p1' }, { id: 's1', url: 'https://acme.test/a' }, 'https://acme.test/b'),
  };
  for (const [name, save] of Object.entries(saves)) {
    await assert.rejects(save(), stop, name);
    assert.deepEqual(limits.pop(), { timeout: 60_000, maxWait: 10_000 }, name);
  }
});

// ── 48: malformed ids ──
const GOOD = '11111111-1111-4111-8111-111111111111';
const visit = (method, url) => new Promise((resolve) => {
  const res = { setHeader() {}, getHeader() {}, status(code) { this.statusCode = code; return this; }, json: () => resolve(res.statusCode), end: () => resolve(res.statusCode) };
  router({ method: method.toUpperCase(), url, originalUrl: url, headers: {}, query: {}, ip: '127.0.0.1', app: { get: () => undefined }, get: () => undefined }, res, (err) => resolve(err?.statusCode || err?.status || (err ? 500 : 'no route')));
});

test('48: a malformed id in any address answers 404; a proper one goes on to the sign-in check', async () => {
  const NOT_IDS = ['code', 'jobId', 'step', 'topicId']; // a certificate code, a queue job, a step name, a topic of the sales content
  let checked = 0;
  for (const { route } of router.stack.filter((l) => l.route)) {
    const names = [...route.path.matchAll(/:(\w+)/g)].map((m) => m[1]).filter((n) => !NOT_IDS.includes(n));
    const [method] = Object.keys(route.methods);
    for (const bad of names) {
      const url = (wrong) => route.path.replace(/:(\w+)/g, (_, n) => (n === wrong ? 'not-an-id' : GOOD));
      assert.equal(await visit(method, url(bad)), 404, `${method} ${url(bad)}`);
      assert.equal(await visit(method, url(null)), 401, `${method} ${url(null)}`);
      checked += 1;
    }
  }
  assert.ok(checked > 80, `only ${checked} addresses were checked`);
});
