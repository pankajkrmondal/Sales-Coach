import { test, expect } from './fixtures.js';
import { PID, PROG, courseModules, product, setup, stubAdmin } from './adminStub.js';

/**
 * G-06, package 3B (items 30, 31, 32 and D7): Review opens at the first part that waits, approving asks first and says
 * who will see it, roles with a draft practice buyer count, and who may only read gets no edit buttons.
 * The API is stubbed: no data is written.
 */
const OBJ = (id, status) => ({ id, category: 'price', objection: `Objection ${id}`, response: `Answer ${id}`, segment_tags: [], status });
const BUYER = (id, status, name, role, rest = {}) => ({ id, status, name, role, is_certification: false, card: {}, ...rest });
const personas = (list, options = {}) => ({ [`GET /admin/products/${PID}/personas`]: () => ({ success: true, program: { id: PROG, settings: {} }, options, personas: list }) });
const objections = (list) => ({ [`GET /admin/products/${PID}/objections`]: () => ({ success: true, objections: list }) });
const questions = (list = []) => ({ 'GET /admin/modules/m1/questions': { success: true, counts: {}, questions: list } });
const writtenModules = () => courseModules('outline_approved', 3);
const approvedModules = () => courseModules('published', 3);
const review = (page) => page.goto(`/admin/products/${PID}?view=review`);
const current = (page) => page.locator('.tq-check-item[aria-current="true"]');
const dialog = (page) => page.getByRole('dialog');

test.describe('30: Review opens at the first part that waits', () => {
  for (const [name, modules, routes, part] of [
    ['modules', writtenModules, { ...objections([OBJ('o1', 'draft')]), ...personas([]) }, '3. Lessons and quizzes'],
    ['objections', approvedModules, { ...objections([OBJ('o1', 'draft')]), ...personas([]) }, '2. Customers and objections'],
    ['buyers', approvedModules, { ...objections([OBJ('o1', 'approved')]), ...personas([BUYER('b1', 'draft', 'Ravi Menon', 'CFO')]) }, '4. AI buyers'],
    ['nothing', approvedModules, { ...objections([OBJ('o1', 'approved')]), ...personas([BUYER('b1', 'approved', 'Ravi Menon', 'CFO')]) }, '3. Lessons and quizzes'],
  ]) {
    test(`waiting: ${name}`, async ({ page }) => {
      await stubAdmin(page, { products: [product('review')], modules: modules(), routes: { ...questions(), ...routes } });
      await review(page);
      await expect(current(page)).toContainText(part);
    });
  }

  test('an approved module is not called live before go live', async ({ page }) => {
    await stubAdmin(page, { products: [product('ready')], modules: approvedModules(), routes: questions() });
    await review(page);
    await page.locator('.tq-check-item').filter({ hasText: 'Lessons and quizzes' }).click();
    await expect(page.getByText('This module is approved. Learners see it when the course is live.')).toBeVisible();
    await expect(page.getByText('live to learners')).toHaveCount(0);
  });
});

test.describe('D7: approving asks first and says who will see it', () => {
  const APPROVE = 'POST /admin/modules/m1/approve';

  test('a module before go live: nobody sees it yet', async ({ page }) => {
    const { calls } = await stubAdmin(page, { products: [product('review')], modules: writtenModules(), routes: { ...questions(), [APPROVE]: { success: true } } });
    await review(page);
    await page.getByRole('button', { name: 'Approve module 1' }).click();
    await expect(dialog(page)).toContainText('Nobody sees it yet. Learners see it when the course is live.');
    await dialog(page).getByRole('button', { name: 'Not yet' }).click();
    expect(calls).toEqual([]);
    await page.getByRole('button', { name: 'Approve module 1' }).click();
    await dialog(page).getByRole('button', { name: 'Approve module' }).click();
    await expect(page.getByText('Module approved. Learners see it when the course is live.')).toBeVisible();
    await expect(dialog(page)).toHaveCount(0);
    expect(calls.map((c) => c.key)).toEqual([APPROVE]);
  });

  test('a new module of a live course: names the companies whose learners see it now', async ({ page }) => {
    const modules = approvedModules();
    modules[0].status = 'outline_approved';
    await stubAdmin(page, { products: [product('live')], modules, routes: { ...questions(), [APPROVE]: { success: true } } });
    await review(page);
    await page.getByRole('button', { name: 'Approve module 1 and make it live' }).click();
    await expect(dialog(page)).toContainText(`Learners at ${product().companies[0].name} who have this course see it straight away.`);
    await dialog(page).getByRole('button', { name: 'Approve module' }).click();
    await expect(page.getByText('Module approved. Learners can see it now.')).toBeVisible();
  });

  test('a refusal stays in the question', async ({ page }) => {
    await stubAdmin(page, { modules: writtenModules(), routes: { ...questions(), [APPROVE]: { status: 409, json: { success: false, message: 'Lesson "Pricing" has not been written yet.' } } } });
    await review(page);
    await page.getByRole('button', { name: 'Approve module 1' }).click();
    await dialog(page).getByRole('button', { name: 'Approve module' }).click();
    await expect(dialog(page).getByRole('alert')).toContainText('Lesson "Pricing" has not been written yet.');
  });

  test('all objections', async ({ page }) => {
    const { calls } = await stubAdmin(page, {
      modules: approvedModules(),
      routes: { ...questions(), ...objections([OBJ('o1', 'draft'), OBJ('o2', 'draft')]), 'POST /admin/objections/review': { success: true, updated: 2 } },
    });
    await review(page);
    await page.getByRole('button', { name: 'Approve customers and objections' }).click();
    await expect(dialog(page)).toContainText('Approve 2 objections?');
    await expect(dialog(page)).toContainText('Learners do not see this list.');
    expect(calls).toEqual([]);
    await dialog(page).getByRole('button', { name: 'Approve', exact: true }).click();
    await expect.poll(() => calls.map((c) => c.body)).toEqual([{ ids: ['o1', 'o2'], decision: 'approved' }]);
  });

  test('all buyers: practice buyers are in use already, the certification buyer waits for this', async ({ page }) => {
    const list = [BUYER('b1', 'draft', 'Ravi Menon', 'CFO'), BUYER('b2', 'draft', 'Kabir Shah', 'CEO', { is_certification: true })];
    const routes = { ...questions(), ...objections([OBJ('o1', 'approved')]), ...personas(list) };
    for (const b of list) routes[`POST /admin/personas/${b.id}/status`] = (body) => ((b.status = body.status), { success: true, persona: b });
    const { calls } = await stubAdmin(page, { products: [product('live')], modules: approvedModules(), routes });
    await review(page);
    await page.getByRole('button', { name: 'Approve the AI buyers' }).click();
    await expect(dialog(page)).toContainText('Approve 2 buyers?');
    await expect(dialog(page)).toContainText('Learners already practise with the practice buyer.');
    await expect(dialog(page)).toContainText('Learners meet the certification buyer in their certification calls from now on.');
    expect(calls).toEqual([]);
    await dialog(page).getByRole('button', { name: 'Approve', exact: true }).click();
    await expect(page.getByText('AI buyers approved.')).toBeVisible();
    expect(calls).toHaveLength(2);
  });
});

test('31: a role with a draft practice buyer is one that learners see; a draft certification buyer does not count', async ({ page }) => {
  await stubAdmin(page, {
    products: [product('live')],
    routes: personas([BUYER('b1', 'draft', 'Ravi Menon', 'CFO'), BUYER('b2', 'draft', 'Kabir Shah', 'CEO', { is_certification: true }), BUYER('b3', 'retired', 'Old One', 'CHRO')], { role: ['CEO', 'CFO', 'CHRO'] }),
  });
  await page.goto(`/admin/products/${PID}?view=buyers`);
  const roles = page.getByRole('region', { name: 'Practise by role' });
  await expect(roles.getByRole('list', { name: 'Learners can practise with (1)' })).toContainText('CFO');
  const missing = roles.getByRole('list', { name: 'No practice buyer (2)' });
  await expect(missing).toContainText('CEO');
  await expect(missing).toContainText('CHRO');
  await expect(page.getByText('Learners meet only approved')).toHaveCount(0);
});

test.describe('32: who may only read gets no edit buttons', () => {
  const reader = (step) => ({ products: [product(step, { canEdit: false })], role: 'company_admin' });
  const inputs = [{ id: 's1', title: 'Call 12 Dec', kind: 'transcript', origin: 'typed', status: 'ready', created_at: '2026-12-15T10:00:00Z', items: { draft: 2, approved: 0 } }];
  const item = (id) => ({ id, status: 'draft', category: 'price', objection: `Too dear ${id}`, response: 'Think of the hours saved.' });
  const salesRoutes = {
    [`GET /admin/products/${PID}/sales-inputs`]: { inputs },
    [`GET /admin/products/${PID}/api-keys`]: { keys: [] },
    'GET /admin/sales-inputs/s1': { input: { id: 's1', status: 'ready', items: [item('i1'), item('i2')] } },
    'POST /admin/objections/review': { success: true, updated: 2 },
  };

  test('Review', async ({ page }) => {
    await stubAdmin(page, {
      ...reader('review'),
      modules: writtenModules(),
      routes: { ...questions([{ id: 'q1', stem: 'Who is it for?', status: 'flagged' }]), ...objections([OBJ('o1', 'draft')]), ...personas([BUYER('b1', 'draft', 'Ravi Menon', 'CFO')]) },
    });
    await review(page);
    await expect(page.getByText('Needs a look first (1)')).toBeVisible();
    await expect(page.getByText('Only the company that owns the product, or a Super Admin, can change or approve it.')).toBeVisible();
    const buttons = page.getByRole('button', { name: /^(Fix|Remove|Approve|Edit)/ });
    await expect(buttons).toHaveCount(0);
    await page.locator('.tq-check-item').filter({ hasText: 'Customers and objections' }).click();
    await expect(page.getByText('Objection o1')).toBeVisible();
    await expect(buttons).toHaveCount(0);
    await page.locator('.tq-check-item').filter({ hasText: 'AI buyers' }).click();
    await expect(page.getByText('Ravi Menon')).toBeVisible();
    await expect(buttons).toHaveCount(0);
  });

  test('Sales calls: the material can be read, nothing can be sent, approved or deleted', async ({ page }) => {
    await stubAdmin(page, { ...reader('live'), routes: salesRoutes });
    await page.goto(`/admin/products/${PID}?view=inputs`);
    await page.getByRole('button', { name: 'Open', exact: true }).click();
    await expect(page.getByText('Too dear i1')).toBeVisible();
    await expect(page.getByText('Only the company that owns the product, or a Super Admin, can add or approve material.')).toBeVisible();
    await expect(page.getByRole('button', { name: /^(Approve|Reject|Delete|Make a key|Save and let|Add a question)/ })).toHaveCount(0);
  });

  test('Sales calls: an editor is asked before all objections are approved', async ({ page }) => {
    const { calls } = await stubAdmin(page, { products: [product('live')], routes: salesRoutes });
    await page.goto(`/admin/products/${PID}?view=inputs`);
    await page.getByRole('button', { name: 'Open', exact: true }).click();
    await page.getByRole('button', { name: 'Approve all 2' }).click();
    await expect(dialog(page)).toContainText('Learners do not see this list.');
    expect(calls).toEqual([]);
    await dialog(page).getByRole('button', { name: 'Approve', exact: true }).click();
    await expect.poll(() => calls.map((c) => c.body)).toEqual([{ ids: ['i1', 'i2'], decision: 'approved' }]);
  });

  test('Updates', async ({ page }) => {
    const modules = approvedModules();
    modules[0].lessons[0].revisions = [{ id: 'r9', origin: 'copy', ai_status: 'none', content_md: 'A text that waits for approval.', content_update_id: null }];
    Object.assign(modules[0].lessons[0], { status: 'approved', content_md: 'The live text of this lesson.' });
    const update = (id) => ({
      id, summary: `Prices changed ${id}`, state: 'proposed', status: 'pending', kind: 'website', url: 'https://demo.com/prices', change_type: 'changed', diff: { added: ['New'], removed: ['Old'] },
      chapter: null, error: null, lessons: [{ id: 'l1', title: 'What it does' }], questions: 0, created_at: '2026-12-15T10:00:00Z',
      revisions: [{ id: `r-${id}`, lesson_title: `Lesson ${id}`, ai_status: 'done', content_md: 'New text', warnings: [] }],
    });
    await stubAdmin(page, {
      ...reader('live'),
      modules,
      routes: {
        [`GET /admin/products/${PID}/updates`]: { sources: { websitePages: 3, documents: [{ id: 'd1', title: 'Price list' }], lastRun: null }, updates: [update('a'), update('b')] },
        [`GET /admin/products/${PID}/sales-inputs`]: { inputs: [] },
      },
    });
    await page.goto(`/admin/products/${PID}?view=update`);
    await expect(page.getByText('Prices changed a', { exact: false }).first()).toBeVisible();
    await expect(page.getByText('Only the company that owns the product, or a Super Admin, can change or approve them.')).toBeVisible();
    await expect(page.getByText('A text that waits for approval.').first()).toBeVisible();
    await expect(page.getByRole('button', { name: /^(Approve|Reject|Edit|Replace|Rewrite|Save|Add a document|Check the website)/ })).toHaveCount(0);
    await expect(page.getByRole('checkbox')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Change text yourself' })).toHaveCount(0);
  });
});

test.describe('6E, P8: Sales modules do not hold up a course', () => {
  /** Product knowledge is approved, the Sales module is not. */
  const mixed = () => courseModules('published', 3).map((m) => (m.kind === 'skills' ? { ...m, status: 'outline_approved' } : m));

  test('Review: every part is done, and the Sales module says that the course can do without it', async ({ page }) => {
    await stubAdmin(page, {
      products: [product('ready')],
      modules: mixed(),
      routes: { ...questions(), 'GET /admin/modules/m3/questions': { success: true, counts: {}, questions: [] }, ...objections([OBJ('o1', 'approved')]), ...personas([BUYER('b1', 'approved', 'Ravi Menon', 'CFO')]) },
    });
    await review(page);
    await expect(page.locator('.tq-check-item').filter({ hasText: 'Lessons and quizzes' })).toContainText('2 of 2 modules approved');
    await expect(page.getByText('4 of 4 parts done')).toBeVisible();
    await expect(page.getByText('All 4 parts are approved.')).toBeVisible();
  });

  test('Go live opens; a Product knowledge module that waits still closes it', async ({ page }) => {
    const p = product('ready');
    let counts = { modules: { published: 2, outline_approved: 1 }, byKind: { product: { modules: { published: 2 } }, skills: { modules: { outline_approved: 1 } } } };
    const rules = { pass_mark: 80, overall_pass_mark: 80, strict_order: true, certificate_title: 'Certified Demo', min_practice_calls: null, cert_required_personas: 1, practice_requires_course: true, scoring_confirmed: false };
    await stubAdmin(page, {
      products: [p],
      routes: {
        ...personas([]),
        [`GET /admin/products/${PID}/setup`]: () => setup(p, { counts }),
        [`GET /admin/products/${PID}/program-settings`]: { productId: PID, live: false, settings: rules, goLive: null },
      },
    });
    await page.goto(`/admin/products/${PID}?view=golive`);
    await expect(page.getByText('Ready to go live: all modules approved')).toBeVisible();
    counts = { modules: { published: 2, outline_approved: 1 }, byKind: { product: { modules: { published: 1, outline_approved: 1 } }, skills: { modules: { published: 1 } } } };
    await page.reload();
    await expect(page.getByText('Going live opens when every module is approved.')).toBeVisible();
  });
});
