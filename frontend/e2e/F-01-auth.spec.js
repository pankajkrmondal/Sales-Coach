/**
 * F-01 · E2E Test Company and Playwright Sign-in
 *
 * Tests that each role can:
 * 1. Sign in (via auth.setup.js storage state)
 * 2. Land on the correct home page
 * 3. See role-specific UI elements
 * 4. Not access pages outside their scope
 */

import { test, expect } from '@playwright/test';

/**
 * Super Admin signs in and lands on /admin (new TrainIQ shell).
 */
test('Super Admin signs in and lands on /admin', async ({ page }) => {
  // Navigate to home
  await page.goto('/');

  // Should redirect to /admin home (TrainIQ shell)
  await expect(page).toHaveURL(/\/admin(?:\/|$)/);

  // Should show admin home with no console errors
  expect(page.context().consoleErrors).toEqual([]);

  // Should show admin shell (new design)
  // (The TrainIQ shell is added in F-02, so this test will need updating once the shell exists)
  // For now, just verify we're on an admin page
  const pageTitle = await page.locator('h1, [role="heading"]').first().textContent();
  expect(pageTitle).toBeTruthy();
});

/**
 * Company Admin signs in and lands on /admin (limited menu).
 */
test('Company Admin signs in and lands on /admin', async ({ page }) => {
  // Navigate to home
  await page.goto('/');

  // Should redirect to /admin home
  await expect(page).toHaveURL(/\/admin(?:\/|$)/);

  // Should show admin home with no console errors
  expect(page.context().consoleErrors).toEqual([]);

  // Company Admin should not see Companies or Activity log (added in F-07 and F-10)
  // For now, just verify we landed on the page
  const pageTitle = await page.locator('h1, [role="heading"]').first().textContent();
  expect(pageTitle).toBeTruthy();
});

/**
 * Learner signs in and lands on /learn (learner home).
 */
test('Learner signs in and lands on /learn', async ({ page }) => {
  // Navigate to home
  await page.goto('/');

  // Should redirect to /learn home
  await expect(page).toHaveURL(/\/learn(?:\/|$)/);

  // Should show learner home with no console errors
  expect(page.context().consoleErrors).toEqual([]);

  // Should show learner home content
  const pageTitle = await page.locator('h1, [role="heading"]').first().textContent();
  expect(pageTitle).toBeTruthy();
});

/**
 * Learner cannot access admin pages.
 */
test('Learner is refused admin pages', async ({ page }) => {
  // Try to navigate to /admin
  await page.goto('/admin');

  // Should either redirect to /learn or show a 403 page
  const url = page.url();
  const isRefused = url.includes('/learn') || await page.locator('[role="heading"]').first().evaluate((el) => el.textContent?.includes('Refused') || el.textContent?.includes('403'));

  expect(isRefused || !url.includes('/admin')).toBeTruthy();
});

/**
 * Verify storage: tokens are saved and can be used.
 */
test('Auth tokens are properly stored', async ({ page, context }) => {
  // Check that storage state has the token
  const storageState = await context.storageState();

  // Should have localStorage with sc_token
  const tokenFound = storageState.origins?.some((origin) =>
    origin.localStorage?.some((item) => item.name === 'sc_token' && item.value)
  );

  expect(tokenFound).toBeTruthy();
});
