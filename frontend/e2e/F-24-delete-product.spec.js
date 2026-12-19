import { test, expect } from './fixtures.js';
import { stubAdmin, product, PID } from './adminStub.js';

/** F-24: delete a draft product, from the Products list and from Edit product. Stubbed API: no backend, no data written. */
const DEL = `DELETE /admin/products/${PID}`;
const OTHER = PID.replace(/1$/, '2');

/** A draft the Super Admin can delete (the server sets canDelete and deleteNote on GET /admin/products). */
const draft = (rest = {}) => product('review', { canDelete: true, deleteNote: null, ...rest });

/** DELETE answers as the server does, and the product is gone from the list afterwards. */
const deleting = () => ({
  [DEL]: (body, state) => {
    state.products = state.products.filter((p) => p.id !== PID);
    return { deleted: { id: PID, name: 'Demo', removed: { modules: 3 } } };
  },
});

const dialog = (page) => page.getByRole('dialog', { name: 'Delete Demo?' });

test.describe('F-24: delete a draft product', () => {
  test('from the list: the name is typed, the product is deleted and its row goes', async ({ page, consoleErrors }) => {
    const { calls } = await stubAdmin(page, { products: [draft(), product('live', { id: OTHER, name: 'Other', canDelete: false, deleteNote: 'This product is live. Only a draft can be deleted.' })], routes: deleting() });
    await page.goto('/admin/products');
    await expect(page.getByRole('button', { name: 'Delete Other' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Delete Demo' }).click();

    const d = dialog(page);
    await expect(d).toContainText('This cannot be undone');
    await expect(d).toContainText('Kept: the AI cost log and the activity log');
    const confirm = d.getByRole('button', { name: 'Delete product' });
    await expect(confirm).toBeDisabled();
    const name = d.getByLabel('Type Demo to confirm');
    await name.fill('demo'); // capitals count
    await expect(confirm).toBeDisabled();
    await name.fill('  Demo ');
    await expect(confirm).toBeEnabled();
    await confirm.click();

    await expect(page.getByText('Demo is deleted.')).toBeVisible();
    await expect(d).toBeHidden();
    await expect(page.getByRole('link', { name: 'Demo', exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Other', exact: true })).toBeVisible();
    expect(calls).toEqual([{ key: DEL, body: { name: 'Demo' } }]);
    expect(consoleErrors).toEqual([]);
  });

  test('Cancel closes the dialog and sends nothing', async ({ page }) => {
    const { calls } = await stubAdmin(page, { products: [draft()], routes: deleting() });
    await page.goto('/admin/products');
    await page.getByRole('button', { name: 'Delete Demo' }).click();
    await dialog(page).getByLabel('Type Demo to confirm').fill('Demo');
    await dialog(page).getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog(page)).toBeHidden();
    // Opened again, the name must be typed again
    await page.getByRole('button', { name: 'Delete Demo' }).click();
    await expect(dialog(page).getByLabel('Type Demo to confirm')).toHaveValue('');
    expect(calls).toEqual([]);
  });

  test('a refusal from the server is shown in the dialog and the product stays', async ({ page }) => {
    await stubAdmin(page, {
      products: [draft()],
      routes: { [DEL]: { status: 409, json: { success: false, message: '1 learner has used this product, so it cannot be deleted.' } } },
    });
    await page.goto('/admin/products');
    await page.getByRole('button', { name: 'Delete Demo' }).click();
    await dialog(page).getByLabel('Type Demo to confirm').fill('Demo');
    await dialog(page).getByRole('button', { name: 'Delete product' }).click();
    await expect(dialog(page).getByRole('alert')).toContainText('The product was not deleted. 1 learner has used this product, so it cannot be deleted.');
    await expect(dialog(page)).toBeVisible();
    await dialog(page).getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('link', { name: 'Demo', exact: true })).toBeVisible();
  });

  test('from Edit product: the card, the dialog, then the Products list', async ({ page, consoleErrors }) => {
    const { calls } = await stubAdmin(page, { products: [draft(), product('add', { id: OTHER, name: 'Other' })], routes: deleting() });
    await page.goto(`/admin/products/${PID}?view=added`);
    const card = page.getByRole('region', { name: 'Delete this product' });
    await expect(card).toContainText('This cannot be undone');
    await card.getByRole('button', { name: 'Delete product' }).click();
    await dialog(page).getByLabel('Type Demo to confirm').fill('Demo');
    await dialog(page).getByRole('button', { name: 'Delete product' }).click();

    await expect(page).toHaveURL(/\/admin\/products$/);
    await expect(page.getByText('Demo is deleted.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Other', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Demo', exact: true })).toHaveCount(0);
    expect(calls).toEqual([{ key: DEL, body: { name: 'Demo' } }]);
    expect(consoleErrors).toEqual([]);
  });

  test('Edit product says why a product cannot be deleted, with no Delete', async ({ page }) => {
    const note = '2 learners have used this product, so it cannot be deleted.';
    await stubAdmin(page, { products: [product('review', { canDelete: false, deleteNote: note })] });
    await page.goto(`/admin/products/${PID}?view=added`);
    const card = page.getByRole('region', { name: 'Delete this product' });
    await expect(card).toContainText(note);
    await expect(card.getByRole('button')).toHaveCount(0);
  });

  test('a live product shows no Delete on the list', async ({ page }) => {
    await stubAdmin(page, { products: [product('live', { canDelete: false, deleteNote: 'This product is live. Only a draft can be deleted.' })] });
    await page.goto('/admin/products');
    await expect(page.getByRole('link', { name: 'Demo', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Delete/ })).toHaveCount(0);
  });

  test('a Company Admin sees no Delete, on the list or on Edit product', async ({ page }) => {
    // The server gives other roles canDelete false and no deleteNote
    await stubAdmin(page, { role: 'company_admin', products: [product('review', { canDelete: false, deleteNote: null })] });
    await page.goto('/admin/products');
    await expect(page.getByRole('link', { name: 'Demo', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Delete/ })).toHaveCount(0);
    await page.goto(`/admin/products/${PID}?view=added`);
    await expect(page.getByLabel('Product name')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Delete this product' })).toHaveCount(0);
  });
});
