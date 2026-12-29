import { test, expect } from './fixtures.js';
import { ORG, PID, product, stubAdmin } from './adminStub.js';

/**
 * G-06, plan items 4, 5 and 6: Review counts only what waits, a server that does not answer signs nobody out, and an
 * error never leaves a blank page. The API is stubbed: no data is written.
 */
const objection = (id, status) => ({ id, objection: `Objection ${id}`, response: `Answer ${id}`, category: 'price', segment_tags: [], status });
const objectionsRoute = (list) => ({ [`GET /admin/products/${PID}/objections`]: { success: true, objections: list } });
const token = (page) => page.evaluate(() => localStorage.getItem('sc_token'));
const UNREACHABLE = 'The server cannot be reached';
const BROKEN = 'This page could not be shown';

test.describe('G-06: a rejected objection in the review', () => {
  test('is not counted as waiting, and "approve all" leaves it alone', async ({ page }) => {
    const { calls } = await stubAdmin(page, {
      products: [product('review')],
      routes: { ...objectionsRoute([objection('o1', 'approved'), objection('o2', 'draft'), objection('o3', 'rejected')]), 'POST /admin/objections/review': { success: true, updated: 1 } },
    });
    await page.goto(`/admin/products/${PID}?view=review`);
    await page.getByRole('button', { name: /Customers and objections/ }).first().click();
    await expect(page.getByText('Approves 1 objection.')).toBeVisible();
    await expect(page.getByText('2 objections with answers')).toBeVisible();
    await expect(page.getByText('Rejected', { exact: true })).toHaveCount(1);
    await page.getByRole('button', { name: 'Approve customers and objections' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Approve', exact: true }).click();
    await expect.poll(() => calls.filter((c) => c.key === 'POST /admin/objections/review').map((c) => c.body)).toEqual([{ ids: ['o2'], decision: 'approved' }]);
  });

  test('does not keep the part open', async ({ page }) => {
    await stubAdmin(page, { products: [product('review')], routes: objectionsRoute([objection('o1', 'approved'), objection('o3', 'rejected')]) });
    await page.goto(`/admin/products/${PID}?view=review`);
    const part = page.getByRole('button', { name: /Customers and objections/ }).first();
    await expect(part).toContainText('Approved');
    await part.click();
    await expect(page.getByRole('button', { name: 'Approve customers and objections' })).toHaveCount(0);
  });
});

test.describe('G-06: staying signed in', () => {
  for (const [name, answer] of [
    ['no network', (route) => route.abort('internetdisconnected')],
    ['a server restart', (route) => route.fulfill({ status: 502, body: 'Bad gateway' })],
  ]) {
    test(`${name} during a refresh keeps the sign-in, and Try again opens the same page`, async ({ page }) => {
      await stubAdmin(page, { products: [product('review')] });
      let down = true;
      await page.route('**/api/auth/me', (route) => (down ? answer(route) : route.fallback()));
      await page.goto('/admin/products');
      await expect(page.getByRole('heading', { name: UNREACHABLE })).toBeVisible();
      await expect(page).toHaveURL(/\/admin\/products$/);
      expect(await token(page)).toBe('stub');

      down = false;
      await page.getByRole('button', { name: 'Try again' }).click();
      await expect(page.getByRole('link', { name: /Demo/ }).first()).toBeVisible();
    });
  }

  const ENDED = { status: 401, json: { success: false, message: 'Your session has expired. Please log in again.' } };
  const user = { id: 'u1', name: 'Test Admin', email: 't@e.com', role: 'super_admin', organization_id: ORG.id, organization: ORG, must_change_password: false, status: 'active' };

  test('a sign-in that ended (401) goes to the login page, and signing in returns to the page', async ({ page }) => {
    await stubAdmin(page, {
      products: [product('review')],
      routes: { 'GET /auth/me': ENDED, 'GET /auth/signup-status': { enabled: false, products: [] }, 'POST /auth/login': { success: true, token: 'new', user } },
    });
    await page.goto('/admin/products');
    await expect(page.getByLabel('Work email')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
    expect(await token(page)).toBeNull();
    await page.getByLabel('Work email').fill('t@e.com');
    await page.getByLabel('Password').fill('a-password');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(/\/admin\/products$/);
    await expect(page.getByRole('link', { name: /Demo/ }).first()).toBeVisible();
  });

  test('a sign-in that ended does not close a public page', async ({ page }) => {
    await stubAdmin(page, { routes: { 'GET /auth/me': ENDED } });
    await page.goto('/verify/ABC123');
    await expect.poll(() => token(page)).toBeNull();
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/\/verify\/ABC123$/);
  });

  test('the next person who signs in never sees the data of the last one', async ({ page }) => {
    let second = false;
    let answerSecond;
    const wait = new Promise((resolve) => { answerSecond = resolve; });
    const me = (name) => ({ id: name, name, email: 'b@e.com', role: 'super_admin', organization_id: ORG.id, organization: ORG, must_change_password: false, status: 'active' });
    await stubAdmin(page, {
      routes: {
        'GET /auth/signup-status': { enabled: false, products: [] },
        'POST /auth/login': () => { second = true; return { success: true, token: 'stub2', user: me('Second Admin') }; },
        'GET /admin/products': async () => {
          if (second) await wait;
          return { products: [product('review', { name: second ? 'Second product' : 'First product' })] };
        },
      },
    });
    await page.goto('/admin/products');
    await expect(page.getByText('First product').first()).toBeVisible();
    await page.getByRole('button', { name: /Test Admin/ }).click();
    await page.getByRole('menuitem', { name: /Log out/ }).click();
    await page.getByLabel('Work email').fill('b@e.com');
    await page.getByLabel('Password').fill('a-password');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('button', { name: /Second Admin/ })).toBeVisible();
    await page.waitForTimeout(300);
    await expect(page.getByText('First product')).toHaveCount(0);
    answerSecond();
  });

  test('a password change saves the new sign-in when the server sends one', async ({ page }) => {
    await stubAdmin(page, { routes: { 'POST /auth/change-password': { success: true, user, token: 'fresh' } } });
    await page.goto('/change-password');
    const fields = page.locator('input[type="password"]');
    await fields.nth(0).fill('Old-password-1');
    await fields.nth(1).fill('New-password-22');
    await fields.nth(2).fill('New-password-22');
    await page.locator('button[type="submit"]').click();
    await expect.poll(() => token(page)).toBe('fresh');
  });
});

test.describe('G-06: no blank page', () => {
  test('a part of the app that is gone after a release: one text, and Reload brings the page', async ({ page }) => {
    await stubAdmin(page, { products: [product('review')] });
    let gone = true;
    await page.route('**/assets/AdminGate-*.js', (route) => (gone ? route.fulfill({ status: 404, body: '' }) : route.fallback()));
    await page.goto('/admin/products');
    await expect(page.getByRole('heading', { name: BROKEN })).toBeVisible();
    gone = false;
    await page.getByRole('button', { name: 'Reload' }).click();
    await expect(page.getByRole('link', { name: /Demo/ }).first()).toBeVisible();
  });

  test('a display error: the same text, and the Back button works', async ({ page }) => {
    await stubAdmin(page, { products: [product('plan_ready')], routes: { [`GET /admin/products/${PID}/setup`]: {} } });
    await page.goto('/admin/products');
    await page.getByRole('link', { name: /Demo/ }).first().click();
    await expect(page.getByRole('heading', { name: BROKEN })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Reload' })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('heading', { name: BROKEN })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Demo/ }).first()).toBeVisible();
  });
});
