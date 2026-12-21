// G-02: the default Sales training for every product without its own file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as merawork from '../../../prisma/data/sales-training/merawork.js';
import { defaultSalesTraining } from '../../../prisma/data/sales-training/default.js';

const acme = defaultSalesTraining({ slug: 'acme', name: 'Acme' });

/** The keys of an object and its children, to compare shapes (arrays by their first item). */
function shape(v) {
  if (Array.isArray(v)) return v.length ? [shape(v[0])] : [];
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])]));
  return typeof v;
}

test('default (G-02): the same shape, topic ids, steps and pass mark as MeraWork\'s', () => {
  assert.deepEqual(acme.TOPIC_STEPS, merawork.TOPIC_STEPS);
  assert.deepEqual(acme.BASICS.topics.map((t) => t.id), merawork.BASICS.topics.map((t) => t.id));
  assert.equal(acme.BASICS.passMark, merawork.BASICS.passMark);
  assert.deepEqual(acme.SALES_CATEGORIES.map((c) => [c.id, c.required, !!c.beta]), merawork.SALES_CATEGORIES.map((c) => [c.id, c.required, !!c.beta]));
  acme.BASICS.topics.forEach((t, i) => {
    const m = merawork.BASICS.topics[i];
    for (const part of ['learn', 'see', 'tryIt']) assert.deepEqual(shape(t[part]), shape(m[part]), `${t.id}.${part}`);
    assert.equal(t.quiz.length, 5, `${t.id}: 5 questions`);
    assert.equal(t.tryIt.choices.length, 3, `${t.id}: 3 replies to pick`);
    t.quiz.forEach((q) => assert.ok(q.answer >= 0 && q.answer < q.options.length, `${t.id}: "${q.q}" has its answer`));
  });
  acme.BETA_CATEGORIES.forEach((c, i) => assert.deepEqual(shape(c), shape(merawork.BETA_CATEGORIES[i]), c.id));
});

test('default (G-02): the product\'s name is put in, and nothing is MeraWork\'s', () => {
  const text = JSON.stringify(acme.SALES_CATEGORIES);
  assert.match(text, /Acme/);
  for (const word of ['MeraWork', 'merawork', 'timesheet', 'payroll', 'Pune']) assert.ok(!text.toLowerCase().includes(word.toLowerCase()), `no "${word}"`);
  const calling = acme.BETA_CATEGORIES.find((c) => c.id === 'calling');
  assert.match(calling.example.call[0][1], /Asha from Acme/);
  assert.equal(acme.BASICS.topics[0].see.text, 'What does Acme do for a team like mine?');
});

test('default (G-02): each model reply uses every step; the first reply to pick beats the other two', () => {
  for (const name of ['Acme', 'E2E Test Product', 'ai chatbot', 'Acme.io']) {
    const c = defaultSalesTraining({ name });
    for (const t of c.BASICS.topics) {
      const used = (reply) => c.checkReply(t.tryIt, reply).filter((s) => s.used).length;
      assert.equal(used(t.tryIt.model), t.tryIt.steps.length, `${name} / ${t.id}: model reply`);
      const [best, ...others] = t.tryIt.choices.map(used);
      for (const o of others) assert.ok(best > o, `${name} / ${t.id}: first reply ${best} > ${o}`);
    }
  }
});

test('default (G-02): "Say who you are" and "Wait with the pitch" use the product\'s name', () => {
  const steps = acme.BASICS.topics.find((t) => t.id === 'steps').tryIt;
  const said = (reply) => acme.checkReply(steps, reply).find((s) => s.name === 'Say who you are').used;
  assert.equal(said('Hello, Asha from Acme here.'), true);
  assert.equal(said('Hello, Asha from Globex here.'), false);
  const questions = acme.BASICS.topics.find((t) => t.id === 'questions').tryIt;
  const waited = (reply) => acme.checkReply(questions, reply).find((s) => s.name === 'Wait with the pitch').used;
  assert.equal(waited('How does billing work today?'), true);
  assert.equal(waited('Acme fixes billing. How does it work today?'), false);
});

test('default (G-02): no name, or a name of only signs, still gives a working default', () => {
  for (const product of [{}, { name: '  ' }, { name: '???' }]) {
    const c = defaultSalesTraining(product);
    assert.equal(c.BASICS.topics.length, 5);
    const q = c.BASICS.topics.find((t) => t.id === 'questions').tryIt;
    assert.equal(c.checkReply(q, q.model).every((s) => s.used), true);
  }
  assert.equal(defaultSalesTraining({}).PRODUCT, 'our product');
});
