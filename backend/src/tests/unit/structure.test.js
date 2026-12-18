import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isBuilding, lessonRefusal, moduleDeleteRefusal, neighbour, swapOrder } from '../../services/course/structure.service.js';

const now = Date.parse('2026-12-17T12:00:00Z');
const at = (minutesAgo) => new Date(now - minutesAgo * 60000).toISOString();

test('structure (F-19): a live module refuses lesson add, delete and move', () => {
  for (const action of ['add', 'delete', 'move']) {
    const why = lessonRefusal(action, { moduleStatus: 'published', lessonCount: 5, hasText: true });
    assert.match(why, /live/, action);
  }
});

test('structure (F-19): a module keeps at least one lesson', () => {
  assert.match(lessonRefusal('delete', { moduleStatus: 'draft', lessonCount: 1 }), /at least one lesson/);
  assert.equal(lessonRefusal('delete', { moduleStatus: 'draft', lessonCount: 2 }), null);
  assert.equal(lessonRefusal('delete', { moduleStatus: 'outline_approved', lessonCount: 2 }), null);
});

test('structure (F-19): after plan approval a new lesson needs its text', () => {
  assert.match(lessonRefusal('add', { moduleStatus: 'outline_approved', hasText: false }), /Write the lesson text/);
  assert.equal(lessonRefusal('add', { moduleStatus: 'outline_approved', hasText: true }), null);
  assert.equal(lessonRefusal('add', { moduleStatus: 'draft', hasText: false }), null, 'a planned lesson is fine before approval');
  assert.equal(lessonRefusal('move', { moduleStatus: 'outline_approved' }), null);
});

test('structure (F-19): any module that is not live can be deleted, but not the last one', () => {
  assert.equal(moduleDeleteRefusal({ status: 'draft', moduleCount: 3 }), null);
  assert.equal(moduleDeleteRefusal({ status: 'outline_approved', moduleCount: 3 }), null, 'before F-19 only drafts');
  assert.match(moduleDeleteRefusal({ status: 'published', moduleCount: 3 }), /live/);
  assert.match(moduleDeleteRefusal({ status: 'draft', moduleCount: 1 }), /at least one module/);
});

test('structure (F-19): nothing changes while any build step runs; a stale run does not block', () => {
  assert.equal(isBuilding({}, now), false);
  assert.equal(isBuilding(null, now), false);
  assert.equal(isBuilding({ academy: { state: 'running', heartbeat_at: at(5) } }, now), true);
  assert.equal(isBuilding({ ingest: { state: 'queued', queued_at: at(1) } }, now), true);
  assert.equal(isBuilding({ academy: { state: 'done', finished_at: at(1) } }, now), false);
  assert.equal(isBuilding({ academy: { state: 'running', heartbeat_at: at(3 * 60) } }, now), false, 'stale after 2 hours');
});

test('structure (F-19): lesson neighbours follow sort_order, not list order', () => {
  const lessons = [{ id: 'c', sort_order: 3 }, { id: 'a', sort_order: 1 }, { id: 'b', sort_order: 2 }];
  assert.equal(neighbour(lessons, 'b', 'up').id, 'a');
  assert.equal(neighbour(lessons, 'b', 'down').id, 'c');
  assert.equal(neighbour(lessons, 'a', 'up'), null);
  assert.equal(neighbour(lessons, 'c', 'down'), null);
  assert.equal(neighbour(lessons, 'x', 'up'), null);
});

test('structure (F-19): the swap never holds the same sort_order twice', async () => {
  const rows = new Map([['a', 1], ['b', 2]]);
  const table = {
    update: async ({ where, data }) => {
      assert.ok(![...rows.entries()].some(([k, v]) => k !== where.id && v === data.sort_order), `duplicate ${data.sort_order}`);
      rows.set(where.id, data.sort_order);
    },
  };
  await swapOrder(table, { id: 'b', sort_order: 2 }, { id: 'a', sort_order: 1 });
  assert.deepEqual([rows.get('a'), rows.get('b')], [2, 1]);
});

test('structure (F-19): lesson routes exist for the people who edit lessons; lookups cover every company for a Super Admin', async () => {
  const fs = await import('node:fs');
  const routes = fs.readFileSync(new URL('../../routes/index.js', import.meta.url), 'utf8');
  assert.match(routes, /post\('\/admin\/modules\/:id\/lessons', \.\.\.inModule,/);
  assert.match(routes, /delete\('\/admin\/lessons\/:id', \.\.\.inLesson,/);
  assert.match(routes, /post\('\/admin\/lessons\/:id\/move', \.\.\.inLesson,/);
  const ctrl = fs.readFileSync(new URL('../../controllers/course.controller.js', import.meta.url), 'utf8');
  assert.doesNotMatch(ctrl, /organization_id: orgId/, 'questionInOrg and revisionInOrg use orgWhere(user)');
  assert.doesNotMatch(ctrl, /InOrg\(req\.params\.id, req\.user\.organization_id\)/);
});
