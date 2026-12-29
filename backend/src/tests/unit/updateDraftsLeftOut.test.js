// Lesson drafts that the admin leaves out of a decided update (plan item 28). They used to stay as hidden drafts
// and came back the next time somebody changed the same lesson.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from '../helpers/fakeDb.js';
import { STALE_AI_MS } from '../../services/course/lessonRevision.service.js';
import { approveUpdateWithRevisions, rejectUpdate } from '../../services/sync/updateRevisions.service.js';

/** One waiting update with a draft for each of l1 and l2, and l3 with a draft of its own. */
function world(t, second = {}) {
  const lessons = ['l1', 'l2', 'l3'].map((id) => ({ id, title: `Lesson ${id}`, module_id: 'm1', module: { id: 'm1', status: 'published' }, content_md: 'Old text.', key_points: [], status: 'approved' }));
  const draft = (id, lesson, more) => ({ id, lesson_id: lesson.id, lesson, status: 'draft', ai_status: 'none', content_md: `New text of ${lesson.id}.`, key_points: [], source_refs: [], content_update_id: 'cu1', updated_at: new Date(), ...more });
  return fakeDb(t, {
    lessons,
    lesson_revisions: [draft('r1', lessons[0]), draft('r2', lessons[1], second), draft('r3', lessons[2], { content_update_id: null })],
    content_updates: [{ id: 'cu1', product_id: 'p1', status: 'pending', summary: 'A page changed', change_type: 'changed_fact', proposal: {}, product: { id: 'p1', organization_id: 'org-1' } }],
  });
}
const by = (db, id) => db.rows.lesson_revisions.find((r) => r.id === id);
const approve = (revisionIds) => approveUpdateWithRevisions({ id: 'cu1', organizationId: null, userId: 'sa', revisionIds });

test('a draft left out of an approved update is rejected; other drafts are not touched', async (t) => {
  const db = world(t);
  const out = await approve(['r1']);
  assert.equal(out.approvedRevisions, 1);
  assert.equal(out.rejectedRevisions, 1);
  assert.deepEqual(['r1', 'r2', 'r3'].map((id) => by(db, id).status), ['approved', 'rejected', 'draft']);
  assert.equal(by(db, 'r2').reviewed_by, 'sa');
  assert.deepEqual(db.rows.lessons.map((l) => l.content_md), ['New text of l1.', 'Old text.', 'Old text.']);
});

test('an update approved without any draft rejects them all', async (t) => {
  const db = world(t);
  assert.equal((await approve([])).rejectedRevisions, 2);
  assert.deepEqual(['r1', 'r2'].map((id) => by(db, id).status), ['rejected', 'rejected']);
});

test('while the AI still writes one, nothing is approved', async (t) => {
  const db = world(t, { ai_status: 'running' });
  await assert.rejects(approve(['r1']), (e) => e.statusCode === 409 && /Lesson l2: The AI rewrite is still running/.test(e.message));
  assert.deepEqual(['r1', 'r2'].map((id) => by(db, id).status), ['draft', 'draft']);
  assert.equal(db.rows.content_updates[0].status, 'pending');
});

test('a rewrite that never finished does not block, and is rejected', async (t) => {
  const db = world(t, { ai_status: 'running', updated_at: new Date(Date.now() - STALE_AI_MS - 1000) });
  await approve(['r1']);
  assert.equal(by(db, 'r2').status, 'rejected');
});

test('a rejected update takes all its drafts along, also one the AI still writes', async (t) => {
  const db = world(t, { ai_status: 'running' });
  assert.equal((await rejectUpdate({ id: 'cu1', organizationId: null, userId: 'sa' })).rejectedRevisions, 2);
  assert.deepEqual(['r1', 'r2', 'r3'].map((id) => by(db, id).status), ['rejected', 'rejected', 'draft']);
});
