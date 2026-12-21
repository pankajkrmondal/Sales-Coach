# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: F-22-routing.spec.js >> F-22: admin user menu >> the menu and the user card stay in place while the page scrolls
- Location: e2e\F-22-routing.spec.js:122:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('.tq-col')
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" locator('.tq-col') with timeout 10000ms
  - waiting for locator('.tq-col')

```

# Test source

```ts
  26  |     let expired = false;
  27  |     routes[`GET ${expireOn}`] = (_body, state) => {
  28  |       if (expired) return { products: state.products };
  29  |       expired = true;
  30  |       auth.signedIn = false;
  31  |       return { status: 401, json: { message: 'Session expired' } };
  32  |     };
  33  |   }
  34  |   const stub = await stubAdmin(page, { role, routes });
  35  |   // stubAdmin stores a token on every page load: take it away again to start signed out
  36  |   if (!signedIn) await page.addInitScript(() => localStorage.removeItem('sc_token'));
  37  |   return stub;
  38  | }
  39  | 
  40  | async function signIn(page) {
  41  |   await page.getByLabel('Work email').fill('t@e.com');
  42  |   await page.getByLabel('Password').fill('a-password-for-tests');
  43  |   await page.getByRole('button', { name: /log in/i }).click();
  44  | }
  45  | 
  46  | test.describe('F-22: sign-in returns to the page asked for', () => {
  47  |   test('a product page asked for while signed out opens after sign-in', async ({ page }) => {
  48  |     await boot(page, { signedIn: false });
  49  |     await page.goto(`/admin/products/${PID}?view=review`);
  50  |     await expect(page).toHaveURL(/\/login$/);
  51  |     await signIn(page);
  52  |     await expect(page).toHaveURL(`/admin/products/${PID}?view=review`);
  53  |     await expect(page.getByRole('heading', { name: 'Demo', level: 1 })).toBeVisible();
  54  |   });
  55  | 
  56  |   test('a learner page asked for while signed out opens after sign-in', async ({ page }) => {
  57  |     await boot(page, { role: 'learner', signedIn: false });
  58  |     await page.goto(`/learn/programs/${PROG}/roleplay`);
  59  |     await expect(page).toHaveURL(/\/login$/);
  60  |     await signIn(page);
  61  |     await expect(page).toHaveURL(`/learn/programs/${PROG}/roleplay`);
  62  |   });
  63  | 
  64  |   test('an expired session returns to the same page after signing in again', async ({ page }) => {
  65  |     await boot(page, { expireOn: '/admin/products' });
  66  |     await page.goto('/admin/products');
  67  |     await expect(page).toHaveURL('/login?next=%2Fadmin%2Fproducts');
  68  |     await signIn(page);
  69  |     await expect(page).toHaveURL('/admin/products');
  70  |   });
  71  | 
  72  |   test('?next= outside the app is ignored: the role home opens', async ({ page }) => {
  73  |     await boot(page, { signedIn: false });
  74  |     await page.goto('/login?next=%2F%2Fevil.example%2Fx');
  75  |     await signIn(page);
  76  |     await expect(page).toHaveURL('/admin');
  77  |   });
  78  | 
  79  |   test('a role that may not open the page lands on its own home', async ({ page }) => {
  80  |     await boot(page, { role: 'learner', signedIn: false });
  81  |     await page.goto('/login?next=%2Fadmin%2Fproducts');
  82  |     await signIn(page);
  83  |     await expect(page).toHaveURL('/learn');
  84  |   });
  85  | });
  86  | 
  87  | test.describe('F-22: admin user menu', () => {
  88  |   const openMenu = (page) => page.getByRole('button', { name: 'Account menu for Test Admin' }).click();
  89  | 
  90  |   test('Learner view opens the learner side', async ({ page }) => {
  91  |     await boot(page);
  92  |     await page.goto('/admin');
  93  |     await openMenu(page);
  94  |     await page.getByRole('menuitem', { name: 'Learner view' }).click();
  95  |     await expect(page).toHaveURL('/learn');
  96  |   });
  97  | 
  98  |   test('Change password opens the pop-up', async ({ page }) => {
  99  |     await boot(page);
  100 |     await page.goto('/admin');
  101 |     await openMenu(page);
  102 |     await page.getByRole('menuitem', { name: 'Change password' }).click();
  103 |     await expect(page.getByRole('dialog')).toBeVisible();
  104 |   });
  105 | 
  106 |   test('Log out signs out', async ({ page }) => {
  107 |     await boot(page);
  108 |     await page.goto('/admin');
  109 |     await openMenu(page);
  110 |     await page.getByRole('menuitem', { name: 'Log out' }).click();
  111 |     await expect(page).toHaveURL('/login');
  112 |     expect(await page.evaluate(() => localStorage.getItem('sc_token'))).toBeNull();
  113 |   });
  114 | 
  115 |   // Hidden on purpose: the admin screens do not follow the theme yet (F-22, 18 Dec)
  116 |   test('the admin shows no theme picker', async ({ page }) => {
  117 |     await boot(page);
  118 |     await page.goto('/admin');
  119 |     await expect(page.getByRole('button', { name: /Change theme/ })).toHaveCount(0);
  120 |   });
  121 | 
  122 |   test('the menu and the user card stay in place while the page scrolls', async ({ page }) => {
  123 |     await boot(page);
  124 |     // 1440 × 900 (the config's size): the whole menu fits; on a shorter screen the menu scrolls on its own
  125 |     await page.goto('/admin/products');
> 126 |     await expect(page.locator('.tq-col')).toBeVisible();
      |                                           ^ Error: expect(locator).toBeVisible() failed
  127 |     await page.evaluate(() => {
  128 |       // Make the page long enough to scroll, whatever the stubbed data
  129 |       const pad = document.createElement('div');
  130 |       pad.style.height = '3000px';
  131 |       document.querySelector('.tq-col').append(pad);
  132 |       window.scrollTo(0, 2000);
  133 |     });
  134 |     const card = page.getByRole('button', { name: 'Account menu for Test Admin' });
  135 |     await expect(card).toBeInViewport();
  136 |     await expect(page.getByRole('link', { name: 'Products' })).toBeInViewport();
  137 |   });
  138 | 
  139 |   test('a Company Admin has no Learner view item (Course preview is in the menu)', async ({ page }) => {
  140 |     await boot(page, { role: 'company_admin' });
  141 |     await page.goto('/admin');
  142 |     await openMenu(page);
  143 |     await expect(page.getByRole('menuitem', { name: 'Change password' })).toBeVisible();
  144 |     await expect(page.getByRole('menuitem', { name: 'Learner view' })).toHaveCount(0);
  145 |   });
  146 | });
  147 | 
  148 | test.describe('F-22: old and unknown admin addresses', () => {
  149 |   for (const [from, to] of [
  150 |     ['/admin/users', '/admin/people'],
  151 |     ['/admin/teams', '/admin/people?tab=teams'],
  152 |     ['/admin/activity', '/admin/activity-log'],
  153 |     ['/admin/signups', '/admin/classic/signups'],
  154 |     ['/admin/home', '/admin'],
  155 |   ]) {
  156 |     test(`${from} opens ${to}`, async ({ page }) => {
  157 |       await boot(page);
  158 |       await page.goto(from);
  159 |       await expect(page).toHaveURL(to);
  160 |     });
  161 |   }
  162 | 
  163 |   test('an unknown address says the page is not here, inside the shell', async ({ page }) => {
  164 |     await boot(page);
  165 |     await page.goto('/admin/no-such-page');
  166 |     await expect(page.getByRole('heading', { name: 'This page is not here' })).toBeVisible();
  167 |     await expect(page.getByText('Permission Denied')).toHaveCount(0);
  168 |     await page.getByRole('link', { name: 'Go to your home' }).click();
  169 |     await expect(page).toHaveURL('/admin');
  170 |   });
  171 | });
  172 | 
  173 | test.describe('F-22: Super Admin only pages', () => {
  174 |   test('a Company Admin is refused Companies', async ({ page }) => {
  175 |     await boot(page, { role: 'company_admin' });
  176 |     await page.goto('/admin/companies');
  177 |     await expect(page.getByRole('heading', { name: 'Only the Super Admin can open Companies' })).toBeVisible();
  178 |   });
  179 | 
  180 |   // Their own company's products stay readable (F-05, F-17, F-19)
  181 |   test('a Company Admin still opens a product page', async ({ page }) => {
  182 |     await boot(page, { role: 'company_admin' });
  183 |     await page.goto(`/admin/products/${PID}`);
  184 |     await expect(page.getByRole('heading', { name: 'Demo', level: 1 })).toBeVisible();
  185 |     await expect(page.getByRole('heading', { name: /Only the/ })).toHaveCount(0);
  186 |   });
  187 | 
  188 |   test('the Super Admin opens Companies', async ({ page }) => {
  189 |     await boot(page);
  190 |     await page.goto('/admin/companies');
  191 |     await expect(page.getByRole('heading', { name: /Only the/ })).toHaveCount(0);
  192 |   });
  193 | });
  194 | 
  195 | test.describe('F-22: classic admin keeps its base', () => {
  196 |   test('a sidebar link on /admin/classic stays under /admin/classic', async ({ page }) => {
  197 |     await boot(page);
  198 |     await page.goto('/admin/classic');
  199 |     await page.getByRole('menuitem', { name: 'Products' }).click();
  200 |     await expect(page).toHaveURL('/admin/classic/products');
  201 |     await expect(page.getByRole('menuitem', { name: 'Products' })).toHaveClass(/selected/);
  202 |   });
  203 | });
  204 | 
```