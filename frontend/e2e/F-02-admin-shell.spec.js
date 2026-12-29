import { test, expect } from '@playwright/test';

test.describe('F-02: Admin Shell and Design System', () => {
  test('Super Admin lands on new TrainIQ shell', async ({ page, context }) => {
    const auth = await context.storageState({ path: 'e2e/.auth/super_admin.json' });
    page.context().addCookies(auth.cookies);

    await page.goto('/admin');

    await expect(page).toHaveURL('/admin');
    await expect(page.locator('nav')).toContainText('Home');
    await expect(page.locator('h1')).toContainText('Admin Home');
  });

  test('Company Admin lands on new TrainIQ shell with correct menu', async ({ page, context }) => {
    const auth = await context.storageState({ path: 'e2e/.auth/company_admin.json' });
    page.context().addCookies(auth.cookies);

    await page.goto('/admin');

    await expect(page).toHaveURL('/admin');
    await expect(page.locator('nav')).toContainText('People');
    await expect(page.locator('nav')).not.toContainText('Companies');
  });

  test('Product Manager lands on the new admin (package 6C)', async ({ page, context }) => {
    const auth = await context.storageState({ path: 'e2e/.auth/product_manager.json' });
    page.context().addCookies(auth.cookies);

    await page.goto('/admin');

    await expect(page).toHaveURL('/admin');
  });

  test('Menu navigation works for Super Admin', async ({ page, context }) => {
    const auth = await context.storageState({ path: 'e2e/.auth/super_admin.json' });
    page.context().addCookies(auth.cookies);

    await page.goto('/admin');

    await page.click('a:has-text("Products")');
    await expect(page).toHaveURL('/admin/products');

    await page.click('a:has-text("Home")');
    await expect(page).toHaveURL('/admin');
  });
});
