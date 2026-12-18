// Product steps for the Super Admin screens, and the activity log's failure rule (no database, no AI).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { productStepInfo, withStatusFields } from '../../services/admin/productStatus.service.js';
import { capture } from '../../services/activity-log/activity-log.service.js';
import { pagesToDrop } from '../../services/products/productAdmin.service.js';
import { STALE_AFTER_MS } from '../../services/products/onboarding.service.js';

const NOW = Date.parse('2026-12-17T10:00:00Z');
const at = (ms = 0) => new Date(NOW - ms).toISOString();
const busy = { state: 'running', started_at: at(1000) };
const done = { state: 'done', finished_at: at(1000) };
const mod = (n, status, lessons) => ({ id: `m${n}`, sort_order: n, status, created_at: at(), lessons: lessons.map((s) => ({ status: s })) });
const step = ({ onboarding = {}, modules = [], status = 'draft' } = {}) => {
  const { key, stage, busy: running, problem } = productStepInfo(withStatusFields({ status, onboarding, programs: [{ id: 'p', modules }] }, NOW));
  return { key, stage, busy: running, problem };
};

test('a new product stays on Build from reading until the plan is ready', () => {
  assert.deepEqual(step(), { key: 'add', stage: null, busy: false, problem: null });
  assert.deepEqual(step({ onboarding: { ingest: busy, academy_prep: { state: 'queued', queued_at: at(1000) } } }), { key: 'build', stage: 'reading', busy: true, problem: null });
  // Reading has finished and the plan has no modules yet: this used to fall back to "Add"
  assert.deepEqual(step({ onboarding: { ingest: done, academy_prep: done, academy: busy } }), { key: 'build', stage: 'planning', busy: true, problem: null });
  assert.equal(step({ onboarding: { academy: done }, modules: [mod(1, 'draft', ['planned'])] }).stage, 'plan_ready');
});

test('an approved plan is being written until no lesson is only planned', () => {
  const half = [mod(1, 'outline_approved', ['draft', 'draft']), mod(2, 'outline_approved', ['draft', 'planned'])];
  assert.deepEqual(step({ onboarding: { academy: busy }, modules: half }), { key: 'build', stage: 'writing', busy: true, problem: null });
  const all = [mod(1, 'outline_approved', ['draft']), mod(2, 'outline_approved', ['draft'])];
  assert.equal(step({ onboarding: { academy: busy }, modules: all }).key, 'build'); // quizzes still being written
  assert.equal(step({ onboarding: { academy: done }, modules: all }).key, 'review');
});

test('every module approved is ready to go live; a published product is live', () => {
  const live = [mod(1, 'published', ['approved'])];
  assert.equal(step({ modules: live }).key, 'ready');
  assert.equal(step({ modules: live, status: 'published' }).key, 'live');
  // Work on a new module does not take a live product back to Build
  assert.equal(step({ modules: [...live, mod(2, 'draft', ['planned'])], status: 'published' }).key, 'live');
});

test('a stopped build says which step stopped and why', () => {
  const failed = (error) => ({ state: 'failed', error });
  assert.deepEqual(step({ onboarding: { ingest: failed('No pages'), academy_prep: failed('No pages') } }),
    { key: 'build', stage: 'reading', busy: false, problem: { step: 'ingest', error: 'No pages' } });
  assert.deepEqual(step({ onboarding: { ingest: done, academy_prep: done, academy: failed('Not enough credit') } }),
    { key: 'build', stage: 'planning', busy: false, problem: { step: 'academy', error: 'Not enough credit' } });
  assert.equal(step({ onboarding: { ingest: { state: 'running', started_at: at(STALE_AFTER_MS + 1) } } }).problem.step, 'ingest');
  const halted = step({ onboarding: { academy: { state: 'stopped', stop_reason: 'Daily limit reached.' } }, modules: [mod(1, 'outline_approved', ['planned'])] });
  assert.deepEqual([halted.stage, halted.problem.error], ['writing', 'Daily limit reached.']);
  // The sources were changed and read again after the stop: the build can be started
  assert.equal(step({ onboarding: { ingest: done, academy_prep: { ...failed('No pages'), finished_at: at(60_000) } } }).key, 'add');
  // Plan approved but the writing did not start: the plan run's own "approve it" note is not the reason
  const planRun = { state: 'done', stop_reason: 'Outline written: approve it', result: { outline: { modules: 1 } } };
  assert.equal(step({ onboarding: { academy: planRun }, modules: [mod(1, 'outline_approved', ['planned'])] }).problem.error, 'The AI has not started writing the lessons.');
  // A retry that is running hides the old error
  assert.equal(step({ onboarding: { ingest: failed('No pages'), academy_prep: busy } }).problem, null);
});

test('a failed activity log write does not fail the action it records', async () => {
  const db = { activity_log: { create: async () => { throw new Error('table does not exist'); } } };
  assert.equal(await capture('o', 'u', 'CREATE', 'PRODUCT', 'p', 'Demo', null, {}, db), null);
  const ok = { activity_log: { create: async ({ data }) => data } };
  assert.equal((await capture('o', 'u', 'UPDATE', 'PRODUCT', 'p', 'Demo', { name: 'A' }, { name: 'B' }, ok)).changes_summary, 'name');
});

test('a corrected website drops the pages of the old one and the paths now left out', () => {
  const pages = ['https://old.com/a', 'https://new.com/', 'https://www.new.com/b', 'https://new.com/careers/x'].map((url) => ({ url }));
  const left = (p) => pagesToDrop(pages, p).map((x) => x.url);
  assert.deepEqual(left({ website_url: 'https://new.com', exclude_paths: ['/careers/'] }), ['https://old.com/a', 'https://new.com/careers/x']);
  assert.equal(left({ website_url: null, sitemap_url: null }).length, 4);
});
