import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roleBrief } from '../../services/roleplay/roleplay.service.js';

test('roleBrief gives the brief and never the objections', () => {
  const b = roleBrief({
    name: 'CFO',
    profile: {
      summary: 'CFOs who see costs in reports.',
      goals: ['a', 'b', 'c', 'd'],
      pains: [{ text: 'p1' }, '', 'p2'],
      measures: ['m1'],
      objections: [{ objection: 'secret' }],
    },
  });
  assert.equal(b.name, 'CFO');
  assert.equal(b.about, 'CFOs who see costs in reports.');
  assert.deepEqual(b.goals, ['a', 'b', 'c']);
  assert.deepEqual(b.pains, ['p1', 'p2']);
  assert.deepEqual(b.measures, ['m1']);
  assert.ok(!JSON.stringify(b).includes('secret'));
});

test('roleBrief copes with an empty profile', () => {
  const b = roleBrief({ name: 'COO', profile: null });
  assert.deepEqual([b.about, b.goals, b.pains, b.measures], ['', [], [], []]);
});
