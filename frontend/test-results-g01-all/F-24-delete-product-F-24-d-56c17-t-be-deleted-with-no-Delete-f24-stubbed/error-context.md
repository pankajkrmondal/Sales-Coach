# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: F-24-delete-product.spec.js >> F-24: delete a draft product >> Edit product says why a product cannot be deleted, with no Delete
- Location: e2e\F-24-delete-product.spec.js:93:3

# Error details

```
Error: expect(locator).toContainText(expected) failed

Locator: getByRole('region', { name: 'Delete this product' })
Expected substring: "2 learners have used this product, so it cannot be deleted."
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toContainText" getByRole('region', { name: 'Delete this product' }) with timeout 10000ms
  - waiting for getByRole('region', { name: 'Delete this product' })

```

# Test source

```ts
  1   | import { test, expect } from './fixtures.js';
  2   | import { stubAdmin, product, PID } from './adminStub.js';
  3   | 
  4   | /** F-24: delete a draft product, from the Products list and from Edit product. Stubbed API: no backend, no data written. */
  5   | const DEL = `DELETE /admin/products/${PID}`;
  6   | const OTHER = PID.replace(/1$/, '2');
  7   | 
  8   | /** A draft the Super Admin can delete (the server sets canDelete and deleteNote on GET /admin/products). */
  9   | const draft = (rest = {}) => product('review', { canDelete: true, deleteNote: null, ...rest });
  10  | 
  11  | /** DELETE answers as the server does, and the product is gone from the list afterwards. */
  12  | const deleting = () => ({
  13  |   [DEL]: (body, state) => {
  14  |     state.products = state.products.filter((p) => p.id !== PID);
  15  |     return { deleted: { id: PID, name: 'Demo', removed: { modules: 3 } } };
  16  |   },
  17  | });
  18  | 
  19  | const dialog = (page) => page.getByRole('dialog', { name: 'Delete Demo?' });
  20  | 
  21  | test.describe('F-24: delete a draft product', () => {
  22  |   test('from the list: the name is typed, the product is deleted and its row goes', async ({ page, consoleErrors }) => {
  23  |     const { calls } = await stubAdmin(page, { products: [draft(), product('live', { id: OTHER, name: 'Other', canDelete: false, deleteNote: 'This product is live. Only a draft can be deleted.' })], routes: deleting() });
  24  |     await page.goto('/admin/products');
  25  |     await expect(page.getByRole('button', { name: 'Delete Other' })).toHaveCount(0);
  26  |     await page.getByRole('button', { name: 'Delete Demo' }).click();
  27  | 
  28  |     const d = dialog(page);
  29  |     await expect(d).toContainText('This cannot be undone');
  30  |     await expect(d).toContainText('Kept: the AI cost log and the activity log');
  31  |     const confirm = d.getByRole('button', { name: 'Delete product' });
  32  |     await expect(confirm).toBeDisabled();
  33  |     const name = d.getByLabel('Type Demo to confirm');
  34  |     await name.fill('demo'); // capitals count
  35  |     await expect(confirm).toBeDisabled();
  36  |     await name.fill('  Demo ');
  37  |     await expect(confirm).toBeEnabled();
  38  |     await confirm.click();
  39  | 
  40  |     await expect(page.getByText('Demo is deleted.')).toBeVisible();
  41  |     await expect(d).toBeHidden();
  42  |     await expect(page.getByRole('link', { name: 'Demo', exact: true })).toHaveCount(0);
  43  |     await expect(page.getByRole('link', { name: 'Other', exact: true })).toBeVisible();
  44  |     expect(calls).toEqual([{ key: DEL, body: { name: 'Demo' } }]);
  45  |     expect(consoleErrors).toEqual([]);
  46  |   });
  47  | 
  48  |   test('Cancel closes the dialog and sends nothing', async ({ page }) => {
  49  |     const { calls } = await stubAdmin(page, { products: [draft()], routes: deleting() });
  50  |     await page.goto('/admin/products');
  51  |     await page.getByRole('button', { name: 'Delete Demo' }).click();
  52  |     await dialog(page).getByLabel('Type Demo to confirm').fill('Demo');
  53  |     await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  54  |     await expect(dialog(page)).toBeHidden();
  55  |     // Opened again, the name must be typed again
  56  |     await page.getByRole('button', { name: 'Delete Demo' }).click();
  57  |     await expect(dialog(page).getByLabel('Type Demo to confirm')).toHaveValue('');
  58  |     expect(calls).toEqual([]);
  59  |   });
  60  | 
  61  |   test('a refusal from the server is shown in the dialog and the product stays', async ({ page }) => {
  62  |     await stubAdmin(page, {
  63  |       products: [draft()],
  64  |       routes: { [DEL]: { status: 409, json: { success: false, message: '1 learner has used this product, so it cannot be deleted.' } } },
  65  |     });
  66  |     await page.goto('/admin/products');
  67  |     await page.getByRole('button', { name: 'Delete Demo' }).click();
  68  |     await dialog(page).getByLabel('Type Demo to confirm').fill('Demo');
  69  |     await dialog(page).getByRole('button', { name: 'Delete product' }).click();
  70  |     await expect(dialog(page).getByRole('alert')).toContainText('The product was not deleted. 1 learner has used this product, so it cannot be deleted.');
  71  |     await expect(dialog(page)).toBeVisible();
  72  |     await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  73  |     await expect(page.getByRole('link', { name: 'Demo', exact: true })).toBeVisible();
  74  |   });
  75  | 
  76  |   test('from Edit product: the card, the dialog, then the Products list', async ({ page, consoleErrors }) => {
  77  |     const { calls } = await stubAdmin(page, { products: [draft(), product('add', { id: OTHER, name: 'Other' })], routes: deleting() });
  78  |     await page.goto(`/admin/products/${PID}?view=added`);
  79  |     const card = page.getByRole('region', { name: 'Delete this product' });
  80  |     await expect(card).toContainText('This cannot be undone');
  81  |     await card.getByRole('button', { name: 'Delete product' }).click();
  82  |     await dialog(page).getByLabel('Type Demo to confirm').fill('Demo');
  83  |     await dialog(page).getByRole('button', { name: 'Delete product' }).click();
  84  | 
  85  |     await expect(page).toHaveURL(/\/admin\/products$/);
  86  |     await expect(page.getByText('Demo is deleted.')).toBeVisible();
  87  |     await expect(page.getByRole('link', { name: 'Other', exact: true })).toBeVisible();
  88  |     await expect(page.getByRole('link', { name: 'Demo', exact: true })).toHaveCount(0);
  89  |     expect(calls).toEqual([{ key: DEL, body: { name: 'Demo' } }]);
  90  |     expect(consoleErrors).toEqual([]);
  91  |   });
  92  | 
  93  |   test('Edit product says why a product cannot be deleted, with no Delete', async ({ page }) => {
  94  |     const note = '2 learners have used this product, so it cannot be deleted.';
  95  |     await stubAdmin(page, { products: [product('review', { canDelete: false, deleteNote: note })] });
  96  |     await page.goto(`/admin/products/${PID}?view=added`);
  97  |     const card = page.getByRole('region', { name: 'Delete this product' });
> 98  |     await expect(card).toContainText(note);
      |                        ^ Error: expect(locator).toContainText(expected) failed
  99  |     await expect(card.getByRole('button')).toHaveCount(0);
  100 |   });
  101 | 
  102 |   test('a live product shows no Delete on the list', async ({ page }) => {
  103 |     await stubAdmin(page, { products: [product('live', { canDelete: false, deleteNote: 'This product is live. Only a draft can be deleted.' })] });
  104 |     await page.goto('/admin/products');
  105 |     await expect(page.getByRole('link', { name: 'Demo', exact: true })).toBeVisible();
  106 |     await expect(page.getByRole('button', { name: /^Delete/ })).toHaveCount(0);
  107 |   });
  108 | 
  109 |   test('a Company Admin sees no Delete, on the list or on Edit product', async ({ page }) => {
  110 |     // The server gives other roles canDelete false and no deleteNote
  111 |     await stubAdmin(page, { role: 'company_admin', products: [product('review', { canDelete: false, deleteNote: null })] });
  112 |     await page.goto('/admin/products');
  113 |     await expect(page.getByRole('link', { name: 'Demo', exact: true })).toBeVisible();
  114 |     await expect(page.getByRole('button', { name: /^Delete/ })).toHaveCount(0);
  115 |     await page.goto(`/admin/products/${PID}?view=added`);
  116 |     await expect(page.getByLabel('Product name')).toBeVisible();
  117 |     await expect(page.getByRole('region', { name: 'Delete this product' })).toHaveCount(0);
  118 |   });
  119 | });
  120 | 
```