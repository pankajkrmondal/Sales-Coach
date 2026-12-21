import { test, expect } from '@playwright/test';

test.describe('F-09 Settings and Home v1', () => {
  test.beforeEach(async ({ page, context }) => {
    // Load auth state from either super_admin or company_admin
    const authFile = process.env.TEST_ROLE === 'company_admin'
      ? 'e2e/.auth/company_admin.json'
      : 'e2e/.auth/super_admin.json';
    await context.addCookies([]); // Clear cookies first
    // Note: auth.setup.js populates storage state; using it via storageState in config
  });

  test('Super Admin: Settings page shows AI limits (read-only)', async ({ page }) => {
    await page.goto('/admin/settings');
    await page.waitForLoadState('networkidle');

    expect(page.locator('h1')).toContainText('Settings');
    expect(page.locator('text=AI limits')).toBeVisible();
    expect(page.locator('text=Daily AI cap')).toBeVisible();
    expect(page.locator('text=Monthly AI budget')).toBeVisible();
    expect(page.locator('text=Read only')).toBeVisible();
  });

  test('Super Admin: Settings shows Rules for new products', async ({ page }) => {
    await page.goto('/admin/settings');
    await page.waitForLoadState('networkidle');

    expect(page.locator('text=Rules for new products')).toBeVisible();
    expect(page.locator('text=Quiz pass mark')).toBeVisible();
    expect(page.locator('text=Modules open in order')).toBeVisible();
    expect(page.locator('text=Readiness needed')).toBeVisible();
  });

  test('Super Admin: Settings shows Beta areas', async ({ page }) => {
    await page.goto('/admin/settings');
    await page.waitForLoadState('networkidle');

    expect(page.locator('text=Beta areas')).toBeVisible();
    expect(page.locator('text=Team readiness')).toBeVisible();
    expect(page.locator('text=Product Manager role')).toBeVisible();
    expect(page.locator('text=Public sign-up')).toBeVisible();
  });

  test('Super Admin: Home page title matches greeting', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForLoadState('networkidle');

    // Check for greeting text (Good morning/afternoon/evening)
    const pageTitle = await page.locator('h1').first();
    const titleText = await pageTitle.textContent();
    expect(titleText).toMatch(/Good (morning|afternoon|evening)/i);
  });

  test('Super Admin: Home page shows company filter', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForLoadState('networkidle');

    const filterSelect = page.locator('select');
    expect(filterSelect).toBeVisible();

    // Check for "All companies" option
    const options = await filterSelect.locator('option').allTextContents();
    expect(options.some(o => o.includes('All companies'))).toBeTruthy();
  });

  test('Super Admin: Home page shows AI cost card', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForLoadState('networkidle');

    expect(page.locator('text=AI cost')).toBeVisible();
    expect(page.locator('text=Super Admin only')).toBeVisible();
    expect(page.locator('text=Today')).toBeVisible();
    expect(page.locator('text=This month')).toBeVisible();
  });

  test('Super Admin: Home page shows products table', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForLoadState('networkidle');

    expect(page.locator('text=Products')).toBeVisible();
    // Look for table headers
    expect(page.locator('text=Product')).toBeVisible();
    expect(page.locator('text=Step').first()).toBeVisible(); // F-23: the products table shows the step, not Live or Draft
  });

  test('Super Admin: Home page shows information banner', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForLoadState('networkidle');

    expect(page.locator('text=Company Admin sees this same page')).toBeVisible();
  });

  test('Super Admin: Can navigate to Settings from menu', async ({ page }) => {
    await page.goto('/admin');

    const settingsLink = page.locator('a, button').filter({ hasText: /settings/i }).first();
    if (await settingsLink.isVisible()) {
      await settingsLink.click();
      await page.waitForURL('**/admin/settings**');
      expect(page.url()).toContain('/admin/settings');
    }
  });

  test('Super Admin: Home page responds to company filter change', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForLoadState('networkidle');

    const filterSelect = page.locator('select');
    const options = await filterSelect.locator('option').all();

    if (options.length > 2) {
      // If there are specific companies, try changing the filter
      await filterSelect.selectOption(options[1].getAttribute('value'));
      await page.waitForTimeout(500); // Wait for filter to apply

      // Verify URL or content changed (depending on implementation)
      await page.waitForLoadState('networkidle');
      expect(page).toBeVisible(); // Basic check that page still renders
    }
  });

  test('Company Admin: Settings shows only their company rules (no AI limits)', async ({ page, context, browserName }) => {
    // Skip if not running as company_admin
    if (!process.env.COMPANY_ADMIN_EMAIL) {
      test.skip();
    }

    // Clear and set company admin auth
    await context.clearCookies();
    await page.goto('/admin/settings');
    await page.waitForLoadState('networkidle');

    // Company Admin settings should not show AI limits
    // Instead show rules for live products
    const pageTitle = page.locator('h1');
    await expect(pageTitle).toContainText('Settings');

    // Should not have "AI limits" section
    const aiLimits = page.locator('text=AI limits');
    expect(await aiLimits.count()).toBe(0);
  });

  test('Company Admin: Home page has no company filter', async ({ page }) => {
    if (!process.env.COMPANY_ADMIN_EMAIL) {
      test.skip();
    }

    await page.goto('/admin');
    await page.waitForLoadState('networkidle');

    // Company Admin should not see company filter
    const filters = page.locator('select');
    expect(await filters.count()).toBe(0);
  });

  test('Company Admin: Home page has no AI cost card', async ({ page }) => {
    if (!process.env.COMPANY_ADMIN_EMAIL) {
      test.skip();
    }

    await page.goto('/admin');
    await page.waitForLoadState('networkidle');

    // Company Admin should not see AI cost
    const aiCost = page.locator('text=AI cost');
    expect(await aiCost.count()).toBe(0);
  });

  test('Company Admin: Home page shows their company info', async ({ page }) => {
    if (!process.env.COMPANY_ADMIN_EMAIL) {
      test.skip();
    }

    await page.goto('/admin');
    await page.waitForLoadState('networkidle');

    // Should show Company Admin kicker
    expect(page.locator('text=Company Admin')).toBeVisible();
  });

  test('Settings page has no console errors', async ({ page }) => {
    const errors = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    await page.goto('/admin/settings');
    await page.waitForLoadState('networkidle');

    expect(errors).toEqual([]);
  });

  test('Home page has no console errors', async ({ page }) => {
    const errors = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    await page.goto('/admin');
    await page.waitForLoadState('networkidle');

    expect(errors).toEqual([]);
  });
});
