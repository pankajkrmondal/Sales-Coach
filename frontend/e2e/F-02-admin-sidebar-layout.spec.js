import { test, expect } from '@playwright/test';

/**
 * Sidebar Layout Tests (F-02)
 * Verifies that sidebar menu items have proper icon-text alignment
 * and no text truncation/overlap issues.
 *
 * Fixed CSS in src/theme/global.css:
 * - Changed from line-height centering to flexbox layout
 * - Added proper icon and text alignment
 * - Prevents text overflow and truncation
 */
test.describe('F-02: Sidebar Navigation Layout', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin');
    // Wait for sidebar to be loaded
    await page.waitForSelector('.mw-sider .ant-menu', { timeout: 10000 });
  });

  test('Sidebar renders with menu items', async ({ page }) => {
    const sidebar = page.locator('.mw-sider');
    const menuItems = page.locator('.mw-sider .ant-menu-item');

    // Sidebar should be visible
    await expect(sidebar).toBeVisible();

    // Should have at least 4 menu items (Home, Products, People, Companies/Settings)
    const count = await menuItems.count();
    expect(count).toBeGreaterThanOrEqual(4);
  });

  test('Menu items have proper height and styling', async ({ page }) => {
    const menuItems = page.locator('.mw-sider .ant-menu-item');
    const firstItem = menuItems.first();

    // Should be visible
    await expect(firstItem).toBeVisible();

    // Check computed styles
    const height = await firstItem.evaluate(el => window.getComputedStyle(el).height);
    const display = await firstItem.evaluate(el => window.getComputedStyle(el).display);

    expect(height).toBe('48px');
    expect(['flex', 'inline-flex'].includes(display)).toBeTruthy();
  });

  test('Icons are properly displayed and not hidden', async ({ page }) => {
    const icons = page.locator('.mw-sider .ant-menu-item .anticon');
    const count = await icons.count();

    // Should have multiple icons
    expect(count).toBeGreaterThanOrEqual(4);

    // Each icon should be visible
    for (let i = 0; i < Math.min(count, 5); i++) {
      const icon = icons.nth(i);
      await expect(icon).toBeVisible();

      // Icon should have reasonable size
      const width = await icon.evaluate(el => window.getComputedStyle(el).width);
      const widthValue = parseInt(width);
      expect(widthValue).toBeGreaterThan(10); // At least 10px
      expect(widthValue).toBeLessThan(50); // Less than 50px
    }
  });

  test('Menu item text is visible and not overlapped', async ({ page }) => {
    const menuItems = page.locator('.mw-sider .ant-menu-item');
    const count = await menuItems.count();

    // Check a few menu items
    for (let i = 0; i < Math.min(count, 4); i++) {
      const item = menuItems.nth(i);
      const icon = item.locator('.anticon');
      const textContent = item.locator('.ant-menu-title-content, span');

      // Both should be visible
      await expect(icon).toBeVisible();
      await expect(textContent.first()).toBeVisible();

      // Get bounding boxes
      const iconBbox = await icon.boundingBox();
      const itemBbox = await item.boundingBox();

      // Icon should not take up entire item width
      if (iconBbox && itemBbox) {
        const iconWidthPercent = (iconBbox.width / itemBbox.width) * 100;
        expect(iconWidthPercent).toBeLessThan(50); // Icon should be <50% of item width
      }
    }
  });

  test('Icon and text maintain proper spacing', async ({ page }) => {
    const menuItem = page.locator('.mw-sider .ant-menu-item').first();
    const icon = menuItem.locator('.anticon');

    // Check icon margin
    const marginRight = await icon.evaluate(el => window.getComputedStyle(el).marginRight);
    const marginValue = parseInt(marginRight);

    // Should have margin-right (12px from CSS)
    expect(marginValue).toBeGreaterThan(0);
  });

  test('Menu item text has text overflow handling', async ({ page }) => {
    const textElements = page.locator('.mw-sider .ant-menu-item-title-content').first();

    if (await textElements.count() > 0) {
      // Check text overflow styles
      const overflow = await textElements.evaluate(el => window.getComputedStyle(el).overflow);
      const textOverflow = await textElements.evaluate(el => window.getComputedStyle(el).textOverflow);
      const whiteSpace = await textElements.evaluate(el => window.getComputedStyle(el).whiteSpace);

      expect(overflow).toBe('hidden');
      expect(textOverflow).toBe('ellipsis');
      expect(whiteSpace).toBe('nowrap');
    }
  });

  test('All section labels are visible', async ({ page }) => {
    // Check that sidebar section groups are present
    const sectionLabels = page.locator('.mw-sider .ant-menu-item-group-title');

    // Should have multiple sections (OVERVIEW, MANAGE, SYSTEM)
    const count = await sectionLabels.count();
    expect(count).toBeGreaterThanOrEqual(2);
  });

  test('Menu items are clickable and navigate correctly', async ({ page }) => {
    // Click on Products menu item
    const productsItem = page.locator('.mw-sider .ant-menu-item:has-text("Products")');

    if (await productsItem.count() > 0) {
      await productsItem.click();

      // Should navigate to products page
      await expect(page).toHaveURL(/\/admin\/products/);
    }
  });

  test('Sidebar displays correctly without console errors', async ({ page }) => {
    const errors = [];

    page.on('console', msg => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    // Wait a moment for any potential errors
    await page.waitForTimeout(1000);

    // Should have no console errors related to sidebar
    const sidebarErrors = errors.filter(err =>
      err.toLowerCase().includes('sidebar') ||
      err.toLowerCase().includes('menu')
    );

    expect(sidebarErrors.length).toBe(0);
  });
});
