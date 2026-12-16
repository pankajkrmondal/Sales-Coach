import { test as base, expect } from '@playwright/test';

/**
 * Shared test fixture. Import { test, expect } from here, not from @playwright/test.
 *
 * - Google Fonts are blocked: they can take over a minute on our network (WORK_LOG, 14 Dec) and the
 *   new screens ship their own fonts. Tests must not depend on them.
 * - consoleErrors collects console errors and uncaught page errors. Assert it is empty on pages that
 *   do not call the API (or that stub it), e.g. `expect(consoleErrors).toEqual([])`.
 * - stubApi(routes) answers /api calls from a small table so a page can render without the backend:
 *   stubApi({ 'GET /auth/signup-status': { enabled: false, products: [] } }). Anything not in the
 *   table answers 401, like a signed-out user.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    // Answered with an empty response rather than aborted: an abort logs a console error on every page
    await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) =>
      route.fulfill({ status: 200, contentType: route.request().resourceType() === 'stylesheet' ? 'text/css' : 'font/woff2', body: '' }),
    );
    await use(page);
  },

  consoleErrors: async ({ page }, use) => {
    const errors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));
    await use(errors);
  },

  stubApi: async ({ page }, use) => {
    await use(async (routes = {}) => {
      await page.route('**/api/**', (route) => {
        const req = route.request();
        const path = new URL(req.url()).pathname.replace(/^\/api/, '');
        const key = `${req.method()} ${path}`;
        if (key in routes) return route.fulfill({ status: 200, json: routes[key] });
        return route.fulfill({ status: 401, json: { message: 'Not signed in' } });
      });
    });
  },
});

export { expect };
