import { test, expect } from './fixtures.js';

/**
 * G-09, package 5A (28 Dec 2026): the sample screens at /prototype/samples. Made-up data, the real
 * shared parts of src/tq. SAMPLE_SHOTS=<folder> also saves a picture of each, desktop and phone.
 */
const SAMPLES = [
  ['companies', 'Companies'],
  ['dialog', 'Companies'],
  ['review', 'Review Acme Basics'],
  ['ai-cost', 'AI cost'],
  ['learner-home', 'Good morning, Asha'],
  ['drill', 'Drill 3: ask before you pitch'],
];
const SHOTS = process.env.SAMPLE_SHOTS;

for (const [size, viewport] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  test.describe(`samples on a ${size}`, () => {
    test.use({ viewport });
    SAMPLES.forEach(([path, title], i) => {
      test(`${path} opens without errors, calls no API and fits the width`, async ({ page, consoleErrors }) => {
        const calls = [];
        page.on('request', (r) => new URL(r.url()).pathname.startsWith('/api/') && calls.push(r.url()));
        await page.goto(`/prototype/samples/${path}`);
        await expect(page.locator('h1')).toHaveText(title);
        if (path === 'dialog') await expect(page.getByRole('dialog')).toBeVisible();
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(wide).toBeLessThanOrEqual(0);
        expect(consoleErrors).toEqual([]);
        expect(calls).toEqual([]);
        if (SHOTS) {
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(400);
          await page.screenshot({ path: `${SHOTS}/${i + 1}-${path}-${size}.png`, fullPage: path !== 'dialog' });
        }
      });
    });
  });
}

test('the start page leads to every sample', async ({ page }) => {
  await page.goto('/prototype/samples');
  await expect(page.locator('main').getByRole('link')).toHaveCount(SAMPLES.length);
});

test('taking a course away asks first; Cancel changes nothing', async ({ page }) => {
  await page.goto('/prototype/samples/dialog');
  const row = page.getByRole('row').filter({ hasText: 'Northwind' });
  const dialog = page.getByRole('dialog', { name: 'Take “Acme Basics” away from Northwind?' });
  await expect(dialog).toContainText('12 learners will no longer see this course.');
  await expect(dialog).toContainText('Their progress is kept.');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(row).toContainText('Acme Basics');
  await page.getByRole('button', { name: 'Courses of Northwind' }).click();
  await page.getByRole('button', { name: 'Take Acme Basics away' }).click();
  await dialog.getByRole('button', { name: 'Take it away' }).click();
  await expect(row).not.toContainText('Acme Basics');
});

test('Review: a part folds when it is approved, and Go live opens after the last module', async ({ page }) => {
  await page.goto('/prototype/samples/review');
  await expect(page.getByText('Opens when 2 more modules are approved.')).toBeVisible();
  for (const n of [4, 5]) {
    await page.getByRole('button', { name: `Approve module ${n}` }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Approve module' }).click();
    await expect(page.getByRole('button', { name: `Approve module ${n}` })).toHaveCount(0);
  }
  await expect(page.getByRole('button', { name: 'Approve 3 buyers' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Go live' })).toBeVisible();
});

test('a drill: two messages, then the feedback', async ({ page }) => {
  await page.goto('/prototype/samples/drill');
  const box = page.getByRole('textbox', { name: 'Your reply' });
  const bubbles = page.locator('.tq-chatlog .bub');
  await box.fill('That sounds hard. How do the hours from each city reach you today?');
  await box.press('Enter');
  await expect(bubbles).toHaveCount(3);
  await box.fill('What does the late billing cost you?');
  await box.press('Enter');
  await expect(page.getByRole('heading', { name: 'Your feedback' })).toBeVisible();
  await expect(page.getByText('4 of 4 steps used')).toBeVisible();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/6-drill-feedback-desktop.png`, fullPage: true });
});

test('on a phone the menu opens from the bar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/prototype/samples/companies');
  const menu = page.getByRole('navigation', { name: 'Main menu' });
  await expect(menu).toBeHidden();
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(menu).toBeVisible();
});
