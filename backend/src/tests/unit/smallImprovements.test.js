// G-06, package 6G: what waits in a finished course, added pages, one product, certificates in any script, companies in
// Team readiness.
import '../helpers/fakeAI.js'; // first: it sets the key before the configuration loads
import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFParse } from 'pdf-parse';
import { call } from '../helpers/call.js';
import { fakeDb } from '../helpers/fakeDb.js';
import * as products from '../../controllers/products.controller.js';
import { adminOverview } from '../../services/scoring/overview.service.js';
import { teamReadiness } from '../../services/scoring/team.service.js';
import { certificatePdf } from '../../services/scoring/certificate.service.js';
import { fontRuns, visualOrder } from '../../services/scoring/pdfText.js';
import { publishesPage, reviewContentUpdate } from '../../services/sync/syncChanges.service.js';

const ORG = 'org-1';
const SA = { id: 'sa', role: 'super_admin', organization_id: ORG };
const day = (n) => new Date(2026, 11, n);

/** Product p1, live, with two Product knowledge modules and one Sales module; p2 is still a draft with nothing in it. */
function world(t, { questions = [], revisions = [], drafts = [], objections = [], personas = [], updates = [], ...more } = {}) {
  const organization = { id: ORG, name: 'Aapna' };
  const program = { id: 'c1', name: 'Course', type: 'sales', settings: {}, product_id: 'p1', organization_id: ORG };
  const modules = [['m1', 'product'], ['m2', 'product'], ['m3', 'skills']].map(([id, kind], i) => ({
    id, kind, title: `Title ${id}`, status: 'published', sort_order: i + 1, program_id: 'c1', program, created_at: day(1), approved_at: day(1),
    lessons: [{ id: `${id}-l`, status: 'approved' }],
  }));
  program.modules = modules;
  const base = { organization_id: ORG, organization, companies: [{ organization_id: ORG, organization, assigned_at: day(1) }], onboarding: {}, created_at: day(1) };
  const content = updates.map((u, i) => ({ id: `u${i}`, product_id: 'p1', status: 'pending', created_at: day(2), ...u }));
  const p1 = { ...base, id: 'p1', name: 'Acme', status: 'published', programs: [program], content_updates: content };
  const p2 = { ...base, id: 'p2', name: 'Other', status: 'draft', programs: [], content_updates: [] };
  program.product = p1;
  const moduleOf = (id) => modules.find((m) => m.id === id);
  return fakeDb(t, {
    products: [p1, p2], programs: [program], modules, content_updates: content,
    questions: questions.map(([module_id, status], i) => ({ id: `q${i}`, module_id, module: moduleOf(module_id), status, created_at: day(3) })),
    lesson_revisions: revisions.map((r, i) => ({ id: `r${i}`, status: 'draft', ai_status: 'none', content_update_id: null, created_at: day(4), lesson: { module_id: 'm1', module: modules[0] }, ...r })),
    lessons: drafts.map((id, i) => ({ id: `n${i}`, status: 'draft', module_id: id, module: moduleOf(id), created_at: day(5) })),
    objections: objections.map((status, i) => ({ id: `o${i}`, product_id: 'p1', status, created_at: day(6) })),
    personas: personas.map(([status, is_certification], i) => ({ id: `b${i}`, program_id: 'c1', status, is_certification, created_at: day(7) })),
    ...more,
  });
}
const five = (module, status = 'verified') => Array.from({ length: 5 }, () => [module, status]);
const step = async (id = 'p1') => (await call(products.getProduct, { user: SA, params: { productId: id } })).product.step;

test('a live product says "Nothing" only when nothing waits', async (t) => {
  world(t, { questions: [...five('m1'), ['m1', 'flagged'], ['m3', 'checked']], objections: ['approved', 'rejected'], personas: [['draft', false], ['approved', true]] });
  const { waiting, waitingAt } = await step();
  assert.equal(waiting, 'Nothing'); // a flagged question may wait, a Sales module has no quiz, a practice buyer needs no approval
  assert.equal(waitingAt, null);
});

test('quiz questions that wait are named, with the quiz to open', async (t) => {
  world(t, { questions: [...five('m2'), ['m2', 'checked'], ['m2', 'unverified']] });
  const { waiting, waitingAt } = await step();
  assert.equal(waiting, '2 quiz questions to approve or check');
  assert.deepEqual(waitingAt, { view: 'course', quiz: 'm2' });
});

test('a closed quiz with only flagged questions also waits', async (t) => {
  world(t, { questions: [['m1', 'verified'], ['m1', 'flagged']] });
  assert.equal((await step()).waiting, '1 quiz question to fix');
});

test('proposed updates come first, and the rest is not hidden', async (t) => {
  world(t, { updates: [{ change_type: 'wording' }], objections: ['draft'] });
  assert.equal((await step()).waiting, '1 proposed update, and more');
});

test('Home lists each kind with its place, for this product only', async (t) => {
  world(t, {
    questions: [...five('m1'), ['m1', 'checked'], ...five('m2'), ['m2', 'checked']],
    revisions: [{}, { ai_status: 'running' }, { content_update_id: 'u9' }], drafts: ['m2'],
    objections: ['draft', 'draft', 'rejected'], personas: [['draft', true], ['draft', false]],
  });
  const { actions } = await adminOverview({ ...SA, id: 'sa-home' });
  assert.deepEqual(actions.filter((a) => a.at).map((a) => [a.kind, a.title, a.productId, a.at]), [
    ['quiz', '2 quiz questions to approve or check', 'p1', { view: 'update' }],
    ['lessons', '1 lesson draft to approve', 'p1', { view: 'update' }],
    ['new_lessons', '1 new lesson to approve', 'p1', { view: 'course' }],
    ['objections', '2 objections to approve', 'p1', { view: 'review', part: 'objections' }],
    ['buyers', '1 certification buyer to approve', 'p1', { view: 'review', part: 'buyers' }],
  ]);
});

test('one product: only that one is loaded; another company\'s product is not found', async (t) => {
  const db = world(t);
  const { product } = await call(products.getProduct, { user: SA, params: { productId: 'p2' } });
  assert.equal(product.name, 'Other');
  assert.deepEqual(db.args('products.findMany').at(-1).where.AND[0], { id: 'p2' });
  await assert.rejects(
    call(products.getProduct, { user: { id: 'ca', role: 'company_admin', organization_id: 'org-2' }, params: { productId: 'p1' } }),
    { statusCode: 404 },
  );
});

test('an added page is published when it is approved; a page outside the course is not', async (t) => {
  assert.equal(publishesPage({ change_type: 'new_page', proposal: { publish_on_approval: false } }), true);
  assert.equal(publishesPage({ change_type: 'new_feature', proposal: { diff: { added: [], removed: [] } } }), true);
  assert.equal(publishesPage({ change_type: 'new_feature', proposal: { diff: { added: ['x'], removed: [] } } }), false);
  assert.equal(publishesPage({ change_type: 'changed_fact', proposal: { publish_on_approval: false } }), false);
  assert.equal(publishesPage({ change_type: 'wording', proposal: { publish_on_approval: true } }), true);

  const source = { id: 's1', product_id: 'p1', organization_id: ORG, source_type: 'website', url: 'https://acme.test/new', title: 'New', text: '', status: 'active' };
  const db = world(t, {
    updates: [{ change_type: 'new_page', source_id: 's1', proposal: { publish_on_approval: false } }],
    kb_sources: [source], kb_chunks: [{ id: 'k1', source_id: 's1', status: 'draft' }, { id: 'k2', source_id: 's2', status: 'draft' }],
  });
  await reviewContentUpdate({ id: 'u0', decision: 'approved', userId: 'sa', organizationId: null });
  assert.deepEqual(db.rows.kb_chunks.map((c) => c.status), ['published', 'draft']);
});

test('certificate: the learner\'s name is printed in its own script', async () => {
  const cert = { code: 'SC-1', title: 'Certified Acme Sales Professional', overall: 88, issued_at: day(1), details: { dimensions: [] } };
  for (const name of ['Priya Sharma', 'Ελένη', 'Юрий', 'Łukasz', 'राम', 'கமல']) {
    const parser = new PDFParse({ data: new Uint8Array(await certificatePdf(cert, { learnerName: name, programName: 'Acme', productName: 'Acme' })) });
    const { text } = await parser.getText();
    await parser.destroy();
    assert.ok(text.normalize('NFC').includes(name), `${name} is missing`);
  }
  // Names on which the font library fails by itself still give a certificate
  assert.ok((await certificatePdf(cert, { learnerName: 'বাংলা ગુજરાતી ਪੰਜਾਬੀ 王', programName: 'Acme', productName: 'Acme' })).length > 1000);
});

test('certificate: signs stay with their letter, Arabic words run from right to left', () => {
  assert.deepEqual(fontRuns('Acmeकोर्स'), [{ script: null, text: 'Acme' }, { script: 'devanagari', text: 'कोर्स' }]);
  assert.deepEqual(visualOrder(['Dr', 'محمد', 'علي', 'PhD']), ['Dr', 'علي', 'محمد', 'PhD']);
});

test('Team readiness names each learner\'s company', async (t) => {
  const program = { id: 'c1', name: 'Course', settings: {}, organization_id: ORG, product_id: 'p1', type: 'sales', rubric_dimensions: [], modules: [], product: { id: 'p1', name: 'Acme', companies: [{ organization_id: ORG }] } };
  fakeDb(t, {
    programs: [program],
    users: [{ id: 'l1', name: 'Asha', email: 'a@e.com', role: 'learner', status: 'active', organization_id: ORG, organization: { name: 'Aapna' }, enrollments: [{ program_id: 'c1' }] }],
    enrollments: [{ user_id: 'l1', program_id: 'c1', program }],
  });
  const { rows } = await teamReadiness(SA, 'c1');
  assert.deepEqual(rows.map((r) => r.user.company), ['Aapna']);
});
