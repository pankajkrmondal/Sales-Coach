import { test, expect } from './fixtures.js';
import { ORG, PID, product, stubAdmin } from './adminStub.js';

/**
 * G-06, package 2A (28 Dec 2026): the Companies page (items 12, 13, 14) and the shared dialog (D8, D9, D10).
 * The API is stubbed. SHOTS=<folder> also saves pictures.
 */
const BETA = { id: '33333333-3333-4333-8333-333333333333', name: 'Beta Co' };
const PID2 = '44444444-4444-4444-8444-444444444444';
const NEW = { id: '66666666-6666-4666-8666-666666666666', name: 'Gamma', slug: 'gamma', status: 'active' };
const given = (c, owner) => ({ ...c, assigned_at: '2026-12-15T10:00:00Z', owner });

/** Two companies and two courses, which change as the real ones do. */
async function boot(page, { beta = {}, routes = {} } = {}) {
  const companies = [
    { ...ORG, status: 'active', users: 3, admins: [], learners: { [PID]: 1 } },
    { ...BETA, status: 'active', users: 1400, admins: [{ id: 'a1', name: 'Lena Fischer' }], learners: { [PID]: 12 }, ...beta },
  ];
  const products = [product('live', { companies: [given(ORG, true), given(BETA, false)] }), product('review', { id: PID2, name: 'Payroll' })];
  const patch = (body) => Object.assign(companies[1], body) && { company: companies[1] };
  const stub = await stubAdmin(page, {
    products,
    routes: {
      'GET /admin/companies': () => ({ companies }),
      [`PATCH /admin/companies/${BETA.id}`]: patch,
      [`PUT /admin/products/${PID}/companies`]: (body) => {
        products[0].companies = [given(ORG, true), ...(body.organizationIds.includes(BETA.id) ? [given(BETA, false)] : [])];
        return { companies: [] };
      },
      [`PUT /admin/products/${PID2}/companies`]: () => {
        products[1].companies = [given(ORG, true), given(BETA, false)];
        return { companies: [] };
      },
      'POST /admin/companies': () => ({ company: NEW, adminEmail: 'a@gamma.com', temporaryPassword: 'Temp-Pass-123' }),
      ...routes,
    },
  });
  await page.goto('/admin/companies');
  await expect(page.getByRole('row', { name: 'Beta Co' })).toBeVisible();
  return stub;
}
const row = (page) => page.getByRole('row', { name: 'Beta Co' });
const dialog = (page, name) => page.getByRole('dialog', { name });
const shot = async (page, name) => {
  if (!process.env.SHOTS) return;
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
};
async function fillNew(page) {
  await page.getByRole('button', { name: 'Add a company' }).click();
  const d = dialog(page, 'Add a company');
  await d.getByLabel('Company name').fill('Gamma');
  await d.getByLabel("Company Admin's name").fill('Ann');
  await d.getByLabel("Company Admin's work email").fill('a@gamma.com');
  return d;
}

test.describe('G-06: Companies', () => {
  test('the list: courses, all people, admins; your own company stays on', async ({ page, consoleErrors }) => {
    await boot(page);
    await expect(row(page)).toContainText('Demo');
    await expect(row(page)).toContainText('1400');
    await expect(row(page)).toContainText('Lena Fischer');
    await expect(page.getByRole('switch', { name: 'AAPNA is on' })).toBeDisabled();
    await expect(page.getByText('Your own company stays on')).toBeVisible();
    await shot(page, 'companies');
    expect(consoleErrors).toEqual([]);
  });

  test('a company that is off can be turned on again, without a question', async ({ page, consoleErrors }) => {
    const { calls } = await boot(page, { beta: { status: 'disabled' } });
    const onOff = page.getByRole('switch', { name: 'Beta Co is on' });
    await expect(onOff).toHaveAttribute('aria-checked', 'false');
    await onOff.click();
    await expect(onOff).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(calls).toEqual([{ key: `PATCH /admin/companies/${BETA.id}`, body: { status: 'active' } }]);
    expect(consoleErrors).toEqual([]);
  });

  test('turning off asks first, and says who is affected and what is kept', async ({ page }) => {
    const { calls } = await boot(page);
    await page.getByRole('switch', { name: 'Beta Co is on' }).click();
    const d = dialog(page, 'Turn off Beta Co?');
    await expect(d).toContainText('Its 1400 people cannot sign in');
    await expect(d).toContainText('Their progress is kept.');
    expect(calls).toEqual([]);
    await d.getByRole('button', { name: 'Turn off' }).click();
    await expect(page.getByRole('switch', { name: 'Beta Co is on' })).toHaveAttribute('aria-checked', 'false');
    expect(calls).toEqual([{ key: `PATCH /admin/companies/${BETA.id}`, body: { status: 'disabled' } }]);
  });

  test('a new company: the dialog closes and the one-time password is shown', async ({ page, consoleErrors }) => {
    const { calls } = await boot(page);
    const d = await fillNew(page);
    await d.getByLabel("Company Admin's work email").press('Enter');
    const panel = dialog(page, 'Gamma is added');
    await expect(panel).toContainText('Temp-Pass-123');
    await expect(panel).toContainText('No email was sent.');
    await expect(panel).toContainText('a@gamma.com');
    await expect(d).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('undefined');
    await shot(page, 'password');
    // A click beside it does not lose the password
    await page.mouse.click(5, 5);
    await expect(panel).toBeVisible();
    await panel.getByRole('button', { name: 'Done' }).click();
    await expect(panel).toHaveCount(0);
    expect(calls).toEqual([{ key: 'POST /admin/companies', body: { name: 'Gamma', admin: { name: 'Ann', email: 'a@gamma.com' } } }]);
    expect(consoleErrors).toEqual([]);
  });

  test("the server's reason is shown in the dialog, and a double click sends once", async ({ page }) => {
    let answer;
    const wait = new Promise((resolve) => { answer = resolve; });
    const { calls } = await boot(page, {
      routes: {
        'POST /admin/companies': async () => {
          await wait;
          return { status: 409, json: { success: false, message: 'A user with this email already exists.' } };
        },
      },
    });
    const d = await fillNew(page);
    await d.getByRole('button', { name: 'Add company' }).dblclick();
    await expect(d.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    answer();
    await expect(d.getByRole('alert')).toContainText('A user with this email already exists.');
    await expect(d.getByLabel('Company name')).toHaveValue('Gamma');
    expect(calls).toHaveLength(1);
  });

  test('rename', async ({ page }) => {
    const { calls } = await boot(page);
    await page.getByRole('button', { name: 'Rename Beta Co' }).click();
    const d = dialog(page, 'Rename Beta Co');
    await expect(d.getByRole('button', { name: 'Save' })).toBeDisabled();
    await d.getByLabel('Company name').fill('Beta Two');
    await d.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('row', { name: 'Beta Two' })).toBeVisible();
    await expect(d).toHaveCount(0);
    expect(calls).toEqual([{ key: `PATCH /admin/companies/${BETA.id}`, body: { name: 'Beta Two' } }]);
  });

  test('take a course away: asks first, then the list follows', async ({ page, consoleErrors }) => {
    const { calls } = await boot(page);
    await page.getByRole('button', { name: 'Courses of Beta Co' }).click();
    await expect(dialog(page, 'Courses of Beta Co')).toContainText('12 learners');
    await shot(page, 'courses');
    await dialog(page, 'Courses of Beta Co').getByRole('button', { name: 'Take Demo away' }).click();
    const d = dialog(page, 'Take “Demo” away from Beta Co?');
    await expect(d).toContainText('12 learners will no longer see this course.');
    await expect(d).toContainText('It comes back if you give the course again.');
    await shot(page, 'take-away');
    expect(calls).toEqual([]);
    await d.getByRole('button', { name: 'Take it away' }).click();
    await expect(row(page)).toContainText('None yet');
    expect(calls).toEqual([{ key: `PUT /admin/products/${PID}/companies`, body: { organizationIds: [] } }]);
    expect(consoleErrors).toEqual([]);
  });

  test("a company's own course cannot be taken away, and the dialog says why", async ({ page }) => {
    await boot(page);
    await page.getByRole('button', { name: 'Courses of AAPNA' }).click();
    const d = dialog(page, 'Courses of AAPNA');
    await expect(d.getByText('belongs to this company, so it cannot be taken away')).toHaveCount(2);
    await expect(d.getByRole('button', { name: 'Take' })).toHaveCount(0);
  });

  test('give a course: the list follows', async ({ page }) => {
    const { calls } = await boot(page);
    await page.getByRole('button', { name: 'Courses of Beta Co' }).click();
    await page.getByRole('button', { name: 'Give a course' }).click();
    const d = dialog(page, 'Give Beta Co a course');
    await d.getByLabel('Course').selectOption({ label: 'Payroll (not live yet)' });
    await d.getByRole('button', { name: 'Give access' }).click();
    await expect(row(page)).toContainText('Payroll');
    expect(calls).toEqual([{ key: `PUT /admin/products/${PID2}/companies`, body: { organizationIds: [BETA.id] } }]);
  });

  // 6E, P5: a live course can start for the company's learners at once
  const LIVE_ID = '77777777-7777-4777-8777-777777777777';
  const giveLive = async (page, beta) => {
    const stub = await stubAdmin(page, {
      products: [product('live', { id: LIVE_ID, name: 'Demo' }), product('review', { id: PID2, name: 'Payroll' })],
      routes: {
        'GET /admin/companies': { companies: [{ ...BETA, status: 'active', users: 6, admins: [], learners: {}, active_learners: 5, ...beta }] },
        [`PUT /admin/products/${LIVE_ID}/companies`]: (body) => ({ companies: [], ...(body.enrolOrganizationIds ? { enrolled: 4, invited: 5 } : { enrolled: 0, invited: 0 }) }),
      },
    });
    await page.goto('/admin/companies');
    await page.getByRole('button', { name: 'Courses of Beta Co' }).click();
    await page.getByRole('button', { name: 'Give a course' }).click();
    const d = dialog(page, 'Give Beta Co a course');
    return { ...stub, d, tick: d.getByRole('checkbox') };
  };

  test('a live course: the learners can be enrolled and told by email', async ({ page, consoleErrors }) => {
    const { calls, d, tick } = await giveLive(page);
    await d.getByLabel('Course').selectOption({ label: 'Payroll (not live yet)' });
    await expect(d).toContainText('Their learners are enrolled when the course goes live.');
    await expect(tick).toHaveCount(0);
    await d.getByLabel('Course').selectOption(LIVE_ID);
    await expect(tick).not.toBeChecked();
    await d.getByLabel('Enrol their 5 learners now and tell them by email').check();
    await shot(page, 'give-live');
    await page.setViewportSize({ width: 390, height: 844 });
    await shot(page, 'give-live-phone');
    await d.getByRole('button', { name: 'Give access' }).click();
    await expect(page.getByText('Beta Co now has Demo. 4 learners enrolled. 5 emails on the way.')).toBeVisible();
    expect(calls).toEqual([{ key: `PUT /admin/products/${LIVE_ID}/companies`, body: { organizationIds: [BETA.id], enrolOrganizationIds: [BETA.id] } }]);
    expect(consoleErrors).toEqual([]);
  });

  test('a live course without the tick: nobody is enrolled or told', async ({ page }) => {
    const { calls, d } = await giveLive(page);
    await d.getByLabel('Course').selectOption(LIVE_ID);
    await d.getByRole('button', { name: 'Give access' }).click();
    await expect(page.getByText('Beta Co now has Demo.', { exact: true })).toBeVisible();
    expect(calls[0].body).toEqual({ organizationIds: [BETA.id] });
  });

  for (const [why, beta] of [['is off', { status: 'disabled' }], ['has no learners', { active_learners: 0 }]]) {
    test(`a company that ${why} gets no question about its learners`, async ({ page }) => {
      const { d, tick } = await giveLive(page, beta);
      await d.getByLabel('Course').selectOption(LIVE_ID);
      await expect(d.getByRole('button', { name: 'Give access' })).toBeEnabled();
      await expect(tick).toHaveCount(0);
    });
  }

  test('a failed load says so and can be tried again', async ({ page }) => {
    let broken = true;
    await stubAdmin(page, {
      routes: { 'GET /admin/companies': () => (broken ? { status: 500, json: { success: false, message: 'The server is busy.' } } : { companies: [{ ...BETA, status: 'active', users: 1, admins: [] }] }) },
    });
    await page.goto('/admin/companies');
    await expect(page.getByRole('alert')).toContainText('The server is busy.');
    broken = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(row(page)).toBeVisible();
  });

  test('on a phone the page does not scroll sideways', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await boot(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await shot(page, 'phone');
  });
});

test.describe('G-06: "Leave without saving?"', () => {
  /** Closes `name` in three ways; the typed text stays until the question is answered. */
  async function asks(page, name, field, value) {
    const d = dialog(page, name);
    const question = page.getByRole('dialog', { name: 'Leave without saving?' });
    for (const leave of [() => page.mouse.click(5, 5), () => d.getByRole('button', { name: 'Cancel' }).click(), () => d.getByLabel(field).press('Escape')]) {
      await leave();
      await question.getByRole('button', { name: 'Keep editing' }).click();
      await expect(question).toHaveCount(0);
      await expect(d.getByLabel(field)).toHaveValue(value);
    }
    await d.getByRole('button', { name: 'Cancel' }).click();
    await question.getByRole('button', { name: 'Leave without saving' }).click();
    await expect(d).toHaveCount(0);
  }

  test('company', async ({ page }) => {
    const { calls } = await boot(page);
    await page.getByRole('button', { name: 'Add a company' }).click();
    await dialog(page, 'Add a company').getByRole('button', { name: 'Cancel' }).click(); // nothing typed: no question
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await fillNew(page);
    await asks(page, 'Add a company', 'Company name', 'Gamma');
    expect(calls).toEqual([]);
  });

  test('invite, person and team', async ({ page, consoleErrors }) => {
    const asha = { id: 'u2', name: 'Asha Rao', email: 'asha@aapna.com', role: 'learner', status: 'active', organization_id: ORG.id, organization: ORG, programs: [], teams: [], products: [], canManage: true };
    const { calls } = await stubAdmin(page, {
      routes: {
        'GET /admin/users': { organization: ORG, users: [asha] },
        'GET /admin/teams': { teams: [] },
        'GET /admin/overview': { stageByUser: {} },
        'GET /admin/access-options': { success: true, organization: ORG, roles: [{ value: 'learner', label: 'User' }], programs: [], products: [], teams: [], companies: [] },
      },
    });
    await page.goto('/admin/people');
    await page.getByRole('button', { name: 'Invite people' }).click();
    await dialog(page, 'Invite people').getByLabel('Work email').fill('n@aapna.com');
    await asks(page, 'Invite people', 'Work email', 'n@aapna.com');

    await page.getByRole('button', { name: 'Edit Asha Rao' }).click();
    await dialog(page, 'Edit Asha Rao').getByLabel('Name').fill('Asha R');
    await asks(page, 'Edit Asha Rao', 'Name', 'Asha R');

    await page.getByRole('button', { name: 'Make a team' }).or(page.getByRole('button', { name: 'New team' })).first().click();
    await dialog(page, 'Make a team').getByLabel('Team name').fill('North');
    await asks(page, 'Make a team', 'Team name', 'North');
    expect(calls).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
