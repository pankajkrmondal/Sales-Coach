import { test, expect } from './fixtures.js';
import { ORG, stubAdmin } from './adminStub.js';

/**
 * G-01: people in Internal get their course. Invite with Courses (your own company first),
 * Edit a person (name, role, courses, teams). The API is stubbed (adminStub.js), so this spec
 * writes no data and needs no backend.
 */
const ORG_B = { id: '33333333-3333-4333-8333-333333333333', name: 'Beta Co' };
const C1 = '66666666-6666-4666-8666-666666666661';
const C2 = '66666666-6666-4666-8666-666666666662';
const C3 = '66666666-6666-4666-8666-666666666663';
const T1 = '77777777-7777-4777-8777-777777777771';

const ROLES = [
  { value: 'learner', label: 'Learner' },
  { value: 'sales_manager', label: 'Sales Manager' },
  { value: 'company_admin', label: 'Company Admin' },
];

/** GET /admin/access-options per company: AAPNA has one live course, Beta Co one live and one not. */
const OPTIONS = {
  [ORG.id]: { organization: ORG, roles: ROLES, programs: [{ id: C1, name: 'MeraWork sales training', live: true }], products: [], teams: [{ id: T1, name: 'North' }] },
  [ORG_B.id]: {
    organization: ORG_B,
    roles: ROLES,
    programs: [
      { id: C2, name: 'Beta sales training', live: true },
      { id: C3, name: 'Gamma sales training', live: false },
    ],
    products: [],
    teams: [],
  },
};

const person = (id, name, extra = {}) => ({
  id,
  name,
  email: `${id}@x.com`,
  role: 'learner',
  status: 'active',
  last_login_at: '2026-12-18T10:00:00Z',
  organization_id: ORG.id,
  programs: [],
  products: [],
  teams: [],
  canManage: true,
  isSelf: false,
  ...extra,
});

/**
 * Stubs the People page. `users` is the list GET /admin/users answers (it can change between calls).
 * Returns the writes and the access-options companies asked for.
 */
async function boot(page, { role = 'super_admin', users, patch } = {}) {
  const seen = { options: [] };
  const list = { users: users || [person('u1', 'Test Admin', { role, isSelf: true, canManage: false }), person('u2', 'Asha Rao')] };
  const stub = await stubAdmin(page, {
    role,
    routes: {
      'GET /admin/companies': { companies: [{ ...ORG, status: 'active' }, { ...ORG_B, status: 'active' }] },
      'GET /admin/users': () => ({ organization: ORG, users: list.users }),
      'GET /admin/teams': { teams: [] },
      'GET /admin/overview': { stageByUser: {} },
      'POST /admin/users': () => ({ user: person('u9', 'New Person'), temporaryPassword: 'Temp-Pass-123', inviteSent: false }),
      'PATCH /admin/users/u2': (body) => (patch ? patch(body, list) : { user: person('u2', body.name) }),
      'PATCH /admin/users/u1': (body) => ({ user: person('u1', body.name, { isSelf: true }) }),
    },
  });
  // Registered after stubAdmin, so it answers first; it needs the query string, which stubAdmin drops
  await page.route('**/api/admin/access-options**', async (route) => {
    const orgId = new URL(route.request().url()).searchParams.get('orgId') || ORG.id;
    seen.options.push(orgId);
    return route.fulfill({ status: 200, json: { success: true, ...OPTIONS[orgId], companies: [] } });
  });
  return { ...stub, seen, list };
}

const dialog = (page, name) => page.getByRole('dialog', { name });

test.describe('G-01: people get their course', () => {
  test('Invite: your own company first, its one course ticked, programIds sent, the password stays on screen', async ({ page, consoleErrors }) => {
    const { calls } = await boot(page);
    await page.goto('/admin/people');
    await page.getByRole('button', { name: 'Invite people' }).click();

    const d = dialog(page, 'Invite people');
    await expect(d.getByLabel('Company')).toHaveValue(ORG.id);
    const course = d.getByRole('checkbox', { name: 'MeraWork sales training' });
    await expect(course).toBeChecked();
    await expect(d.getByText('They can start once the course is live.')).toBeVisible();

    await d.getByLabel('Name').fill('New Person');
    await d.getByLabel('Work email').fill('new@aapna.com');
    await d.getByRole('button', { name: 'Send invitation' }).click();

    const post = calls.find((c) => c.key === 'POST /admin/users');
    expect(post.body).toMatchObject({ name: 'New Person', email: 'new@aapna.com', organizationId: ORG.id, role: 'learner', programIds: [C1], sendInvite: true });

    // The one-time password stays until Done (the old 2-second reload closed it)
    const panel = dialog(page, 'One-time password');
    await expect(panel.getByText('Temp-Pass-123')).toBeVisible();
    await page.waitForTimeout(2500);
    await expect(panel.getByText('Temp-Pass-123')).toBeVisible();
    await panel.getByRole('button', { name: 'Done' }).click();
    await expect(panel).toBeHidden();
    expect(consoleErrors).toEqual([]);
  });

  test('Invite: another company loads its courses, clears the ticks and labels a course that is not live', async ({ page, consoleErrors }) => {
    const { calls, seen } = await boot(page);
    await page.goto('/admin/people');
    await page.getByRole('button', { name: 'Invite people' }).click();
    const d = dialog(page, 'Invite people');
    await expect(d.getByRole('checkbox', { name: 'MeraWork sales training' })).toBeChecked();

    await d.getByLabel('Company').selectOption(ORG_B.id);
    await expect(d.getByRole('checkbox', { name: /Beta sales training/ })).not.toBeChecked();
    await expect(d.getByRole('checkbox', { name: /Gamma sales training/ })).toBeVisible();
    await expect(d.getByText('· not live yet')).toBeVisible();
    expect(seen.options).toContain(ORG_B.id);

    await d.getByRole('checkbox', { name: /Gamma sales training/ }).check();
    await d.getByLabel('Name').fill('Beta Person');
    await d.getByLabel('Work email').fill('b@beta.com');
    await d.getByRole('button', { name: 'Send invitation' }).click();
    await expect(dialog(page, 'One-time password')).toBeVisible();
    expect(calls.find((c) => c.key === 'POST /admin/users').body).toMatchObject({ organizationId: ORG_B.id, programIds: [C3] });
    expect(consoleErrors).toEqual([]);
  });

  test('Edit: courses and teams change, the PATCH body, the row updates', async ({ page, consoleErrors }) => {
    const { calls } = await boot(page, {
      patch: (body, list) => {
        list.users = list.users.map((u) => (u.id === 'u2' ? { ...u, name: body.name, programs: [{ id: C1, name: 'MeraWork sales training' }] } : u));
        return { user: list.users[1] };
      },
    });
    await page.goto('/admin/people');
    const row = page.getByRole('row', { name: /Asha Rao/ });
    await expect(row).toContainText('None');
    await row.getByRole('button', { name: 'Edit Asha Rao' }).click();

    const d = dialog(page, 'Edit Asha Rao');
    await expect(d.getByLabel('Email')).toHaveValue('u2@x.com');
    await d.getByLabel('Name').fill('Asha R. Rao');
    await d.getByRole('checkbox', { name: 'MeraWork sales training' }).check();
    await d.getByRole('checkbox', { name: 'North' }).check();
    await d.getByRole('button', { name: 'Save' }).click();

    expect(calls.find((c) => c.key === 'PATCH /admin/users/u2').body).toEqual({ name: 'Asha R. Rao', programIds: [C1], teamIds: [T1] });
    await expect(d).toBeHidden();
    await expect(page.getByRole('row', { name: /Asha R\. Rao/ })).toContainText('MeraWork sales training');
    expect(consoleErrors).toEqual([]);
  });

  test('Edit: a course the company lost is named as such, stays on save and can be taken away', async ({ page, consoleErrors }) => {
    const lost = { id: C3, name: 'Gamma sales training' };
    const users = [person('u1', 'Test Admin', { role: 'super_admin', isSelf: true, canManage: false }), person('u2', 'Asha Rao', { programs: [lost] })];
    const { calls } = await boot(page, { users, patch: () => ({ user: users[1] }) });
    await page.goto('/admin/people');
    const open = () => page.getByRole('button', { name: 'Edit Asha Rao' }).click();
    const d = dialog(page, 'Edit Asha Rao');
    const course = d.getByRole('checkbox', { name: 'Gamma sales training · no longer open to this company' });
    const bodies = () => calls.filter((c) => c.key === 'PATCH /admin/users/u2').map((c) => c.body);

    await open();
    await expect(course).toBeChecked();
    await d.getByLabel('Name').fill('Asha R. Rao');
    await d.getByRole('button', { name: 'Save' }).click();
    await expect(d).toBeHidden();
    await open();
    await course.uncheck();
    await d.getByRole('button', { name: 'Save' }).click();
    await expect(d).toBeHidden();
    expect(bodies()).toEqual([{ name: 'Asha R. Rao', programIds: [C3], teamIds: [] }, { name: 'Asha Rao', programIds: [], teamIds: [] }]);
    expect(consoleErrors).toEqual([]);
  });

  test('Edit: a refusal from the server shows in the dialog and keeps it open', async ({ page }) => {
    await boot(page, { patch: () => ({ status: 403, json: { success: false, message: 'You cannot give this role.' } }) });
    await page.goto('/admin/people');
    await page.getByRole('button', { name: 'Edit Asha Rao' }).click();
    const d = dialog(page, 'Edit Asha Rao');
    await d.getByLabel('Role').selectOption('company_admin');
    await d.getByRole('button', { name: 'Save' }).click();
    await expect(d.getByRole('alert')).toContainText('You cannot give this role. Nothing was changed.');
    await expect(d).toBeVisible();
  });

  test('Edit your own row: only the name', async ({ page, consoleErrors }) => {
    const { calls } = await boot(page);
    await page.goto('/admin/people');
    await page.getByRole('button', { name: 'Edit Test Admin' }).click();
    const d = dialog(page, 'Edit Test Admin');
    await expect(d.getByText('Ask another admin to change your role or access.')).toBeVisible();
    await expect(d.getByLabel('Role')).toHaveCount(0);
    await expect(d.getByRole('checkbox')).toHaveCount(0);
    await d.getByLabel('Name').fill('Test Admin Two');
    await d.getByRole('button', { name: 'Save' }).click();
    await expect(d).toHaveCount(0); // saved: only now is the call sure to be there
    expect(calls.find((c) => c.key === 'PATCH /admin/users/u1').body).toEqual({ name: 'Test Admin Two' });
    expect(consoleErrors).toEqual([]);
  });

  test('Company Admin: no company field, own courses, Edit on a learner', async ({ page, consoleErrors }) => {
    const { calls } = await boot(page, { role: 'company_admin' });
    await page.goto('/admin/people');
    await page.getByRole('button', { name: 'Invite people' }).click();
    const d = dialog(page, 'Invite people');
    await expect(d.getByLabel('Company')).toHaveCount(0);
    await expect(d.getByRole('checkbox', { name: 'MeraWork sales training' })).toBeChecked();
    await d.getByLabel('Name').fill('Own Person');
    await d.getByLabel('Work email').fill('own@aapna.com');
    await d.getByRole('button', { name: 'Send invitation' }).click();
    await expect(dialog(page, 'One-time password')).toBeVisible();
    expect(calls.find((c) => c.key === 'POST /admin/users').body).toMatchObject({ organizationId: ORG.id, programIds: [C1] });
    await dialog(page, 'One-time password').getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('button', { name: 'Edit Asha Rao' })).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });
});
