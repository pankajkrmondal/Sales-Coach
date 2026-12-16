import { test, expect } from './fixtures.js';

/**
 * F-00 smoke checks: the app shell loads and the Phase 1 prototype is reachable.
 * No backend needed: the prototype never calls the API, and /login is given a stubbed API.
 */

test.describe('prototype (dev and staging builds only)', () => {
  test('start page lists the Phase 1 roles without signing in', async ({ page, consoleErrors }) => {
    await page.goto('/prototype');
    await expect(page.getByRole('heading', { level: 1, name: /AAPNA AI TrainIQ: try the three roles/ })).toBeVisible();
    for (const role of ['Super Admin', 'Company Admin', 'User']) {
      await expect(page.getByRole('button', { name: `Sign in as ${role}` })).toBeVisible();
    }
    await expect(page).toHaveURL(/\/prototype$/); // no bounce to /login
    expect(consoleErrors).toEqual([]);
  });

  test('Super Admin lands on the admin home with the Phase 1 menu', async ({ page, consoleErrors }) => {
    await page.goto('/prototype');
    await page.getByRole('button', { name: 'Sign in as Super Admin' }).click();
    await expect(page).toHaveURL(/\/prototype\/admin$/);
    await expect(page.getByRole('heading', { level: 1, name: /Good (morning|afternoon|evening)/ })).toBeVisible();

    const menu = page.getByRole('navigation', { name: 'Main menu' });
    for (const item of ['Home', 'Products', 'People', 'Companies', 'Settings', 'Activity log']) {
      await expect(menu.getByRole('link', { name: item, exact: true })).toBeVisible();
    }
    expect(consoleErrors).toEqual([]);
  });

  test('Company Admin is refused the Companies page', async ({ page, consoleErrors }) => {
    await page.goto('/prototype');
    await page.getByRole('button', { name: 'Sign in as Company Admin' }).click();
    await expect(page).toHaveURL(/\/prototype\/admin$/);

    const menu = page.getByRole('navigation', { name: 'Main menu' });
    await expect(menu.getByRole('link', { name: 'Companies', exact: true })).toHaveCount(0);

    await page.goto('/prototype/admin/companies');
    await expect(page.getByText('Only the Super Admin can open Companies')).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });
});

test.describe('real app', () => {
  test('login page renders', async ({ page, stubApi }) => {
    await stubApi({ 'GET /auth/signup-status': { enabled: false, products: [] } });
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await expect(page.getByLabel('Work email')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Log in' })).toBeVisible();
  });

  test('admin pages send a signed-out visitor to the login page', async ({ page, stubApi }) => {
    await stubApi({ 'GET /auth/signup-status': { enabled: false, products: [] } });
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login$/);
  });
});
