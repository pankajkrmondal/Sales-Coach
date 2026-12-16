import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openingMessage, roleQuestions, roleQuestionsNote } from '../../services/roleplay/opening.js';
import { toMessages } from '../../services/roleplay/buyer.js';

test('role questions come from the approved profile FAQs first (at most 4)', () => {
  const faqs = [1, 2, 3, 4, 5].map((n) => ({ question: `Q${n}?`, answer: 'a' }));
  assert.deepEqual(roleQuestions({ role: 'CFO', faqs }), ['Q1?', 'Q2?', 'Q3?', 'Q4?']);
});

test('without FAQs each common role has its own questions', () => {
  assert.match(roleQuestions({ role: 'CFO' })[0], /cost/);
  assert.match(roleQuestions({ role: 'CHRO' })[0], /people/);
  assert.match(roleQuestions({ role: 'COO' })[0], /operations/);
  assert.match(roleQuestions({ role: 'CIO and CTO' })[0], /systems/);
  assert.match(roleQuestions({ role: 'CEO' })[0], /business/);
  assert.match(roleQuestions({ role: 'Buyer', title: 'Chief Financial Officer' })[0], /cost/);
  assert.match(roleQuestions({ role: 'Buyer', title: 'Chief Executive Officer' })[0], /business/);
  assert.match(roleQuestions({ role: 'Office manager' })[0], /problem/);
});

test('the opening message introduces the buyer and asks the first question', () => {
  const msg = openingMessage({ card: { name: 'Farhan Mirza', title: 'Chief Technology Officer', company: { name: 'Orrinfold' } }, questions: ['How does it fit?'] });
  assert.equal(msg, "Hi, I'm Farhan, Chief Technology Officer at Orrinfold. Thanks for making the time. Before you start, tell me: How does it fit?");
});

test('the buyer is told to keep asking the role questions', () => {
  assert.match(roleQuestionsNote(['A?', 'B?']), /- A\?\n- B\?/);
  assert.equal(roleQuestionsNote([]), '');
  assert.equal(roleQuestionsNote(undefined), '');
});

test('a chat the buyer opens still starts with a user message for the model', () => {
  const m = toMessages([{ speaker: 'counterpart', content: 'Hi' }, { speaker: 'learner', content: 'Hello' }]);
  assert.equal(m[0].role, 'user');
  assert.deepEqual(m.slice(1).map((x) => x.role), ['assistant', 'user']);
});
