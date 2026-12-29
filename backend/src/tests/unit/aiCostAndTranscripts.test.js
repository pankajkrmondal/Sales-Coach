// Package 6A: the AI cost page shows the limit that really stops the AI, and the list of role plays holds only
// the learners whose call the reader may open.
import { fakeAI } from '../helpers/fakeAI.js'; // first: it sets the key before the configuration loads
import test from 'node:test';
import assert from 'node:assert/strict';
import { call } from '../helpers/call.js';
import { fakeDb } from '../helpers/fakeDb.js';
import config from '../../config/index.js';
import { istPeriodStart } from '../../utils/time.js';
import { aiUsage } from '../../controllers/admin.controller.js';
import { listSessions } from '../../controllers/persona.controller.js';

void fakeAI;
const istDay = (d) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);
const usage = (t, tables = {}) => {
  const db = fakeDb(t, { $queryRaw: [], ...tables });
  return call(aiUsage, { validated: {} }).then((r) => ({ ...r, db }));
};

test('the limits are the ones from the settings file when none is saved', async (t) => {
  const r = await usage(t);
  assert.equal(r.day.capUsd, config.ai.caps.dailyUsd);
  assert.equal(r.month.capUsd, config.ai.caps.monthlyUsd);
});

test('a saved limit wins, as in the check that stops the AI; a limit for one route does not count', async (t) => {
  const r = await usage(t, {
    ai_budget: [
      { id: 'b1', scope: 'environment', scope_key: 'all', period: 'day', cap_usd: '12.5' },
      { id: 'b2', scope: 'route', scope_key: 'assistant_answer', period: 'month', cap_usd: '1' },
    ],
  });
  assert.equal(r.day.capUsd, 12.5);
  assert.equal(r.month.capUsd, config.ai.caps.monthlyUsd);
});

test('daily has fourteen days up to today in India, with 0 for a day without calls', async (t) => {
  const today = istPeriodStart('day');
  const yesterday = istDay(new Date(today.getTime() - 86_400_000));
  const r = await usage(t, { $queryRaw: [{ day: yesterday, cost_usd: 2.5, calls: 4 }] });
  assert.equal(r.daily.length, 14);
  assert.equal(r.daily[13].day, istDay(today));
  assert.deepEqual(r.daily[13], { day: istDay(today), cost_usd: 0, calls: 0 });
  assert.deepEqual(r.daily[12], { day: yesterday, cost_usd: 2.5, calls: 4 });
});

test('the month is split into learner use and course building', async (t) => {
  const row = (id, route, cost_usd) => ({ id, route, model: 'm', status: 'ok', environment: config.env, created_at: new Date(), cost_usd, product_id: 'p1', organization_id: 'o1' });
  const r = await usage(t, {
    ai_usage_log: [row('1', 'roleplay_practice', 1), row('2', 'lesson_write', 3)],
    products: [{ id: 'p1', name: 'Acme' }],
    organizations: [{ id: 'o1', name: 'AAPNA' }],
  });
  const { name, learnerUsd, buildUsd } = r.range.byProduct[0];
  assert.deepEqual({ name, learnerUsd, buildUsd }, { name: 'Acme', learnerUsd: 1, buildUsd: 3 });
  assert.equal(r.range.byCompany[0].name, 'AAPNA');
  assert.equal(r.month.totalUsd, 4);
});

const session = (id, org) => ({
  id, mode: 'practice', status: 'finished', stage: 'close', end_reason: 'next_step', is_preview: false, started_at: new Date(), ended_at: new Date(),
  persona: { id: 'b1', program_id: 'c1', name: 'Ravi', role: 'CFO', is_certification: false },
  user: { name: `Learner ${id}`, email: `${id}@x.test`, organization_id: org, organization: { name: org } },
  _count: { turns: 6 }, evaluation: { status: 'done', overall: '72' },
});
const listFor = (t, user) => {
  fakeDb(t, {
    programs: [{ id: 'c1', type: 'sales', product_id: 'p1', organization_id: 'o1' }],
    roleplay_sessions: [session('s1', 'o1'), session('s2', 'o2')],
  });
  return call(listSessions, { params: { productId: 'p1' }, user }).then((r) => r.sessions.map((s) => s.id).sort());
};

test('a Company Admin sees only the role plays of their own company', async (t) => {
  assert.deepEqual(await listFor(t, { id: 'a', role: 'company_admin', organization_id: 'o1' }), ['s1']);
});
test('a Super Admin sees the role plays of every company', async (t) => {
  assert.deepEqual(await listFor(t, { id: 'sa', role: 'super_admin', organization_id: 'o1' }), ['s1', 's2']);
});
