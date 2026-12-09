// Doc 15, Phase 4: the onboarding steps "Create learning module" runs before Build academy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stepsBeforeCourse } from '../../services/products/onboarding.service.js';

const ready = { passages: 600, segmentPages: 19, profiles: 19, objectionGroups: 8, objections: 120 };

test('a new product reads its sources, then builds segments and objections', () => {
  assert.deepEqual(
    stepsBeforeCourse({ passages: 0, segmentPages: 5, profiles: 0, objectionGroups: 3, objections: 0 }),
    ['ingest', 'segments', 'objections'],
  );
});

test('a product with everything built goes straight to the academy', () => {
  assert.deepEqual(stepsBeforeCourse(ready), []);
});

test('only documents and no segment pages or objection groups: read only', () => {
  assert.deepEqual(stepsBeforeCourse({ passages: 0, segmentPages: 0, profiles: 0, objectionGroups: 0, objections: 0 }), ['ingest']);
});

test('steps that already produced something are not repeated', () => {
  assert.deepEqual(stepsBeforeCourse({ ...ready, objections: 0 }), ['objections']);
  assert.deepEqual(stepsBeforeCourse({ ...ready, profiles: 0 }), ['segments']);
});
