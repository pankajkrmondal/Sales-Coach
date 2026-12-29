import { test, expect } from './fixtures.js';
import { ORG, PID, PROG, product, setup, stubAdmin } from './adminStub.js';

/**
 * G-06, package 2C (28 Dec 2026): Settings with the real values (items 19, 20), Go live with too few buyers, for a
 * Company Admin and after a failed load (21, 22), "View progress" on Home (25). The API is stubbed.
 */
const shot = async (page, name) => {
  if (!process.env.SHOTS) return;
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
};

const SETTINGS = {
  success: true,
  ai: { dailyUsd: 7, monthlyUsd: 45 },
  limits: { practiceRoleplaysPerDay: 11, certificationRoleplaysPerDay: 4, practicePersonasPerDay: 5, assistantQuestionsPerDay: 61, roleplayTurnCap: 16, roleplaySessionHours: 2 },
  rules: { quizPassMark: 85, strictOrder: false, overallPassMark: 75, certRequired: 2, practiceNeedsCourse: true, pilotCertificates: true },
  signupEnabled: false,
};
const openSettings = async (page, answer) => {
  await stubAdmin(page, { routes: { 'GET /admin/settings/overview': answer } });
  await page.goto('/admin/settings');
};
const row = (page, label) => page.getByRole('listitem').filter({ has: page.getByText(label, { exact: true }) });

test.describe('G-06: Settings', () => {
  test('every number comes from the server, and sign-up reads Off', async ({ page, consoleErrors }) => {
    await openSettings(page, SETTINGS);
    for (const [label, value] of [
      ['Daily AI cap', '$7.00'], ['Monthly AI budget', '$45.00'], ['Practice calls', '11'], ['Certification calls', '4'],
      ['Questions about lessons', '61'], ['Messages in one call', '16'], ['Quiz pass mark', '85%'], ['Modules open in order', 'Off'],
      ['Readiness needed', '75%'], ['Practise opens after the learning', 'On'], ['Certification calls to pass', '2'],
      ['Scoring confirmed by a sales lead', 'Off'], ['Public sign-up', 'Off'],
    ]) await expect(row(page, label).locator('strong'), label).toHaveText(value);
    await expect(page.getByText('Should be off')).toHaveCount(0);
    expect(consoleErrors).toEqual([]);
    await shot(page, 'settings-desktop');
  });

  test('sign-up that is still on is marked, with the way to turn it off', async ({ page }) => {
    await openSettings(page, { ...SETTINGS, signupEnabled: true });
    await expect(row(page, 'Public sign-up').locator('strong')).toHaveText('On');
    await expect(page.getByText('Should be off')).toBeVisible();
    await expect(page.getByRole('link', { name: 'See who is waiting' })).toHaveAttribute('href', '/admin/people?status=pending');
  });

  test('a failed load says so, and Try again works', async ({ page }) => {
    let ok = false;
    await openSettings(page, () => (ok ? SETTINGS : { status: 500, json: { success: false, message: 'Server trouble' } }));
    await expect(page.getByText('Could not load the settings')).toBeVisible();
    ok = true;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(row(page, 'Daily AI cap')).toContainText('$7.00');
  });

  test('a Company Admin gets no made-up rules when the rules cannot be read', async ({ page }) => {
    await stubAdmin(page, { role: 'company_admin', products: [product('live')], routes: { [`GET /admin/products/${PID}/program-settings`]: { status: 500, json: { success: false, message: 'Server trouble' } } } });
    await page.goto('/admin/settings');
    await expect(page.getByText('Could not load the rules')).toBeVisible();
    await expect(page.getByText('Pass every module quiz', { exact: false })).toHaveCount(0);
  });
});

const RULES = { pass_mark: 80, overall_pass_mark: 80, strict_order: true, certificate_title: 'Certified Demo', min_practice_calls: null, cert_required_personas: 1, practice_requires_course: true, scoring_confirmed: false };
const buyer = (id, status, is_certification = false) => ({ id, name: id, role: 'CEO', status, is_certification });
const openGoLive = async (page, { personas = [], step = 'ready', role, routes = {} } = {}) => {
  const p = product(step);
  const stub = await stubAdmin(page, {
    role,
    products: [p],
    routes: {
      [`GET /admin/products/${PID}/setup`]: setup(p, { counts: { modules: { published: 3 } } }),
      [`GET /admin/products/${PID}/program-settings`]: { productId: PID, live: step === 'live', settings: RULES, goLive: null },
      [`GET /admin/products/${PID}/personas`]: { success: true, program: { id: PROG, settings: {} }, options: {}, personas },
      [`POST /admin/products/${PID}/go-live`]: { enrolled: 2, invited: 0, invitationsFailed: 0 },
      'GET /admin/teams': { teams: [] },
      ...routes,
    },
  });
  await page.goto(`/admin/products/${PID}?view=golive`);
  return stub;
};
const warning = (page) => page.getByText('Learners cannot finish this course yet');
const goLiveButton = (page) => page.getByRole('button', { name: 'Go live and send invitations' });
const NO_PRACTICE = 'There is no practice buyer';
const NO_CERT = 'Certification needs 1 approved certification buyer; 0 are approved.';

test.describe('G-06: Go live', () => {
  test('without buyers it warns, on the page and in the question, and still goes live', async ({ page, consoleErrors }) => {
    const { calls } = await openGoLive(page);
    await expect(warning(page)).toBeVisible();
    await expect(page.getByText(NO_PRACTICE, { exact: false })).toBeVisible();
    await expect(page.getByText(NO_CERT)).toBeVisible();
    await shot(page, 'go-live-desktop');
    await goLiveButton(page).click();
    const ask = page.getByRole('dialog', { name: 'Go live with Demo?' });
    await expect(ask).toContainText(NO_PRACTICE);
    await expect(ask).toContainText(NO_CERT);
    await ask.getByRole('button', { name: 'Go live', exact: true }).click();
    await expect(page.getByTestId('live-card')).toBeVisible();
    expect(calls).toHaveLength(1);
    expect(consoleErrors).toEqual([]);
  });

  test('a draft practice buyer is enough, a draft certification buyer is not', async ({ page }) => {
    await openGoLive(page, { personas: [buyer('a', 'draft'), buyer('b', 'draft', true)] });
    await expect(page.getByText(NO_CERT)).toBeVisible();
    await expect(page.getByText(NO_PRACTICE, { exact: false })).toHaveCount(0);
    await page.getByRole('button', { name: 'Open AI buyers' }).click();
    await expect(page).toHaveURL(/view=buyers/);
  });

  test('enough buyers: no warning, until the rule asks for more', async ({ page }) => {
    await openGoLive(page, { personas: [buyer('a', 'approved'), buyer('b', 'approved', true)] });
    await expect(goLiveButton(page)).toBeVisible();
    await expect(warning(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Change the rules' }).click();
    await page.getByLabel('Certification calls to pass').fill('2');
    await expect(page.getByText('Certification needs 2 approved certification buyers; 1 is approved.')).toBeVisible();
  });

  test('buyers that could not be read give no false warning', async ({ page }) => {
    await openGoLive(page, { routes: { [`GET /admin/products/${PID}/personas`]: { status: 500, json: { success: false, message: 'x' } } } });
    await expect(goLiveButton(page)).toBeVisible();
    await expect(warning(page)).toHaveCount(0);
  });

  test('a live course warns too', async ({ page }) => {
    await openGoLive(page, { step: 'live' });
    await expect(warning(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Change the rules' })).toBeVisible();
  });

  test('the server refuses: the question stays and says why', async ({ page }) => {
    await openGoLive(page, { routes: { [`POST /admin/products/${PID}/go-live`]: { status: 409, json: { success: false, message: 'One of the companies is turned off.' } } } });
    await goLiveButton(page).click();
    const ask = page.getByRole('dialog', { name: 'Go live with Demo?' });
    await ask.getByRole('button', { name: 'Go live', exact: true }).click();
    await expect(ask).toContainText('One of the companies is turned off.');
  });

  for (const step of ['ready', 'live']) {
    test(`a Company Admin reads the rules and changes nothing (${step})`, async ({ page, consoleErrors }) => {
      await openGoLive(page, { step, role: 'company_admin', personas: [buyer('a', 'approved'), buyer('b', 'approved', true)] });
      await expect(page.getByText('Pass every module quiz at 80% or more.', { exact: false })).toBeVisible();
      await expect(page.getByText('Only a Super Admin can change them.', { exact: false })).toBeVisible();
      await expect(page.getByText('A Super Admin takes the course live.', { exact: false })).toHaveCount(step === 'ready' ? 1 : 0);
      await expect(page.getByRole('textbox')).toHaveCount(0);
      await expect(page.getByRole('switch')).toHaveCount(0);
      await expect(page.getByRole('button', { name: /Save rules|Change the rules/ })).toHaveCount(0);
      await expect(goLiveButton(page)).toHaveCount(0);
      expect(consoleErrors).toEqual([]);
    });
  }

  test('rules that could not be loaded: an error with Try again, not "Loading" for ever', async ({ page }) => {
    let ok = false;
    await openGoLive(page, { routes: { [`GET /admin/products/${PID}/program-settings`]: () => (ok ? { productId: PID, live: false, settings: RULES } : { status: 500, json: { success: false, message: 'Server trouble' } }) } });
    await expect(page.getByText('Could not load the rules')).toBeVisible();
    ok = true;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(goLiveButton(page)).toBeVisible();
  });

  test('on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openGoLive(page);
    await expect(warning(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await shot(page, 'go-live-phone');
  });
});

test.describe('G-06: Home', () => {
  const stages = { counts: { not_started: 0, learning: 2, sales: 0, practise: 0, certification: 0, certified: 0 }, total: 2 };
  const learner = (id, name, rest) => ({ id, name, email: 'a@x.com', company: ORG.name, stage: 'learning', reason: 'Stuck', ...rest });

  test('"View progress" opens the learner in Team readiness, and a sign-up opens the approvals', async ({ page }) => {
    await stubAdmin(page, {
      routes: {
        'GET /admin/overview': {
          scope: { orgId: null, all: true }, stages, stageByUser: {}, learnersByProduct: {},
          actions: [{ kind: 'signup', product: ORG.name, userId: 'u9', title: 'Nina New is waiting for approval', text: 'Signed up', waitingDays: 1 }],
          week: { active: 0, activeMonth: 0, invited: 0, lessons: 0, quizFirstPass: null, quizFirstTries: 0, practiceCallsPerLearner: null, practiceCalls: 0 },
          help: [learner('h1', 'Asha Rao', { sameCompany: true, programId: PROG }), learner('h2', 'Ben Other', { sameCompany: false, programId: PROG }), learner('h3', 'Cy None', { sameCompany: true, programId: null })],
          ai: { monthUsd: 0, perActiveLearnerUsd: null },
        },
      },
    });
    await page.goto('/admin');
    const links = page.getByRole('link', { name: 'View progress' });
    await expect(links).toHaveCount(1);
    await expect(links).toHaveAttribute('href', `/manager?program=${PROG}&learner=h1`);
    await expect(page.locator('a[href="/admin/people?status=pending"]')).toHaveCount(1);
  });
});
