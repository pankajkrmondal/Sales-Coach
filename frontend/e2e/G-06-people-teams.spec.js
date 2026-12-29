import { test, expect } from './fixtures.js';
import { ORG, PID, stubAdmin } from './adminStub.js';

/**
 * G-06, package 2B (28 Dec 2026): People, invites and teams (items 15, 16, 17, 18).
 * The API is stubbed. SHOTS=<folder> also saves pictures.
 */
const BETA = { id: '33333333-3333-4333-8333-333333333333', name: 'Beta Co' };
const PID2 = '44444444-4444-4444-8444-444444444444';
const LOST = '55555555-5555-4555-8555-555555555555';
const C2 = '66666666-6666-4666-8666-666666666662';

const person = (id, name, extra = {}) => ({
  id, name, email: `${id}@x.com`, role: 'learner', status: 'active', last_login_at: '2026-12-18T10:00:00Z', organization_id: BETA.id,
  programs: [], products: [], teams: [], canManage: true, isSelf: false, ...extra,
});
const PEOPLE = [
  person('u1', 'Test Admin', { role: 'super_admin', canManage: false, isSelf: true, organization_id: ORG.id }),
  person('u2', 'Asha Rao'),
  person('u3', 'Ines Lopez', { last_login_at: null }),
  person('u4', 'Omar Off', { status: 'disabled', last_login_at: null }),
  person('u5', 'Wen Wait', { status: 'pending', last_login_at: null }),
  person('u6', 'Mia Manager', { role: 'sales_manager' }),
  person('u7', 'Otto Other', { role: 'super_admin', canManage: false }),
  person('u8', 'Nora Never', { canManage: false, last_login_at: null }),
];
const brief = ({ id, name, email, role, status }) => ({ id, name, email, role, status });
const TEAM = {
  id: 't1', name: 'North', organization_id: BETA.id, product_id: PID2, course_name: 'Payroll',
  managers: [brief(PEOPLE[5])], members: [brief(PEOPLE[1]), brief(PEOPLE[2])],
};
const role = (value) => ({ value, label: value });
const options = (org) => ({
  organization: org,
  roles: [...(org.id === ORG.id ? [role('super_admin')] : []), role('company_admin'), role('product_manager'), role('sales_manager'), role('learner')],
  programs: org.id === ORG.id ? [] : [
    { id: C2, name: 'Payroll sales training', product_id: PID2, product_name: 'Payroll', live: true },
    { id: 'c3', name: 'Demo sales training', product_id: PID, product_name: 'Demo', live: false },
  ],
  products: org.id === ORG.id ? [{ id: PID, name: 'Demo' }] : [], // Beta Co owns nothing: its courses were given
  teams: [], companies: [],
});

/** `asked`: the query strings of GET /admin/users. `answer(query)` may replace the list. */
async function boot(page, { path = '/admin/people', teams = [TEAM], routes = {}, answer } = {}) {
  const state = { teams: [...teams] };
  const asked = [];
  const stub = await stubAdmin(page, {
    routes: {
      'GET /admin/companies': { companies: [{ ...ORG, status: 'active' }, { ...BETA, status: 'active' }] },
      'GET /admin/teams': () => ({ teams: state.teams }),
      'GET /admin/overview': { stageByUser: { u2: 'practise', u3: 'not_started' } },
      'DELETE /admin/teams/t1': () => { state.teams = []; return { success: true }; },
      'PATCH /admin/teams/t1': (body) => { state.teams = [{ ...TEAM, name: body.name }]; return { team: state.teams[0] }; },
      'POST /admin/teams': (body) => { state.teams.push({ ...TEAM, id: 't2', name: body.name }); return { team: TEAM }; },
      'POST /admin/users': { user: PEOPLE[1], temporaryPassword: 'Temp-Pass-123', inviteSent: true },
      ...routes,
    },
  });
  await page.route('**/api/admin/users?**', async (route) => {
    const query = Object.fromEntries(new URL(route.request().url()).searchParams);
    asked.push(query);
    const special = await answer?.(query);
    return route.fulfill(special || { json: { users: PEOPLE } });
  });
  await page.route('**/api/admin/access-options**', (route) => {
    const id = new URL(route.request().url()).searchParams.get('orgId');
    return route.fulfill({ json: options(id === BETA.id ? BETA : ORG) });
  });
  await page.goto(path);
  return { ...stub, asked };
}
const row = (page, name) => page.getByRole('row', { name });
const dialog = (page, name) => page.getByRole('dialog', { name });
const shot = async (page, name) => {
  if (!process.env.SHOTS) return;
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
};
const more = async (page, name, item) => {
  await page.getByRole('button', { name: `More for ${name}` }).click();
  await page.getByRole('menuitem', { name: item }).click();
};
/** The words on the buttons of a row. */
const buttons = (page, name) => row(page, name).getByRole('button').allInnerTexts();

test.describe('G-06: People', () => {
  test('status, stage and only the buttons that work', async ({ page, consoleErrors }) => {
    await boot(page);
    await expect(row(page, 'Asha Rao')).toContainText('Practise');
    await expect(row(page, 'Ines Lopez')).toContainText('Not started');
    await expect(row(page, 'Omar Off')).toContainText('–');
    for (const [name, status, actions] of [
      ['Test Admin', 'Active', ['Edit']],
      ['Asha Rao', 'Active', ['Edit', 'More']],
      ['Ines Lopez', 'Invited', ['Edit', 'More']],
      ['Omar Off', 'Turned off', ['Edit', 'Turn on']],
      ['Wen Wait', 'Waiting for approval', ['Approve', 'Edit', 'More']],
      ['Otto Other', 'Active', []],
      ['Nora Never', 'Invited', []],
    ]) {
      await expect(row(page, name)).toContainText(status);
      expect(await buttons(page, name), name).toEqual(actions);
    }
    // 6H: what is rare is under More
    for (const [name, items] of [['Asha Rao', ['Reset password', 'Turn off']], ['Ines Lopez', ['Send the invitation again', 'Turn off']], ['Wen Wait', ['Turn off']]]) {
      await page.getByRole('button', { name: `More for ${name}` }).click();
      await expect(page.getByRole('menuitem')).toHaveText(items);
      if (name === 'Asha Rao') await shot(page, 'people');
      await page.keyboard.press('Escape');
      await expect(page.getByRole('menuitem')).toHaveCount(0);
    }
    expect(consoleErrors).toEqual([]);
  });

  test('typing sends one request, and "Active" asks for people who signed in', async ({ page }) => {
    const { asked } = await boot(page);
    await expect(row(page, 'Asha Rao')).toBeVisible();
    asked.length = 0;
    await page.getByLabel('Search').pressSequentially('Asha', { delay: 40 });
    await expect.poll(() => asked.length).toBe(1);
    await page.waitForTimeout(500);
    expect(asked).toEqual([{ orgId: 'all', q: 'Asha' }]);
    await page.getByLabel('Status').selectOption({ label: 'Active' });
    await expect.poll(() => asked.at(-1)).toEqual({ orgId: 'all', q: 'Asha', status: 'signed_in' });
  });

  test('a late answer to an older search is not shown', async ({ page }) => {
    let release;
    const slow = new Promise((resolve) => { release = resolve; });
    const { asked } = await boot(page, {
      answer: async ({ q }) => {
        if (q === 'Omar') { await slow; return { json: { users: [PEOPLE[3]] } }; }
        return q === 'Asha' ? { json: { users: [PEOPLE[1]] } } : null;
      },
    });
    const search = page.getByLabel('Search');
    await search.fill('Omar');
    await expect.poll(() => asked.some((x) => x.q === 'Omar')).toBe(true);
    await search.fill('Asha');
    await expect(row(page, 'Omar Off')).toHaveCount(0);
    await expect(row(page, 'Asha Rao')).toBeVisible();
    release();
    await page.waitForTimeout(400);
    await expect(row(page, 'Omar Off')).toHaveCount(0);
    await expect(row(page, 'Asha Rao')).toBeVisible();
  });

  test('a list that cannot be loaded says why, with Try again', async ({ page }) => {
    let broken = true;
    await boot(page, { answer: () => (broken ? { status: 500, json: { success: false, message: 'The server is busy.' } } : null) });
    await expect(page.getByRole('alert')).toContainText('The server is busy.');
    broken = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(row(page, 'Asha Rao')).toBeVisible();
  });

  test("turning off asks first and shows the server's reason; turning on does not ask", async ({ page }) => {
    const reason = 'This is the last active Super Admin; it cannot be removed.';
    const { calls } = await boot(page, { routes: { 'PATCH /admin/users/u2': { status: 403, json: { success: false, message: reason } }, 'PATCH /admin/users/u4': { user: PEOPLE[3] } } });
    await more(page, 'Asha Rao', 'Turn off');
    const d = dialog(page, 'Turn off Asha Rao?');
    await expect(d).toContainText('Their progress is kept.');
    expect(calls).toEqual([]);
    await d.getByRole('button', { name: 'Turn off' }).click();
    await expect(d.getByRole('alert')).toContainText(reason);
    await d.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Turn on Omar Off' }).click();
    await expect(page.getByText('Omar Off can sign in again.')).toBeVisible();
    expect(calls.map((c) => c.body)).toEqual([{ status: 'disabled' }, { status: 'active' }]);
  });

  test('reset a password and send an invitation again: the one-time password is shown', async ({ page, consoleErrors }) => {
    await boot(page, {
      routes: {
        'POST /admin/users/u2/reset-password': { temporaryPassword: 'Reset-Pass-1' },
        'POST /admin/users/u3/resend-invite': { temporaryPassword: 'Again-Pass-2', inviteSent: false },
      },
    });
    await more(page, 'Asha Rao', 'Reset password');
    await dialog(page, 'Reset the password of Asha Rao?').getByRole('button', { name: 'Reset password' }).click();
    await expect(dialog(page, 'New one-time password')).toContainText('Reset-Pass-1');
    await page.getByRole('button', { name: 'Done' }).click();
    await more(page, 'Ines Lopez', 'Send the invitation again');
    await dialog(page, 'Send the invitation to Ines Lopez again?').getByRole('button', { name: 'Send again' }).click();
    await expect(dialog(page, 'One-time password')).toContainText('The email could not be sent.');
    await expect(dialog(page, 'One-time password')).toContainText('Again-Pass-2');
    expect(consoleErrors).toEqual([]);
  });
});

test.describe('G-06: Invite', () => {
  test('the roles come from the server, and a Product Manager gets products', async ({ page, consoleErrors }) => {
    const { calls } = await boot(page);
    await page.getByRole('button', { name: 'Invite people' }).click();
    const d = dialog(page, 'Invite people');
    const roles = d.getByLabel('Role').locator('option');
    await expect(roles).toHaveText(['Super Admin', 'Company Admin', 'Product Manager (Beta)', 'Sales Manager (Beta)', 'User']);
    await expect(d.getByLabel('Role')).toHaveValue('learner');
    // A Super Admin exists only in your own company: the choice falls back to User
    await d.getByLabel('Role').selectOption('super_admin');
    await d.getByLabel('Company').selectOption(BETA.id);
    await expect(roles).toHaveCount(4);
    await expect(d.getByLabel('Role')).toHaveValue('learner');

    await d.getByLabel('Company').selectOption(ORG.id);
    await d.getByLabel('Role').selectOption('product_manager');
    await d.getByLabel('Name').fill('Pat');
    await d.getByLabel('Work email').fill('pat@x.com');
    await d.getByRole('button', { name: 'Send invitation' }).click();
    await expect(d.getByText('Choose at least one product.')).toBeVisible();
    expect(calls).toEqual([]);
    await d.getByRole('checkbox', { name: 'Demo' }).check();
    await d.getByRole('button', { name: 'Send invitation' }).click();
    await expect(dialog(page, 'Invitation sent')).toContainText('Temp-Pass-123');
    expect(calls[0].body).toMatchObject({ role: 'product_manager', organizationId: ORG.id, productIds: [PID] });
    expect(consoleErrors).toEqual([]);
  });
});

test.describe('G-06: Teams', () => {
  const path = '/admin/people?tab=teams';

  test('the list counts the members', async ({ page, consoleErrors }) => {
    await boot(page, { path });
    await expect(row(page, 'North').getByRole('cell')).toHaveText(['Beta Co', 'Payroll', /Mia Manager/, '2', /Edit.*Delete/s]);
    await shot(page, 'teams');
    expect(consoleErrors).toEqual([]);
  });

  test('make a team on a course the company was given, with a manager', async ({ page, consoleErrors }) => {
    const { calls } = await boot(page, { path });
    await page.getByRole('button', { name: 'Make a team' }).click();
    const d = dialog(page, 'Make a team');
    await d.getByLabel('Company').selectOption(BETA.id);
    await expect(d.getByLabel('Course').locator('option')).toHaveText(['Choose a course', 'Payroll', 'Demo (not live yet)']);
    await d.getByLabel('Team name').fill('South');
    await d.getByLabel('Course').selectOption({ label: 'Payroll' });
    const managers = d.getByRole('group', { name: 'Managers' });
    const members = d.getByRole('group', { name: 'Members' });
    await expect(managers.getByRole('checkbox')).toHaveCount(1); // only Sales Managers
    // Mia is first ticked as a member; as the manager she leaves the members
    await members.getByRole('checkbox', { name: 'Mia Manager' }).check();
    await members.getByRole('checkbox', { name: 'Asha Rao' }).check();
    await managers.getByRole('checkbox', { name: 'Mia Manager' }).check();
    await expect(members.getByRole('checkbox', { name: 'Mia Manager' })).toHaveCount(0);
    await shot(page, 'team-dialog');
    await d.getByRole('button', { name: 'Make team' }).click();
    await expect(row(page, 'South')).toBeVisible();
    await expect(d).toHaveCount(0);
    expect(calls).toEqual([{ key: 'POST /admin/teams', body: { name: 'South', organizationId: BETA.id, productId: PID2, managerIds: ['u6'], memberIds: ['u2'] } }]);
    expect(consoleErrors).toEqual([]);
  });

  test('edit a team: everything is filled in, the company is fixed, a lost course can stay', async ({ page }) => {
    const { calls } = await boot(page, { path, teams: [{ ...TEAM, product_id: LOST, course_name: 'Old course' }] });
    await page.getByRole('button', { name: 'Edit North' }).click();
    const d = dialog(page, 'Edit North');
    await expect(d.getByLabel('Company')).toHaveCount(0);
    await expect(d.getByLabel('Course')).toHaveValue(LOST);
    await expect(d.getByText('Old course (no longer open to this company)')).toHaveCount(1);
    await d.getByLabel('Team name').fill('North two');
    await d.getByRole('checkbox', { name: 'Ines Lopez' }).uncheck();
    await d.getByRole('button', { name: 'Save' }).click();
    await expect(row(page, 'North two')).toBeVisible();
    expect(calls).toEqual([{ key: 'PATCH /admin/teams/t1', body: { name: 'North two', productId: LOST, managerIds: ['u6'], memberIds: ['u2'] } }]);
  });

  test('delete asks, and says who is affected and what stays', async ({ page }) => {
    const { calls } = await boot(page, { path });
    await page.getByRole('button', { name: 'Delete North' }).click();
    const d = dialog(page, 'Delete the team North?');
    await expect(d).toContainText('2 members and 1 manager');
    await expect(d).toContainText('The people stay, with their courses and progress.');
    expect(calls).toEqual([]);
    await d.getByRole('button', { name: 'Delete team' }).click();
    await expect(page.getByText('No teams yet')).toBeVisible();
    expect(calls.map((c) => c.key)).toEqual(['DELETE /admin/teams/t1']);
  });

  test('on a phone the page and the dialog fit', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await boot(page, { path });
    await page.getByRole('button', { name: 'Edit North' }).click();
    await expect(dialog(page, 'Edit North').getByRole('checkbox', { name: 'Asha Rao' })).toBeChecked();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await shot(page, 'team-phone');
  });
});
