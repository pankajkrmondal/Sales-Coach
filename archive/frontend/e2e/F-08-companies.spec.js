// G-06 (28 Dec 2026): in no Playwright project (signs in through the real API and writes data). Covered by e2e/G-06-companies.spec.js.
import { test, expect } from '@playwright/test';

test.describe('F-08 Companies and Give a course', () => {
  test.beforeEach(async ({ page }) => {
    // Sign in as super admin
    await page.goto('/');
    await page.fill('input[type="email"]', process.env.SUPER_ADMIN_EMAIL);
    await page.fill('input[type="password"]', process.env.SUPER_ADMIN_PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL('/admin*');
  });

  test('Super Admin can view companies list', async ({ page }) => {
    await page.goto('/admin/companies');
    await expect(page.locator('h1')).toContainText('Companies');
    // Should have at least the E2E test company
    await expect(page.locator('table tbody tr')).not.toHaveCount(0);
  });

  test('Companies table shows correct columns', async ({ page }) => {
    await page.goto('/admin/companies');
    const headers = page.locator('table thead th');
    const headerTexts = await headers.allTextContents();

    expect(headerTexts).toContain('Company');
    expect(headerTexts).toContain('Company Admins');
    expect(headerTexts).toContain('People');
    expect(headerTexts).toContain('Courses');
    expect(headerTexts).toContain('Added');
    expect(headerTexts).toContain('Active');
  });

  test('Own company shows "yours" pill and cannot be turned off', async ({ page }) => {
    await page.goto('/admin/companies');

    // Find the row with "yours" pill
    const ownCompanyRow = page.locator('tr:has(span:text("yours"))');
    await expect(ownCompanyRow).toBeTruthy();

    // Check that the Active toggle is disabled
    const toggle = ownCompanyRow.locator('input[role="switch"]');
    await expect(toggle).toBeDisabled();
  });

  test('Can create a new company', async ({ page }) => {
    await page.goto('/admin/companies');

    // Click "New company" button
    await page.click('button:has-text("New company")');

    // Fill form
    const timestamp = Date.now();
    const companyName = `Test Company ${timestamp}`;
    const adminName = 'Test Admin';
    const adminEmail = `admin-${timestamp}@test.com`;

    await page.fill('input#co-name', companyName);
    await page.fill('input#co-admin', adminName);
    await page.fill('input#co-email', adminEmail);

    // Submit
    await page.click('button:has-text("Add company")');

    // Should show success message
    await expect(page.locator('text=added')).toBeVisible({ timeout: 5000 });

    // Should show password panel
    await expect(page.locator('text=Invitation sent')).toBeVisible();
    await expect(page.locator('text=One-time password')).toBeVisible();
  });

  test('New company appears in table after creation', async ({ page }) => {
    await page.goto('/admin/companies');

    // Create a company
    await page.click('button:has-text("New company")');
    const timestamp = Date.now();
    const companyName = `TableTest ${timestamp}`;

    await page.fill('input#co-name', companyName);
    await page.fill('input#co-admin', 'Admin Name');
    await page.fill('input#co-email', `admin${timestamp}@test.com`);
    await page.click('button:has-text("Add company")');

    // Wait for success
    await expect(page.locator('text=added')).toBeVisible({ timeout: 5000 });

    // Close password panel
    await page.click('button:has-text("Done")');

    // Reload and verify company is in table
    await page.reload();
    await page.waitForURL('/admin/companies');

    // The new company should appear in the table
    await expect(page.locator(`table tbody tr:has-text("${companyName}")`)).toBeVisible({ timeout: 5000 });
  });

  test('Can give a course to a company', async ({ page }) => {
    await page.goto('/admin/companies');

    // Find a company that is not "yours"
    const companies = page.locator('table tbody tr');
    const companyCount = await companies.count();

    if (companyCount > 1) {
      // Click "Give a course" on the second company (should not be "yours")
      const secondRow = companies.nth(1);
      const companyName = await secondRow.locator('th').first().textContent();

      // Click the "Give a course" button
      await secondRow.locator('button:has-text("Give a course")').click();

      // Should see the modal
      await expect(page.locator(`text=Give ${companyName}`)).toBeVisible();

      // Should have course options
      const courseSelect = page.locator('select#give-course');
      await expect(courseSelect).toBeVisible();

      // Check if there are available courses
      const options = courseSelect.locator('option');
      const optionCount = await options.count();

      if (optionCount > 1) {
        // Select the first available course
        await courseSelect.selectOption('1'); // Select first course (index 1, skipping the placeholder)

        // Click "Give access"
        await page.click('button:has-text("Give access")');

        // Should show success message
        await expect(page.locator('text=now has')).toBeVisible({ timeout: 5000 });
      }
    }
  });

  test('Can toggle company active status', async ({ page }) => {
    await page.goto('/admin/companies');

    // Find a company that is not "yours"
    const companies = page.locator('table tbody tr');
    const companyCount = await companies.count();

    if (companyCount > 1) {
      const secondRow = companies.nth(1);
      const toggle = secondRow.locator('input[role="switch"]');

      // Get initial state
      const initialChecked = await toggle.isChecked();

      // Click toggle
      await toggle.click();

      // Should show confirmation modal
      if (initialChecked) {
        // Turning off - should show confirmation
        await expect(page.locator('text=Turn off')).toBeVisible();

        // Click "Turn off" to confirm
        await page.click('button:has-text("Turn off")');
      } else {
        // Turning on - should not show confirmation
        // Just wait for the success message
      }

      // Should show success message
      await expect(page.locator('text=is on') | page.locator('text=is off')).toBeVisible({ timeout: 5000 });
    }
  });

  test('Form validation - duplicate company name', async ({ page }) => {
    await page.goto('/admin/companies');

    // Get a company name from the first row
    const firstCompanyName = await page.locator('table tbody tr:first-child th').first().textContent();

    // Try to create a duplicate
    await page.click('button:has-text("New company")');
    await page.fill('input#co-name', firstCompanyName);
    await page.fill('input#co-admin', 'Test Admin');
    await page.fill('input#co-email', 'admin@test.com');

    // Click submit
    await page.click('button:has-text("Add company")');

    // Should show error message
    await expect(page.locator('text=already here')).toBeVisible();
  });

  test('Form validation - invalid email', async ({ page }) => {
    await page.goto('/admin/companies');

    // Open new company dialog
    await page.click('button:has-text("New company")');

    // Fill with invalid email
    await page.fill('input#co-name', 'Test Company');
    await page.fill('input#co-admin', 'Test Admin');
    await page.fill('input#co-email', 'not-an-email');

    // Click submit
    await page.click('button:has-text("Add company")');

    // Should show error message
    await expect(page.locator('text=Enter a work email')).toBeVisible();
  });

  test('E2E test company shows as "yours"', async ({ page }) => {
    await page.goto('/admin/companies');

    // The E2E test company should be marked as "yours"
    const ownPill = page.locator('span:text("yours")').first();
    await expect(ownPill).toBeVisible();

    // The row containing "yours" should be the first or identifiable
    const ownRow = page.locator('tr:has(span:text("yours"))').first();
    await expect(ownRow).toBeVisible();
  });
});
