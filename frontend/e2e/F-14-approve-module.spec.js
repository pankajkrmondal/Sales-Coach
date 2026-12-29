import { test, expect } from './fixtures.js';
import { courseModules, product, setup } from './adminStub.js';

/**
 * F-14: Approve a module in one click. The API is stubbed, so this spec writes no data and needs no
 * backend. The all-or-nothing rules (lesson named, 5 checked questions, flagged stay out) are covered by
 * backend/src/tests/unit/course.test.js `planModuleApproval`.
 */
const PID = '11111111-1111-4111-8111-111111111111';
const PROG = '55555555-5555-4555-8555-555555555555';
const M1 = '66666666-6666-4666-8666-666666666666';
const M2 = '77777777-7777-4777-8777-777777777777';

async function boot(page, { refuse = false } = {}) {
  const calls = [];
  await page.addInitScript(() => localStorage.setItem('sc_token', 'stub'));
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace(/^\/api/, '');
    const key = `${req.method()} ${path}`;
    const json = (body, status = 200) => route.fulfill({ status, json: body });
    if (req.method() !== 'GET') calls.push(key);
    if (key === 'GET /auth/me') return json({ user: { id: 'u1', name: 'Test', email: 't@e.com', role: 'super_admin', organization_id: 'o1', must_change_password: false, status: 'active' } });
    if (key === 'GET /admin/products') return json({ products: [product('review')] });
    if (key === `GET /admin/products/${PID}`) return json({ product: product('review') });
    if (key === `GET /admin/products/${PID}/setup`) return json(setup(product('review')));
    if (key === `GET /admin/products/${PID}/course`) {
      const modules = courseModules('outline_approved', 3).slice(0, 2).map((m, i) => ({ ...m, id: [M1, M2][i] }));
      return json({ program: { id: PROG, modules } });
    }
    if (key === `GET /admin/programs/${PROG}/objections`) return json({ objections: [], approved: true });
    if (key === `GET /admin/programs/${PROG}/buyers`) return json({ buyers: [], approved: true });
    if (key === `GET /admin/programs/${PROG}/academy`) return json({});
    if (key === `POST /admin/modules/${M1}/approve`) {
      return refuse ? json({ message: 'Lesson "Pricing" has not been written yet.' }, 409) : json({ success: true, lessons: 2, questionsApproved: 5 });
    }
    return json({}, 404);
  });
  return calls;
}

test.describe('F-14: Approve a module in one click', () => {
  test('approving makes one approve call, nothing else', async ({ page }) => {
    const calls = await boot(page);
    await page.goto(`/admin/products/${PID}?view=review`);
    await page.getByRole('button', { name: /Approve module 1/ }).click();
    // G-06 (3B): approving asks first
    await page.getByRole('dialog').getByRole('button', { name: 'Approve module', exact: true }).click();
    await expect(page.getByText(/Module approved/)).toBeVisible();
    expect(calls).toEqual([`POST /admin/modules/${M1}/approve`]);
  });

  test('a refused approval shows the lesson that blocks it and stays on the module', async ({ page }) => {
    await boot(page, { refuse: true });
    await page.goto(`/admin/products/${PID}?view=review`);
    await page.getByRole('button', { name: /Approve module 1/ }).click();
    // G-06 (3B): approving asks first
    await page.getByRole('dialog').getByRole('button', { name: 'Approve module', exact: true }).click();
    await expect(page.getByText('Lesson "Pricing" has not been written yet.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Approve module 1/ })).toBeVisible();
  });
});
