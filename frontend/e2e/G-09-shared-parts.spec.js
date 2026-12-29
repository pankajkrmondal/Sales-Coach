import { test, expect } from './fixtures.js';
import { stubAdmin, product, ORG, PROG } from './adminStub.js';
import { compare, findings } from '../scripts/check-design.mjs';

/**
 * G-09, package 5B (28 Dec 2026): one look on the sign-in screens, the certificate check and Team
 * readiness; tab names, "Skip to content", the phone menu bar, and the automatic design check.
 * SHOTS=<folder> also saves pictures.
 */
const VIOLET = 'rgb(79, 47, 184)';
const USER = { id: 'u1', name: 'Test Admin', email: 't@e.com', role: 'super_admin', organization_id: ORG.id, organization: ORG, must_change_password: false, status: 'active' };
const ENDED = { status: 401, json: { success: false, message: 'Your session has ended.' } };
const NO_SIGNUP = { enabled: false, products: [] };
const shot = async (page, name) => {
  if (!process.env.SHOTS) return;
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
};
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
/** The text of what aria-describedby names. */
const described = (field) => field.evaluate((el) => (el.getAttribute('aria-describedby') || '').split(' ').map((id) => document.getElementById(id)?.textContent).join(' '));

test.describe('G-09: sign-in screens', () => {
  test('log in: the shared look, errors linked to their fields, one request for a double click', async ({ page }) => {
    let logins = 0;
    let answer;
    const wait = new Promise((resolve) => { answer = resolve; });
    const outside = [];
    page.on('request', (r) => /googleapis|gstatic/.test(r.url()) && outside.push(r.url()));
    await stubAdmin(page, {
      products: [product('review')],
      routes: {
        'GET /auth/me': ENDED,
        'GET /auth/signup-status': NO_SIGNUP,
        'POST /auth/login': async () => {
          logins += 1;
          if (logins === 1) return { status: 401, json: { success: false, message: 'Email or password is wrong.' } };
          await wait;
          return { success: true, token: 'new', user: USER };
        },
      },
    });
    await page.goto('/login');
    const title = page.getByRole('heading', { level: 1, name: 'Welcome back' });
    await expect(title).toBeVisible();
    await expect(page).toHaveTitle('Welcome back · TrainIQ');
    expect(await title.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/^Poppins/);
    const button = page.getByRole('button', { name: 'Log in' });
    expect(await button.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain(VIOLET);
    await shot(page, 'login');

    await button.click();
    const email = page.getByLabel('Work email');
    await expect(email).toBeFocused();
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(await described(email)).toBe('Enter your email');
    await email.fill('t@e.com');
    await expect(email).not.toHaveAttribute('aria-invalid', 'true');

    const password = page.getByLabel('Password');
    await password.fill('wrong');
    await page.getByRole('button', { name: 'Show' }).click();
    await expect(password).toHaveAttribute('type', 'text');
    await button.click();
    await expect(page.getByRole('alert')).toContainText('Email or password is wrong.');
    await button.dblclick();
    await expect(button).toBeDisabled();
    await expect(button).toHaveAttribute('aria-busy', 'true');
    expect(logins).toBe(2);
    answer();
    await expect(page).toHaveURL(/\/admin/);
    expect(outside).toEqual([]);
  });

  test('a starting password must be changed: help and errors, then the new password is sent', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubAdmin(page, {
      routes: {
        'GET /auth/me': { user: { ...USER, must_change_password: true } },
        'POST /auth/change-password': { success: true, user: USER, token: 'fresh' },
      },
    });
    let sent;
    page.on('request', (r) => { if (r.url().endsWith('/auth/change-password')) sent = r.postDataJSON(); });
    await page.goto('/admin/products');
    await expect(page.getByRole('heading', { level: 1, name: 'Choose a new password' })).toBeVisible();
    const fresh = page.getByLabel('New password', { exact: true });
    expect(await described(fresh)).toBe('At least 8 characters, with letters and a number.');
    await page.getByLabel('Starting password (from your admin)').fill('Start-1234');
    await fresh.fill('New-password-22');
    await page.getByLabel('New password again').fill('something else');
    await page.getByRole('button', { name: 'Save password' }).click();
    await expect(page.getByText('The two passwords differ')).toBeVisible();
    expect(sent).toBeUndefined();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await shot(page, 'change-password-phone');
    await page.getByLabel('New password again').fill('New-password-22');
    await page.getByRole('button', { name: 'Save password' }).click();
    await expect(page).toHaveURL(/\/admin\/products$/);
    expect(sent).toEqual({ currentPassword: 'Start-1234', newPassword: 'New-password-22' });
  });

  test('sign-up: details, code, then the wait for approval', async ({ page }) => {
    let registered;
    await stubAdmin(page, {
      routes: {
        'GET /auth/me': ENDED,
        'GET /auth/signup-status': { enabled: true, products: [{ id: 'p1', name: 'Demo' }, { id: 'p2', name: 'Other' }] },
        'POST /auth/register': (body) => { registered = body; return { success: true, message: 'We sent you a code.' }; },
        'POST /auth/verify-email': { success: true, message: 'An administrator approves your account.' },
      },
    });
    await page.goto('/signup');
    await expect(page.getByText('Step 1 of 3: your details')).toBeVisible();
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('Enter your name')).toBeVisible();
    await page.getByLabel('Full name').fill('Asha Rao');
    await page.getByLabel('Work email').fill('asha@e.com');
    await page.getByLabel('Password').fill('Password-1');
    await page.getByRole('button', { name: 'Create account' }).click();
    expect(registered).toEqual({ productId: 'p1', name: 'Asha Rao', email: 'asha@e.com', password: 'Password-1' });
    await page.getByLabel('Code sent to asha@e.com').fill('123456');
    await page.getByRole('button', { name: 'Verify email' }).click();
    await expect(page.getByText('An administrator approves your account.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Go to log in' })).toBeVisible();
  });

  test('the dark theme keeps its own colours', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('sc.theme', 'dark'));
    await stubAdmin(page, { routes: { 'GET /auth/me': ENDED, 'GET /auth/signup-status': NO_SIGNUP } });
    await page.goto('/login');
    await expect(page.getByLabel('Work email')).toHaveCSS('background-color', 'rgb(18, 24, 22)');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('color', 'rgb(234, 234, 230)');
  });
});

test.describe('G-09: certificate check and unknown pages', () => {
  const cert = { status: 'valid', learnerName: 'Asha Rao', title: 'Certified seller', program: 'Demo', issuedAt: '2026-12-01T00:00:00Z', pilot: true };

  test('a valid pilot certificate explains "Pilot certificate"', async ({ page }) => {
    await stubAdmin(page, { routes: { 'GET /verify/ABC': { certificate: cert } } });
    await page.goto('/verify/ABC');
    await expect(page.getByRole('heading', { name: 'Valid certificate' })).toBeVisible();
    await expect(page).toHaveTitle('Certificate check · TrainIQ');
    await page.getByRole('button', { name: 'What is Pilot certificate?' }).click();
    await expect(page.getByText(/while the AI scores were still being checked/)).toBeVisible();
    await shot(page, 'verify');
  });

  test('an unknown code is not found; a server problem says so and can be tried again', async ({ page }) => {
    let down = true;
    await stubAdmin(page, {
      routes: {
        'GET /verify/NONE': { status: 404, json: { success: false, message: 'Certificate not found' } },
        'GET /verify/ABC': () => (down ? { status: 500, json: { success: false, message: 'The database is busy.' } } : { certificate: cert }),
      },
    });
    await page.goto('/verify/NONE');
    await expect(page.getByText('Certificate not found')).toBeVisible();
    await page.goto('/verify/ABC');
    await expect(page.getByRole('alert')).toContainText('The database is busy.');
    down = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { name: 'Valid certificate' })).toBeVisible();
  });

  test('an address without a page', async ({ page }) => {
    await stubAdmin(page);
    await page.goto('/nothing-here');
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await expect(page).toHaveTitle('Page not found · TrainIQ');
  });
});

test.describe('G-09: layouts', () => {
  const skips = async (page) => {
    await page.keyboard.press('Tab');
    const link = page.getByRole('link', { name: 'Skip to content' });
    await expect(link).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('main#main')).toBeFocused();
  };

  test('Admin Panel: tab names, skip link, one focus ring', async ({ page }) => {
    await stubAdmin(page, { products: [product('review')] });
    await page.goto('/admin/products');
    await expect(page.getByRole('link', { name: 'Demo', exact: true })).toBeVisible();
    await expect(page).toHaveTitle('Products · TrainIQ');
    await skips(page);
    await page.keyboard.press('Tab');
    const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`; });
    expect(ring).toBe(`solid 2px ${VIOLET}`);
    await page.getByRole('link', { name: 'Companies' }).click();
    await expect(page).toHaveTitle(/^Companies · TrainIQ$/);
  });

  test('Admin Panel on a phone: the menu opens from the bar and closes on the next page', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubAdmin(page, { products: [product('review')] });
    await page.goto('/admin/products');
    const menu = page.getByRole('navigation', { name: 'Main menu' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(menu).toBeHidden();
    await shot(page, 'admin-phone');
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await menu.getByRole('link', { name: 'Companies' }).click();
    await expect(page).toHaveURL(/\/admin\/companies/);
    await expect(menu).toBeHidden();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });

  test('Admin Panel: change the password from the account menu', async ({ page }) => {
    await stubAdmin(page, { products: [product('review')], routes: { 'POST /auth/change-password': { success: true, user: USER, token: 'fresh' } } });
    await page.goto('/admin/products');
    await page.getByRole('button', { name: /Test Admin/ }).click();
    await page.getByRole('menuitem', { name: /Change password/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Current password').fill('Old-1234');
    await dialog.getByLabel('New password', { exact: true }).fill('New-password-22');
    await dialog.getByLabel('New password again').fill('New-password-22');
    await dialog.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByText('Password changed')).toBeVisible();
    await expect(dialog).toBeHidden();
  });

  test('Team readiness: shared look, tab name, skip link, a learner, and "What is Readiness?"', async ({ page, consoleErrors }) => {
    const dims = [{ key: 'closing', name: 'Closing', score: 70 }];
    const readiness = { overall: 70, band: 'training_required', source: 'practice', quizAverage: 90, passMark: 80, dimensions: dims, recommendedModules: [] };
    const row = { user: { id: 'l1', name: 'Asha Rao', email: 'asha@e.com' }, modules: 4, modulesComplete: 2, quizAverage: 90, practiceCalls: 3, certificationCalls: 0, readiness, certificate: null };
    await stubAdmin(page, {
      role: 'company_admin',
      routes: {
        'GET /manager/programs': { programs: [{ id: PROG, name: 'Demo' }] },
        'GET /manager/teams': { teams: [{ id: 't1', name: 'North' }] },
        [`GET /manager/programs/${PROG}/team`]: { passMark: 80, dimensions: dims, rows: [row], averages: [{ key: 'closing', name: 'Closing', average: 70, learners: 1 }], summary: { learners: 1, courseComplete: 0, ready: 0, certified: 0 } },
        [`GET /manager/programs/${PROG}/learners/l1`]: { learner: row.user, readiness, certificate: null, sessions: [] },
      },
    });
    await page.goto('/manager');
    await expect(page.getByRole('heading', { level: 1, name: 'Team readiness' })).toBeVisible();
    await expect(page.getByText('Asha Rao')).toBeVisible();
    await expect(page).toHaveTitle('Team readiness · TrainIQ');
    await shot(page, 'team-readiness');
    await skips(page);
    await page.getByRole('button', { name: 'What is Readiness?' }).first().click();
    await expect(page.getByText(/average of six sales skills/)).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByText('Asha Rao').click();
    await expect(page.getByRole('dialog')).toContainText('estimate from practice');
    await expect(page.getByRole('dialog')).toContainText('No role plays yet');
    expect(consoleErrors.filter((e) => !/404/.test(e))).toEqual([]);
  });
});

test.describe('G-09: design rules', () => {
  test('pale text and field borders are dark enough', async ({ page }) => {
    await stubAdmin(page);
    await page.goto('/admin/products');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const [text, border] = await page.evaluate(() => {
      const light = (hex) => {
        const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      };
      const onWhite = (hex) => 1.05 / (light(hex.trim()) + 0.05);
      return [onWhite(getComputedStyle(document.documentElement).getPropertyValue('--mw-faint')), onWhite(getComputedStyle(document.body).getPropertyValue('--tq-border-strong'))];
    });
    expect(text).toBeGreaterThanOrEqual(4.5);
    expect(border).toBeGreaterThanOrEqual(3);
  });

  test('the automatic check finds own sizes, colours and buttons, and counts only go down', () => {
    const kinds = (text) => findings(text).map((f) => f.kind);
    expect(kinds('<p style={{ fontSize: 13, color: \'#4F2FB8\' }}>')).toEqual(['size', 'colour']);
    expect(kinds('.a { font-size: 13px; background: rgba(0, 0, 0, 0.1); }')).toEqual(['size', 'colour']);
    expect(kinds('.a { font-size: var(--tq-t-help); color: var(--tq-muted); }')).toEqual([]);
    expect(kinds('<button type="button">')).toEqual(['button']);
    expect(kinds("import { Button } from 'antd';\n<Button>Go</Button>")).toEqual(['button']);
    expect(kinds("import { Button } from '../tq/ui.jsx';\n<Button>Go</Button>")).toEqual([]);
    expect(kinds('// color: #ffffff\n/* font-size: 13px */\n<a href="#main">')).toEqual([]);
    expect(compare({ a: { size: 2 } }, { a: { size: 1 } }).more).toHaveLength(1);
    expect(compare({}, { a: { size: 1 } })).toEqual({ more: [], less: [{ file: 'a', kind: 'size', now: 0, max: 1 }] });
  });
});
