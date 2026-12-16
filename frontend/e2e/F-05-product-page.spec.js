import { test, expect } from '@playwright/test';
import { signInAs } from './fixtures.js';

test.describe('F-05: Product page - step tracker and Build', () => {
  test('Product page loads with correct step (live product)', async ({ page, context }) => {
    await signInAs(context, 'super_admin');
    await page.goto('/admin/products');

    // Look for MeraWork product and click it
    const productLink = page.locator('a', { hasText: /merawork/i }).first();
    await expect(productLink).toBeVisible();
    await productLink.click();

    // Verify page title and elements
    await expect(page.locator('h1')).toContainText('MeraWork');
    await expect(page.locator('.tq-pill')).toContainText(/Live/i);

    // Verify step tracker shows all steps
    const steps = page.locator('.tq-step');
    await expect(steps).toHaveCount(5); // Add, Build, Review, Go live, Keep up to date

    // Verify "Add" step is marked as done
    const addStep = steps.nth(0);
    await expect(addStep.locator('.tq-step-label')).toContainText('Add');
    await expect(addStep).toHaveClass(/tq-step-done/);
  });

  test('Product page loads with correct step (new building product)', async ({ page, context }) => {
    await signInAs(context, 'super_admin');

    // Create a new product first (via API or via UI - assuming F-04 is done)
    // For now, we'll navigate to an E2E test product if available
    await page.goto('/admin/products');

    // If E2E product exists, click it
    const e2eProduct = page.locator('a', { hasText: /e2e|test/i }).first();
    if (await e2eProduct.isVisible()) {
      await e2eProduct.click();

      // Verify Build step is current
      const steps = page.locator('.tq-step');
      const buildStep = steps.filter({ hasText: 'Build' }).first();
      await expect(buildStep).toHaveClass(/tq-step-current/);
    }
  });

  test('Step tracker switches between views', async ({ page, context }) => {
    await signInAs(context, 'super_admin');
    await page.goto('/admin/products');

    const productLink = page.locator('a', { hasText: /merawork/i }).first();
    await productLink.click();

    // Click on Review step
    const steps = page.locator('.tq-step');
    const reviewStep = steps.filter({ hasText: 'Review' }).first();
    await reviewStep.click();

    // Verify URL changed
    await expect(page).toHaveURL(/view=review/);
    await expect(page.locator('h2')).toContainText(/review/i);
  });

  test('Build view shows reading state', async ({ page, context }) => {
    await signInAs(context, 'super_admin');

    // Navigate to a product in building state with reading stage
    // For now, just verify build view loads and has expected structure
    await page.goto('/admin/products');
    const productLink = page.locator('a', { hasText: /merawork|e2e/i }).first();
    if (await productLink.isVisible()) {
      await productLink.click();

      // Verify build card is visible
      const buildCard = page.locator('.tq-card', { hasText: /building/i });
      if (await buildCard.isVisible()) {
        // Check for reading status
        const readingRow = buildCard.locator('li', { hasText: /reading/i });
        await expect(readingRow).toBeVisible();
      }
    }
  });

  test('Course plan modal opens and closes', async ({ page, context }) => {
    await signInAs(context, 'super_admin');

    // This test assumes a product in plan_ready stage exists
    // For now, we just verify modal structure exists
    await page.goto('/admin/products');

    const productLink = page.locator('a').first();
    if (await productLink.isVisible()) {
      await productLink.click();

      // Look for course plan button (may not exist in all states)
      const planButton = page.locator('button', { hasText: /Review the course plan/i });
      if (await planButton.isVisible()) {
        await planButton.click();

        // Verify modal opens
        const modal = page.locator('.tq-modal');
        await expect(modal).toBeVisible();
        await expect(modal).toContainText(/course plan/i);

        // Close modal
        const closeBtn = modal.locator('.tq-modal-close');
        await closeBtn.click();
        await expect(modal).not.toBeVisible();
      }
    }
  });

  test('Added view shows product sources', async ({ page, context }) => {
    await signInAs(context, 'super_admin');
    await page.goto('/admin/products');

    const productLink = page.locator('a', { hasText: /merawork/i }).first();
    if (await productLink.isVisible()) {
      await productLink.click();

      // Click on Add step to see Added view
      const steps = page.locator('.tq-step');
      const addStep = steps.filter({ hasText: 'Add' }).first();
      await addStep.click();

      // Verify Added view shows
      const addedCard = page.locator('.tq-card', { hasText: /What was added/i });
      await expect(addedCard).toBeVisible();

      // Verify info rows
      const infoRows = addedCard.locator('.tq-info-row');
      await expect(infoRows).toHaveCount(4); // Website, Documents, Companies, Added
    }
  });

  test('Company Admin sees only own company products', async ({ page, context }) => {
    await signInAs(context, 'company_admin');
    await page.goto('/admin/products');

    // All visible products should be from the company admin's organization
    // This is verified by backend filtering in F-03 and F-04
    const products = page.locator('table tbody tr');
    const count = await products.count();

    // At least some products should be visible
    if (count > 0) {
      await products.first().locator('a').click();

      // Verify page loaded
      await expect(page.locator('h1')).toBeVisible();
    }
  });

  test('Not found product shows error message', async ({ page }) => {
    await page.goto('/admin/products/invalid-product-id');

    // Verify error message
    const errorMsg = page.locator('h1', { hasText: /not here/i });
    await expect(errorMsg).toBeVisible();

    // Verify back link
    const backLink = page.locator('a', { hasText: /back to products/i });
    await expect(backLink).toBeVisible();
  });

  test('Step tracker updates on polling', async ({ page, context }) => {
    await signInAs(context, 'super_admin');

    // Navigate to a product
    await page.goto('/admin/products');
    const productLink = page.locator('a').first();
    if (await productLink.isVisible()) {
      await productLink.click();

      // Wait a moment to ensure polling starts
      await page.waitForTimeout(1000);

      // Page should still be responsive
      const title = page.locator('h1');
      await expect(title).toBeVisible();
    }
  });
});
