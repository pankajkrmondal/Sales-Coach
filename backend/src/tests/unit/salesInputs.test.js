import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanItems, qaToText, scrubPersonal } from '../../services/salesInputs/salesInputs.service.js';

test('scrubPersonal removes emails and phone numbers', () => {
  const out = scrubPersonal('Call Ravi on +91 98765 43210 or mail ravi.k@acme.co.in today');
  assert.ok(!out.includes('98765'));
  assert.ok(!out.includes('acme.co.in'));
  assert.match(out, /\[phone removed\]/);
  assert.match(out, /\[email removed\]/);
  assert.equal(scrubPersonal('Only 10 users, $4 each'), 'Only 10 users, $4 each');
});

test('qaToText writes questions and answers, skipping empty questions', () => {
  assert.equal(qaToText([{ question: 'Is it legal?', answer: 'Yes, with consent.' }, { question: ' ' }, { question: 'Mobile app?' }]),
    'Q: Is it legal?\nA: Yes, with consent.\n\nQ: Mobile app?\nA: (no answer given)');
});

test('cleanItems drops discounts, empty items and duplicates', () => {
  const base = { category: 'price', objection: 'Too costly for us', response: 'I hear you. What do you compare it with?', proof_point: '', competitor: '' };
  const kept = cleanItems([
    base,
    { ...base },
    { ...base, objection: 'Any discount?', response: 'We can give 20% off this month.' },
    { ...base, objection: '', response: 'x' },
    { ...base, category: 'nonsense', objection: 'Is our data safe?', response: 'Yes: it is encrypted in transit and at rest.' },
  ]);
  assert.equal(kept.length, 2);
  assert.equal(kept[1].category, 'other');
  assert.equal(kept[0].proof_point, null);
  assert.ok(kept[0].content_hash);
});
