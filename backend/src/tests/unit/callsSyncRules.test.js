// Plan items 7, 8 and 9: only a call in which the learner spoke counts, the nightly check reads only what is in use,
// and only a Super Admin changes the certification rules.
import '../helpers/fakeAI.js'; // first: no real key is ever read
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from '../helpers/fakeDb.js';
import { call } from '../helpers/call.js';
import config from '../../config/index.js';
import { queueDailySync } from '../../jobs/dailySync.js';
import { sendTurn, startSession } from '../../services/roleplay/roleplay.service.js';
import { adminOverview } from '../../services/scoring/overview.service.js';
import { learnerDetail, teamReadiness } from '../../services/scoring/team.service.js';
import { updateRoleplaySettings } from '../../controllers/persona.controller.js';
import router from '../../routes/index.js';

const ORG = 'org-1';
const PRODUCT = '11111111-1111-4111-8111-111111111111';
const buyer = { speaker: 'counterpart', content: 'Hello', meta: { opener: true } };
const said = { speaker: 'learner', content: 'Hi', meta: {} };

const program = {
  id: 'prog-1', name: 'Acme course', type: 'sales', settings: { practice_requires_course: false }, organization_id: ORG, product_id: PRODUCT,
  rubric_dimensions: [], modules: [],
  product: { id: PRODUCT, name: 'Acme', slug: 'acme', organization_id: ORG, companies: [{ organization_id: ORG }] },
};
const persona = { id: 'buyer-1', name: 'Sam', role: 'CEO', status: 'approved', is_certification: false, program_id: program.id, program, card: {} };
const learner = {
  id: 'u1', name: 'Lee', email: 'lee@example.com', role: 'learner', status: 'active', organization_id: ORG, organization: { name: ORG },
  last_login_at: new Date(), created_at: new Date(), enrollments: [{ program_id: program.id, program }],
};
const session = (id, turns, rest = {}) => ({
  id, user_id: learner.id, persona_id: persona.id, persona, mode: 'practice', status: 'active', stage: 'discovery', is_preview: false,
  started_at: new Date(), turns, _count: { turns: turns.length }, ...rest,
});
const many = (n, turns) => Array.from({ length: n }, (_, i) => session(`s${i}`, turns));
const LIMIT = config.limits.practiceRoleplaysPerDay;

const world = (t, sessions) => fakeDb(t, {
  roleplay_sessions: sessions,
  'users.findMany': [learner],
  'users.findFirst': learner,
  'programs.findFirst': program,
  'personas.findUnique': persona,
  'enrollments.findUnique': { id: 'e1', user_id: learner.id, program_id: program.id },
});

test('daily limit: calls that were opened and left do not count', async (t) => {
  world(t, many(LIMIT, [buyer]));
  assert.ok((await startSession(learner, { personaId: persona.id, mode: 'practice' })).sessionId);
});

test('daily limit: calls in which the learner spoke count', async (t) => {
  world(t, many(LIMIT, [buyer, said]));
  await assert.rejects(startSession(learner, { personaId: persona.id, mode: 'practice' }), { statusCode: 429 });
});

test('daily limit: a call opened earlier cannot be used to pass it', async (t) => {
  world(t, [...many(LIMIT, [buyer, said]), session('waiting', [buyer])]);
  await assert.rejects(sendTurn({ user: learner, sessionId: 'waiting', text: 'Hi' }), { statusCode: 429 });
});

test('Home, Team readiness and the learner page count only calls in which the learner spoke', async (t) => {
  world(t, [session('left', [buyer]), session('real', [buyer, said])]);
  const admin = { id: 'sa', role: 'super_admin', organization_id: ORG };
  const home = await adminOverview(admin);
  assert.equal(home.week.practiceCalls, 1);
  const team = await teamReadiness(admin, program.id);
  assert.equal(team.rows[0].practiceCalls, 1);
  const detail = await learnerDetail(admin, program.id, learner.id);
  assert.deepEqual(detail.sessions.map((s) => s.id), ['real']);
});

test('nightly check: only products whose website was read, of companies that are on', async (t) => {
  const product = (id, sources, status = 'active') => ({
    id, website_url: 'https://acme.example', sitemap_url: null, organization: { status },
    kb_sources: sources.map(([source_type, s]) => ({ source_type, status: s })),
  });
  fakeDb(t, {
    products: [
      product('read', [['website', 'active']]),
      product('company-off', [['website', 'active']], 'disabled'),
      product('never-read', []),
      product('only-documents', [['document', 'active']]),
      product('pages-gone', [['website', 'removed']]),
    ],
  });
  const jobs = [];
  const count = await queueDailySync({ now: new Date('2026-12-28T20:30:00Z'), add: async (...job) => jobs.push(job) });
  assert.equal(count, 1);
  assert.deepEqual(jobs, [['website-sync', 'website-sync', { productId: 'read', initial: false }, { jobId: 'sync-read-2026-12-28' }]]);
});

test('certification rules: only a Super Admin passes the route', async () => {
  const { route } = router.stack.find((l) => l.route?.path === '/admin/products/:productId/roleplay-settings');
  const roleCheck = route.stack.map((l) => l.handle)[2]; // after authenticate and requireActive
  const answer = (role) => {
    let out = 'not called';
    roleCheck({ user: { role, status: 'active' } }, {}, (err) => { out = err?.statusCode || 'passed'; });
    return out;
  };
  assert.deepEqual(['super_admin', 'company_admin', 'product_manager', 'learner'].map(answer), ['passed', 403, 403, 403]);
});

test('certification rules: a change is saved and logged, other settings stay', async (t) => {
  const row = { id: program.id, type: 'sales', product_id: PRODUCT, settings: { cert_required_personas: 1, go_live: { at: 'x' } } };
  const db = fakeDb(t, {
    programs: [row],
    products: [{ id: PRODUCT, name: 'Acme', organization_id: ORG, status: 'draft', organization: { name: ORG }, programs: [row] }],
  });
  await call(updateRoleplaySettings, { user: { id: 'sa', role: 'super_admin', organization_id: ORG }, params: { productId: PRODUCT }, body: { cert_required_personas: 2 } });
  assert.deepEqual(db.rows.programs[0].settings, { cert_required_personas: 2, go_live: { at: 'x' } });
  assert.equal(db.rows.activity_log.length, 1);
  const [entry] = db.rows.activity_log;
  assert.equal(entry.user_id, 'sa');
  assert.equal(entry.before_state.cert_required_personas, 1);
  assert.equal(entry.after_state.cert_required_personas, 2);
});
