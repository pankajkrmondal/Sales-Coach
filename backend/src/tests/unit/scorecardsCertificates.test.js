import { fakeAI } from '../helpers/fakeAI.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import prisma from '../../config/database.js';
import { fakeDb } from '../helpers/fakeDb.js';
import { scoringInput } from '../../services/scoring/evaluation.service.js';
import { issueCertificateIfEligible, learnerReadiness } from '../../services/scoring/certificate.service.js';

const product = { id: 'prod1', name: 'Merawork', slug: 'merawork' };
const dimensions = [{ id: 'd1', program_id: 'p1', key: 'discovery', name: 'Discovery', weight: 100, sort_order: 1, criteria: {} }];
const program = { id: 'p1', name: 'Course', product_id: 'prod1', organization_id: 'o1', status: 'published', settings: { cert_required_personas: 1 }, product, rubric_dimensions: dimensions };
const modules = () => [
  { id: 'm1', program_id: 'p1', status: 'published', kind: 'product', sort_order: 1, title: 'The product', lessons: [] },
  { id: 'm2', program_id: 'p1', status: 'published', kind: 'skills', sort_order: 2, title: 'Closing a call', lessons: [] },
];

// ── Item 39 ──
test('a scorecard is only offered modules that a learner can open', async (t) => {
  fakeAI(t, () => ({}));
  fakeDb(t, { modules: modules() });
  const input = await scoringInput({
    session: { user_id: 'u1', mode: 'practice', turns: [], persona: { card: {}, program } },
  });
  assert.deepEqual(input.modules.map((m) => m.id), ['m1']);
  assert.ok(!input.system.includes('Closing a call'));
});

// ── Item 40 ──
function certified(t, extra = {}) {
  const users = [{ id: 'u1', role: 'super_admin', organization_id: 'o1' }];
  const db = fakeDb(t, {
    users,
    programs: [program],
    modules: modules(),
    rubric_dimensions: dimensions,
    ...extra,
  });
  return db;
}

const evaluation = (recommended = []) => ({
  id: 'e1', status: 'done', created_at: new Date(), dimension_scores: [{ key: 'discovery', score: 95 }], feedback: { recommended_modules: recommended },
  session: { id: 's1', user_id: 'u1', is_preview: false, mode: 'certification', persona_id: 'b1', ended_at: new Date(), persona: { program_id: 'p1', name: 'Asha', is_certification: true } },
});

/** Makes the fake transaction behave like the real one: whoever holds the lock ends before the next one starts. */
function withLocks(t) {
  const plain = prisma.$transaction;
  const locks = new Map();
  prisma.$transaction = async (work) => {
    let release = () => {};
    const tx = new Proxy(prisma, {
      get: (target, key) => (key !== '$executeRaw' ? target[key] : async (strings, ...values) => {
        assert.match(strings.join('?'), /pg_advisory_xact_lock/);
        const name = values.join('|');
        const before = locks.get(name) || Promise.resolve();
        locks.set(name, new Promise((resolve) => { release = resolve; }));
        await before;
        return 1;
      }),
    });
    try { return await work(tx); } finally { release(); }
  };
  t.after(() => { prisma.$transaction = plain; });
  return locks;
}

const passedEverything = {
  'sales_topic_progress.count': 999,
  quiz_attempts: [{ user_id: 'u1', module_id: 'm1', passed: true, score: 95, submitted_at: new Date(), module: { program_id: 'p1' } }],
};

test('two requests at once give one certificate', async (t) => {
  const lessons = [{ id: 'l1', sort_order: 1, title: 'Lesson' }];
  const db = certified(t, {
    ...passedEverything,
    modules: modules().map((m) => ({ ...m, lessons })),
    lesson_progress: [{ user_id: 'u1', lesson_id: 'l1', completed_at: new Date() }],
    evaluations: [evaluation()],
    'certificates.create': async ({ data }) => {
      await new Promise((r) => { setTimeout(r, 5); });
      const row = { id: `c${db.rows.certificates.length + 1}`, status: 'valid', issued_at: new Date(), ...data };
      db.rows.certificates.push(row);
      return row;
    },
  });
  const locks = withLocks(t);
  const [a, b] = await Promise.all([issueCertificateIfEligible('u1', 'p1'), issueCertificateIfEligible('u1', 'p1')]);
  assert.ok(a, 'the learner qualifies');
  assert.equal(db.rows.certificates.length, 1);
  assert.equal(a.id, b.id);
  assert.equal(locks.size, 1);
});

test('a code that is already taken starts a new transaction with another code', async (t) => {
  const codes = [];
  const lessons = [{ id: 'l1', sort_order: 1, title: 'Lesson' }];
  certified(t, {
    ...passedEverything,
    modules: modules().map((m) => ({ ...m, lessons })),
    lesson_progress: [{ user_id: 'u1', lesson_id: 'l1', completed_at: new Date() }],
    evaluations: [evaluation()],
    'certificates.create': ({ data }) => {
      codes.push(data.code);
      if (codes.length === 1) throw Object.assign(new Error('taken'), { code: 'P2002' });
      return { id: 'c1', ...data };
    },
  });
  let transactions = 0;
  const work = prisma.$transaction;
  prisma.$transaction = (fn) => { transactions += 1; return work(fn); };
  const cert = await issueCertificateIfEligible('u1', 'p1');
  assert.equal(cert.id, 'c1');
  assert.notEqual(codes[0], codes[1]);
  assert.equal(transactions, 2); // PostgreSQL refuses everything after an error in the same transaction
});

test('an older scorecard does not recommend a module that learners cannot open', async (t) => {
  certified(t, { evaluations: [evaluation([{ id: 'm2', sort_order: 2, title: 'Closing a call' }, { id: 'm1', sort_order: 1, title: 'The product' }])] });
  const { readiness } = await learnerReadiness({ id: 'u1', role: 'super_admin', organization_id: 'o1' }, 'p1');
  assert.deepEqual(readiness.recommendedModules.map((m) => m.id), ['m1']);
});
