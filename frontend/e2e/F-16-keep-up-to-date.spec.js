import { test, expect } from './fixtures.js';
import { courseModules, product, setup } from './adminStub.js';

/**
 * F-16: Keep it up to date. The API is stubbed, so this spec writes no data and needs no backend. Server rules
 * (approval blockers, all-or-nothing approval, document url kept) are in backend/src/tests/unit/keepUpToDate.test.js
 * and the manual run-through in the feature doc.
 */
const PID = '11111111-1111-4111-8111-111111111111';
const OWNER = '22222222-2222-4222-8222-222222222222';
const U1 = '55555555-5555-4555-8555-555555555551';
const U2 = '55555555-5555-4555-8555-555555555552';
const R1 = '66666666-6666-4666-8666-666666666661';
const LESSON = '77777777-7777-4777-8777-777777777771';

const base = (id, summary) => ({
  id, state: 'proposed', status: 'pending', kind: 'website', change_type: 'changed_fact', summary, url: 'https://demo.com/pricing',
  diff: { added: ['Plan now costs 499'], removed: ['Plan costs 399'] }, chapter: null, error: null,
  lessons: [{ id: LESSON, title: 'Pricing basics', status: 'approved', module: { status: 'published' } }], questions: 3, revisions: [], created_at: '2026-12-15T10:00:00Z',
});

async function boot(page, { updates, role = 'super_admin', lastRun = { started_at: '2026-12-16T01:00:00Z', pages_changed: 1 } }) {
  const calls = [];
  await page.addInitScript(() => localStorage.setItem('sc_token', 'stub'));
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace(/^\/api/, '');
    const key = `${req.method()} ${path}`;
    const json = (body, status = 200) => route.fulfill({ status, json: body });
    if (req.method() !== 'GET') calls.push({ key, body: req.postDataJSON() });
    if (key === 'GET /auth/me') return json({ user: { id: 'u1', name: 'Test', email: 't@e.com', role, organization_id: OWNER, must_change_password: false, status: 'active' } });
    if (key === 'GET /admin/products') return json({ products: [product('live')] });
    if (key === `GET /admin/products/${PID}`) return json({ product: product('live') });
    if (key === `GET /admin/products/${PID}/setup`) return json(setup(product('live'), { counts: { modules: { published: 3 } } }));
    if (key === `GET /admin/products/${PID}/course`) return json({ program: { modules: courseModules('published', 3) } });
    if (key === `GET /admin/products/${PID}/updates`) {
      return json({ sources: { websitePages: 12, documents: [{ id: 'd1', title: 'Price list' }], lastRun }, updates });
    }
    // F-21 step 5: the Certificates card on this view
    if (key === `GET /admin/products/${PID}/certificates`) return json({ certificates: [] });
    // F-25: the AI buyers tab in the track strip
    if (key === `GET /admin/products/${PID}/personas`) return json({ options: {}, personas: [] });
    if (key === `GET /admin/products/${PID}/objections`) return json({ objections: [] });
    if (key === `POST /admin/content-updates/${U1}/revisions`) return json({ revisions: [{ id: R1 }], skipped: [] }, 202);
    if (key === `POST /admin/content-updates/${U1}/approve` || key === `POST /admin/content-updates/${U2}/approve`) return json({ approvedRevisions: 0, recheckFailed: [], recheck: { checked: 0, flagged: 0, waiting: 0, failed: false } });
    if (key === `POST /admin/content-updates/${U1}/reject`) return json({ rejectedRevisions: 0 });
    return json({}, 404);
  });
  return calls;
}

test.describe('F-16: Keep it up to date', () => {
  test('shows sources, a proposed update with its change, and an empty Decided list', async ({ page }) => {
    await boot(page, { updates: [base(U1, 'Pricing page changed')] });
    await page.goto(`/admin/products/${PID}?view=update`);
    await expect(page.getByTestId('sources')).toContainText('12 website pages checked every night');
    await expect(page.getByRole('heading', { name: 'Proposed updates: 1 waiting for you' })).toBeVisible();
    await expect(page.getByText('Plan now costs 499')).toBeVisible();
    await expect(page.getByText('Learners keep the current text until you approve.')).toBeVisible();
    await expect(page.getByTestId('decided')).toHaveCount(0); // F-20: Decided shows once something is decided
    await expect(page.getByTestId('last-check-failed')).toHaveCount(0);
  });

  test('F-19 step 4: a check that could not read the website says why', async ({ page }) => {
    const lastRun = { started_at: '2026-12-16T01:00:00Z', pages_changed: 0, status: 'failed', error: 'No readable pages found on https://new.com (ENOTFOUND).' };
    await boot(page, { updates: [], lastRun });
    await page.goto(`/admin/products/${PID}?view=update`);
    await expect(page.getByTestId('last-check-failed')).toContainText('could not read the website, so no page or lesson was changed. No readable pages found on https://new.com (ENOTFOUND).');
    await expect(page.getByTestId('sources')).not.toContainText('change found');
  });

  test('a preset and a note start the AI rewrite for the flagged lessons', async ({ page }) => {
    const calls = await boot(page, { updates: [base(U1, 'Pricing page changed')] });
    await page.goto(`/admin/products/${PID}?view=update`);
    await page.getByRole('button', { name: 'More for Pricing page changed' }).click(); // 6H: the AI rewrite is under More
    await page.getByRole('menuitem', { name: 'Rewrite with the AI' }).click();
    await page.getByRole('button', { name: 'Simpler words' }).click();
    await page.getByLabel('Anything else the AI should do (optional)').fill('Keep the table');
    await page.getByRole('button', { name: 'Draft new text for 1 lesson' }).click();
    await expect.poll(() => calls.find((c) => c.key === `POST /admin/content-updates/${U1}/revisions`)?.body).toEqual({ preset: 'simpler', note: 'Keep the table' });
  });

  test('a running rewrite blocks approval', async ({ page }) => {
    const rev = (ai_status) => ({ id: R1, lesson_id: LESSON, lesson_title: 'Pricing basics', status: 'draft', ai_status, error: null, warnings: [], content_md: 'New text '.repeat(10) });
    const running = { ...base(U1, 'Pricing page changed'), revisions: [rev('running')] };
    await boot(page, { updates: [running] });
    await page.goto(`/admin/products/${PID}?view=update`);
    await expect(page.getByText('Writing…')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Approve/ })).toBeDisabled();
  });

  test('approving sends the id of the finished revision', async ({ page }) => {
    const rev = { id: R1, lesson_id: LESSON, lesson_title: 'Pricing basics', status: 'draft', ai_status: 'none', error: null, warnings: ['Short lesson (12 words).'], content_md: 'New text '.repeat(10) };
    const calls = await boot(page, { updates: [{ ...base(U1, 'Pricing page changed'), revisions: [rev] }] });
    await page.goto(`/admin/products/${PID}?view=update`);
    await expect(page.getByText('Short lesson (12 words).')).toBeVisible();
    await page.getByRole('button', { name: 'Approve with 1 new lesson text' }).click();
    await expect.poll(() => calls.find((c) => c.key === `POST /admin/content-updates/${U1}/approve`)?.body).toEqual({ revisionIds: [R1] });
  });

  test('Approve all approves each of two proposed updates', async ({ page }) => {
    const calls = await boot(page, { updates: [base(U1, 'Pricing page changed'), base(U2, 'Features page changed')] });
    await page.goto(`/admin/products/${PID}?view=update`);
    await page.getByRole('button', { name: 'Approve all 2' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Approve all 2' }).click(); // F-20: asks first, as in the prototype
    await expect.poll(() => calls.filter((c) => c.key.endsWith('/approve')).length).toBe(2);
  });

  test('decided updates are listed with their outcome', async ({ page }) => {
    await boot(page, { updates: [{ ...base(U1, 'Old change'), state: 'decided', status: 'approved', reviewed_at: '2026-12-14T10:00:00Z' }] });
    await page.goto(`/admin/products/${PID}?view=update`);
    await expect(page.getByRole('heading', { name: 'Proposed updates', exact: true })).toBeVisible();
    await expect(page.getByText('Up to date. Nothing is waiting for you.')).toBeVisible();
    await expect(page.getByTestId('decided')).toContainText('Approved');
  });
});
