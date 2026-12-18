import { test, expect } from './fixtures.js';
import { stubAdmin, product, PID } from './adminStub.js';

/** F-04: the products list and Add a product. Stubbed API in the real shapes: no backend, no data written. */
const ADD = 'POST /admin/products';
const LEARN = `POST /admin/products/${PID}/learning`;
const DOC = `POST /admin/products/${PID}/documents`;
const TEXT = `POST /admin/products/${PID}/text-sources`;
const pdf = (name = 'prices.pdf') => ({ name, mimeType: 'application/pdf', buffer: Buffer.from('x') });

/** An API where adding works, and the new product is then being read. */
const adding = (routes = {}) => ({
  products: [],
  routes: {
    [ADD]: (body, state) => {
      state.products = [product('reading', { name: body.name, website_url: body.website_url })];
      return { status: 201, json: { product: { id: PID, name: body.name } } };
    },
    [DOC]: { status: 201, json: { document: { id: 'd1' } } },
    [TEXT]: { status: 201, json: { document: { id: 'd2' } } },
    [LEARN]: { status: 202, json: { steps: ['ingest'], jobId: 'j1' } },
    ...routes,
  },
});
const build = (page) => page.getByRole('button', { name: 'Build the training' });
const openAdd = (page) => page.goto('/admin/products/new');

test.describe('F-04: Products', () => {
  test('the list shows the step, what it waits for and the companies, and can be searched', async ({ page, consoleErrors }) => {
    await stubAdmin(page, { products: [product('plan_ready'), product('review', { id: PID.replace(/1$/, '2'), name: 'Other', website_url: null })] });
    await page.goto('/admin/products');
    const row = page.getByRole('row', { name: /Demo/ });
    await expect(row).toContainText('Course plan written');
    await expect(row).toContainText('Your approval · 3 hours');
    await expect(row).toContainText('AAPNA (owner)');
    await expect(page.getByRole('row', { name: /Other/ })).toContainText('Documents only');
    await page.getByLabel('Search').fill('other');
    await expect(row).toHaveCount(0);
    await page.getByLabel('Search').fill('nothing like this');
    await expect(page.getByText('No product matches')).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('a list that cannot be loaded says so and can be tried again', async ({ page }) => {
    let fail = true;
    await stubAdmin(page, { routes: { 'GET /admin/products': () => (fail ? { status: 400, json: { message: 'The database is busy.' } } : { products: [product()] }) } });
    await page.goto('/admin/products');
    await expect(page.getByRole('alert')).toContainText('The database is busy.', { timeout: 20_000 });
    fail = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('link', { name: 'Demo', exact: true })).toBeVisible();
  });

  test('on a phone the table scrolls, not the page', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubAdmin(page);
    await page.goto('/admin/products');
    await expect(page.getByRole('link', { name: 'Demo', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
});

test.describe('F-04: Add a product', () => {
  test('a website only: saves the product, starts one build and opens Build', async ({ page, consoleErrors }) => {
    const { calls } = await stubAdmin(page, adding());
    await openAdd(page);
    await expect(page.getByText('This course is for AAPNA')).toBeVisible();
    for (const name of ['Product knowledge', 'Sales']) {
      const track = page.getByRole('checkbox', { name: new RegExp(`^${name}`) });
      await expect(track).toBeChecked();
      await expect(track).toBeDisabled();
    }
    await page.getByLabel('Product name').fill('Acme');
    await page.getByRole('textbox', { name: 'Website' }).fill('https://acme.com');
    await build(page).click();
    await expect(page).toHaveURL(new RegExp(`/admin/products/${PID}\\?view=build`));
    await expect(page.getByText('Reading the website and documents')).toBeVisible();
    // No exclude_paths, no separate "read" call: the server refuses both a null list and a second step
    expect(calls).toEqual([
      { key: ADD, body: { name: 'Acme', website_url: 'https://acme.com', sitemap_url: null } },
      { key: LEARN, body: {} },
    ]);
    expect(consoleErrors).toEqual([]);
  });

  test('looks like the product page: header, steps and what was added so far', async ({ page, consoleErrors }) => {
    await stubAdmin(page, { products: [product('reading')], modules: [] });
    const stepLabels = () => page.getByRole('list', { name: 'Steps' }).locator('.tq-step-label').allInnerTexts();
    await openAdd(page);
    await expect(page.getByRole('heading', { level: 1, name: 'New product' })).toBeVisible();
    await expect(page.locator('.tq-head').getByText('Not started')).toBeVisible();
    const steps = page.getByRole('list', { name: 'Steps' });
    await expect(steps.locator('[aria-current="step"]')).toContainText('Add');
    await expect(steps.getByRole('button')).toHaveCount(0); // nothing to open before it is saved
    const onAdd = await stepLabels();
    const added = page.getByRole('complementary', { name: 'What was added' });
    await page.getByLabel('Product name').fill('Acme');
    await expect(page.getByRole('heading', { level: 1, name: 'Acme' })).toBeVisible();
    await page.getByRole('textbox', { name: 'Website' }).fill('https://acme.com');
    await expect(added).toContainText('https://acme.com');
    await page.goto(`/admin/products/${PID}?view=added`);
    await expect(added).toBeVisible();
    expect(await stepLabels()).toEqual(onAdd);
    expect(consoleErrors).toEqual([]);
  });

  test('a document only: uploads it before the build starts', async ({ page }) => {
    const { calls } = await stubAdmin(page, adding());
    await openAdd(page);
    await page.getByLabel('Product name').fill('Acme');
    await page.getByLabel('Choose files', { exact: true }).and(page.locator('input')).setInputFiles(pdf());
    await expect(page.getByRole('button', { name: 'Remove prices.pdf' })).toBeVisible();
    await build(page).click();
    await expect(page).toHaveURL(/view=build/);
    expect(calls.map((c) => c.key)).toEqual([ADD, DOC, LEARN]);
  });

  test('pasted text and pages to leave out go in the form the server takes', async ({ page }) => {
    const { calls } = await stubAdmin(page, adding());
    await openAdd(page);
    await page.getByLabel('Product name').fill('Acme');
    await page.getByRole('button', { name: /^Advanced/ }).click();
    await page.getByLabel('Pages to leave out').fill('/careers, /blog,');
    await page.getByLabel('Pasted text').fill('Notes from the product team');
    await build(page).click();
    await expect(page).toHaveURL(/view=build/);
    expect(calls.find((c) => c.key === ADD).body.exclude_paths).toEqual(['/careers', '/blog']);
    expect(calls.find((c) => c.key === TEXT).body).toEqual({ format: 'text', title: 'Pasted text', content: 'Notes from the product team', deferIndex: true });
  });

  test('missing or wrong fields show a message and nothing is sent', async ({ page }) => {
    const { calls } = await stubAdmin(page, adding());
    await openAdd(page);
    await build(page).click();
    await expect(page.getByText('Enter the product name.')).toBeVisible();
    await expect(page.getByText(/Add the website, a document or pasted text/)).toBeVisible();
    await page.getByRole('textbox', { name: 'Website' }).fill('acme.com');
    await build(page).click();
    await expect(page.getByText('Enter a full address, starting with https://')).toBeVisible();
    await page.getByLabel('Choose files', { exact: true }).and(page.locator('input')).setInputFiles(pdf('old.doc'));
    await expect(page.getByText(/old\.doc cannot be read/)).toBeVisible();
    expect(calls).toEqual([]);
  });

  test("a refused product shows the server's reason and keeps the form", async ({ page }) => {
    await stubAdmin(page, adding({ [ADD]: { status: 409, json: { message: 'A product called "Acme" already exists.' } } }));
    await openAdd(page);
    await page.getByLabel('Product name').fill('Acme');
    await page.getByRole('textbox', { name: 'Website' }).fill('https://acme.com');
    await build(page).click();
    await expect(page.getByRole('alert')).toContainText('A product called "Acme" already exists.');
    await expect(page.getByLabel('Product name')).toHaveValue('Acme');
  });

  test('when no document gets in, the next try finishes the same product', async ({ page }) => {
    const { calls } = await stubAdmin(page, adding({
      [DOC]: { status: 422, json: { message: 'No text was found in this file.' } },
      [`PATCH /admin/products/${PID}`]: { product: { id: PID, name: 'Acme' } },
    }));
    await openAdd(page);
    await page.getByLabel('Product name').fill('Acme');
    await page.getByLabel('Choose files', { exact: true }).and(page.locator('input')).setInputFiles(pdf());
    await build(page).click();
    await expect(page.getByRole('alert')).toContainText('No text was found in this file.');
    await page.getByRole('textbox', { name: 'Website' }).fill('https://acme.com');
    await build(page).click();
    await expect(page).toHaveURL(/view=build/);
    expect(calls.map((c) => c.key)).toEqual([ADD, DOC, `PATCH /admin/products/${PID}`, DOC, LEARN]);
  });
});
