import { test, expect } from './fixtures.js';
import { ORG, PID, courseModules, product, setup, stubAdmin } from './adminStub.js';

/**
 * G-06, package 6H (29 Dec 2026): the remaining admin screens in the standard design (D6, D11, D12).
 * The API is stubbed. SHOTS=<folder> also saves pictures.
 */
const shot = async (page, name) => {
  if (!process.env.SHOTS) return;
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
};
const PHONE = { width: 390, height: 844 };

const RULES = { pass_mark: 80, overall_pass_mark: 80, strict_order: true, certificate_title: 'Certified Demo', min_practice_calls: null, cert_required_personas: 1, practice_requires_course: true, scoring_confirmed: false };
async function goLive(page, step = 'live') {
  const p = product(step);
  const buyers = [{ id: 'a', name: 'a', status: 'approved' }, { id: 'b', name: 'b', status: 'approved', is_certification: true }];
  const stub = await stubAdmin(page, {
    products: [p],
    routes: {
      [`GET /admin/products/${PID}/setup`]: setup(p, { counts: { modules: { published: 3 } } }),
      [`GET /admin/products/${PID}/program-settings`]: { productId: PID, live: step === 'live', settings: RULES, goLive: null },
      [`GET /admin/products/${PID}/personas`]: { success: true, program: { id: 'x', settings: {} }, options: {}, personas: buyers },
      [`PATCH /admin/products/${PID}/program-settings`]: { success: true },
      'GET /admin/teams': { teams: [] },
    },
  });
  await page.goto(`/admin/products/${PID}?view=golive`);
  return stub;
}

test.describe('Go live: the rules read as sentences, the form opens with "Change the rules"', () => {
  for (const step of ['ready', 'live']) {
    test(`${step}: closed at first; Cancel closes it and takes the typed value back`, async ({ page, consoleErrors }) => {
      await goLive(page, step);
      await expect(page.getByText('Pass every module quiz at 80% or more.', { exact: false })).toBeVisible();
      await expect(page.getByLabel('Readiness needed')).toHaveCount(0);
      await shot(page, `go-live-${step}`);
      await page.getByRole('button', { name: 'Change the rules' }).click();
      await page.getByLabel('Readiness needed').fill('91');
      await expect(page.getByText('Reach 91% readiness', { exact: false })).toBeVisible();
      await page.getByRole('button', { name: 'Cancel' }).click();
      await expect(page.getByLabel('Readiness needed')).toHaveCount(0);
      await expect(page.getByText('Reach 80% readiness', { exact: false })).toBeVisible();
      expect(consoleErrors).toEqual([]);
    });
  }

  test('before go live, "Use these rules" keeps them for the go-live request and writes nothing yet', async ({ page }) => {
    const { calls } = await goLive(page, 'ready');
    await page.getByRole('button', { name: 'Change the rules' }).click();
    await page.getByLabel('Readiness needed').fill('20');
    await page.getByRole('button', { name: 'Use these rules' }).click();
    await expect(page.getByText('Enter a whole number from 50 to 100.')).toBeVisible();
    await page.getByLabel('Readiness needed').fill('90');
    await page.getByRole('button', { name: 'Use these rules' }).click();
    await expect(page.getByLabel('Readiness needed')).toHaveCount(0);
    await expect(page.getByText('Reach 90% readiness', { exact: false })).toBeVisible();
    await expect(page.getByText('These rules are saved when you go live.', { exact: false })).toBeVisible();
    expect(calls).toEqual([]);
  });
});

test('once live, the finished steps are one line and still open', async ({ page }) => {
  await goLive(page, 'live');
  const steps = page.getByRole('list', { name: 'Steps' });
  await expect(steps).toHaveClass(/oneline/);
  expect((await steps.boundingBox()).height).toBeLessThan(60);
  await steps.getByRole('button', { name: 'Review' }).click();
  await expect(page).toHaveURL(/view=review/);
});

const update = (id, more = {}) => ({
  id, state: 'proposed', status: 'pending', kind: 'website', change_type: 'changed_fact', summary: `Change ${id}`, url: 'https://demo.com/a',
  diff: { added: ['New'], removed: ['Old'] }, chapter: null, error: null, lessons: [{ id: 'm1-0', title: 'What it does' }], questions: 0, revisions: [], created_at: '2026-12-15T10:00:00Z', ...more,
});
async function updates(page, list) {
  const modules = courseModules('published', 3);
  for (const m of modules) for (const l of m.lessons) Object.assign(l, { status: 'approved', content_md: 'What learners read today, long enough.' });
  await stubAdmin(page, {
    products: [product('live')],
    modules,
    routes: {
      [`GET /admin/products/${PID}/updates`]: { sources: { websitePages: 3, documents: [], lastRun: null }, updates: list },
      [`GET /admin/products/${PID}/sales-inputs`]: { inputs: [] },
    },
  });
  await page.goto(`/admin/products/${PID}?view=update`);
}

test.describe('Updates', () => {
  test('what waits comes first; the AI rewrite is under More and the text editor opens on demand', async ({ page, consoleErrors }) => {
    await updates(page, [update('u1')]);
    const proposed = page.getByRole('heading', { name: 'Proposed updates: 1 waiting for you' });
    await expect(proposed).toBeVisible();
    expect((await proposed.boundingBox()).y).toBeLessThan((await page.getByRole('heading', { name: 'Your sources' }).boundingBox()).y);
    await shot(page, 'updates');
    await expect(page.getByText('Rewrite with the AI')).toHaveCount(0);
    await page.getByRole('button', { name: 'More for Change u1' }).click();
    await page.getByRole('menuitem', { name: 'Rewrite with the AI' }).click();
    await expect(page.getByRole('button', { name: 'Draft new text for 1 lesson' })).toBeVisible();

    await expect(page.getByLabel('Module 1 · What it does')).toHaveCount(0);
    await page.getByRole('button', { name: 'Choose a lesson' }).click();
    await expect(page.getByLabel('Module 1 · What it does')).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('while the AI writes, a line says why Approve is locked', async ({ page }) => {
    const running = { id: 'r1', lesson_id: 'm1-0', lesson_title: 'What it does', status: 'draft', ai_status: 'running', error: null, warnings: [], content_md: 'x' };
    await updates(page, [update('u1', { revisions: [running] })]);
    await expect(page.getByRole('button', { name: 'Approve', exact: true })).toBeDisabled();
    await expect(page.getByText('You can approve when the AI has finished writing.')).toBeVisible();
  });
});

test('Edit course: an unsaved change says why Approve is locked; quiz questions read well on a phone', async ({ page }) => {
  const stem = 'Which plan suits a team of five people that sells in two countries?';
  const question = { id: 'q1', module_id: 'm1', lesson_id: 'm1-0', concept_id: 'c', type: 'mcq', difficulty: 'medium', stem, options: ['A1', 'B1', 'C1', 'D1'], correct_option_text: 'A1', explanation: 'Because of this.', status: 'checked', check_notes: null };
  await stubAdmin(page, {
    products: [product('live')],
    modules: courseModules('published', 3),
    routes: { 'GET /admin/modules/m1/questions': { success: true, counts: { checked: 1 }, questions: [question] } },
  });
  await page.setViewportSize(PHONE);
  await page.goto(`/admin/products/${PID}?view=course&quiz=m1`);
  const text = page.getByText(stem, { exact: true });
  await expect(text).toBeVisible();
  await shot(page, 'quiz-phone');
  expect((await text.boundingBox()).width).toBeGreaterThan(220);
  const quiz = page.getByRole('region', { name: 'Quiz' }).first();
  const box = await quiz.boundingBox();
  for (const b of await quiz.getByRole('button').all()) {
    const at = await b.boundingBox();
    expect(at.x + at.width, await b.innerText()).toBeLessThanOrEqual(box.x + box.width);
  }

  await page.getByRole('button', { name: `Edit question: ${stem}` }).click();
  await expect(page.getByText('Save your changes first.', { exact: false })).toHaveCount(0);
  await page.getByLabel('Explanation').fill('Another reason, long enough to save.');
  await expect(page.getByText('Save your changes first.', { exact: false })).toBeVisible();
});

test('Make a team: a long list of people can be searched, and ticks stay', async ({ page, consoleErrors }) => {
  const people = Array.from({ length: 30 }, (_, i) => ({ id: `p${i}`, name: `Person ${i}`, email: `p${i}@x.com`, role: 'learner', status: 'active', organization_id: ORG.id, programs: [], products: [], teams: [] }));
  await stubAdmin(page, { role: 'company_admin', routes: { 'GET /admin/teams': { teams: [] }, 'GET /admin/overview': { stageByUser: {} } } });
  await page.route('**/api/admin/users?**', (r) => r.fulfill({ json: { users: people } }));
  await page.route('**/api/admin/access-options**', (r) => r.fulfill({ json: { organization: ORG, roles: [], programs: [], products: [], teams: [], companies: [] } }));
  await page.goto('/admin/people');
  await page.getByRole('button', { name: 'Make a team' }).click();
  const members = page.getByRole('group', { name: 'Members' });
  await members.getByRole('checkbox', { name: 'Person 3', exact: false }).first().check();
  await members.getByLabel('Search members').fill('person 27');
  await expect(members.getByRole('checkbox')).toHaveCount(1);
  await members.getByRole('checkbox').check();
  await expect(members.getByText('2 chosen')).toBeVisible();
  await members.getByLabel('Search members').fill('nobody');
  await expect(members.getByText('No name fits.')).toBeVisible();
  await members.getByLabel('Search members').fill('');
  await expect(members.getByRole('checkbox', { checked: true })).toHaveCount(2);
  await expect(page.getByLabel('Search managers')).toHaveCount(0);
  expect(consoleErrors).toEqual([]);
});
