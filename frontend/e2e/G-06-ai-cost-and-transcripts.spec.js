import { test, expect } from './fixtures.js';
import { ORG, PID, PROG, product, stubAdmin } from './adminStub.js';

/** G-06, package 6A: the AI cost page and the role plays of a product. The API is stubbed: no data is written. */
const SID = '99999999-9999-4999-8999-999999999999';
const VALUES = [0.62, 0.41, 1.1, 2.35, 3.9, 1.2, 0.3, 0.55, 1.42, 0.98, 0, 0.15, 1.05, 1.84];
const row = (id, name, learnerUsd, buildUsd) => ({ id, name, learnerUsd, buildUsd, costUsd: learnerUsd + buildUsd, calls: 3 });
const USAGE = {
  success: true,
  day: { totalUsd: 1.84, capUsd: 5, byRoute: [] },
  month: { totalUsd: 24.6, capUsd: 30, byRoute: [] },
  daily: VALUES.map((cost_usd, i) => ({ day: `2026-12-${15 + i}`, cost_usd, calls: 1 })),
  range: { byProduct: [row('p1', 'Acme Basics', 7.9, 4.35), row(null, null, 0, 1.5)], byCompany: [row('o1', 'AAPNA', 0.4, 12.6)] },
};
const usage = (answer) => ({ routes: { 'GET /admin/ai/usage': answer } });

test('AI cost: from the menu, with limits, days and tables', async ({ page }) => {
  await stubAdmin(page, usage(USAGE));
  await page.goto('/admin/products');
  await page.getByRole('link', { name: 'AI cost' }).click();
  await expect(page).toHaveURL(/\/admin\/ai-cost$/);
  await expect(page.getByRole('heading', { level: 1, name: 'AI cost' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Today' })).toContainText('36% of the $5.00 daily limit');
  await expect(page.getByRole('region', { name: 'This month', exact: true })).toContainText('82% of the $30.00 monthly limit');
  await expect(page.getByRole('button', { name: '28 Dec: $1.84' })).toBeVisible();
  await expect(page.getByRole('table', { name: 'This month by product' }).getByRole('row', { name: /Acme Basics/ })).toContainText('$12.25');
  await expect(page.getByRole('row', { name: /Not assigned/ })).toContainText('$1.50');
  await page.screenshot({ path: 'test-results/6a-ai-cost.png', fullPage: true });
});

test('AI cost: a reached limit says that the AI is paused', async ({ page }) => {
  await stubAdmin(page, usage({ ...USAGE, day: { totalUsd: 5.1, capUsd: 5 }, range: { byProduct: [], byCompany: [] } }));
  await page.goto('/admin/ai-cost');
  await expect(page.getByRole('region', { name: 'Today' })).toContainText('The $5.00 daily limit is reached. AI features are paused until tomorrow.');
  await expect(page.getByText('The AI was not used this month.')).toHaveCount(2);
});

test('AI cost: a failed load offers another try', async ({ page }) => {
  let ok = false;
  await stubAdmin(page, usage(() => (ok ? USAGE : { status: 500, json: { success: false, message: 'Something broke.' } })));
  await page.goto('/admin/ai-cost');
  await expect(page.getByText('The AI cost could not be loaded')).toBeVisible({ timeout: 15_000 });
  ok = true;
  await page.getByRole('alert').getByRole('button').click();
  await expect(page.getByRole('region', { name: 'Today' })).toBeVisible();
});

test('AI cost: a Company Admin has no menu item and is refused', async ({ page }) => {
  const { calls } = await stubAdmin(page, { role: 'company_admin' });
  await page.goto('/admin/ai-cost');
  await expect(page.getByRole('main')).toContainText('Super Admin');
  await expect(page.getByRole('link', { name: 'AI cost' })).toHaveCount(0);
  expect(calls).toEqual([]);
});

const call = (id, rest = {}) => ({
  id, mode: 'practice', status: 'finished', stage: 'close', end_reason: 'next_step', is_preview: false, started_at: '2026-12-27T09:30:00Z', ended_at: '2026-12-27T09:45:00Z',
  turns: 14, persona: { id: 'b1', name: 'Ravi Menon', role: 'CFO', is_certification: false }, user: { name: 'Asha Rao', email: 'a@x.com', organization: { name: ORG.name } },
  scoring: 'done', score: 72.4, ...rest,
});
const sessions = (list) => ({ [`GET /admin/products/${PID}/roleplay-sessions`]: { success: true, sessions: list } });

test('role plays: from AI buyers to the list, a transcript, and back', async ({ page }) => {
  await stubAdmin(page, {
    products: [product('live')],
    routes: {
      ...sessions([call(SID), call('s2', { mode: 'certification', status: 'active', end_reason: null, score: null, scoring: null, is_preview: true, user: { name: 'Neha Shah', organization: { name: 'Beta Co' } } }), call('s3', { score: null, scoring: 'failed', end_reason: 'expired' })]),
      [`GET /learn/roleplay/sessions/${SID}`]: {
        success: true,
        session: { id: SID, mode: 'practice', status: 'finished', stage: 'close', end_reason: 'next_step', is_preview: false, programId: PROG, programName: 'Demo', learnerTurns: 1, turnCap: 20, user: { id: 'learner', name: 'Asha Rao' } },
        persona: { id: 'b1', name: 'Ravi Menon', role: 'CFO', title: 'CFO', company: { name: 'Northwind' } },
        turns: [{ id: 't1', turn_index: 0, speaker: 'counterpart', content: 'What does it cost?', meta: {} }, { id: 't2', turn_index: 1, speaker: 'learner', content: 'It depends on your team.', meta: {} }],
      },
    },
  });
  await page.goto(`/admin/products/${PID}?view=buyers`);
  await page.getByRole('link', { name: 'See role plays' }).click();
  const table = page.getByRole('table', { name: 'Role plays' });
  await expect(table.getByRole('row').nth(1)).toContainText(/Asha Rao.*AAPNA.*Ravi Menon.*CFO.*Practice.*Next step agreed.*72%/);
  await expect(table.getByRole('row').nth(2)).toContainText(/Neha Shah.*Beta Co.*Certification.*Admin preview.*Still open.*No score/);
  await expect(table.getByRole('row').nth(3)).toContainText(/Timed out.*Scoring failed/);
  await page.screenshot({ path: 'test-results/6a-role-plays.png', fullPage: true });
  await table.getByRole('link', { name: 'Read the role play of Asha Rao with Ravi Menon' }).first().click();
  await expect(page).toHaveURL(new RegExp(`/learn/roleplay/${SID}$`));
  await expect(page.getByText('It depends on your team.')).toBeVisible();
  await page.getByRole('link', { name: 'Demo: role plays' }).click();
  await expect(table).toBeVisible();
});

test('role plays: none yet', async ({ page }) => {
  await stubAdmin(page, { products: [product('live')], routes: sessions([]) });
  await page.goto(`/admin/products/${PID}?view=roleplays`);
  await expect(page.getByText('No role plays yet')).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test('AI cost does not scroll sideways', async ({ page }) => {
    await stubAdmin(page, usage(USAGE));
    await page.goto('/admin/ai-cost');
    await expect(page.getByRole('region', { name: 'Today' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: 'test-results/6a-phone.png', fullPage: true });
  });
});
