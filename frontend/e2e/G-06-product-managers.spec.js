import { test, expect } from './fixtures.js';
import { ORG, PID, product, stubAdmin } from './adminStub.js';

/** G-06, package 6C: Product Managers work in the new admin. The API is stubbed: no data is written. */
const role = 'product_manager';
const OVERVIEW = {
  success: true,
  actions: [{ kind: 'module_review', product: 'Demo', productId: PID, title: 'Module 1 is ready for review', text: 'Meet the product', waitingDays: 1 }],
  stages: { counts: { learning: 2 }, total: 2 },
  week: {}, help: [], learnersByProduct: { [PID]: 2 },
};
const RULES = { success: true, productId: PID, live: false, settings: { strictOrder: true, overallPassMark: 70, certBuyers: 1 }, goLive: null };
const routes = { 'GET /admin/overview': OVERVIEW, [`GET /admin/products/${PID}/program-settings`]: RULES };
const nav = (page) => page.getByRole('navigation', { name: 'Main menu' });

test('signing in opens the new admin with Home, Products and Course preview', async ({ page }) => {
  await stubAdmin(page, { role, routes });
  await page.goto('/');
  await expect(page).toHaveURL(/\/admin$/);
  await expect(nav(page).getByRole('link')).toHaveText(['Home', 'Products', 'Course preview']);
  const main = page.getByRole('main');
  await expect(main).toContainText('Product Manager · AAPNA');
  await expect(main.getByRole('link', { name: 'Review module' })).toBeVisible();
  await expect(main.getByRole('link', { name: 'Demo', exact: true })).toHaveAttribute('href', `/admin/products/${PID}`);
  await expect(main.getByRole('link', { name: 'Team readiness' })).toHaveAttribute('href', '/manager');
  await expect(main.getByRole('link', { name: 'All learners' })).toHaveCount(0);
  await expect(main.getByRole('heading', { name: 'AI cost' })).toHaveCount(0);
  await page.screenshot({ path: 'test-results/6c-home.png', fullPage: true });
});

test('without a product, Home and Products say who gives one', async ({ page }) => {
  await stubAdmin(page, { role, products: [], routes: { 'GET /admin/overview': { ...OVERVIEW, actions: [] } } });
  await page.goto('/admin');
  await expect(page.getByText('No product is assigned to you yet. Your Company Admin can do that.')).toBeVisible();
  await page.goto('/admin/products');
  await expect(page.getByText('No product is assigned to you yet. Your Company Admin can do that.')).toBeVisible();
});

test('Products: no Add button, and going live is the job of a Super Admin', async ({ page }) => {
  await stubAdmin(page, { role, products: [product('ready')], routes });
  await page.goto('/admin/products');
  await expect(page.getByRole('row', { name: /Demo/ })).toContainText('A Super Admin: go live');
  await expect(page.getByRole('link', { name: 'Add a product' })).toHaveCount(0);
});

for (const [path, what] of [['products/new', 'Add a product'], ['people', 'People'], ['settings', 'Settings'], ['activity-log', 'Activity log'], ['companies', 'Companies'], ['ai-cost', 'AI cost']]) {
  test(`${what} is refused with a reason, and asks the server for nothing`, async ({ page }) => {
    const asked = [];
    page.on('request', (r) => r.url().includes('/api/admin/') && asked.push(r.url()));
    await stubAdmin(page, { role, routes });
    await page.goto(`/admin/${path}`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(`can open ${what}`);
    await expect(page.getByRole('main')).toContainText('You are signed in as Product Manager');
    expect(asked).toEqual([]);
  });
}

test('Go live shows the rules read only', async ({ page }) => {
  await stubAdmin(page, { role, products: [product('ready')], setups: { [PID]: { counts: { modules: { published: 3 } } } }, routes });
  await page.goto(`/admin/products/${PID}`);
  await expect(page.getByText('Every module is approved. A Super Admin takes the course live.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Certification rules' }).or(page.getByText('Read only')).first()).toBeVisible();
  await expect(page.getByRole('main').getByRole('button', { name: /^Go live$|Save/ })).toHaveCount(0);
});

test('a product page: they edit, stop the writing, and see nothing only a Super Admin may do', async ({ page }) => {
  await stubAdmin(page, { role, products: [product('writing')], routes });
  await page.goto(`/admin/products/${PID}`);
  await expect(page.getByRole('button', { name: /Stop/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit product' })).toBeVisible();

  await page.goto(`/admin/products/${PID}?view=added`);
  await expect(page.getByText(`This course is for ${ORG.name}. A Super Admin chooses the companies.`)).toBeVisible();
});

test('the course can be edited, but modules are not added or moved', async ({ page }) => {
  await stubAdmin(page, { role, products: [product('review')], routes });
  await page.goto(`/admin/products/${PID}?view=course`);
  await expect(page.getByRole('button', { name: /Edit/ }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Add a module|Move "?(Meet the product|Plans and prices)"? (up|down)/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Move .*What it does/ }).first()).toBeVisible(); // lessons: whoever edits them
  await page.goto(`/admin/products/${PID}?view=buyers`);
  await expect(page.getByRole('heading', { level: 1, name: 'Demo' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Add a buyer|Build the AI buyers/ })).toHaveCount(0);
});

test('on a phone the menu opens from the bar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubAdmin(page, { role, routes });
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await expect(nav(page).getByRole('link', { name: 'Products' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Close menu' }).click();
  await expect(page.getByText('Module 1 is ready for review')).toBeVisible();
  await page.screenshot({ path: 'test-results/6c-home-phone.png', fullPage: true });
});
