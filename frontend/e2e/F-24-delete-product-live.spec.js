import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from './fixtures.js';

/**
 * F-24 live run: delete a draft product against the real API and database, with no AI.
 *
 * The throw-away product of F-19 ("F19 Live Run", a draft in E2E Test Co, no learners) is written by
 * backend/scripts/e2e-f19-fixture.mjs, then deleted from Edit product. backend/scripts/e2e-f24-check.mjs
 * (reads only) shows nothing of it is left and that the other products of E2E Test Co are untouched.
 * Needs `npm run dev` (API 5100, web 5174) and frontend/.env.e2e. Runs as the E2E Super Admin; the
 * Company Admin check uses e2e/.auth/company-admin.json.
 */
const backend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'backend');
const node = (args) => execFileSync(process.execPath, args, { cwd: backend, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const fixture = (command) => node(['scripts/e2e-f19-fixture.mjs', command]);
const check = () => JSON.parse(node(['scripts/e2e-f24-check.mjs', JSON.stringify(ids)]).trim());

const NAME = 'F19 Live Run';
let ids;
let before;
test.describe.configure({ mode: 'serial' });
test.beforeAll(() => {
  try { fixture('remove'); } catch { /* nothing left from an earlier run */ }
  ids = JSON.parse(fixture('create').trim());
  before = check();
});
test.afterAll(() => {
  // Nothing to remove when the delete worked; the fixture says so and touches nothing
  fixture('remove');
});

/** A call to the real API as the signed-in user; returns { status, body }. */
async function api(page, method, url, body) {
  return page.evaluate(
    async ({ method, url, body }) => {
      const res = await fetch(`/api${url}`, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sc_token')}` },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: res.status, body: await res.json().catch(() => null) };
    },
    { method, url, body },
  );
}

test.describe('F-24 live: delete a draft product in E2E Test Co', () => {
  test('the list offers Delete on the draft', async ({ page }) => {
    expect(before.left.products).toBe(1);
    await page.goto('/admin/products');
    await page.getByLabel('Search').fill(NAME);
    await expect(page.getByRole('button', { name: `Delete ${NAME}` })).toBeVisible();
  });

  test('a wrong name is refused (400) and nothing changes', async ({ page }) => {
    await page.goto('/admin/products');
    const res = await api(page, 'DELETE', `/admin/products/${ids.productId}`, { name: NAME.toLowerCase() });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('Type the product');
    expect(check().left).toEqual(before.left);
  });

  test('a Company Admin sees no Delete, and the server answers 403', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: 'e2e/.auth/company-admin.json' });
    const page = await ctx.newPage();
    await page.goto('/admin/products');
    await expect(page.getByRole('heading', { name: 'Products' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Delete / })).toHaveCount(0);
    const res = await api(page, 'DELETE', `/admin/products/${ids.productId}`, { name: NAME });
    expect(res.status).toBe(403);
    await ctx.close();
    expect(check().left).toEqual(before.left);
  });

  test('deleted from Edit product: the Products list, without it', async ({ page, consoleErrors }) => {
    await page.goto(`/admin/products/${ids.productId}?view=added`);
    const card = page.getByRole('region', { name: 'Delete this product' });
    await card.getByRole('button', { name: 'Delete product' }).click();
    const dialog = page.getByRole('dialog', { name: `Delete ${NAME}?` });
    await dialog.getByLabel(`Type ${NAME} to confirm`).fill(NAME);
    await dialog.getByRole('button', { name: 'Delete product' }).click();
    await expect(page).toHaveURL(/\/admin\/products$/, { timeout: 60_000 });
    await expect(page.getByText(`${NAME} is deleted.`)).toBeVisible();
    await page.getByLabel('Search').fill(NAME);
    await expect(page.getByText('No product matches')).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('nothing of it is left, the other products are untouched, and the activity log has the entry', () => {
    const after = check();
    expect(Object.entries(after.left).filter(([, n]) => n > 0)).toEqual([]);
    expect(after.others).toEqual(before.others);
    expect(after.logged).toBe(1);
  });
});
