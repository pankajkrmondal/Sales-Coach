import test from 'node:test';
import assert from 'node:assert/strict';
import { stageOf } from '../../services/scoring/overview.service.js';

test('stageOf follows the learner through the three stages', () => {
  const base = { lessonsComplete: 0, courseComplete: false, overall: null, passMark: 80, certified: false };
  assert.equal(stageOf(base), 'not_started');
  assert.equal(stageOf({ ...base, lessonsComplete: 3 }), 'learning');
  assert.equal(stageOf({ ...base, lessonsComplete: 30, courseComplete: true }), 'practise');
  assert.equal(stageOf({ ...base, lessonsComplete: 30, courseComplete: true, overall: 79 }), 'practise');
  assert.equal(stageOf({ ...base, lessonsComplete: 30, courseComplete: true, overall: 80 }), 'certification');
  assert.equal(stageOf({ ...base, certified: true }), 'certified');
});
