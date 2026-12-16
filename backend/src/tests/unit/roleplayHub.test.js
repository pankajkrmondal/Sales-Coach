import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recommendBuyer, withScoreChange } from '../../services/roleplay/roleplay.service.js';

const buyer = (id, name) => ({ id, name, role: 'CEO', card: { name, title: 'CEO' } });

test('recommends the buyer met least, citing the two weakest skills', () => {
  const r = recommendBuyer({
    buyers: [buyer('a', 'Farhan Mirza'), buyer('b', 'Rohan Deshmukh')],
    sessions: [{ mode: 'practice', persona_id: 'a' }],
    readiness: { dimensions: [{ key: 'pk', name: 'Product knowledge', score: 72 }, { key: 'cl', name: 'Closing', score: 58 }, { key: 'ob', name: 'Handling objections', score: 55 }] },
  });
  assert.equal(r.persona.id, 'b');
  assert.deepEqual(r.weak, ['ob', 'cl']);
  assert.match(r.reason, /handling objections \(55\) and closing \(58\)/);
  assert.match(r.reason, /not chatted with Rohan/);
});

test('no buyers, no recommendation; no scores yet, a starter reason', () => {
  assert.equal(recommendBuyer({ buyers: [], sessions: [], readiness: null }), null);
  assert.match(recommendBuyer({ buyers: [buyer('a', 'A B')], sessions: [], readiness: { dimensions: [] } }).reason, /first scores/);
});

test('score change is against the previous scored call', () => {
  const out = withScoreChange([{ score: 64 }, { score: null }, { score: 58 }, { score: 52 }]);
  assert.deepEqual(out.map((s) => s.change), [6, null, 6, null]);
  assert.equal(out[3].first, true);
});
