import { fakeAI } from '../helpers/fakeAI.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { call } from '../helpers/call.js';
import { fakeDb } from '../helpers/fakeDb.js';
import { myReadiness } from '../../controllers/scoring.controller.js';
import { programView } from '../../services/learner/progress.service.js';
import { roleplayGates, roleplayHub, startSession } from '../../services/roleplay/roleplay.service.js';
import { computeReadiness } from '../../services/scoring/certificate.service.js';

/** Package 7B: certification opens after Practise (P11), and the quiz pass mark of the course (P12). */
const full = { modules: 3, modulesComplete: 3 };
const practice = (extra) => ({ overall: 85, calls: 5, passMark: 80, hasBuyer: true, started: false, ...extra });
const gate = (extra, settings = {}) => roleplayGates({ totals: full, settings, practice: practice(extra) });
const texts = (g) => g.certificationMissing.map((m) => m.text);

test('the gate lists what is still missing', () => {
  assert.deepEqual(texts(gate({ overall: 74 })), ['Readiness 74%, target 80%']);
  assert.deepEqual(texts(gate({ overall: 74, calls: 3 }, { min_practice_calls: 5 })), ['2 more practice calls', 'Readiness 74%, target 80%']);
  assert.deepEqual(texts(gate({ calls: 4 }, { min_practice_calls: 5 })), ['1 more practice call']);
  assert.deepEqual(texts(gate({ overall: null, calls: 0 })), ['A first scored practice call']);
  assert.deepEqual(texts(gate({ overall: null, calls: 0 }, { min_practice_calls: 2 })), ['2 more practice calls']);
  assert.deepEqual(texts(gate({ overall: 79.6 })), ['Readiness 79.6%, target 80%']); // never "80%, target 80%"
  assert.equal(gate({ overall: 74 }).certificationOpen, false);
  assert.equal(gate({}, { min_practice_calls: 5 }).certificationOpen, true);
  const learning = roleplayGates({ totals: { modules: 3, modulesComplete: 1 }, sales: { topics: 5, passed: 2, complete: false }, practice: practice() });
  assert.deepEqual(texts(learning), ['Product learning: 1 of 3 modules finished', 'Sales learning: 2 of 5 topics finished']);
});

test('whoever started certification keeps it, and a course without a practice buyer does not block it', () => {
  const started = gate({ overall: 40, started: true });
  assert.equal(started.certificationOpen, true);
  assert.equal(started.practiceComplete, false);
  const nobody = gate({ overall: null, calls: 0, hasBuyer: false }, { min_practice_calls: 5 });
  assert.equal(nobody.certificationOpen, true);
  assert.equal(nobody.noPracticeBuyer, true);
  assert.equal(roleplayGates({ totals: { modules: 3, modulesComplete: 1 }, practice: practice({ hasBuyer: false }) }).certificationOpen, false);
});

test('practice readiness is not replaced by a certification result', () => {
  const dimensions = [{ key: 'a', name: 'A', weight: 100 }];
  const scores = (score) => [{ key: 'a', score }];
  const r = computeReadiness({ dimensions, certResults: [{ evaluationId: 'c', personaId: 'p', scores: scores(50) }], practiceResults: [{ evaluationId: 'x', scores: scores(90) }] });
  assert.equal(r.overall, 50);
  assert.deepEqual(r.practice, { overall: 90, calls: 1, reached: true });
});

test('once the target was reached, a weaker call later does not close certification', () => {
  const dimensions = [{ key: 'a', name: 'A', weight: 100 }];
  // newest first
  const after = (list, minPracticeCalls = 0) => computeReadiness({
    dimensions, minPracticeCalls, practiceResults: list.map((score, i) => ({ evaluationId: `e${i}`, scores: [{ key: 'a', score }] })),
  }).practice;
  assert.deepEqual(after([30, 80, 85, 80]), { overall: 65, calls: 4, reached: true });
  assert.equal(after([79, 79, 79]).reached, false);
  assert.equal(after([]).reached, false);
  // A good first call does not count before the minimum number of calls is made
  assert.equal(after([40, 40, 90], 3).reached, false);
  assert.equal(after([20, 85, 85, 85], 3).reached, true);
  assert.equal(gate({ overall: 65, reached: true }).certificationOpen, true);
  assert.deepEqual(texts(gate({ overall: 65, reached: false })), ['Readiness 65%, target 80%']);
});

// -- Through the services, with a database in memory --
const user = { id: 'u1', role: 'learner', organization_id: 'o1' };
const dimensions = [{ id: 'd1', program_id: 'p1', key: 'discovery', name: 'Discovery', weight: 100, sort_order: 1, criteria: {} }];
const buyers = [
  { id: 'cert', program_id: 'p1', status: 'approved', is_certification: true, role: 'CEO', name: 'Asha', card: {} },
  { id: 'prac', program_id: 'p1', status: 'approved', is_certification: false, role: 'CEO', name: 'Ravi', card: {} },
];
const evaluation = (score) => ({
  id: `e${score}`, status: 'done', created_at: new Date(), overall: score, dimension_scores: [{ key: 'discovery', score }], feedback: {},
  session: { id: 's', user_id: 'u1', is_preview: false, mode: 'practice', persona_id: 'prac', ended_at: new Date(), persona: { program_id: 'p1', name: 'Ravi', is_certification: false } },
});
const certCall = (speaker, extra = {}) => ({
  id: 'old', user_id: 'u1', mode: 'certification', status: 'finished', is_preview: false, persona_id: 'cert', started_at: new Date(2020, 1, 1), persona: buyers[0], turns: [{ speaker }], ...extra,
});
function db(t, { settings = {}, ...rows } = {}) {
  fakeAI(t, () => ({}));
  const product = { id: 'prod1', name: 'Demo', slug: 'demo', organization_id: 'o1' };
  const program = { id: 'p1', name: 'Course', product_id: 'prod1', organization_id: 'o1', status: 'published', settings, product, rubric_dimensions: dimensions, enrollments: [{ user_id: 'u1' }] };
  return fakeDb(t, {
    users: [user],
    programs: [program],
    enrollments: [{ user_id: 'u1', program_id: 'p1', status: 'active' }],
    modules: [{ id: 'm1', program_id: 'p1', status: 'published', kind: 'product', sort_order: 1, title: 'One', lessons: [{ id: 'l1', sort_order: 1, title: 'L' }] }],
    lesson_progress: [{ user_id: 'u1', lesson_id: 'l1', completed_at: new Date() }],
    'sales_topic_progress.count': 999,
    rubric_dimensions: dimensions,
    personas: buyers,
    ...rows,
  });
}
const start = () => startSession(user, { personaId: 'cert', mode: 'certification' });

test('the server refuses a certification call before Practise is finished, and says what is missing', async (t) => {
  const d = db(t, { evaluations: [evaluation(74)], settings: { min_practice_calls: 3 } });
  await assert.rejects(start(), (err) => {
    assert.equal(err.statusCode, 403);
    assert.match(err.message, /2 more practice calls; Readiness 74%, target 80%\./);
    return true;
  });
  assert.equal((d.rows.roleplay_sessions || []).length, 0);
});

test('the server follows the target of the product', async (t) => {
  db(t, { evaluations: [evaluation(74)], settings: { overall_pass_mark: 70 } });
  assert.ok((await start()).sessionId);
});

test('only a real certification call in which the learner wrote something keeps certification open', async (t) => {
  for (const [row, open] of [[certCall('learner'), true], [certCall('counterpart'), false], [certCall('learner', { is_preview: true }), false], [certCall('learner', { mode: 'practice' }), false]]) {
    db(t, { roleplay_sessions: [row] });
    const res = await call(myReadiness, { user, params: { programId: 'p1' } });
    assert.equal(res.certification.open, open);
    assert.equal(res.certification.started, open);
  }
});

test('Practise and Certification get the same answer as the start of a call', async (t) => {
  db(t, { evaluations: [evaluation(74)] });
  const hub = await roleplayHub(user, 'p1');
  assert.equal(hub.certificationOpen, false);
  assert.deepEqual(hub.certificationMissing.map((m) => m.key), ['readiness']);
  assert.deepEqual(hub.practice, { overall: 74, calls: 1, reached: false });
  const res = await call(myReadiness, { user, params: { programId: 'p1' } });
  assert.deepEqual(res.certification.missing, hub.certificationMissing);
});

test('the course tells the learner its quiz pass mark', async (t) => {
  db(t, { settings: { pass_mark: 100 } });
  assert.equal((await programView(user, 'p1')).quizPassMark, 100);
});
