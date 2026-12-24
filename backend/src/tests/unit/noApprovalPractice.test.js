// NO-APPROVAL-PRACTICE (22 Dec 2026): practice buyers take objections from real sales calls first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countRealObjections, realCallsBlock, realCallsFirst } from '../../services/roleplay/persona.service.js';

const o = (id, source_type) => ({ id, source_type });

test('realCallsFirst: objections from sales calls come first, others keep their order', () => {
  const list = [o('w1', 'website'), o('s1', 'sales_input'), o('m1', 'manual'), o('s2', 'sales_input')];
  assert.deepEqual(realCallsFirst(list).map((x) => x.id), ['s1', 's2', 'w1', 'm1']);
});

test('realCallsFirst: no sales calls leaves the list as it is', () => {
  const list = [o('w1', 'website'), o('m1', 'manual')];
  assert.deepEqual(realCallsFirst(list).map((x) => x.id), ['w1', 'm1']);
});

// REAL-CALLS-BUYER (22 Dec 2026): a practice buyer is based on the uploaded sales calls
test('realCallsBlock: newest material first, cut at the limit, and lists what was used', () => {
  const inputs = [
    { id: 'a', title: 'Call "A"', kind: 'notes', text: 'x'.repeat(30) },
    { id: 'b', title: 'Call B', kind: 'transcript', text: 'y'.repeat(30) },
    { id: 'c', title: 'Call C', kind: 'notes', text: 'z'.repeat(30) },
  ];
  const { block, used } = realCallsBlock(inputs, 50);
  assert.deepEqual(used.map((u) => u.id), ['a', 'b']);
  assert.match(block, /title="Call 'A'" kind="notes"/);
  assert.equal((block.match(/y/g) || []).length, 20);
  assert.doesNotMatch(block, /z/);
});

test('realCallsBlock: no material gives an empty block', () => {
  assert.deepEqual(realCallsBlock([{ id: 'a', title: 'A', kind: 'notes', text: '  ' }]), { block: '', used: [] });
});

test('countRealObjections: counts hidden objections whose library item came from a real call', () => {
  const card = { hidden_objections: [{ library: { id: 'r1' } }, { library: { id: 'w1' } }, { library: { id: 'r2' } }, {}] };
  assert.equal(countRealObjections(card, new Set(['r1', 'r2'])), 2);
  assert.equal(countRealObjections(card, new Set()), 0);
});
