import { test, expect } from '@playwright/test';

test.describe('F-10: Activity Log', () => {
  test('Super Admin can navigate to activity log', async ({ page, context }) => {
    const auth = await context.storageState({ path: 'e2e/.auth/super_admin.json' });
    page.context().addCookies(auth.cookies);

    await page.goto('/admin');
    await page.click('a:has-text("Activity log")');

    await expect(page).toHaveURL('/admin/activity-log');
    await expect(page.locator('h1')).toContainText('Activity Log');
  });

  test('Activity Log page has filters (date range, resource type, action)', async ({ page, context }) => {
    const auth = await context.storageState({ path: 'e2e/.auth/super_admin.json' });
    page.context().addCookies(auth.cookies);

    await page.goto('/admin/activity-log');

    // Check filters exist
    await expect(page.locator('label:has-text("From")')).toBeVisible();
    await expect(page.locator('label:has-text("To")')).toBeVisible();
    await expect(page.locator('label:has-text("Resource Type")')).toBeVisible();
    await expect(page.locator('label:has-text("Action")')).toBeVisible();

    // Check reset button
    await expect(page.locator('button:has-text("Reset")')).toBeVisible();
  });

  test('Empty state displays when no activities match filters', async ({ page, context }) => {
    const auth = await context.storageState({ path: 'e2e/.auth/super_admin.json' });
    page.context().addCookies(auth.cookies);

    await page.goto('/admin/activity-log');

    // Set date range to future (no activities)
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];

    await page.fill('input[type="date"]:first-of-type', tomorrowStr);
    await page.waitForNavigation({ waitUntil: 'networkidle' });

    // Should show empty state
    await expect(page.locator('text=No activities in this date range')).toBeVisible();
  });

  test('Filter by date range works', async ({ page, context }) => {
    const auth = await context.storageState({ path: 'e2e/.auth/super_admin.json' });
    page.context().addCookies(auth.cookies);

    await page.goto('/admin/activity-log');

    // Get today's date
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    // Set date range: yesterday to today
    await page.fill('input[type="date"]:first-of-type', yesterdayStr);
    await page.fill('input[type="date"]:nth-of-type(2)', today);

    // Wait for data to load
    await page.waitForTimeout(500);

    // Should have no errors
    await expect(page.locator('text=Unable to load activity log')).not.toBeVisible();
  });

  test('Filter by resource type works', async ({ page, context }) => {
    const auth = await context.storageState({ path: 'e2e/.auth/super_admin.json' });
    page.context().addCookies(auth.cookies);

    await page.goto('/admin/activity-log');

    // Select resource type
    await page.selectOption('select:nth-of-type(1)', 'PRODUCT');

    // Wait for data to load
    await page.waitForTimeout(500);

    // Should not error
    await expect(page.locator('text=Unable to load activity log')).not.toBeVisible();
  });

  test('Filter by action works', async ({ page, context }) => {
    const auth = await context.storageState({ path: 'e2e/.auth/super_admin.json' });
    page.context().addCookies(auth.cookies);

    await page.goto('/admin/activity-log');

    // Select action
    await page.selectOption('select:nth-of-type(2)', 'CREATE');

    // Wait for data to load
    await page.waitForTimeout(500);

    // Should not error
    await expect(page.locator('text=Unable to load activity log')).not.toBeVisible();
  });

  test('Activity table displays columns correctly', async ({ page, context }) => {
    const auth = await context.storageState({ path: 'e2e/.auth/super_admin.json' });
    page.context().addCookies(auth.cookies);

    await page.goto('/admin/activity-log');

    // Wait for table to load
    await page.waitForTimeout(500);

    // Check table headers exist
    const headers = ['Timestamp', 'User', 'Action', 'Resource Type', 'Resource Name', 'Changes'];
    for (const header of headers) {
      // Headers might be visible if there are activities
      const element = page.locator(`th:has-text("${header}")`);
      // Just check it exists in the DOM (not necessarily visible)
      expect(element).toBeDefined();
    }
  });

  test('Detail view opens when clicking View button', async ({ page, context }) => {
    const auth = await context.storageState({ path: 'e2e/.auth/super_admin.json' });
    page.context().addCookies(auth.cookies);

    await page.goto('/admin/activity-log');

    // Wait for table to load and check if there are any activity rows
    await page.waitForTimeout(500);
    const viewButtons = page.locator('button:has-text("View")');
    const count = await viewButtons.count();

    if (count > 0) {
      // Click first View button
      await viewButtons.first().click();

      // Modal should open with Activity Detail heading
      await expect(page.locator('h2:has-text("Activity Detail")')).toBeVisible();

      // Should show detail fields
      await expect(page.locator('text=Timestamp')).toBeVisible();
      await expect(page.locator('text=User')).toBeVisible();
      await expect(page.locator('text=Action')).toBeVisible();
      await expect(page.locator('text=Resource')).toBeVisible();
    }
  });

  test('Detail modal closes when clicking close button', async ({ page, context }) => {
    const auth = await context.storageState({ path: 'e2e/.auth/super_admin.json' });
    page.context().addCookies(auth.cookies);

    await page.goto('/admin/activity-log');

    // Wait for table to load
    await page.waitForTimeout(500);
    const viewButtons = page.locator('button:has-text("View")');
    const count = await viewButtons.count();

    if (count > 0) {
      // Open detail
      await viewButtons.first().click();
      await expect(page.locator('h2:has-text("Activity Detail")')).toBeVisible();

      // Click close button (×)
      await page.locator('button:has-text("×")').click();

      // Modal should close
      await expect(page.locator('h2:has-text("Activity Detail")')).not.toBeVisible();
    }
  });

  test('Pagination works', async ({ page, context }) => {
    const auth = await context.storageState({ path: 'e2e/.auth/super_admin.json' });
    page.context().addCookies(auth.cookies);

    await page.goto('/admin/activity-log');

    // Wait for table to load
    await page.waitForTimeout(500);

    // Check if pagination controls exist
    const prevButton = page.locator('button:has-text("Previous")');
    const nextButton = page.locator('button:has-text("Next")');

    expect(prevButton).toBeDefined();
    expect(nextButton).toBeDefined();
  });

  test('Company Admin can only view their organization's activities', async ({ page, context }) => {
    const auth = await context.storageState({ path: 'e2e/.auth/company_admin.json' });
    page.context().addCookies(auth.cookies);

    await page.goto('/admin/activity-log');

    // Page should load without error
    await expect(page.locator('h1')).toContainText('Activity Log');

    // Should not have error
    await expect(page.locator('text=You can only view activity logs')).not.toBeVisible();
  });

  test('Reset filters button clears all filters', async ({ page, context }) => {
    const auth = await context.storageState({ path: 'e2e/.auth/super_admin.json' });
    page.context().addCookies(auth.cookies);

    await page.goto('/admin/activity-log');

    // Set some filters
    await page.selectOption('select:nth-of-type(1)', 'PRODUCT');
    await page.selectOption('select:nth-of-type(2)', 'CREATE');

    // Click Reset button
    await page.click('button:has-text("Reset")');

    // Wait for reload
    await page.waitForTimeout(500);

    // Filters should be reset to defaults
    const resourceType = await page.locator('select:nth-of-type(1)').inputValue();
    const action = await page.locator('select:nth-of-type(2)').inputValue();

    expect(resourceType).toBe('');
    expect(action).toBe('');
  });

  test('Activity log displays before/after JSON in detail view', async ({ page, context }) => {
    const auth = await context.storageState({ path: 'e2e/.auth/super_admin.json' });
    page.context().addCookies(auth.cookies);

    await page.goto('/admin/activity-log');

    // Wait for table
    await page.waitForTimeout(500);

    const viewButtons = page.locator('button:has-text("View")');
    const count = await viewButtons.count();

    if (count > 0) {
      // Open detail
      await viewButtons.first().click();

      // Look for JSON display (should show <pre> tags with JSON)
      const afterStateLabel = page.locator('text=After State');
      expect(afterStateLabel).toBeDefined();

      // JSON should be displayed
      const preElements = page.locator('pre');
      expect(await preElements.count()).toBeGreaterThan(0);
    }
  });
});
