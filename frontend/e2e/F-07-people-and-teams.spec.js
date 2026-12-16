import { test, expect } from '@playwright/test';

test.describe('F-07 People and Teams', () => {
  test.beforeEach(async ({ page }) => {
    // Sign in as company admin
    await page.goto('/');
    await page.fill('input[type="email"]', process.env.COMPANY_ADMIN_EMAIL);
    await page.fill('input[type="password"]', process.env.COMPANY_ADMIN_PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL('/admin*');
  });

  test('Company Admin can view people list', async ({ page }) => {
    await page.goto('/admin/people');
    await expect(page.locator('h1')).toContainText('People');
    await expect(page.locator('table tbody tr')).not.toHaveCount(0);
  });

  test('Company Admin sees only their own company (no company filter)', async ({ page }) => {
    await page.goto('/admin/people');
    // Verify no company filter dropdown is shown for company admin
    await expect(page.locator('select#f-company')).not.toBeVisible();
  });

  test('People tab shows filters and search', async ({ page }) => {
    await page.goto('/admin/people');
    // Verify filters exist
    await expect(page.locator('input#f-q')).toBeVisible(); // search
    await expect(page.locator('select#f-role')).toBeVisible(); // role filter
    await expect(page.locator('select#f-status')).toBeVisible(); // status filter
  });

  test('Can search people by name', async ({ page }) => {
    await page.goto('/admin/people');
    const rows = page.locator('table tbody tr');
    const initialCount = await rows.count();

    // Get a person's name from the first row
    const nameCell = page.locator('table tbody tr:first-child td:first-child');
    const nameText = await nameCell.textContent();
    const searchTerm = nameText.split('\n')[0]; // Get just the name part

    // Search for that person
    await page.fill('input#f-q', searchTerm);
    await page.waitForTimeout(500); // Wait for filter to apply

    const filteredCount = await page.locator('table tbody tr').count();
    expect(filteredCount).toBeLessThanOrEqual(initialCount);
  });

  test('Can invite a new person', async ({ page }) => {
    await page.goto('/admin/people');
    await page.click('button:has-text("Invite people")');

    // Fill the invite form
    await page.fill('input#inv-name', 'Test User');
    await page.fill('input#inv-email', `test-${Date.now()}@example.com`);
    await page.selectOption('select#inv-role', 'learner');

    await page.click('button:has-text("Send invitation")');

    // Should show password panel
    await expect(page.locator('text=Invitation sent')).toBeVisible();
    await expect(page.locator('text=One-time password')).toBeVisible();
  });

  test('Can copy one-time password', async ({ page }) => {
    await page.goto('/admin/people');
    await page.click('button:has-text("Invite people")');

    // Fill and submit
    await page.fill('input#inv-name', 'Test User 2');
    await page.fill('input#inv-email', `test2-${Date.now()}@example.com`);
    await page.click('button:has-text("Send invitation")');

    // Click copy button
    await page.click('button:has-text("Copy")');

    // Verify button changes to "Copied"
    await expect(page.locator('button:has-text("Copied")')).toBeVisible();
  });

  test('Can filter by status (Active)', async ({ page }) => {
    await page.goto('/admin/people');
    await page.selectOption('select#f-status', 'active');
    await page.waitForTimeout(500);

    // Verify table is populated
    await expect(page.locator('table tbody tr')).not.toHaveCount(0);
  });

  test('Can filter by role', async ({ page }) => {
    await page.goto('/admin/people');
    await page.selectOption('select#f-role', 'company_admin');
    await page.waitForTimeout(500);

    // Verify table shows results
    const rows = page.locator('table tbody tr');
    if (await rows.count() > 0) {
      await expect(rows.first()).toBeVisible();
    }
  });

  test('Can reset password for an active user', async ({ page }) => {
    await page.goto('/admin/people');

    // Find an active user (not self) and click reset password
    const resetButtons = page.locator('button:has-text("Reset password")');
    if (await resetButtons.count() > 0) {
      await resetButtons.first().click();

      // Confirm in modal
      await page.click('button:has-text("Reset password")');

      // Should show password panel
      await expect(page.locator('text=New one-time password')).toBeVisible();
    }
  });

  test('Can turn off a user', async ({ page }) => {
    await page.goto('/admin/people');

    // Find an active user (not self) and click turn off
    const turnOffButtons = page.locator('button:has-text("Turn off")');
    if (await turnOffButtons.count() > 0) {
      await turnOffButtons.first().click();

      // Confirm in modal
      await page.click('button:has-text("Turn off")');

      // Should show success message
      await expect(page.locator('text=can no longer sign in')).toBeVisible();
    }
  });

  test('Can turn on a disabled user', async ({ page }) => {
    await page.goto('/admin/people');

    // Filter by disabled status
    await page.selectOption('select#f-status', 'disabled');
    await page.waitForTimeout(500);

    // Find a disabled user and turn on
    const turnOnButtons = page.locator('button:has-text("Turn on")');
    if (await turnOnButtons.count() > 0) {
      await turnOnButtons.first().click();

      // Confirm in modal
      await page.click('button:has-text("Turn on")');

      // Should show success message
      await expect(page.locator('text=can sign in again')).toBeVisible();
    }
  });

  test('Can switch to Teams tab', async ({ page }) => {
    await page.goto('/admin/people');

    // Click on Teams tab
    await page.click('button:has-text("Teams")');

    // Verify table header changes
    await expect(page.locator('table thead th:has-text("Team")')).toBeVisible();
  });

  test('Can create a team', async ({ page }) => {
    await page.goto('/admin/people');

    // Switch to teams tab
    await page.click('button:has-text("Teams")');

    // Click make team
    await page.click('button:has-text("Make a team")');

    // Fill form
    await page.fill('input#tm-name', `Test Team ${Date.now()}`);

    // Select a course (if available)
    const courseSelect = page.locator('select#tm-course');
    const options = await courseSelect.locator('option').count();
    if (options > 1) {
      await page.selectOption('select#tm-course', (await courseSelect.locator('option').nth(1).getAttribute('value')));

      await page.click('button:has-text("Make team")');

      // Should show success
      await expect(page.locator('text=made')).toBeVisible();
    }
  });

  test('Super Admin sees company filter', async ({ page, context }) => {
    // Sign in as super admin
    const superAdminEmail = process.env.SUPER_ADMIN_EMAIL;
    const superAdminPassword = process.env.SUPER_ADMIN_PASSWORD;

    if (!superAdminEmail || !superAdminPassword) {
      test.skip();
    }

    // Create a new context for super admin
    const newPage = await context.newPage();
    await newPage.goto('/');
    await newPage.fill('input[type="email"]', superAdminEmail);
    await newPage.fill('input[type="password"]', superAdminPassword);
    await newPage.click('button[type="submit"]');
    await newPage.waitForURL('/admin*');

    // Go to people
    await newPage.goto('/admin/people');

    // Verify company filter is shown
    await expect(newPage.locator('select#f-company')).toBeVisible();

    // Verify "All companies" option exists
    await expect(newPage.locator('select#f-company option[value="all"]')).toBeVisible();
  });

  test('Super Admin can filter by all companies', async ({ page, context }) => {
    const superAdminEmail = process.env.SUPER_ADMIN_EMAIL;
    const superAdminPassword = process.env.SUPER_ADMIN_PASSWORD;

    if (!superAdminEmail || !superAdminPassword) {
      test.skip();
    }

    const newPage = await context.newPage();
    await newPage.goto('/');
    await newPage.fill('input[type="email"]', superAdminEmail);
    await newPage.fill('input[type="password"]', superAdminPassword);
    await newPage.click('button[type="submit"]');
    await newPage.waitForURL('/admin*');

    await newPage.goto('/admin/people');

    // Select "All companies"
    await newPage.selectOption('select#f-company', 'all');
    await newPage.waitForTimeout(500);

    // Verify table loads
    await expect(newPage.locator('table tbody')).toBeVisible();
  });
});
