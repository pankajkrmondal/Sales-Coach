// F-16: keep it up to date (pure parts: presets, which lessons can be revised, how a change reads in the list).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS, planDrafts, revisionNote, updateView } from '../../services/sync/updateRevisions.service.js';
import { documentRef } from '../../services/products/documents.service.js';

test('the four presets are the ones in the design', () => {
  assert.deepEqual(Object.keys(PRESETS), ['shorter', 'simpler', 'sales_example', 'match_website']);
});

test('the note is the preset, then the admin\'s own words, capped', () => {
  assert.equal(revisionNote(null, ''), '');
  assert.equal(revisionNote(null, '  Mention the new plan  '), 'Mention the new plan');
  assert.equal(revisionNote('shorter', 'Keep the table'), `${PRESETS.shorter}\nKeep the table`);
  assert.equal(revisionNote('simpler', ''), PRESETS.simpler);
  assert.equal(revisionNote(null, 'x'.repeat(5000)).length, 2000);
  assert.throws(() => revisionNote('louder', ''), /Unknown preset/);
});

const lesson = (id, mod, status = 'approved') => ({ id, title: `L${id}`, status, module: { status: mod } });

test('only approved lessons of a live module can be revised; the rest say why', () => {
  const { targets, skipped } = planDrafts([lesson(1, 'published'), lesson(2, 'review'), lesson(3, 'published', 'draft')]);
  assert.deepEqual(targets.map((l) => l.id), [1]);
  assert.equal(skipped.length, 2);
  assert.match(skipped[0].reason, /module is not live/);
  assert.match(skipped[1].reason, /not approved/);
});

test('a lesson list narrows the lessons; none flagged gives nothing', () => {
  const all = [lesson(1, 'published'), lesson(2, 'published')];
  assert.deepEqual(planDrafts(all, [2]).targets.map((l) => l.id), [2]);
  assert.deepEqual(planDrafts(undefined), { targets: [], skipped: [] });
});

test('a pending website change reads as proposed, a document change as a document', () => {
  const web = updateView({ id: 'a', status: 'pending', change_type: 'changed_fact', url: 'https://x.com/p', summary: 's', proposal: { diff: { added: ['n'], removed: ['o'] }, affected: { lessons: [lesson(1, 'published')], questions: [{}, {}] } }, created_at: 1 });
  assert.equal(web.state, 'proposed');
  assert.equal(web.kind, 'website');
  assert.equal(web.url, 'https://x.com/p');
  assert.equal(web.questions, 2);
  const doc = updateView({ id: 'b', status: 'approved', change_type: 'changed_fact', url: documentRef('id1', 'Price list.pdf'), proposal: {} });
  assert.equal(doc.state, 'decided');
  assert.equal(doc.kind, 'document');
  assert.equal(doc.url, null);
  assert.deepEqual(doc.diff, { added: [], removed: [] });
});

test('a replaced document keeps its reference, so lessons stay linked', () => {
  assert.equal(documentRef('id1', 'a b.pdf'), 'doc://id1/a%20b.pdf');
});
