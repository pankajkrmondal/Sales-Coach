// A lesson changes after its quiz was approved (plan item 3). Its questions leave the quiz until they are checked and
// approved again. Meanwhile the module must not count as complete without a quiz, and no quiz has fewer than 5 questions.
import { fakeAI } from '../helpers/fakeAI.js'; // first: it sets the key before the configuration loads
import test from 'node:test';
import assert from 'node:assert/strict';
import { call } from '../helpers/call.js';
import { fakeDb } from '../helpers/fakeDb.js';
import { programView } from '../../services/learner/progress.service.js';
import { quizOverview, startAttempt, submitAttempt } from '../../services/quiz/quiz.service.js';
import * as pool from '../../services/quiz/questionPool.service.js';
import * as revisions from '../../services/course/lessonRevision.service.js';
import { writeLesson } from '../../services/course/lesson.service.js';
import { planModuleApproval } from '../../services/course/courseState.service.js';
import { approveUpdateWithRevisions } from '../../services/sync/updateRevisions.service.js';
import * as course from '../../controllers/course.controller.js';

const ORG = 'org-1';
const LEARNER = { id: 'u1', role: 'learner', organization_id: ORG };
const ADMIN = { id: 'sa', role: 'super_admin', organization_id: ORG };
const UPDATING = 'This quiz is being updated. Please come back soon.';
const OLD_TEXT = 'Acme keeps every contract in one place.';

/**
 * Two modules: m1 with the lessons l1 and l2, m2 with l3. The learner has read all of m1.
 * `questions`: the statuses of the questions of each lesson, e.g. { l1: ['verified', 'checked'] }.
 */
function world(t, { questions = {}, revisions: revs = [], attempts = [], live = true, settings = { questions_before_live: true }, ...more } = {}) {
  const product = { id: 'p1', name: 'Acme', slug: 'acme', organization_id: ORG, companies: [] };
  const program = { id: 'c1', name: 'Acme course', type: 'sales', settings, organization_id: ORG, product_id: 'p1', product };
  const modules = ['m1', 'm2'].map((id, i) => ({
    id, program_id: 'c1', program, organization_id: ORG, sort_order: i + 1, title: `Module ${i + 1}`, kind: 'product',
    status: live ? 'published' : 'outline_approved', lessons: [],
    outline: { concepts: [{ id: 'M01-C1', name: 'Basics', description: 'The basics' }] },
  }));
  program.modules = modules;
  const lessons = [['l1', 0], ['l2', 0], ['l3', 1]].map(([id, m], i) => {
    const lesson = {
      id, module_id: modules[m].id, module: modules[m], sort_order: i + 1, title: `Lesson ${id}`, focus: '', content_md: OLD_TEXT, key_points: ['One place'],
      source_refs: [], plan: { source_urls: ['https://acme.test/contracts'] }, status: live ? 'approved' : 'draft',
    };
    modules[m].lessons.push(lesson);
    return lesson;
  });
  const rows = Object.entries(questions).flatMap(([lessonId, statuses]) => statuses.map((status, i) => ({
    id: `${lessonId}-q${i + 1}`, lesson_id: lessonId, module_id: lessons.find((l) => l.id === lessonId).module_id, status, type: 'mcq', concept_id: 'M01-C1',
    stem: `Question ${i + 1} of ${lessonId}: where are the contracts?`, options: ['In one place', 'By email', 'On paper', 'Nowhere'],
    correct_option_text: 'In one place', explanation: 'One place.', times_served: 0, created_at: new Date(2026, 0, i + 1),
    ...(status === 'verified' ? { approved_by: 'sa', approved_at: new Date(2026, 0, 20) } : {}),
  })));
  return fakeDb(t, {
    programs: [program],
    modules,
    lessons,
    questions: rows,
    enrollments: [{ user_id: 'u1', program_id: 'c1' }],
    lesson_progress: ['l1', 'l2'].map((lesson_id) => ({ user_id: 'u1', lesson_id, completed_at: new Date(2026, 1, 1) })),
    lesson_revisions: revs.map((r, i) => {
      const lesson = lessons.find((l) => l.id === (r.lesson_id || 'l1'));
      return { id: `r${i + 1}`, lesson_id: lesson.id, lesson, status: 'draft', ai_status: 'none', updated_at: new Date(2026, 1, 2), content_md: `${OLD_TEXT} It is new.`, key_points: ['One place'], source_refs: [], ...r };
    }),
    quiz_attempts: attempts.map((a, i) => ({ id: `a${i + 1}`, user_id: 'u1', module_id: 'm1', questions: [], score: 100, passed: true, submitted_at: new Date(2026, 1, 3), ...a })),
    kb_sources: [{ id: 's1', product_id: 'p1', url: 'https://acme.test/contracts', title: 'Contracts', text: 'Every contract in one place.' }],
    ...more,
  });
}
const six = (status) => Array(6).fill(status);
const statuses = (db, lessonId) => db.rows.questions.filter((q) => q.lesson_id === lessonId).map((q) => q.status);

/** The checker: every answer fits the lesson, except the question numbers in `bad`. */
const checker = (bad = []) => ({ body }) => {
  const n = (body.messages.at(-1).content.match(/Keyed answer:/g) || []).length;
  return { verdicts: Array.from({ length: n }, (_, i) => ({ index: i + 1, answer_supported: !bad.includes(i + 1), single_correct: true, issue: bad.includes(i + 1) ? 'Not in the lesson.' : '' })) };
};
const noCredit = () => new Response('{"error":"no credit"}', { status: 402 });

test('questions sent back by a lesson change: the module is not complete, the next one stays closed', async (t) => {
  world(t, { questions: { l1: six('unverified') }, revisions: [{ status: 'approved' }] });
  const { modules: [m1, m2] } = await programView(LEARNER, 'c1');
  assert.equal(m1.hasQuiz, true);
  assert.equal(m1.quizReady, false);
  assert.equal(m1.complete, false);
  assert.equal(m2.unlocked, false);
});

test('a quiz that learners took before counts, however its questions left it', async (t) => {
  // Someone else took it; an admin then edited every question, so none is approved now
  world(t, { questions: { l1: six('checked') }, attempts: [{ user_id: 'u2' }] });
  const { modules: [m1] } = await programView(LEARNER, 'c1');
  assert.deepEqual([m1.hasQuiz, m1.quizReady, m1.complete], [true, false, false]);
});

test('who passed the quiz before keeps the pass', async (t) => {
  world(t, { questions: { l1: six('unverified') }, revisions: [{ status: 'approved' }], attempts: [{}] });
  const { modules: [m1, m2] } = await programView(LEARNER, 'c1');
  assert.deepEqual([m1.quizPassed, m1.complete, m2.unlocked], [true, true, true]);
});

test('a quiz that was never approved holds nobody back', async (t) => {
  const open = async (options) => {
    world(t, options);
    const { modules: [m1, m2] } = await programView(LEARNER, 'c1');
    return { hasQuiz: m1.hasQuiz, ready: m1.quizReady, complete: m1.complete, next: m2.unlocked };
  };
  const without = { hasQuiz: false, ready: false, complete: true, next: true };
  // An older product, live before its quiz was approved
  assert.deepEqual(await open({ questions: { l1: ['checked', 'checked', 'unverified', 'flagged'] } }), without);
  // The same after a lesson change: that approval noted that there was no quiz
  assert.deepEqual(await open({ questions: { l1: six('checked') }, revisions: [{ status: 'approved', previous: { had_quiz: false } }] }), without);
  // A change that was not approved says nothing
  assert.deepEqual(await open({ questions: { l1: six('checked') }, revisions: [{}, { status: 'rejected' }] }), without);
  // Every question retired: the admin took the quiz away
  assert.deepEqual(await open({ questions: { l1: six('retired') }, revisions: [{ status: 'approved' }], attempts: [{ user_id: 'u2' }] }), without);
  // One change with a quiz and a later one without: it was in use
  assert.equal((await open({ questions: { l1: six('checked') }, revisions: [{ status: 'approved', previous: { had_quiz: true } }, { status: 'approved', previous: { had_quiz: false } }] })).hasQuiz, true);
});

test('fewer than 5 approved questions: the quiz waits; with 5 it opens as before', async (t) => {
  const db = world(t, { questions: { l1: ['verified', 'verified', 'verified', 'verified', 'unverified'] } });
  const waiting = await quizOverview(LEARNER, 'm1');
  assert.equal(waiting.canStart, false);
  assert.equal(waiting.blockedReason, UPDATING);
  await assert.rejects(startAttempt(LEARNER, 'm1'), { statusCode: 409, message: UPDATING });
  assert.equal(db.rows.quiz_attempts.length, 0);

  db.rows.questions[4].status = 'verified';
  assert.equal((await programView(LEARNER, 'c1')).modules[0].quizReady, true);
  assert.equal((await quizOverview(LEARNER, 'm1')).blockedReason, null);
  assert.equal((await startAttempt(LEARNER, 'm1')).questions.length, 5);
});

test('an unread lesson is still the first reason; a module without a quiz keeps its own text', async (t) => {
  const db = world(t, { questions: { l1: six('unverified') }, revisions: [{ status: 'approved' }] });
  db.rows.lesson_progress.pop();
  assert.equal((await quizOverview(LEARNER, 'm1')).blockedReason, 'Read every lesson of this module first.');
  world(t, { questions: {} });
  assert.equal((await quizOverview(LEARNER, 'm1')).blockedReason, 'The quiz for this module is not ready yet.');
});

test('an attempt that was open when the lesson changed can still be sent in', async (t) => {
  const db = world(t, { questions: { l1: six('verified') } });
  const attempt = await startAttempt(LEARNER, 'm1');
  for (const q of db.rows.questions) q.status = 'unverified';
  db.rows.lesson_revisions.push({ id: 'r9', status: 'approved', lesson_id: 'l1', lesson: db.rows.lessons[0] });
  const answers = Object.fromEntries(attempt.questions.map((q) => [q.id, q.options.indexOf('In one place')]));
  assert.equal((await submitAttempt(LEARNER, attempt.attemptId, answers)).passed, true);
  assert.equal((await programView(LEARNER, 'c1')).modules[0].complete, true);
});

test('approving a change of a live lesson checks its questions against the new text at once', async (t) => {
  const db = world(t, { questions: { l1: six('verified'), l2: ['verified'] }, revisions: [{}] });
  const ai = fakeAI(t, checker([6]));
  const out = await call(course.approveRevision, { user: ADMIN, params: { id: 'r1' } });
  assert.equal(out.questionsToRecheck, 6);
  assert.deepEqual(out.recheck, { checked: 5, flagged: 1, waiting: 0, failed: false });
  assert.deepEqual(statuses(db, 'l1'), ['checked', 'checked', 'checked', 'checked', 'checked', 'flagged']);
  assert.deepEqual(statuses(db, 'l2'), ['verified'], 'the other lesson keeps its question');
  assert.equal(out.moduleQuestionsLive, 1);
  assert.match(ai.requests[0].body.messages.at(-1).content, /It is new\./, 'checked against the new text');
  assert.equal(db.rows.lesson_revisions[0].previous.had_quiz, true);
});

test('a change approved while the module has no approved quiz notes that', async (t) => {
  const db = world(t, { questions: { l1: six('checked') }, revisions: [{}] });
  fakeAI(t, checker());
  await call(course.approveRevision, { user: ADMIN, params: { id: 'r1' } });
  assert.equal(db.rows.lesson_revisions[0].previous.had_quiz, false);
  assert.equal((await programView(LEARNER, 'c1')).modules[0].hasQuiz, false);
});

test('when the check fails, the approval stands and the answer says so', async (t) => {
  const db = world(t, { questions: { l1: six('verified') }, revisions: [{}] });
  fakeAI(t, noCredit);
  const out = await call(course.approveRevision, { user: ADMIN, params: { id: 'r1' } });
  assert.deepEqual(out.recheck, { checked: 0, flagged: 0, waiting: 6, failed: true });
  assert.equal(db.rows.lesson_revisions[0].status, 'approved');
  assert.match(db.rows.lessons[0].content_md, /It is new\./);
  assert.deepEqual(statuses(db, 'l1'), six('unverified'));
});

test('a slow check does not hold the answer back; its result still arrives', async (t) => {
  const db = world(t, { questions: { l1: six('unverified') } });
  let release;
  const slow = new Promise((r) => { release = r; });
  fakeAI(t, async (request) => { await slow; return checker()(request); });
  assert.deepEqual(await pool.recheckAfterChange({ lessonId: 'l1', limitMs: 20 }), { checked: 0, flagged: 0, waiting: 6, failed: true });
  release();
  for (let i = 0; i < 100 && statuses(db, 'l1').includes('unverified'); i += 1) await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(statuses(db, 'l1'), six('checked'));
});

test('no question waiting: nothing is asked', async (t) => {
  world(t, { questions: { l1: ['flagged', 'retired'] } });
  const ai = fakeAI(t, checker());
  assert.deepEqual(await pool.recheckAfterChange({ lessonId: 'l1' }), { checked: 0, flagged: 0, waiting: 0, failed: false });
  assert.equal(ai.requests.length, 0);
});

test('editing a lesson before go live: its approved and checked questions are checked again', async (t) => {
  const db = world(t, { live: false, questions: { l1: ['verified', 'verified', 'checked', 'checked', 'flagged'], l2: ['verified'] } });
  const ai = fakeAI(t, checker());
  const save = (body) => call(course.updateLesson, { user: ADMIN, params: { id: 'l1' }, body });

  const same = await save({ content_md: `${OLD_TEXT}\n`, title: 'A new title' });
  assert.equal(ai.requests.length, 0, 'the same text sends nothing back');
  assert.equal(same.recheck, null);
  assert.equal(statuses(db, 'l1')[0], 'verified');

  const out = await save({ content_md: 'Acme keeps contracts in two places.' });
  assert.deepEqual(out.recheck, { checked: 4, flagged: 0, waiting: 0, failed: false });
  assert.deepEqual(statuses(db, 'l1'), ['checked', 'checked', 'checked', 'checked', 'flagged']);
  assert.equal(db.rows.questions[0].approved_at, null, 'a person has to approve it again');
  assert.deepEqual(statuses(db, 'l2'), ['verified']);
  assert.match(ai.requests[0].body.messages.at(-1).content, /two places/);
});

test('an AI rewrite before go live does the same', async (t) => {
  const db = world(t, { live: false, questions: { l1: ['verified', 'checked'] } });
  const ai = fakeAI(t, (request) => (request.body.response_format.json_schema.name === 'lesson'
    ? { content_md: 'Acme keeps contracts in three places.', key_points: ['Three places'], source_urls: ['https://acme.test/contracts'] }
    : checker([2])(request)));
  await writeLesson({ lessonId: 'l1', regenerate: true, force: true });
  assert.equal(ai.requests.length, 2);
  assert.match(ai.requests[1].body.messages.at(-1).content, /three places/);
  assert.deepEqual(statuses(db, 'l1'), ['checked', 'flagged']);
});

test('the check can be started by hand before go live too', async (t) => {
  const db = world(t, { live: false, questions: { l1: ['unverified', 'checked'] } });
  fakeAI(t, checker());
  const out = await call(course.recheckLessonQuestions, { user: ADMIN, params: { id: 'l1' } });
  assert.deepEqual([out.checked, out.flagged], [1, 0]);
  assert.deepEqual(statuses(db, 'l1'), ['checked', 'checked']);
  await assert.rejects(revisions.recheckLessonQuestions({ lessonId: 'l1' }), { statusCode: 409, message: /no questions waiting for a check/ });
  // A failed check tells the admin, as before (another question: the answer about the first one is remembered)
  db.rows.questions[1].status = 'unverified';
  fakeAI(t, noCredit);
  await assert.rejects(call(course.recheckLessonQuestions, { user: ADMIN, params: { id: 'l1' } }), { statusCode: 503 });
});

test('a module that cannot be approved yet says how many questions wait for a check', () => {
  const plan = (statusList) => planModuleApproval({
    module: { status: 'outline_approved' },
    lessons: [{ id: 'l1', title: 'L', content_md: 'Text.', key_points: [] }],
    questions: statusList.map((status, i) => ({ id: `q${i}`, status })),
  });
  assert.deepEqual(plan(['checked', 'checked', 'verified', 'verified', 'unverified', 'unverified', 'unverified']).problems, [
    'The quiz needs at least 5 checked questions; this module has 4. 3 more wait for a check against their lesson.',
  ]);
  assert.deepEqual(plan(['checked', 'checked', 'verified', 'verified', 'unverified']).problems, [
    'The quiz needs at least 5 checked questions; this module has 4. 1 more waits for a check against its lesson.',
  ]);
  assert.deepEqual(plan(['checked']).problems, ['The quiz needs at least 5 checked questions; this module has 1.']);
  const ready = plan([...six('checked'), 'unverified']);
  assert.deepEqual(ready.problems, []);
  assert.equal(ready.toVerify.length, 6, 'the one that waits for a check does not go live');
});

test('a website update: every changed lesson is checked, and one that fails is named', async (t) => {
  const update = { id: 'cu1', product_id: 'p1', status: 'pending', summary: 'A page changed', change_type: 'changed', proposal: {}, product: { id: 'p1', organization_id: ORG } };
  const db = world(t, {
    questions: { l1: six('verified'), l2: six('verified') },
    revisions: [{ content_update_id: 'cu1' }, { lesson_id: 'l2', content_update_id: 'cu1', content_md: 'The second lesson, changed.' }],
    content_updates: [update],
  });
  fakeAI(t, (request) => (/second lesson/.test(request.body.messages.at(-1).content) ? noCredit() : checker()(request)));
  const out = await approveUpdateWithRevisions({ id: 'cu1', organizationId: null, userId: 'sa', revisionIds: ['r1', 'r2'] });
  assert.equal(out.approvedRevisions, 2);
  assert.equal(out.questionsToRecheck, 12);
  assert.deepEqual(out.recheck, { checked: 6, flagged: 0, waiting: 6, failed: true });
  assert.deepEqual(out.recheckFailed, ['l2']);
  assert.deepEqual(statuses(db, 'l1'), six('checked'));
  assert.deepEqual(statuses(db, 'l2'), six('unverified'));
});

test('the course for the admin says how many questions each module has, by status', async (t) => {
  world(t, { questions: { l1: ['verified', 'verified', 'unverified'], l3: ['checked'] } });
  const out = await call(course.getCourse, { user: ADMIN, params: { productId: 'p1' } });
  assert.deepEqual(out.program.modules.map((m) => m.question_counts), [{ verified: 2, unverified: 1 }, { checked: 1 }]);
});
