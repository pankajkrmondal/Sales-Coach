// What people see when the AI provider fails (plan item 2): one friendly message and never a 401, which would sign
// them out. What the provider said stays in the log.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from '../helpers/fakeDb.js';
import errorHandler from '../../middleware/errorHandler.js';
import { assertWithinBudget } from '../../ai/budget.js';
import { chatCompletion } from '../../ai/openrouter.js';
import { callAI } from '../../ai/gateway.js';
import { AI_BAD_ANSWER, AI_UNAVAILABLE, InvalidOutputError, ProviderError } from '../../ai/errors.js';
import config from '../../config/index.js';
import logger from '../../config/logger.js';

/** What the API answers for this error, and what it logs. */
function answerTo(t, err) {
  const logged = [];
  for (const level of ['error', 'warn']) t.mock.method(logger, level, (message, meta) => logged.push({ level, message, ...meta }));
  const res = { status(code) { this.code = code; return this; }, json(body) { this.body = body; } };
  errorHandler(err, { originalUrl: '/api/x' }, res, () => {});
  return { code: res.code, body: res.body, logged };
}

test('a refused key, used-up credit or a provider that is down: 503 and one friendly message', (t) => {
  for (const [status, text] of [[401, 'SC_OPENROUTER_API_KEY is not set'], [402, 'OpenRouter /chat/completions returned 402'], [403, 'x'], [429, 'x'], [500, 'x'], [0, 'fetch failed']]) {
    const { code, body, logged } = answerTo(t, new ProviderError(text, { status }));
    assert.equal(code, 503);
    assert.equal(body.message, AI_UNAVAILABLE);
    assert.doesNotMatch(JSON.stringify(body), /OpenRouter|API_KEY/);
    // The provider's own text is in the log
    assert.equal(logged[0].detail, text);
  }
  assert.match(AI_UNAVAILABLE, /^The AI is not available right now\. /);
});

test('an answer that cannot be used: 503 and a message without technical words', (t) => {
  const { code, body, logged } = answerTo(t, new InvalidOutputError('schema mismatch: items.0.title Required'));
  assert.equal(code, 503);
  assert.equal(body.message, AI_BAD_ANSWER);
  assert.doesNotMatch(JSON.stringify(body), /schema/);
  assert.equal(logged[0].detail, 'schema mismatch: items.0.title Required');
});

test('the errors still tell the gateway what to retry', () => {
  assert.equal(new ProviderError('x', { status: 401 }).retryable, false);
  assert.equal(new ProviderError('x', { status: 402 }).retryable, false);
  for (const status of [0, 408, 429, 500, 503]) assert.equal(new ProviderError('x', { status }).retryable, true);
  assert.equal(new ProviderError('x', { status: 402 }).status, 402);
  assert.equal(new ProviderError('x', { status: 402 }).detail, 'x');
});

test('without a key the AI call fails with the friendly message', async () => {
  if (config.ai.openrouter.apiKey) return; // only on a machine that has one in its environment
  await assert.rejects(chatCompletion({ model: 'm', messages: [], maxTokens: 1 }), { name: 'ProviderError', message: AI_UNAVAILABLE, statusCode: 503, status: 401 });
});

test('the gateway keeps the provider\'s text in the usage log', async (t) => {
  if (config.ai.openrouter.apiKey) return;
  const errors = [];
  t.mock.method(logger, 'error', (message, meta) => errors.push({ message, ...meta }));
  const db = fakeDb(t);
  await assert.rejects(callAI({ route: 'segment_profile', messages: [{ role: 'user', content: 'x' }] }), { message: AI_UNAVAILABLE });
  const row = db.args('ai_usage_log.create')[0].data;
  assert.equal(row.status, 'provider_error');
  assert.equal(row.error, 'SC_OPENROUTER_API_KEY is not set');
  assert.equal(errors[0].error, 'SC_OPENROUTER_API_KEY is not set');
});

test('spending limits: the daily one says tomorrow, the monthly one does not', async (t) => {
  let spent = {};
  const db = { day: config.ai.caps.dailyUsd, month: config.ai.caps.monthlyUsd };
  // Today's spend is asked first, then this month's
  let call = 0;
  fakeDb(t, { 'ai_usage_log.aggregate': () => ({ _sum: { cost_usd: [spent.day, spent.month][call++ % 2] } }) });
  spent = { day: db.day, month: db.day };
  await assert.rejects(assertWithinBudget('test_day'), { name: 'BudgetExceededError', statusCode: 503, message: /paused for today .*try again tomorrow/ });
  call = 0;
  spent = { day: 0, month: db.month };
  const month = await assertWithinBudget('test_month').then(() => null, (err) => err);
  assert.equal(month.name, 'BudgetExceededError');
  assert.doesNotMatch(month.message, /tomorrow|today/);
  assert.match(month.message, /this month's spending limit was reached/);
  assert.match(month.message, /until the 1st of next month/);
});
