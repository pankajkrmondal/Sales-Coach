// Package 6F: a customer profile is edited or written again by the AI, and "Ask for changes" on a module in Review.
import { fakeAI } from '../helpers/fakeAI.js'; // first: it sets the key before the configuration loads
import test from 'node:test';
import assert from 'node:assert/strict';
import { call } from '../helpers/call.js';
import { fakeDb } from '../helpers/fakeDb.js';
import { sha256 } from '../../utils/hash.js';
import * as content from '../../controllers/content.controller.js';
import * as course from '../../controllers/course.controller.js';
import * as segments from '../../services/segments/segmentProfile.service.js';
import * as lessons from '../../services/course/lesson.service.js';

const ORG = 'org-1';
const ADMIN = { id: 'sa', role: 'super_admin', organization_id: ORG };
const PAGE = 'https://acme.test/cfo';
const PROFILE = { summary: 'Runs finance.', pains: ['Late reports'], goals: [], measures: [], objections: [], proof_points: [], faqs: [] };
const refused = (promise, statusCode, message) => assert.rejects(promise, (e) => e.statusCode === statusCode && (!message || message.test(e.message)));

function customer(t, more = {}, tables = {}) {
  const product = { id: 'p1', name: 'Acme', organization_id: ORG };
  return fakeDb(t, {
    products: [product],
    kb_sources: [{ id: 'src1', product_id: 'p1', url: PAGE, text: 'A page about the CFO.' }],
    product_segments: [{
      id: 's1', organization_id: ORG, product_id: 'p1', dimension: 'role', name: 'CFO', source_url: PAGE, status: 'approved', approved_by: 'sa', approved_at: new Date(),
      content_hash: sha256('A page about the CFO.'), profile: { ...PROFILE, _meta: { model: 'm', prompt_version: 'v1' } }, ...more,
    }],
    ...tables,
  });
}
// The upsert key of the table, which the memory tables do not know
const upserts = (rows) => ({
  'product_segments.findUnique': ({ where }) => rows().find((r) => r.id === where.id || r.name === where.product_id_dimension_name?.name) || null,
  'product_segments.upsert': ({ update }) => Object.assign(rows()[0], update),
});
function customerWithKeys(t, more) {
  let db;
  db = customer(t, more, upserts(() => db.rows.product_segments));
  return db;
}

test('P6: an edited profile waits for approval again, and the change is in the activity log', async (t) => {
  const db = customer(t);
  await call(content.updateSegment, { user: ADMIN, params: { id: 's1' }, body: { summary: 'Owns the budget.', pains: ['Slow month end'] } });
  const [s] = db.rows.product_segments;
  assert.deepEqual([s.status, s.approved_by, s.approved_at], ['draft', null, null]);
  assert.deepEqual([s.profile.summary, s.profile.pains], ['Owns the budget.', ['Slow month end']]);
  assert.equal(s.profile._meta.model, 'm');
  assert.ok(s.profile._meta.edited_at);
  const [e] = db.rows.activity_log;
  assert.deepEqual([e.action, e.resource_type, e.resource_id, e.resource_name, e.user_id], ['UPDATE', 'CUSTOMER', 's1', 'CFO', 'sa']);
});

test('P6: approving a customer is in the activity log', async (t) => {
  const db = customer(t, { status: 'draft' });
  await call(content.approveSegment, { user: ADMIN, params: { id: 's1' } });
  assert.deepEqual(db.rows.activity_log.map((e) => [e.action, e.resource_type]), [['APPROVE', 'CUSTOMER']]);
});

test('P6: a profile nobody wrote yet can be written by hand, and then has a hash', async (t) => {
  const db = customer(t, { profile: {}, content_hash: null, status: 'draft', source_url: null });
  await call(content.updateSegment, { user: ADMIN, params: { id: 's1' }, body: { ...PROFILE } });
  assert.equal(db.rows.product_segments[0].content_hash.length, 64);
});

test('P6: "Write the profiles" leaves a profile that a person edited alone; writing it again replaces it', async (t) => {
  const edited = { ...PROFILE, summary: 'By hand.', _meta: { edited_at: '2026-12-28T10:00:00Z' } };
  const db = customerWithKeys(t, { status: 'draft', profile: edited });
  const ai = fakeAI(t, () => ({ ...PROFILE, summary: 'By the AI.' }));
  const kept = await segments.buildSegmentProfile({ sourceId: 'src1', dimension: 'role', segmentName: 'CFO' });
  assert.equal(kept.skipped, true);
  assert.equal(ai.requests.length, 0);

  await segments.rewriteSegment({ segmentId: 's1', userId: 'sa' });
  const [s] = db.rows.product_segments;
  assert.deepEqual([s.profile.summary, s.status, s.profile._meta.edited_at], ['By the AI.', 'draft', undefined]);
});

test('P6: writing again needs the page to have been read', async (t) => {
  const db = customerWithKeys(t);
  db.rows.kb_sources[0].text = '';
  const ai = fakeAI(t, () => PROFILE);
  await refused(segments.rewriteSegment({ segmentId: 's1' }), 409, /not been read/);
  assert.equal(ai.requests.length, 0);
  assert.equal(db.rows.product_segments[0].status, 'approved');
});

function moduleWorld(t, { status = 'outline_approved', onboarding = {}, texts = ['Old one.', 'Old two.', 'Old three.'] } = {}) {
  const product = { id: 'p1', name: 'Acme', slug: 'acme', organization_id: ORG, onboarding };
  const program = { id: 'c1', name: 'Course', type: 'sales', settings: {}, organization_id: ORG, product_id: 'p1', product };
  const module = { id: 'm1', program_id: 'c1', program, organization_id: ORG, sort_order: 1, title: 'Module 1', kind: 'product', status, outline: {}, lessons: [] };
  module.lessons = texts.map((content_md, i) => ({
    id: `l${i + 1}`, module_id: 'm1', module, sort_order: i + 1, title: `Lesson ${i + 1}`, focus: '', content_md, key_points: [], source_refs: [],
    plan: { source_urls: [PAGE] }, status: content_md ? 'approved' : 'planned',
  }));
  return fakeDb(t, {
    programs: [program], products: [product], modules: [module], lessons: module.lessons,
    kb_sources: [{ id: 'src1', product_id: 'p1', url: PAGE, title: 'CFO', text: 'A page about the CFO.', status: 'active' }],
  });
}
const ask = (body) => call(course.askForChanges, { user: ADMIN, params: { id: 'm1' }, body });

test('P7: refused for a live module, during a build, for a lesson of another module and for one without a text', async (t) => {
  const body = { note: 'Shorter', lessonIds: ['l1'] };
  moduleWorld(t, { status: 'published' });
  await refused(ask(body), 409);
  moduleWorld(t, { onboarding: { academy: { state: 'running', heartbeat_at: new Date().toISOString() } } });
  await refused(ask(body), 409, /building/);
  moduleWorld(t);
  await refused(ask({ ...body, lessonIds: ['l1', 'other'] }), 404);
  moduleWorld(t, { texts: ['', 'Old two.'] });
  await refused(ask(body), 409, /not been written/);
});

const NEW = { content_md: 'A new and shorter text.', key_points: ['Short'], source_urls: [PAGE] };
const promptOf = (r) => JSON.stringify(r.body.messages);

test('P7: only the chosen lessons are written again, with the note, as drafts', async (t) => {
  const db = moduleWorld(t);
  const ai = fakeAI(t, () => NEW);
  const result = await lessons.rewriteLessons({ moduleId: 'm1', lessonIds: ['l3', 'l1'], note: 'Shorter, please', userId: 'sa' });
  assert.deepEqual([result.written, result.failures], [2, []]);
  assert.ok(ai.requests.every((r) => promptOf(r).includes('Shorter, please')));
  assert.deepEqual(db.rows.lessons.map((l) => [l.content_md, l.status]), [[NEW.content_md, 'draft'], ['Old two.', 'approved'], [NEW.content_md, 'draft']]);
});

test('P7: one lesson that fails is named, and the others are still written', async (t) => {
  const db = moduleWorld(t);
  db.rows.lessons[0].plan = {}; // nothing to write from
  fakeAI(t, () => NEW);
  const result = await lessons.rewriteLessons({ moduleId: 'm1', lessonIds: ['l1', 'l2'], note: 'Shorter' });
  assert.deepEqual([result.written, result.failures.map((f) => f.title)], [1, ['Lesson 1']]);
  assert.deepEqual(db.rows.lessons.slice(0, 2).map((l) => l.content_md), ['Old one.', NEW.content_md]);
});

test('P7: a module approved while the AI writes keeps the text that was approved', async (t) => {
  const db = moduleWorld(t);
  fakeAI(t, () => {
    db.rows.modules[0].status = 'published';
    return NEW;
  });
  const result = await lessons.rewriteLessons({ moduleId: 'm1', lessonIds: ['l1'], note: 'Shorter' });
  assert.equal(result.written, 0);
  assert.deepEqual([db.rows.lessons[0].content_md, db.rows.lessons[0].status], ['Old one.', 'approved']);
});
