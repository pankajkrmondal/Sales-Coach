// F-13 live check. Runs only inside E2E Test Co, creates two throw-away products and deletes them.
// Usage: node scripts/f13-live-check.mjs   (API on 5100, worker and Redis running; env from frontend/.env.e2e)
import fs from 'node:fs';
import prisma from '../src/config/database.js';
import { defaultProgramSettings } from '../src/config/programDefaults.js';

for (const l of fs.readFileSync('../frontend/.env.e2e', 'utf8').split('\n')) {
  const m = l.match(/^\s*([A-Z0-9_]+)=(.*)$/); if (m) process.env[m[1]] ??= m[2].trim();
}
const API = 'http://127.0.0.1:5100/api';
const results = [];
const check = (name, ok, info = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  ' + info : ''}`); };
let token;
const call = async (method, path, body) => {
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
};
const created = [];
// Same rows createProduct makes, minus the activity-log write (the activity_log table is missing in this database)
async function newProduct(orgId, name) {
  const product = await prisma.products.create({ data: { organization_id: orgId, name, slug: `f13-${Date.now()}-${Math.floor(Math.random() * 1e4)}`, status: 'draft', settings: {} } });
  const program = await prisma.programs.create({ data: { organization_id: orgId, product_id: product.id, type: 'sales', name: `${name} Learning Path`, counterpart: 'buyer', settings: defaultProgramSettings(name) } });
  return { product, program };
}
// leftovers of an earlier failed attempt


async function seedModule(program, orgId) {
  const mod = await prisma.modules.create({ data: {
    organization_id: orgId, program_id: program.id, sort_order: 1, title: 'F13 test module', status: 'draft',
    outline: { summary: 'Test', objectives: ['Know the plan'], concepts: [{ id: 'M01-C1', name: 'Pricing plans', description: 'The plans and what they include' }] },
  } });
  await prisma.lessons.create({ data: {
    module_id: mod.id, sort_order: 1, title: 'Plans and pricing', status: 'draft',
    content_md: '# Plans and pricing\n\nAcme Timer has three plans. Starter costs $5 per user per month and includes time tracking and basic reports. Team costs $10 per user per month and adds project budgets, invoicing and integrations. Enterprise is priced on request and adds single sign-on, audit logs and a named support contact. All plans include a 14 day free trial and can be cancelled at any time from the billing page. Annual billing is available on every plan.\n',
    key_points: ['Starter $5', 'Team $10', 'Enterprise on request', '14 day trial'],
  } });
  return mod;
}

try {
  const login = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: process.env.E2E_SUPERADMIN_EMAIL, password: process.env.E2E_SUPERADMIN_PASSWORD }) }).then((r) => r.json());
  token = login.token;
  const org = await prisma.organizations.findUnique({ where: { id: login.user.organization.id } });
  if (org.slug !== 'e2e-test-co') throw new Error(`Refusing to run: super admin belongs to ${org.slug}`);

  // A. new product: flag on, plan approval starts the academy, questions written before publish
  for (const old of await prisma.products.findMany({ where: { organization_id: org.id, name: { startsWith: 'F13 ' } }, select: { id: true } })) created.push(old.id);
  const a = await newProduct(org.id, `F13 flag-on ${Date.now()}`);
  const prodA = a.product, progA = a.program; created.push(prodA.id);
  check('new program has questions_before_live', progA.settings?.questions_before_live === true);
  await seedModule(progA, org.id);
  const ap = await call('POST', `/admin/programs/${progA.id}/outline/approve`);
  check('approve plan → 200 and academy started', ap.status === 200 && ap.body.academy?.started === true, JSON.stringify(ap.body.academy));
  let st;
  for (let i = 0; i < 60; i += 1) {
    await new Promise((r) => setTimeout(r, 5000));
    st = (await call('GET', `/admin/programs/${progA.id}/academy`)).body;
    if (!['queued', 'running'].includes(st.run?.state)) break;
  }
  const creditBlocked = /Not enough OpenRouter credit/.test(st.run?.error || '');
  if (creditBlocked) console.log('SKIP  AI writing checks: blocked by the OpenRouter credit floor (' + st.run.error + ')');
  else check('academy run finished', st.run?.state === 'done', `${st.run?.state} ${st.run?.error || st.run?.stop_reason || ''}`);
  const mod = await prisma.modules.findFirst({ where: { program_id: progA.id } });
  const counts = Object.fromEntries((await prisma.questions.groupBy({ by: ['status'], where: { module_id: mod.id }, _count: { _all: true } })).map((g) => [g.status, g._count._all]));
  const total = Object.values(counts).reduce((s, n) => s + n, 0);
  if (creditBlocked) {
    // No AI: put checked questions in by hand so the approve and edit rules can still be tested
    const lessonRow = await prisma.lessons.findFirst({ where: { module_id: mod.id } });
    for (let i = 0; i < 3; i += 1) {
      await prisma.questions.create({ data: { module_id: mod.id, lesson_id: lessonRow.id, concept_id: 'M01-C1', type: 'mcq', difficulty: 'easy', stem: `Which plan costs $${5 + i} per user per month number ${i}?`, options: ['Starter', 'Team', 'Enterprise', 'None'], correct_option_text: 'Starter', explanation: 'x', segment_tags: [], content_hash: `f13-${Date.now()}-${i}`, status: 'checked', model: 'f13-test', prompt_version: 'f13-test' } });
    }
  }
  if (!creditBlocked) check('questions written and checked before the module is published', total >= 5 && mod.status === 'outline_approved' && (counts.checked || 0) > 0, `module=${mod.status} counts=${JSON.stringify(counts)}`);
  if (!creditBlocked) check('academy plan now says review (only approvals left)', st.plan?.stage === 'review', st.plan?.stage);
  // approving the pool before publish is allowed with the flag
  const apq = await call('POST', `/admin/modules/${mod.id}/questions/approve`);
  check('approve questions before publish → 200, 3 approved', apq.status === 200 && (creditBlocked ? apq.body.approved === 3 : true), `${apq.status} ${JSON.stringify(apq.body).slice(0, 120)}`);
  // editing the lesson sends checked questions back to unverified
  const lesson = await prisma.lessons.findFirst({ where: { module_id: mod.id } });
  await prisma.questions.updateMany({ where: { module_id: mod.id, status: 'verified' }, data: { status: 'checked' } });
  const ed = await call('PATCH', `/admin/lessons/${lesson.id}`, { content_md: `${lesson.content_md}\nA 30 day trial is offered to nonprofits.` });
  const after = await prisma.questions.count({ where: { lesson_id: lesson.id, status: 'unverified' } });
  check('lesson edit → checked questions back to unverified', ed.status === 200 && after > 0, `${ed.status} unverified=${after}`);

  // B. old-style product (no flag): approving the plan starts nothing
  const b = await newProduct(org.id, `F13 flag-off ${Date.now()}`);
  const prodB = b.product, progB = b.program; created.push(prodB.id);
  const { questions_before_live, ...old } = progB.settings;
  await prisma.programs.update({ where: { id: progB.id }, data: { settings: old } });
  await seedModule(progB, org.id);
  const bp = await call('POST', `/admin/programs/${progB.id}/outline/approve`);
  check('flag off: approve plan → 200, academy NOT started', bp.status === 200 && bp.body.academy?.started === false, JSON.stringify(bp.body.academy));
  const modB = await prisma.modules.findFirst({ where: { program_id: progB.id } });
  const bq = await call('POST', `/admin/modules/${modB.id}/questions/build`);
  check('flag off: build questions before publish → 409', bq.status === 409, String(bq.status));
} catch (e) {
  console.error('ERROR', e); results.push(false);
} finally {
  for (const id of created) {
    try {
      const progs = await prisma.programs.findMany({ where: { product_id: id }, select: { id: true } });
      await prisma.questions.deleteMany({ where: { module: { program_id: { in: progs.map((p) => p.id) } } } });
      await prisma.programs.deleteMany({ where: { product_id: id } });
      await prisma.products.delete({ where: { id } });
    } catch (e) { console.log('cleanup left product', id, e.message.slice(0, 120)); }
  }
  console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
  await prisma.$disconnect();
  process.exit(results.every(Boolean) ? 0 : 1);
}
