import { test, expect } from './fixtures.js';
import { ORG, PID, PROG, stubAdmin } from './adminStub.js';

/**
 * F-22: routing. Sign-in returns to the page asked for, the admin user menu, old and unknown admin
 * addresses, Super Admin only pages, and the classic admin keeping its base. The API is stubbed
 * (adminStub.js), so this spec writes no data and needs no backend.
 */
const user = (role) => ({ id: 'u1', name: 'Test Admin', email: 't@e.com', role, organization_id: ORG.id, organization: ORG, must_change_password: false, status: 'active' });

/**
 * stubAdmin, plus a sign-in that can be off. signedIn: false starts signed out (no token);
 * POST /auth/login signs in. expireOn: the first GET of that path answers 401, as an expired session.
 */
async function boot(page, { role = 'super_admin', signedIn = true, expireOn = null } = {}) {
  const auth = { signedIn };
  const routes = {
    'GET /auth/me': () => (auth.signedIn ? { user: user(role) } : { status: 401, json: { message: 'Not signed in' } }),
    'POST /auth/login': () => {
      auth.signedIn = true;
      return { token: 'stub', user: user(role) };
    },
    'GET /auth/signup-status': { enabled: false, products: [] },
  };
  if (expireOn) {
    let expired = false;
    routes[`GET ${expireOn}`] = (_body, state) => {
      if (expired) return { products: state.products };
      expired = true;
      auth.signedIn = false;
      return { status: 401, json: { message: 'Session expired' } };
    };
  }
  const stub = await stubAdmin(page, { role, routes });
  // stubAdmin stores a token on every page load: take it away again to start signed out
  if (!signedIn) await page.addInitScript(() => localStorage.removeItem('sc_token'));
  return stub;
}

async function signIn(page) {
  await page.getByLabel('Work email').fill('t@e.com');
  await page.getByLabel('Password').fill('a-password-for-tests');
  await page.getByRole('button', { name: /log in/i }).click();
}

test.describe('F-22: sign-in returns to the page asked for', () => {
  test('a product page asked for while signed out opens after sign-in', async ({ page }) => {
    await boot(page, { signedIn: false });
    await page.goto(`/admin/products/${PID}?view=review`);
    await expect(page).toHaveURL(/\/login$/);
    await signIn(page);
    await expect(page).toHaveURL(`/admin/products/${PID}?view=review`);
    await expect(page.getByRole('heading', { name: 'Demo', level: 1 })).toBeVisible();
  });

  test('a learner page asked for while signed out opens after sign-in', async ({ page }) => {
    await boot(page, { role: 'learner', signedIn: false });
    await page.goto(`/learn/programs/${PROG}/roleplay`);
    await expect(page).toHaveURL(/\/login$/);
    await signIn(page);
    await expect(page).toHaveURL(`/learn/programs/${PROG}/roleplay`);
  });

  test('an expired session returns to the same page after signing in again', async ({ page }) => {
    await boot(page, { expireOn: '/admin/products' });
    await page.goto('/admin/products');
    await expect(page).toHaveURL('/login?next=%2Fadmin%2Fproducts');
    await signIn(page);
    await expect(page).toHaveURL('/admin/products');
  });

  test('?next= outside the app is ignored: the role home opens', async ({ page }) => {
    await boot(page, { signedIn: false });
    await page.goto('/login?next=%2F%2Fevil.example%2Fx');
    await signIn(page);
    await expect(page).toHaveURL('/admin');
  });

  test('a role that may not open the page lands on its own home', async ({ page }) => {
    await boot(page, { role: 'learner', signedIn: false });
    await page.goto('/login?next=%2Fadmin%2Fproducts');
    await signIn(page);
    await expect(page).toHaveURL('/learn');
  });
});

test.describe('F-22: admin user menu', () => {
  const openMenu = (page) => page.getByRole('button', { name: 'Account menu for Test Admin' }).click();

  test('Learner view opens the learner side', async ({ page }) => {
    await boot(page);
    await page.goto('/admin');
    await openMenu(page);
    await page.getByRole('menuitem', { name: 'Learner view' }).click();
    await expect(page).toHaveURL('/learn');
  });

  test('Change password opens the pop-up', async ({ page }) => {
    await boot(page);
    await page.goto('/admin');
    await openMenu(page);
    await page.getByRole('menuitem', { name: 'Change password' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  test('Log out signs out', async ({ page }) => {
    await boot(page);
    await page.goto('/admin');
    await openMenu(page);
    await page.getByRole('menuitem', { name: 'Log out' }).click();
    await expect(page).toHaveURL('/login');
    expect(await page.evaluate(() => localStorage.getItem('sc_token'))).toBeNull();
  });

  // Hidden on purpose: the admin screens do not follow the theme yet (F-22, 18 Dec)
  test('the admin shows no theme picker', async ({ page }) => {
    await boot(page);
    await page.goto('/admin');
    await expect(page.getByRole('button', { name: /Change theme/ })).toHaveCount(0);
  });

  test('the menu and the user card stay in place while the page scrolls', async ({ page }) => {
    await boot(page);
    // 1440 × 900 (the config's size): the whole menu fits; on a shorter screen the menu scrolls on its own
    await page.goto('/admin/products');
    await expect(page.locator('.tq-col')).toBeVisible();
    await page.evaluate(() => {
      // Make the page long enough to scroll, whatever the stubbed data
      const pad = document.createElement('div');
      pad.style.height = '3000px';
      document.querySelector('.tq-col').append(pad);
      window.scrollTo(0, 2000);
    });
    const card = page.getByRole('button', { name: 'Account menu for Test Admin' });
    await expect(card).toBeInViewport();
    await expect(page.getByRole('link', { name: 'Products' })).toBeInViewport();
  });

  test('a Company Admin has no Learner view item (Course preview is in the menu)', async ({ page }) => {
    await boot(page, { role: 'company_admin' });
    await page.goto('/admin');
    await openMenu(page);
    await expect(page.getByRole('menuitem', { name: 'Change password' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Learner view' })).toHaveCount(0);
  });
});

test.describe('F-22: old and unknown admin addresses', () => {
  for (const [from, to] of [
    ['/admin/users', '/admin/people'],
    ['/admin/teams', '/admin/people?tab=teams'],
    ['/admin/activity', '/admin/activity-log'],
    ['/admin/signups', '/admin/people?status=pending'],
    // 8A: the old admin is switched off; each of its addresses opens the new page
    ['/admin/classic', '/admin'],
    ['/admin/classic/products', '/admin/products'],
    [`/admin/classic/products/${PID}`, `/admin/products/${PID}`],
    [`/admin/classic/products/${PID}?tab=review&sub=roleplay`, `/admin/products/${PID}?view=buyers`],
    [`/admin/classic/products/${PID}?tab=review&sub=updates`, `/admin/products/${PID}?view=update`],
    ['/admin/classic/users', '/admin/people'],
    ['/admin/classic/teams', '/admin/people?tab=teams'],
    ['/admin/classic/signups', '/admin/people?status=pending'],
    ['/admin/classic/activity', '/admin/activity-log'],
    ['/admin/classic/companies', '/admin/companies'],
    ['/admin/classic/ai-cost', '/admin/ai-cost'],
    ['/admin/classic/settings', '/admin/settings'],
    ['/admin/classic/website-updates', '/admin/products'],
    ['/admin/classic/no-such-page', '/admin'],
    ['/admin/home', '/admin'],
  ]) {
    test(`${from} opens ${to}`, async ({ page }) => {
      await boot(page);
      await page.goto(from);
      await expect(page).toHaveURL(to);
    });
  }

  test('an unknown address says the page is not here, inside the shell', async ({ page }) => {
    await boot(page);
    await page.goto('/admin/no-such-page');
    await expect(page.getByRole('heading', { name: 'This page is not here' })).toBeVisible();
    await expect(page.getByText('Permission Denied')).toHaveCount(0);
    await page.getByRole('link', { name: 'Go to your home' }).click();
    await expect(page).toHaveURL('/admin');
  });
});

test.describe('F-22: Super Admin only pages', () => {
  test('a Company Admin is refused Companies', async ({ page }) => {
    await boot(page, { role: 'company_admin' });
    await page.goto('/admin/companies');
    await expect(page.getByRole('heading', { name: 'Only the Super Admin can open Companies' })).toBeVisible();
  });

  // Their own company's products stay readable (F-05, F-17, F-19)
  test('a Company Admin still opens a product page', async ({ page }) => {
    await boot(page, { role: 'company_admin' });
    await page.goto(`/admin/products/${PID}`);
    await expect(page.getByRole('heading', { name: 'Demo', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Only the/ })).toHaveCount(0);
  });

  test('the Super Admin opens Companies', async ({ page }) => {
    await boot(page);
    await page.goto('/admin/companies');
    await expect(page.getByRole('heading', { name: /Only the/ })).toHaveCount(0);
  });
});

// 8A (29 Dec 2026): RETIRED, the old admin is switched off.
// test.describe('F-22: classic admin keeps its base', () => {
//   test('a sidebar link on /admin/classic stays under /admin/classic', async ({ page }) => {
//     await boot(page);
//     await page.goto('/admin/classic');
//     await page.getByRole('menuitem', { name: 'Products' }).click();
//     await expect(page).toHaveURL('/admin/classic/products');
//     await expect(page.getByRole('menuitem', { name: 'Products' })).toHaveClass(/selected/);
//   });
// });
