import { test, expect } from './fixtures.js';
import { PID, PROG, product, setup, stubAdmin } from './adminStub.js';

/** 8A (29 Dec 2026): what moved from the old admin: the sign-up switch and "Set back to draft". The API is stubbed. */
const shot = async (page, name) => {
  if (!process.env.SHOTS) return;
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
};
const overview = (signupEnabled) => ({
  success: true,
  ai: { dailyUsd: 7, monthlyUsd: 45 },
  limits: { practiceRoleplaysPerDay: 11, certificationRoleplaysPerDay: 4, practicePersonasPerDay: 5, assistantQuestionsPerDay: 61, roleplayTurnCap: 16, roleplaySessionHours: 2 },
  rules: { quizPassMark: 85, strictOrder: false, overallPassMark: 75, certRequired: 2, practiceNeedsCourse: true, pilotCertificates: true },
  signupEnabled,
});
const RULES = { pass_mark: 80, overall_pass_mark: 80, strict_order: true, certificate_title: 'Certified Demo', min_practice_calls: null, cert_required_personas: 1, practice_requires_course: true, scoring_confirmed: false };
const PUT = 'PUT /admin/settings/signup';
const PATCH = `PATCH /admin/products/${PID}/status`;

test.describe('8A: the sign-up switch in Settings', () => {
  test('turning it on asks first, turning it off does not', async ({ page }) => {
    let on = false;
    const { calls } = await stubAdmin(page, { routes: {
      'GET /admin/settings/overview': () => overview(on),
      [PUT]: () => { on = !on; return { success: true, enabled: on }; },
    } });
    const sent = () => calls.filter((c) => c.key === PUT).map((c) => c.body);
    await page.goto('/admin/settings');
    const toggle = page.getByRole('switch', { name: 'Public sign-up' });
    await expect(toggle).not.toBeChecked();
    await toggle.click();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    expect(sent()).toEqual([]);
    await toggle.click();
    await page.getByRole('dialog').getByRole('button', { name: 'Turn on' }).click();
    await expect(toggle).toBeChecked();
    await expect(page.getByText('Should be off')).toBeVisible();
    await shot(page, '8a-settings');
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    expect(sent()).toEqual([{ enabled: true }, { enabled: false }]);
  });

  test('a failed change is said, and the switch stays as it was', async ({ page }) => {
    await stubAdmin(page, { routes: { 'GET /admin/settings/overview': overview(true), [PUT]: { status: 500, json: { success: false, message: 'Server trouble' } } } });
    await page.goto('/admin/settings');
    await page.getByRole('switch', { name: 'Public sign-up' }).click();
    await expect(page.getByText('Server trouble')).toBeVisible();
    await expect(page.getByRole('switch', { name: 'Public sign-up' })).toBeChecked();
  });
});

test.describe('8A: a live product back to draft', () => {
  const open = async (page, step, options = {}) => {
    const p = product(step);
    const stub = await stubAdmin(page, { products: [p], routes: {
      [`GET /admin/products/${PID}/setup`]: setup(p, { counts: { modules: { published: 3 } } }),
      [`GET /admin/products/${PID}/program-settings`]: { productId: PID, live: step === 'live', settings: RULES, goLive: null },
      [`GET /admin/products/${PID}/personas`]: { success: true, program: { id: PROG, settings: {} }, options: {}, personas: [] },
      'GET /admin/teams': { teams: [] },
      [PATCH]: { success: true },
    }, ...options });
    await page.goto(`/admin/products/${PID}?view=golive`);
    return stub;
  };

  test('it asks first and says what learners keep', async ({ page }) => {
    const { calls } = await open(page, 'live');
    await page.getByRole('button', { name: 'Set back to draft' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Learners who already have the course keep it')).toBeVisible();
    expect(calls.filter((c) => c.key === PATCH)).toEqual([]);
    await shot(page, '8a-golive');
    await dialog.getByRole('button', { name: 'Set back to draft' }).click();
    await expect(dialog).toHaveCount(0);
    expect(calls.filter((c) => c.key === PATCH).map((c) => c.body)).toEqual([{ status: 'draft' }]);
  });

  test('a draft product and a Company Admin have no such button', async ({ page }) => {
    await open(page, 'ready');
    await expect(page.getByRole('button', { name: 'Go live and send invitations' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Set back to draft' })).toHaveCount(0);
    await open(page, 'live', { role: 'company_admin' });
    await expect(page.getByRole('heading', { name: 'Certification rules' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Set back to draft' })).toHaveCount(0);
  });
});
