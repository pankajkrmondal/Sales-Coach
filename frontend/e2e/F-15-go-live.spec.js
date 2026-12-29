import { test, expect } from './fixtures.js';
import { courseModules, product, setup } from './adminStub.js';

/**
 * F-15: Go live and certification rules. The API is stubbed, so this spec writes no data and needs no
 * backend. The server rules (403 for a Company Admin, idempotent go live, rollback) are covered by
 * backend/src/tests/unit/goLive.test.js and the manual run-through in the feature doc.
 */
const PID = '11111111-1111-4111-8111-111111111111';
const OWNER = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';
const TEAM = '44444444-4444-4444-8444-444444444444';

const RULES = { pass_mark: 80, overall_pass_mark: 80, strict_order: true, certificate_title: 'Certified Demo Sales Professional', min_practice_calls: null, cert_required_personas: 1 };

async function boot(page, { role = 'super_admin', live = false, published = true } = {}) {
  const calls = [];
  await page.addInitScript(() => localStorage.setItem('sc_token', 'stub'));
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace(/^\/api/, '');
    const key = `${req.method()} ${path}`;
    const json = (body, status = 200) => route.fulfill({ status, json: body });
    if (req.method() !== 'GET') calls.push({ key, body: req.postDataJSON() });
    if (key === 'GET /auth/me') return json({ user: { id: 'u1', name: 'Test', email: 't@e.com', role, organization_id: OWNER, must_change_password: false, status: 'active' } });
    if (key === 'GET /admin/products') return json({ products: [product(live ? 'live' : published ? 'ready' : 'review')] });
    if (key === `GET /admin/products/${PID}`) return json({ product: product(live ? 'live' : published ? 'ready' : 'review') });
    if (key === `GET /admin/products/${PID}/setup`) {
      return json(setup(product('ready'), { companies: [{ id: OWNER, name: 'Owner Co', owner: true }], counts: { modules: published ? { published: 3 } : { outline_approved: 2, published: 1 } } }));
    }
    if (key === `GET /admin/products/${PID}/course`) return json({ program: { modules: courseModules('published', 3) } });
    if (key === `GET /admin/products/${PID}/program-settings`) return json({ live, settings: RULES });
    if (key === `PATCH /admin/products/${PID}/program-settings`) return json({ settings: RULES });
    if (key === `POST /admin/products/${PID}/go-live`) return json({ enrolled: 2, invited: 1, invitationsFailed: 0 });
    // G-06 (28 Dec 2026): enough buyers, so no warning
    if (key === `GET /admin/products/${PID}/personas`) return json({ personas: [{ id: 'b1', status: 'approved', is_certification: false }, { id: 'b2', status: 'approved', is_certification: true }] });
    if (key === 'GET /admin/companies') return json({ companies: [{ id: OWNER, name: 'Owner Co', status: 'active' }, { id: OTHER, name: 'Client Co', status: 'active' }] });
    if (key === 'GET /admin/teams') return json({ teams: [{ id: TEAM, name: 'Sales North', organization_id: OWNER, members: [{ id: 'm1' }] }] });
    return json({}, 404);
  });
  return calls;
}

test.describe('F-15: Go live and certification rules', () => {
  test('before every module is approved, Go live shows the band and a link to Review', async ({ page }) => {
    await boot(page, { published: false });
    await page.goto(`/admin/products/${PID}?view=golive`);
    await expect(page.getByText('Going live opens when every module is approved.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Go to the review' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Go live and send invitations' })).toHaveCount(0);
  });

  test('bad rules show inline errors and nothing is sent', async ({ page }) => {
    const calls = await boot(page);
    await page.goto(`/admin/products/${PID}?view=golive`);
    await page.getByRole('button', { name: 'Change the rules' }).click(); // 6H: the form opens on demand
    await page.getByLabel('Readiness needed').fill('20');
    await page.getByLabel('Minimum practice calls').fill('99');
    await page.getByLabel('Certification calls to pass').fill('9');
    await page.getByLabel('Certificate title').fill('  ');
    await page.getByRole('button', { name: 'Go live and send invitations' }).click();
    await expect(page.getByText('Enter a whole number from 50 to 100.')).toBeVisible();
    await expect(page.getByText('Leave it blank, or enter a whole number from 1 to 50.')).toBeVisible();
    await expect(page.getByText('Enter a whole number from 1 to 5.')).toBeVisible();
    await expect(page.getByText('Enter the certificate title.')).toBeVisible();
    expect(calls).toEqual([]);
  });

  test('the quiz pass mark can be changed, and the preview follows the form', async ({ page }) => {
    await boot(page);
    await page.goto(`/admin/products/${PID}?view=golive`);
    await page.getByRole('button', { name: 'Change the rules' }).click();
    await page.getByLabel('Quiz pass mark').selectOption('100');
    await expect(page.getByText('Pass every module quiz at 100% or more.')).toBeVisible();
    await page.getByLabel('Readiness needed').fill('90');
    await expect(page.getByText('Reach 90% readiness in practice calls')).toBeVisible();
  });

  test('go live: confirm, request body, then the "is live" card', async ({ page }) => {
    const calls = await boot(page);
    await page.goto(`/admin/products/${PID}?view=golive`);
    await page.getByRole('button', { name: 'Add a company' }).click();
    await page.getByLabel('Company to add').selectOption(OTHER);
    await page.getByLabel('Invite now').selectOption(TEAM);
    await page.getByRole('button', { name: 'Go live and send invitations' }).click();
    await page.getByRole('button', { name: 'Go live', exact: true }).click();
    await expect(page.getByTestId('live-card')).toContainText('1 invitation is on the way');
    // F-22: the preview opens this product's course, not the course viewed last
    await expect(page.getByRole('link', { name: 'Preview as a learner' })).toHaveAttribute('href', '/learn/programs/55555555-5555-4555-8555-555555555555');
    const post = calls.find((c) => c.key === `POST /admin/products/${PID}/go-live`);
    expect(post.body.organizationIds).toEqual([OTHER]);
    expect(post.body.inviteTeamIds).toEqual([TEAM]);
    expect(post.body.settings.overall_pass_mark).toBe(80);
    expect(post.body.settings.pass_mark).toBe(80);
  });

  test('live product: Save rules works and there is no go-live button', async ({ page }) => {
    const calls = await boot(page, { live: true });
    await page.goto(`/admin/products/${PID}?view=golive`);
    await expect(page.getByRole('button', { name: 'Go live and send invitations' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Change the rules' }).click();
    await page.getByLabel('Certificate title').fill('Certified Demo Pro');
    await page.getByRole('button', { name: 'Save rules' }).click();
    // G-06 (28 Dec 2026): learners are on it, so the page asks first
    const ask = page.getByRole('dialog', { name: 'Change the certification rules of' });
    await expect(ask).toContainText('Certificates already given stay valid.');
    expect(calls.some((c) => c.key === `PATCH /admin/products/${PID}/program-settings`)).toBe(false);
    await ask.getByRole('button', { name: 'Change the rules' }).click();
    await expect.poll(() => calls.some((c) => c.key === `PATCH /admin/products/${PID}/program-settings`)).toBe(true);
    await expect(ask).toHaveCount(0);
    await expect(page.getByText('Change in Companies')).toBeVisible();
  });

  test('Company Admin sees the rules read-only in Settings', async ({ page }) => {
    await boot(page, { role: 'company_admin', live: true });
    await page.goto('/admin/settings');
    await expect(page.getByText('Certification rules: Demo')).toBeVisible();
    await expect(page.getByText('Pass every module quiz at 80% or more.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save rules' })).toHaveCount(0);
  });
});
