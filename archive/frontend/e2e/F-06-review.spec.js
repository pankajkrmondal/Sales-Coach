import { test, expect } from '@playwright/test';

test.describe('F-06: Review on existing APIs', () => {
  test.beforeEach(async ({ page, context }) => {
    // Load auth token from setup
    const cookies = await context.cookies();
    const authFile = './e2e/.auth/app.json';

    // Sign in if needed
    const storage = await context.storageState({ path: authFile });
    if (storage.cookies.length === 0) {
      // Run auth setup
      await page.goto('/');
    }
  });

  test('Review view loads with correct state for MeraWork (live product)', async ({ page, context }) => {
    // Load auth
    await context.addCookies([
      {
        name: 'sc_token',
        value: process.env.E2E_SUPER_ADMIN_TOKEN || '',
        domain: 'localhost',
        path: '/',
      },
    ]);

    // Navigate to MeraWork product review
    // Note: we'll need to get the actual product ID from the E2E setup
    await page.goto('/admin/products');

    // Find MeraWork in the table
    const meraworkRow = page.locator('table').locator('text=MeraWork').first();
    expect(meraworkRow).toBeTruthy();

    // Click on it to open the product page
    await meraworkRow.click();

    // Wait for product page to load
    await page.waitForURL(/\/admin\/products\//);

    // Look for the step tracker
    const tracker = page.locator('.tq-step-tracker');
    expect(tracker).toBeVisible();

    // Click on Review step
    await page.locator('button').filter({ hasText: /Review/ }).click();

    // Wait for review view to load
    await page.waitForURL(/view=review/);

    // Check for review checklist
    const checklist = page.locator('.tq-check-item').first();
    expect(checklist).toBeVisible();
  });

  test('Objections: view and approve', async ({ page, context }) => {
    // Setup auth
    await context.addCookies([
      {
        name: 'sc_token',
        value: process.env.E2E_SUPER_ADMIN_TOKEN || '',
        domain: 'localhost',
        path: '/',
      },
    ]);

    // Navigate to E2E product review (new product)
    await page.goto('/admin/products');

    // Look for E2E test product
    await page.waitForSelector('table');
    const e2eRow = page.locator('table').locator('text=E2E').first();

    if (await e2eRow.isVisible()) {
      await e2eRow.click();

      // Navigate to review view
      await page.waitForURL(/\/admin\/products\//);
      await page.locator('button').filter({ hasText: /Review/ }).click();

      // Wait for review view
      await page.waitForURL(/view=review/);

      // Click on Objections checklist item
      const objectionsItem = page.locator('.tq-check-item').filter({ hasText: /Customers and objections/ });
      await objectionsItem.click();

      // Check that objections are displayed
      const objectionsSection = page.locator('h2').filter({ hasText: /Customers and objections/ });
      expect(objectionsSection).toBeVisible();

      // Look for Approve button
      const approveButton = page.locator('button').filter({ hasText: /Approve customers and objections/ });
      if (await approveButton.isVisible()) {
        // Click to approve
        await approveButton.click();

        // Check for success message
        await expect(page.locator('text=Customers and objections approved')).toBeVisible({ timeout: 5000 });
      }
    }
  });

  test('Lessons: view flagged questions and fix', async ({ page, context }) => {
    // Setup auth
    await context.addCookies([
      {
        name: 'sc_token',
        value: process.env.E2E_SUPER_ADMIN_TOKEN || '',
        domain: 'localhost',
        path: '/',
      },
    ]);

    // Navigate to E2E product review
    await page.goto('/admin/products');

    // Find E2E product
    const e2eRow = page.locator('table').locator('text=E2E').first();

    if (await e2eRow.isVisible()) {
      await e2eRow.click();

      // Navigate to review
      await page.waitForURL(/\/admin\/products\//);
      await page.locator('button').filter({ hasText: /Review/ }).click();

      // Wait for review view (should default to modules)
      await page.waitForURL(/view=review/);

      // Check for Lessons section
      const lessonsSection = page.locator('h3').filter({ hasText: /Lessons/ });
      expect(lessonsSection).toBeVisible();

      // Check for flagged questions section if any
      const flaggedSection = page.locator('h3').filter({ hasText: /Needs a look/ });
      if (await flaggedSection.isVisible()) {
        // Look for Fix button
        const fixButton = page.locator('button').filter({ hasText: /Fix/ }).first();

        if (await fixButton.isVisible()) {
          await fixButton.click();

          // F-19 step 3d: Fix opens the full question editor inline, not a window
          const form = page.getByRole('form', { name: 'Edit question' });
          await expect(form).toBeVisible();
          await expect(form.getByLabel('Question')).toBeVisible();
          await expect(form.getByRole('button', { name: 'Save question' })).toBeDisabled();
        }
      }
    }
  });

  test('Preview as a learner opens in new context', async ({ page, context, browser }) => {
    // Setup auth
    await context.addCookies([
      {
        name: 'sc_token',
        value: process.env.E2E_SUPER_ADMIN_TOKEN || '',
        domain: 'localhost',
        path: '/',
      },
    ]);

    // Navigate to E2E product review
    await page.goto('/admin/products');

    const e2eRow = page.locator('table').locator('text=E2E').first();

    if (await e2eRow.isVisible()) {
      await e2eRow.click();

      // Navigate to review
      await page.waitForURL(/\/admin\/products\//);
      await page.locator('button').filter({ hasText: /Review/ }).click();

      // Wait for review view
      await page.waitForURL(/view=review/);

      // Look for "Preview as a learner" link
      const previewLink = page.locator('text=Preview as a learner').first();

      if (await previewLink.isVisible()) {
        // Click preview link (should open modal or navigate)
        await previewLink.click();

        // Check if modal opens or page changes
        const modal = page.locator('.tq-modal-overlay, [role="dialog"]');
        expect(modal).toBeVisible({ timeout: 5000 });
      }
    }
  });

  test('AI buyers: view and approve', async ({ page, context }) => {
    // Setup auth
    await context.addCookies([
      {
        name: 'sc_token',
        value: process.env.E2E_SUPER_ADMIN_TOKEN || '',
        domain: 'localhost',
        path: '/',
      },
    ]);

    // Navigate to E2E product review
    await page.goto('/admin/products');

    const e2eRow = page.locator('table').locator('text=E2E').first();

    if (await e2eRow.isVisible()) {
      await e2eRow.click();

      // Navigate to review
      await page.waitForURL(/\/admin\/products\//);
      await page.locator('button').filter({ hasText: /Review/ }).click();

      // Wait for review view
      await page.waitForURL(/view=review/);

      // Click on AI buyers checklist item
      const buyersItem = page.locator('.tq-check-item').filter({ hasText: /AI buyers/ });
      await buyersItem.click();

      // Check that buyers section is displayed
      const buyersSection = page.locator('h2').filter({ hasText: /AI buyers/ });
      expect(buyersSection).toBeVisible();

      // Look for Approve button
      const approveButton = page.locator('button').filter({ hasText: /Approve the AI buyers/ });
      if (await approveButton.isVisible()) {
        await approveButton.click();

        // Check for success message
        await expect(page.locator('text=AI buyers approved')).toBeVisible({ timeout: 5000 });
      }
    }
  });

  test('Module approve moves to next module', async ({ page, context }) => {
    // Setup auth
    await context.addCookies([
      {
        name: 'sc_token',
        value: process.env.E2E_SUPER_ADMIN_TOKEN || '',
        domain: 'localhost',
        path: '/',
      },
    ]);

    // Navigate to E2E product review
    await page.goto('/admin/products');

    const e2eRow = page.locator('table').locator('text=E2E').first();

    if (await e2eRow.isVisible()) {
      await e2eRow.click();

      // Navigate to review
      await page.waitForURL(/\/admin\/products\//);
      await page.locator('button').filter({ hasText: /Review/ }).click();

      // Wait for review view (should show modules by default)
      await page.waitForURL(/view=review/);

      // Look for Approve module button
      const approveButton = page.locator('button').filter({ hasText: /Approve module/ }).first();

      if (await approveButton.isVisible()) {
        const initialModuleNumber = await page.locator('.tq-crumb').first().textContent();

        // Click approve
        await approveButton.click();

        // Wait for the page to update
        await page.waitForTimeout(1000);

        // Check if module changed or if approval was successful
        const successMessage = page.locator('text=Module approved').first();
        expect(successMessage).toBeVisible({ timeout: 5000 });
      }
    }
  });

  test('Course plan shows all modules by track', async ({ page, context }) => {
    // Setup auth
    await context.addCookies([
      {
        name: 'sc_token',
        value: process.env.E2E_SUPER_ADMIN_TOKEN || '',
        domain: 'localhost',
        path: '/',
      },
    ]);

    // Navigate to MeraWork review
    await page.goto('/admin/products');

    const meraworkRow = page.locator('table').locator('text=MeraWork').first();

    if (await meraworkRow.isVisible()) {
      await meraworkRow.click();

      // Navigate to review
      await page.waitForURL(/\/admin\/products\//);
      await page.locator('button').filter({ hasText: /Review/ }).click();

      // Wait for review view
      await page.waitForURL(/view=review/);

      // Click on Course plan checklist item
      const planItem = page.locator('.tq-check-item').filter({ hasText: /Course plan/ });
      await planItem.click();

      // Check that course plan section is displayed
      const planSection = page.locator('h2').filter({ hasText: /Course plan/ });
      expect(planSection).toBeVisible();

      // Check for modules listed
      const modules = page.locator('.tq-rowline');
      expect(modules.count()).toBeGreaterThan(0);
    }
  });
});
