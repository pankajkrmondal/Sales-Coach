// F-24: delete a draft product. The refusal rules, who counts as a learner, the list's Delete state,
// and the delete itself against a recording database (the order matters: the schema's links).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  deleteProduct, deleteRefusal, deleteStates, learnersByProduct, nameMatches,
} from '../../services/products/deleteProduct.service.js';

const PID = '11111111-1111-4111-8111-111111111111';
const PID2 = '22222222-2222-4222-8222-222222222222';
const PROG = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PROG2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SUPER = { id: 'super-1', role: 'super_admin' };
const COMPANY_ADMIN = { id: 'ca-1', role: 'company_admin' };

/** A database that records every call ("table.op") and answers from `answers` (a value, or a function of the args). */
function recorder(answers = {}) {
  const calls = [];
  const args = {};
  const db = new Proxy({}, {
    get(_, table) {
      if (table === '$transaction') return async (fn) => fn(db);
      if (table === '$queryRaw') return async () => { calls.push('lock'); return []; };
      return new Proxy({}, {
        get(__, op) {
          return async (a) => {
            const key = `${String(table)}.${String(op)}`;
            calls.push(key);
            (args[key] ||= []).push(a);
            const answer = answers[key];
            if (typeof answer === 'function') return answer(a);
            if (answer !== undefined) return answer;
            if (op === 'findMany') return [];
            if (op === 'count') return 0;
            if (String(op).endsWith('Many')) return { count: 0 };
            return null;
          };
        },
      });
    },
  });
  return { db, calls, args };
}

const before = (calls, a, b) => {
  assert.ok(calls.includes(a), `${a} was not called`);
  assert.ok(calls.includes(b), `${b} was not called`);
  assert.ok(calls.indexOf(a) < calls.indexOf(b), `${a} should come before ${b}`);
};

test('refusal: live first, then learners, then the AI, then the website check', () => {
  assert.equal(deleteRefusal({ status: 'draft' }), null);
  assert.equal(deleteRefusal({ status: 'draft', learners: 0, busy: false, syncing: false }), null);
  assert.equal(deleteRefusal({ status: 'published' }), 'This product is live. Only a draft can be deleted.');
  assert.equal(deleteRefusal({ status: 'published', learners: 5, busy: true }), 'This product is live. Only a draft can be deleted.');
  assert.equal(deleteRefusal({ status: 'draft', learners: 1 }), '1 learner has used this product, so it cannot be deleted.');
  assert.equal(deleteRefusal({ status: 'draft', learners: 3, busy: true }), '3 learners have used this product, so it cannot be deleted.');
  assert.equal(deleteRefusal({ status: 'draft', busy: true, syncing: true }), 'The AI is working on this product. You can delete it when it has finished.');
  assert.equal(deleteRefusal({ status: 'draft', syncing: true }), 'The website check is running on this product. You can delete it when it has finished.');
});

test('the typed name: exact, spaces at the ends ignored, capitals count, empty never matches', () => {
  assert.equal(nameMatches('Acme Draft', 'Acme Draft'), true);
  assert.equal(nameMatches('  Acme Draft ', 'Acme Draft'), true);
  assert.equal(nameMatches('acme draft', 'Acme Draft'), false);
  assert.equal(nameMatches('Acme', 'Acme Draft'), false);
  assert.equal(nameMatches('', ''), false);
  assert.equal(nameMatches(undefined, 'Acme Draft'), false);
});

test('learners: enrolments and certificates of anyone, other use only by learners and sales managers, each person once', async () => {
  const { db, args } = recorder({
    'programs.findMany': [{ id: PROG, product_id: PID }, { id: PROG2, product_id: PID2 }],
    'enrollments.findMany': [{ program_id: PROG, user_id: 'u1' }],
    'certificates.findMany': [{ program_id: PROG, user_id: 'u1' }],
    'roleplay_sessions.findMany': [{ user_id: 'u2', persona: { program_id: PROG2 } }],
    'sales_topic_progress.findMany': [{ program_id: PROG2, user_id: 'admin-1' }],
    'assistant_messages.findMany': [{ program_id: PROG2, user_id: 'u3' }],
    'lessons.findMany': [{ id: 'l1', module: { program_id: PROG } }],
    'lesson_progress.findMany': [{ lesson_id: 'l1', user_id: 'u4' }, { lesson_id: 'l1', user_id: 'admin-1' }],
    // The database keeps only people with a learning role
    'users.findMany': (a) => ['u3', 'u4'].filter((id) => a.where.id.in.includes(id)).map((id) => ({ id })),
  });
  const counts = await learnersByProduct([PID, PID2], db);
  assert.equal(counts.get(PID), 2); // u1 (enrolled and certified: once), u4 (read a lesson)
  assert.equal(counts.get(PID2), 2); // u2 (a call), u3 (the Assistant); admin-1 is a preview
  const calls = args['roleplay_sessions.findMany'][0].where;
  assert.equal(calls.is_preview, false);
  assert.deepEqual(calls.user.role.in, ['learner', 'sales_manager']);
  assert.deepEqual(args['quiz_attempts.findMany'][0].where.user.role.in, ['learner', 'sales_manager']);
  assert.deepEqual(args['users.findMany'][0].where.role.in, ['learner', 'sales_manager']);
});

test('learners: no products, no queries; a product without a course has none', async () => {
  const empty = recorder();
  assert.equal((await learnersByProduct([], empty.db)).size, 0);
  assert.equal(empty.calls.length, 0);
  const none = recorder();
  const counts = await learnersByProduct([PID], none.db);
  assert.equal(counts.get(PID), 0);
  assert.deepEqual(none.calls, ['programs.findMany']);
});

test('list: only the Super Admin gets Delete, and each refused product says why', async () => {
  const items = [
    { id: 'live', status: 'published', canEdit: true, busy: false },
    { id: 'busy', status: 'draft', canEdit: true, busy: true },
    { id: 'used', status: 'draft', canEdit: true, busy: false },
    { id: 'syncing', status: 'draft', canEdit: true, busy: false },
    { id: 'free', status: 'draft', canEdit: true, busy: false },
    { id: 'theirs', status: 'draft', canEdit: false, busy: false },
  ];
  const other = recorder();
  const forCompanyAdmin = await deleteStates(COMPANY_ADMIN, items, other.db);
  assert.equal(other.calls.length, 0);
  for (const item of items) assert.deepEqual(forCompanyAdmin.get(item.id), { canDelete: false, deleteNote: null });

  const { db, args } = recorder({
    'programs.findMany': [{ id: 'p-used', product_id: 'used' }],
    'enrollments.findMany': [{ program_id: 'p-used', user_id: 'u1' }],
    'sync_runs.findMany': [{ product_id: 'syncing' }],
  });
  const states = await deleteStates(SUPER, items, db);
  assert.deepEqual(states.get('free'), { canDelete: true, deleteNote: null });
  assert.equal(states.get('live').canDelete, false);
  assert.match(states.get('live').deleteNote, /live/);
  assert.match(states.get('busy').deleteNote, /AI is working/);
  assert.match(states.get('used').deleteNote, /^1 learner has used/);
  assert.match(states.get('syncing').deleteNote, /website check/);
  assert.equal(states.get('theirs').deleteNote, 'You cannot edit this product.');
  // Live, busy and read-only products need no queries
  assert.deepEqual(args['programs.findMany'][0].where.product_id.in, ['used', 'syncing', 'free']);
  assert.deepEqual(args['sync_runs.findMany'][0].where.product_id.in, ['used', 'syncing', 'free']);
});

const draft = (over = {}) => ({
  id: PID, organization_id: 'org-1', name: 'Acme Draft', slug: 'acme-draft', website_url: 'https://acme.test',
  created_at: new Date('2026-12-01T00:00:00Z'), status: 'draft', onboarding: {}, programs: [], content_updates: [],
  organization: { name: 'E2E Test Co' }, companies: [{ organization: { name: 'E2E Test Co' } }],
  ...over,
});

const rejectsWith = (status, pattern) => (err) => {
  assert.equal(err.statusCode, status);
  assert.match(err.message, pattern);
  return true;
};

test('delete: refused for a Company Admin before anything is read', async () => {
  const { db, calls } = recorder({ 'products.findUnique': draft() });
  await assert.rejects(deleteProduct(COMPANY_ADMIN, PID, { name: 'Acme Draft' }, db), rejectsWith(403, /Only the Super Admin/));
  assert.equal(calls.length, 0);
});

test('delete: a wrong name, a live product, learners, the AI working or the website check running remove nothing', async () => {
  const cases = [
    [{ name: 'acme draft' }, {}, rejectsWith(400, /name exactly/)],
    [{ name: 'Acme Draft' }, { 'products.findUnique': draft({ status: 'published' }) }, rejectsWith(409, /live/)],
    [{ name: 'Acme Draft' }, { 'programs.findMany': [{ id: PROG, product_id: PID }], 'enrollments.findMany': [{ program_id: PROG, user_id: 'u1' }] }, rejectsWith(409, /^1 learner/)],
    [{ name: 'Acme Draft' }, { 'products.findUnique': draft({ onboarding: { ingest: { state: 'running', started_at: new Date().toISOString() } } }) }, rejectsWith(409, /AI is working/)],
    [{ name: 'Acme Draft' }, { 'sync_runs.findMany': [{ product_id: PID }] }, rejectsWith(409, /website check/)],
  ];
  for (const [body, answers, check] of cases) {
    const { db, calls } = recorder({ 'products.findUnique': draft(), ...answers });
    await assert.rejects(deleteProduct(SUPER, PID, body, db), check);
    assert.equal(calls.filter((c) => /\.(delete|deleteMany|updateMany|create)$/.test(c)).length, 0, `nothing written for ${JSON.stringify(body)}`);
  }
  const gone = recorder();
  await assert.rejects(deleteProduct(SUPER, PID, { name: 'Acme Draft' }, gone.db), rejectsWith(404, /Not found/));
});

test('delete: removes in an order the schema allows, keeps the AI cost log, and logs it last', async () => {
  let logged;
  const { db, calls } = recorder({
    'products.findUnique': draft(),
    'programs.findMany': [{ id: PROG, product_id: PID }],
    'lessons.findMany': [{ id: 'l1', module: { program_id: PROG } }, { id: 'l2', module: { program_id: PROG } }],
    'personas.findMany': [{ id: 'buyer-1' }],
    'sales_inputs.findMany': [{ file_path: null }, { file_path: null }],
    'modules.count': 3,
    'questions.count': 12,
    'kb_sources.count': 40,
    'product_segments.count': 5,
    'objections.count': 20,
    'teams.updateMany': { count: 1 },
    'activity_log.create': (a) => { logged = a.data; return { id: 1 }; },
  });
  const out = await deleteProduct(SUPER, PID, { name: ' Acme Draft ' }, db);
  assert.deepEqual(out, {
    id: PID,
    name: 'Acme Draft',
    removed: { modules: 3, lessons: 2, questions: 12, buyers: 1, sources: 40, customers: 5, objections: 20, salesCalls: 2 },
  });
  assert.equal(calls[0], 'lock');
  // Calls before buyers (no cascade from buyers to calls); rows without links before what they point at
  before(calls, 'roleplay_sessions.deleteMany', 'programs.deleteMany');
  before(calls, 'lesson_progress.deleteMany', 'programs.deleteMany');
  before(calls, 'kb_chunks.deleteMany', 'kb_sources.deleteMany');
  for (const t of ['programs.deleteMany', 'kb_sources.deleteMany', 'product_segments.deleteMany', 'content_updates.deleteMany', 'teams.updateMany',
    'objections.deleteMany', 'sales_inputs.deleteMany', 'api_keys.deleteMany', 'sync_runs.deleteMany', 'sales_topic_progress.deleteMany', 'assistant_messages.deleteMany']) {
    before(calls, t, 'products.delete');
  }
  assert.equal(calls.at(-1), 'activity_log.create');
  assert.equal(calls.some((c) => c.startsWith('ai_usage_log.')), false);
  assert.equal(logged.action, 'DELETE');
  assert.equal(logged.resource_type, 'PRODUCT');
  assert.equal(logged.resource_id, PID);
  assert.equal(logged.organization_id, 'org-1');
  assert.equal(logged.user_id, SUPER.id);
  assert.equal(logged.before_state.removed.lessons, 2);
  assert.equal(logged.before_state.teams_unlinked, 1);
  assert.equal(logged.after_state, null);
});

test('delete: when the log entry cannot be written, it reports that nothing was deleted', async () => {
  const { db } = recorder({
    'products.findUnique': draft(),
    'activity_log.create': () => { throw new Error('insert failed'); },
  });
  await assert.rejects(deleteProduct(SUPER, PID, { name: 'Acme Draft' }, db), rejectsWith(500, /nothing was deleted/));
});
