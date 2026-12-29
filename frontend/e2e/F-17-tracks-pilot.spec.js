import { test, expect } from './fixtures.js';
import { courseModules, product, setup } from './adminStub.js';

/**
 * F-17: Tracks pilot. The API is stubbed: no data is written and no backend is needed. The rules (kind to
 * track, append position, swap and the unique key, Super Admin only) are in backend/src/tests/unit/tracks.test.js.
 */
const PID = '11111111-1111-4111-8111-111111111111';
const PROG = '55555555-5555-4555-8555-555555555555';

async function boot(page, { role = 'super_admin' } = {}) {
  const calls = [];
  const sales = [
    { id: 's1', title: 'Discovery', kind: 'skills', status: 'draft', sort_order: 3, lessons: 3 },
    { id: 's2', title: 'Objections', kind: 'skills', status: 'draft', sort_order: 4, lessons: 4 },
  ];
  await page.addInitScript(() => localStorage.setItem('sc_token', 'stub'));
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace(/^\/api/, '');
    const key = `${req.method()} ${path}`;
    const json = (body, status = 200) => route.fulfill({ status, json: body });
    if (req.method() !== 'GET') calls.push({ key, body: req.postDataJSON() });
    if (key === 'GET /auth/me') return json({ user: { id: 'u1', name: 'T', email: 't@e.com', role, organization_id: 'o1', must_change_password: false, status: 'active' } });
    if (key === 'GET /admin/products') return json({ products: [product('review')] });
    if (key === `GET /admin/products/${PID}`) return json({ product: product('review') });
    if (key === `GET /admin/products/${PID}/setup`) return json(setup(product('review')));
    if (key === `GET /admin/products/${PID}/course`) return json({ program: { modules: courseModules('published', 3) } });
    if (key === `GET /admin/programs/${PROG}/academy`) return json({});
    // F-21 step 6: the Sales track asks for the product's Sales training; none here
    if (key === `GET /learn/programs/${PROG}/sales`) return json({ available: false, isAdmin: true });
    // F-25: the AI buyers tab in the track strip
    if (key === `GET /admin/products/${PID}/personas`) return json({ options: {}, personas: [] });
    if (key === `GET /admin/products/${PID}/objections`) return json({ objections: [] });
    if (key === `GET /admin/programs/${PROG}/tracks`) {
      return json({
        tracks: [
          { id: 'product', name: 'Product knowledge', editable: true, modules: [{ id: 'p1', title: 'Basics', kind: 'product', status: 'published', sort_order: 1, lessons: 2 }] },
          { id: 'sales', name: 'Sales', editable: true, modules: sales },
        ],
      });
    }
    if (key === `POST /admin/programs/${PROG}/modules`) return json({ module: { id: 's3' } }, 201);
    if (key === 'POST /admin/modules/s2/move') {
      sales.reverse();
      return json({ success: true });
    }
    return json({}, 404);
  });
  return calls;
}

const open = (page, track = 'sales') => page.goto(`/admin/products/${PID}?view=tracks&track=${track}`);

test.describe('F-17: Tracks pilot', () => {
  test('the track strip shows both tracks', async ({ page }) => {
    await boot(page);
    await open(page);
    const strip = page.getByRole('navigation', { name: 'Tracks of this product' });
    await expect(strip.getByText('Product knowledge')).toBeVisible();
    await expect(strip.getByText('Sales', { exact: true })).toBeVisible();
    await expect(strip.getByText('2 modules')).toBeVisible();
  });

  test('add a Sales module by hand sends one create call', async ({ page }) => {
    const calls = await boot(page);
    await open(page);
    await page.getByRole('button', { name: 'Add a module' }).click();
    await page.getByLabel('Module title').fill('Handling price objections');
    await page.getByLabel("I'll write it").check();
    await page.getByRole('button', { name: 'Add the module' }).click();
    await expect(page.getByText(/is added to the Sales track/)).toBeVisible();
    expect(calls).toEqual([{ key: `POST /admin/programs/${PROG}/modules`, body: { title: 'Handling price objections', kind: 'skills', how: 'hand', brief: '' } }]);
  });

  test('move a Sales module up sends one move call and the first row has no Up', async ({ page }) => {
    const calls = await boot(page);
    await open(page);
    await expect(page.getByRole('button', { name: 'Move module 1, Discovery, up' })).toBeDisabled();
    await page.getByRole('button', { name: 'Move module 2, Objections, up' }).click();
    await expect(page.locator('tbody tr').first()).toContainText('Objections');
    expect(calls).toEqual([{ key: 'POST /admin/modules/s2/move', body: { direction: 'up' } }]);
  });

  test('Product knowledge (F-19): Add is by hand only, and a live module cannot move', async ({ page }) => {
    await boot(page);
    await open(page, 'product');
    await expect(page.getByRole('heading', { name: 'Product knowledge track' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Move module 1, Basics, up' })).toBeDisabled();
    await page.getByRole('button', { name: 'Add a module' }).click();
    await expect(page.getByRole('heading', { name: 'Add a module to the Product knowledge track' })).toBeVisible();
    await expect(page.getByLabel(/The AI drafts it/)).toBeDisabled();
    await expect(page.getByLabel("I'll write it")).toBeChecked();
  });

  test('a Company Admin sees no Add or Move on Sales', async ({ page }) => {
    await boot(page, { role: 'company_admin' });
    await open(page);
    await expect(page.getByRole('heading', { name: 'Sales track' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add a module' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Move .* (up|down)/ })).toHaveCount(0);
  });

  // G-06 (28 Dec 2026): they were shown switched off, marked January
  test('"Add a track" and "From a template" are hidden until they work', async ({ page }) => {
    await boot(page);
    await open(page);
    await page.getByRole('button', { name: 'Add a module' }).click();
    await expect(page.getByLabel(/I'll write it/)).toBeVisible();
    await expect(page.getByLabel(/From a template/)).toHaveCount(0);
    await expect(page.getByText('Add a track')).toHaveCount(0);
  });
});
