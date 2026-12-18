import { chromium } from '@playwright/test';

/**
 * Global setup for all tests:
 * 1. Warms Vite up (compile lazy chunks once instead of on first request)
 * 2. Authenticates each E2E test role and saves storage state
 */
export default async function globalSetup(config) {
  const baseURL = process.env.E2E_BASE_URL || `http://localhost:5174`;

  // Step 1: Warm up Vite
  // On a cold start Vite compiles each lazy chunk (the prototype, the admin) on first request and may
  // reload the page after optimising dependencies; specs that ran into that timed out. One visit here pays that cost once.
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.fulfill({ status: 200, body: '' }));
  await page.route('**/api/**', (route) => route.fulfill({ status: 401, json: { message: 'warm-up' } }));
  try {
    for (const path of ['/prototype', '/login']) {
      await page.goto(`${baseURL}${path}`, { waitUntil: 'networkidle', timeout: 90_000 });
    }
    await page.getByRole('heading', { level: 1 }).first().waitFor({ timeout: 90_000 });
  } finally {
    await browser.close();
  }

  // Step 2: Authenticate each role (creates .auth/<role>.json files)
  // E2E_STUBBED=1: a run of stubbed specs only (no API), so there is nothing to sign in to
  if (process.env.E2E_STUBBED !== '1') {
    // Loaded here: it stops without .env.e2e, which a stubbed run does not need
    const { default: authSetup } = await import('./auth.setup.js');
    await authSetup();
  }
}
