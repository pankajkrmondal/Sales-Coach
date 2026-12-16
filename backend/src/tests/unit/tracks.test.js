import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextSortOrder, swapTarget, trackOfKind, TRACKS } from '../../services/course/tracks.service.js';
import { ROLES } from '../../config/roles.js';

const mod = (id, kind, sort_order) => ({ id, kind, sort_order });
const mods = [mod('a', 'product', 1), mod('b', 'segment', 2), mod('c', 'skills', 3), mod('d', 'skills', 4), mod('e', 'skills', 5)];

test('tracks (F-17): kinds product and segment are Product knowledge, skills is Sales', () => {
  assert.equal(trackOfKind('product'), 'product');
  assert.equal(trackOfKind('segment'), 'product');
  assert.equal(trackOfKind('skills'), 'sales');
  assert.deepEqual(TRACKS.map((t) => t.editable), [false, true]);
});

test('tracks (F-17): a new module goes after the highest sort_order', () => {
  assert.equal(nextSortOrder(mods), 6);
  assert.equal(nextSortOrder([]), 1);
  assert.equal(nextSortOrder([mod('x', 'skills', 9), mod('y', 'skills', 2)]), 10);
});

test('tracks (F-17): swap neighbours stay inside the Sales track', () => {
  assert.equal(swapTarget(mods, 'd', 'up').id, 'c');
  assert.equal(swapTarget(mods, 'd', 'down').id, 'e');
  assert.equal(swapTarget(mods, 'c', 'up'), null, 'first Sales module does not swap into Product knowledge');
  assert.equal(swapTarget(mods, 'e', 'down'), null);
  assert.equal(swapTarget(mods, 'a', 'down'), null, 'Product knowledge modules cannot be moved');
  assert.equal(swapTarget(mods, 'zzz', 'up'), null);
});

test('tracks (F-17): the swap order never holds the same sort_order twice', () => {
  // The three updates of moveModule, replayed against a set that enforces the unique key
  const rows = new Map([['c', 3], ['d', 4]]);
  const set = (id, v) => {
    assert.ok(![...rows.entries()].some(([k, x]) => k !== id && x === v), `duplicate sort_order ${v}`);
    rows.set(id, v);
  };
  const [a, b] = [rows.get('d'), rows.get('c')];
  set('d', -a);
  set('c', a);
  set('d', b);
  assert.deepEqual([rows.get('c'), rows.get('d')], [4, 3]);
});

test('tracks (F-17): add and move routes allow the Super Admin only', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../../routes/index.js', import.meta.url), 'utf8');
  assert.match(src, /inProgramSuper = \[\.\.\.superAdmin, scopeTo\('program', 'programId'\)\]/);
  assert.match(src, /post\('\/admin\/programs\/:programId\/modules', \.\.\.inProgramSuper/);
  assert.match(src, /post\('\/admin\/modules\/:id\/move', \.\.\.inModuleSuper/);
  assert.equal(ROLES.SUPER_ADMIN, 'super_admin');
});
