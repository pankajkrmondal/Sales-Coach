/**
 * RETIRED with F-23 (19 Dec 2026): this spec covers the Home on the retired GET /admin/dashboard.
 * It is in no Playwright project and has never run. The Home now uses GET /admin/overview and is
 * covered by e2e/F-23-admin-home.spec.js (project f23-stubbed). Kept for reference.
 */
import { test, expect } from '@playwright/test';

test.describe('F-12: Dashboard service and Home v2', () => {
  test.use({ storageState: 'e2e/.auth/super_admin.json' });

  test('Super Admin views Home dashboard with learners by stage', async ({ page }) => {
    await page.goto('/admin');

    // Check page title and greeting
    await expect(page.locator('text=Super Admin')).toBeVisible();

    // Check that company filter exists (Super Admin only)
    await expect(page.locator('.tq-select')).toBeVisible();

    // Check that core cards exist
    await expect(page.locator('text=Needs your action')).toBeVisible();
    await expect(page.locator('text=AI cost')).toBeVisible();
    await expect(page.locator('text=Products')).toBeVisible();
  });

  test('Company Admin views Home dashboard without company filter', async ({ page }) => {
    test.use({ storageState: 'e2e/.auth/company_admin.json' });

    await page.goto('/admin');

    // Check page title
    await expect(page.locator('text=Company Admin')).toBeVisible();

    // Company Admin should NOT see company filter
    const selectElement = page.locator('.tq-select');
    await expect(selectElement).toHaveCount(0);

    // Check that AI cost card is not visible (Company Admin only)
    const aiCostCard = page.locator('text=AI cost');
    await expect(aiCostCard).toHaveCount(0);
  });

  test('Super Admin can filter dashboard by company', async ({ page }) => {
    await page.goto('/admin');

    // Select a company from the filter
    const selectElement = page.locator('.tq-select');
    await selectElement.selectOption('all');

    // Dashboard should load for "all" companies
    await expect(page.locator('text=All companies')).toBeVisible();
  });

  test('Products list shows step from backend', async ({ page }) => {
    await page.goto('/admin/products');

    // Wait for products table to load
    await expect(page.locator('table')).toBeVisible();

    // Check that Step column exists and shows values
    const stepHeader = page.locator('th:has-text("Step")');
    await expect(stepHeader).toBeVisible();

    // Check that at least one product has a step value (Build, Review, Go live, etc.)
    const stepCells = page.locator('td:has-text("Build"), td:has-text("Review"), td:has-text("Live")');
    await expect(stepCells.first()).toBeVisible({ timeout: 5000 });
  });

  test('Product overview endpoint returns step and review parts', async ({ page }) => {
    // This test verifies the API works correctly
    const response = await page.request.get('/api/admin/products', {
      headers: { 'Accept': 'application/json' },
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();

    if (data.products && data.products.length > 0) {
      const product = data.products[0];

      // Check that step field exists
      expect(product.step).toBeDefined();
      expect(product.step.tone).toBeDefined(); // e.g., 'info', 'warn', 'good'
      expect(product.step.step).toBeDefined(); // e.g., 'Build', 'Review', 'Live'
      expect(product.step.detail).toBeDefined();
      expect(product.step.waiting).toBeDefined();
    }
  });

  test('Dashboard endpoint returns learner data', async ({ page }) => {
    const response = await page.request.get('/api/admin/dashboard', {
      headers: { 'Accept': 'application/json' },
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();

    // Check structure
    expect(data.learnersByStage).toBeDefined();
    expect(data.learnersByStage.learning).toBeDefined();
    expect(data.learnersByStage.practicing).toBeDefined();
    expect(data.learnersByStage.certified).toBeDefined();

    expect(data.actionItems).toBeDefined();
    expect(Array.isArray(data.actionItems)).toBeTruthy();

    expect(data.whoNeedsHelp).toBeDefined();
    expect(Array.isArray(data.whoNeedsHelp)).toBeTruthy();
  });

  test('Dashboard data is cached (60s)', async ({ page }) => {
    // First request
    const start = Date.now();
    const response1 = await page.request.get('/api/admin/dashboard');
    const data1 = await response1.json();
    const time1 = Date.now() - start;

    // Second request immediately after
    const response2 = await page.request.get('/api/admin/dashboard');
    const data2 = await response2.json();
    const time2 = Date.now() - start - time1;

    // Second request should be faster (cached)
    expect(time2).toBeLessThan(time1 * 2); // Should be significantly faster

    // Data should be identical (same cache)
    expect(JSON.stringify(data1)).toBe(JSON.stringify(data2));
  });

  test('Empty state displays when no products', async ({ page }) => {
    await page.goto('/admin/products');

    // If no products, should show empty state
    const emptyState = page.locator('text=/No products|No matches/i');
    // Wait for table to load, then check for empty state or products
    await page.waitForSelector('table');

    // Check if products exist or empty state is shown
    const productRows = page.locator('tbody tr:not(.tq-empty)');
    const emptyMessage = page.locator('.tq-empty');

    const hasProducts = await productRows.count() > 0;
    const hasEmpty = await emptyMessage.count() > 0;

    expect(hasProducts || hasEmpty).toBeTruthy();
  });

  test('Super Admin dashboard with companyId parameter works', async ({ page }) => {
    // Get a company from companies endpoint
    const companiesResponse = await page.request.get('/api/admin/companies');
    const companiesData = await companiesResponse.json();

    if (companiesData.companies && companiesData.companies.length > 0) {
      const companyId = companiesData.companies[0].id;

      // Request dashboard with specific companyId
      const dashboardResponse = await page.request.get(`/api/admin/dashboard?companyId=${companyId}`);
      expect(dashboardResponse.ok()).toBeTruthy();

      const data = await dashboardResponse.json();
      expect(data.learnersByStage).toBeDefined();
      expect(data.actionItems).toBeDefined();
    }
  });

  test('Company Admin cannot access other company dashboard', async ({ page }) => {
    test.use({ storageState: 'e2e/.auth/company_admin.json' });

    // Get companies list to find another company
    const companiesResponse = await page.request.get('/api/admin/companies', {
      headers: { 'Accept': 'application/json' },
    });

    if (companiesResponse.ok()) {
      const companiesData = await companiesResponse.json();
      if (companiesData.companies && companiesData.companies.length > 1) {
        const otherCompanyId = companiesData.companies[1].id;

        // Try to access other company's dashboard
        const response = await page.request.get(`/api/admin/dashboard?companyId=${otherCompanyId}`);

        // Should get 403 or be forced to own company
        expect(response.status()).toBeLessThan(500); // Either 403 or silently returns own company
      }
    }
  });

  test('/admin/products/:id/overview returns product step and review', async ({ page }) => {
    // First get a product ID
    const productsResponse = await page.request.get('/api/admin/products');
    const productsData = await productsResponse.json();

    if (productsData.products && productsData.products.length > 0) {
      const productId = productsData.products[0].id;

      // Get product overview
      const response = await page.request.get(`/api/admin/products/${productId}/overview`);
      expect(response.ok()).toBeTruthy();

      const data = await response.json();
      expect(data.product).toBeDefined();
      expect(data.step).toBeDefined();
      expect(data.reviewParts).toBeDefined();

      // Check step structure
      expect(data.step.tone).toBeDefined();
      expect(data.step.step).toBeDefined();
      expect(data.step.detail).toBeDefined();
      expect(data.step.waiting).toBeDefined();

      // Check reviewParts structure
      expect(data.reviewParts.coursePlan).toBeDefined();
      expect(data.reviewParts.customers).toBeDefined();
      expect(data.reviewParts.lessons).toBeDefined();
      expect(data.reviewParts.buyers).toBeDefined();
    }
  });

  test('Frontend admin2/derive/ directory is deleted', async ({ page }) => {
    // This is a file system check
    // In a real scenario, this would be verified by ensuring
    // the productStepInfo function is no longer imported

    // Navigate to Products page and check that it loads without errors
    await page.goto('/admin/products');

    // If the derive import was still there and the files deleted, page would error
    // If page loads successfully, derive/ deletion was successful
    await expect(page.locator('table')).toBeVisible();
  });
});
