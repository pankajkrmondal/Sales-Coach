import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pacingNote } from '../../services/roleplay/buyer.js';
import { furthestStage } from '../../services/roleplay/roleplay.service.js';

const CAP = 16;

test('on schedule: no note, so the cached prompt is unchanged', () => {
  assert.equal(pacingNote({ turn: 1, cap: CAP, reached: null }), '');
  assert.equal(pacingNote({ turn: 4, cap: CAP, reached: 'discovery' }), '');
  assert.equal(pacingNote({ turn: 6, cap: CAP, reached: 'pitch' }), '');
  assert.equal(pacingNote({ turn: 10, cap: CAP, reached: 'objections' }), '');
  assert.equal(pacingNote({ turn: 12, cap: CAP, reached: 'close' }), '');
});

test('behind schedule: the buyer is nudged one stage on', () => {
  assert.match(pacingNote({ turn: 5, cap: CAP, reached: 'discovery' }), /how the product would help/);
  assert.match(pacingNote({ turn: 9, cap: CAP, reached: 'pitch' }), /hidden objections/);
  // Still in discovery at message 9: one step at a time, pitch first
  assert.match(pacingNote({ turn: 9, cap: CAP, reached: 'discovery' }), /how the product would help/);
});

test('last four messages: the buyer asks for a next step', () => {
  const note = pacingNote({ turn: 12, cap: CAP, reached: 'objections' });
  assert.match(note, /next step they propose/);
  assert.match(note, /about 4 more exchanges/);
});

test('final message: the meeting wraps up', () => {
  assert.match(pacingNote({ turn: 16, cap: CAP, reached: 'close' }), /meeting time is up/);
});

test('furthest stage ignores steps back and unknown values', () => {
  assert.equal(furthestStage(['discovery', 'objections', 'pitch', undefined, 'bogus']), 'objections');
  assert.equal(furthestStage([null, undefined]), null);
});

test('last three messages: straight to the close, whatever stage was skipped, with a conditional next step allowed', () => {
  for (const reached of ['discovery', 'pitch', 'objections']) {
    const note = pacingNote({ turn: 13, cap: CAP, reached });
    assert.match(note, /ask the salesperson directly what next step they propose, and set STAGE to close/);
    assert.match(note, /confirm the point in writing by a set date/);
  }
  // Already in the close: no push, but a conditional next step is still allowed
  const inClose = pacingNote({ turn: 14, cap: CAP, reached: 'close' });
  assert.doesNotMatch(inClose, /set STAGE to close/);
  assert.match(inClose, /counts/);
});

test('four messages left and still in pitch: the close comes next, not objections', () => {
  assert.match(pacingNote({ turn: 12, cap: CAP, reached: 'pitch' }), /next step they propose/);
});

test('final message: a proposed next step that settles open concerns is accepted', () => {
  const note = pacingNote({ turn: 16, cap: CAP, reached: 'objections' });
  assert.match(note, /would settle your open concerns, agree to it/);
  assert.match(note, /only if they never proposed one/);
});
