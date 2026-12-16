import { test } from 'node:test';
import assert from 'node:assert/strict';
import { practiceObjectionPool, pickCandidateObjections, MIN_OBJECTIONS } from '../../services/roleplay/persona.service.js';

const lib = (id) => ({ id, category: 'price', objection: `o ${id}`, response: `r ${id}`, competitor: null, segment_tags: [] });
const cfo = { id: 'seg-1', dimension: 'role', name: 'CFO', profile: { objections: [
  { objection: 'Payback period is too long', supported_answer: 'ROI in 6 months' },
  { objection: 'Hidden costs', supported_answer: 'Flat pricing' },
  { objection: '', supported_answer: 'ignored' },
] } };

test('enough approved objections: the pool is the approved library only', () => {
  const approved = [lib('a'), lib('b'), lib('c')];
  assert.equal(practiceObjectionPool({ approved, drafts: [lib('d')], profiles: [cfo] }), approved);
});

test('too few approved: drafts then segment-profile objections fill the pool', () => {
  const pool = practiceObjectionPool({ approved: [lib('a')], drafts: [lib('d')], profiles: [cfo] });
  assert.deepEqual(pool.map((o) => o.id), ['a', 'd', 'segment:seg-1:0', 'segment:seg-1:1']);
  assert.equal(pool[2].response, 'ROI in 6 months');
  assert.ok(pickCandidateObjections(pool, ['role:CFO']).length >= MIN_OBJECTIONS);
});

test('empty library: segment profiles alone can still reach the minimum', () => {
  const pool = practiceObjectionPool({ approved: [], profiles: [cfo, { ...cfo, id: 'seg-2', name: 'Finance' }] });
  assert.equal(pool.length, 4);
});
