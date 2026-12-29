/** G-08: "Forgot password?" by email. The API is a pretend one. */
import { expect, test } from '@playwright/test';
import { product, stubAdmin } from './adminStub.js';

const ENDED = { status: 401, json: { success: false, message: 'Please sign in.' } };
const STATUS = { passwordReset: true, enabled: false, products: [] };
const SENT = { success: true, message: 'If this email has an account, we have sent it a 6-digit code.' };
const REFUSED = { status: 400, json: { success: false, message: 'The code is not correct or has expired. Send a new code and try again.' } };
const USER = { id: 'admin', name: 'Test Admin', email: 'asha@acme.in', role: 'super_admin', status: 'active', must_change_password: false };

async function open(page, routes = {}) {
  await stubAdmin(page, {
    products: [product('review')],
    routes: { 'GET /auth/me': ENDED, 'GET /auth/signup-status': STATUS, 'POST /auth/forgot-password': SENT, ...routes },
  });
}
async function toStep2(page, email = 'asha@acme.in') {
  await page.goto('/forgot-password');
  await page.getByLabel('Work email').fill(email);
  await page.getByRole('button', { name: 'Send the code' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Choose a new password' })).toBeVisible();
}
async function fillReset(page, code = '123456', password = 'New-password-22', again = password) {
  await page.getByLabel('Code from the email').fill(code);
  await page.getByLabel('New password', { exact: true }).fill(password);
  await page.getByLabel('New password again', { exact: true }).fill(again);
  await page.getByRole('button', { name: 'Save and log in' }).click();
}

test('from the sign-in screen to a new password, signed in, on the page that was asked for', async ({ page }) => {
  let body;
  await open(page, {
    'POST /auth/reset-password': (sent) => { body = sent; return { success: true, token: 'new', user: USER }; },
  });
  await page.goto('/login?next=%2Fadmin%2Fpeople');
  await page.getByLabel('Work email').fill('asha@acme.in');
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Forgot your password?' })).toBeVisible();
  await expect(page.getByLabel('Work email')).toHaveValue('asha@acme.in');
  await page.getByRole('button', { name: 'Send the code' }).click();
  await expect(page.getByText(SENT.message)).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('reset-desktop.png') });

  await fillReset(page, '12', 'short', 'other');
  for (const text of ['Enter the 6-digit code', 'Use at least 8 characters', 'The two passwords differ']) await expect(page.getByText(text)).toBeVisible();
  expect(body).toBeUndefined();
  await fillReset(page);
  await expect(page).toHaveURL(/\/admin\/people$/);
  expect(body).toEqual({ email: 'asha@acme.in', code: '123456', newPassword: 'New-password-22' });
  expect(await page.evaluate(() => localStorage.getItem('sc_token'))).toBe('new');
});

test('a wrong or an expired code: one clear message, and a new code can be sent', async ({ page }) => {
  let sends = 0;
  await open(page, {
    'POST /auth/forgot-password': () => { sends += 1; return SENT; },
    'POST /auth/reset-password': REFUSED,
  });
  await toStep2(page);
  await fillReset(page);
  await expect(page.getByText('The code is not correct or has expired.')).toBeVisible();
  await expect(page.getByLabel('Code from the email')).toHaveValue('123456');
  await page.getByRole('button', { name: 'send a new code' }).click();
  await expect(page.getByText('The code is not correct or has expired.')).toBeHidden();
  expect(sends).toBe(2);
});

test('an unknown email looks exactly the same', async ({ page }) => {
  await open(page);
  const seen = [];
  for (const email of ['asha@acme.in', 'nobody@acme.in']) {
    await toStep2(page, email);
    seen.push((await page.locator('body').innerText()).replaceAll(email, 'EMAIL'));
  }
  expect(seen[0]).toBe(seen[1]);
});

test('without a mail server there is no link, but a line that says what to do', async ({ page }) => {
  await open(page, { 'GET /auth/signup-status': { ...STATUS, passwordReset: false } });
  await page.goto('/login');
  await expect(page.getByText('Ask your admin to reset your password.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Forgot password?' })).toHaveCount(0);
});

test('on a phone nothing sticks out', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await toStep2(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  await page.screenshot({ path: test.info().outputPath('reset-phone.png'), fullPage: true });
});
