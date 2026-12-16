import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buyerSystemPrompt, difficultyNote, parseBuyerReply } from '../../services/roleplay/buyer.js';
import { chatMood } from '../../services/roleplay/roleplay.service.js';

test('the state line carries interest and the raised and resolved concerns', () => {
  const r = parseBuyerReply('[[stage=objections; outcome=open; interest=3; raised=O2, o5; resolved=O2]]\nFair point.');
  assert.equal(r.reply, 'Fair point.');
  assert.equal(r.interest, 3);
  assert.deepEqual(r.raised, ['O2', 'O5']);
  assert.deepEqual(r.resolved, ['O2']);
});

test('missing or bad values fall back safely', () => {
  const r = parseBuyerReply('[[stage=pitch; outcome=open; interest=9; raised=none; resolved=]]\nGo on.');
  assert.equal(r.interest, null);
  assert.deepEqual(r.raised, []);
  assert.deepEqual(r.resolved, []);
  assert.equal(parseBuyerReply('[[stage=pitch; outcome=open]]\nOk').interest, null);
});

const card = {
  hidden_objections: [
    { objection_id: 'O2', raise_as: 'This looks expensive for a team our size.' },
    { objection_id: 'O5', raise_as: 'Our staff will not use another app.' },
    { objection_id: 'O9', raise_as: 'We already use a competitor.' },
  ],
};

test('mood: the latest interest, concerns in order, only known and raised ones settled', () => {
  const turns = [
    { speaker: 'counterpart', meta: { interest: 2, opener: true } },
    { speaker: 'learner' },
    { speaker: 'counterpart', meta: { interest: 2, raised: ['O5'], resolved: [] } },
    { speaker: 'learner' },
    { speaker: 'counterpart', meta: { interest: 3, raised: ['O5', 'O2', 'O77'], resolved: ['O5', 'O9'] } },
    { speaker: 'learner' },
    { speaker: 'counterpart', meta: { interest: null } }, // a reply without a state line keeps the last interest
  ];
  const mood = chatMood({ mode: 'practice', card, turns });
  assert.equal(mood.interest, 3);
  assert.equal(mood.label, 'Warm');
  assert.equal(mood.total, 3);
  assert.deepEqual(mood.concerns.map((c) => [c.id, c.resolved]), [['O5', true], ['O2', false]]);
  assert.equal(mood.concerns[1].text, 'This looks expensive for a team our size.');
});

test('certification shows no mood: it is a test', () => {
  assert.equal(chatMood({ mode: 'certification', card, turns: [] }), null);
});

test('difficulty adds a mood section only for easy and tough', () => {
  assert.match(difficultyNote('tough'), /sceptical/);
  assert.match(difficultyNote('easy'), /good mood/);
  assert.equal(difficultyNote('realistic'), '');
  assert.equal(difficultyNote(undefined), '');
});

test('buyer prompt v4 asks for interest and concerns in the state line', () => {
  const c = {
    name: 'A B', title: 'CFO', company: { name: 'K', industry: 'F', employees: 10, team_setup: 'o' }, situation: 's', current_tools: 't',
    pains: [], goals: [], success_measures: [], budget_and_process: 'b', personality: 'p', company_facts: [], scenario_brief: 'x',
    hidden_objections: [], next_step_conditions: 'n',
  };
  const { system, promptVersion } = buyerSystemPrompt({ program: {}, product: { name: 'P' }, persona: { card: c } });
  assert.equal(promptVersion, 'roleplay_buyer@v4');
  assert.match(system, /interest=INTEREST; raised=IDS; resolved=IDS/);
});

test('after a practice conversation the review lists every concern: settled, open or missed', () => {
  const card = {
    hidden_objections: [
      { objection_id: 'O1', raise_as: 'Too costly', satisfied_when: 'Shows payback' },
      { objection_id: 'O2', raise_as: 'Privacy?', satisfied_when: 'Explains consent' },
      { objection_id: 'O3', raise_as: 'IT load', satisfied_when: 'Names the setup effort' },
    ],
  };
  const turns = [{ speaker: 'counterpart', meta: { raised: ['O1', 'O2'], resolved: ['O1'] } }];
  assert.equal(chatMood({ mode: 'practice', card, turns }).review, undefined);
  const { review } = chatMood({ mode: 'practice', card, turns, ended: true });
  assert.deepEqual(review.map((r) => [r.id, r.status]), [['O1', 'settled'], ['O2', 'open'], ['O3', 'missed']]);
  assert.equal(review[2].settle, 'Names the setup effort');
  assert.equal(chatMood({ mode: 'certification', card, turns, ended: true }), null);
});
