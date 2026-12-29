import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end checks (docs/super-admin/README.md: every feature closes with its Playwright spec
 * and a run of the whole suite).
 *
 * - Specs live in e2e/. Shared helpers (fonts blocked, console errors collected) are in e2e/fixtures.js.
 * - Playwright starts Vite on 5174 if it is not running. If `npm run dev` from the repo root is already
 *   running (Redis + API + worker + web), that server is reused, so specs that need the API work too.
 * - The local API uses the database shared with staging: specs that write data must stay inside the
 *   E2E test company (see FEATURES.md, F-01). The smoke specs never call the API.
 */
const PORT = 5174;

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/global-setup.js',
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  outputDir: 'test-results',
  use: {
    baseURL: process.env.E2E_BASE_URL || `http://localhost:${PORT}`,
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    // smoke: no API, no auth required (prototype and static pages)
    {
      name: 'smoke',
      testMatch: 'e2e/smoke.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // app: authenticated tests with API (super_admin)
    {
      name: 'app:super-admin',
      testMatch: ['e2e/F-01-*.spec.js', 'e2e/F-02-*.spec.js'],
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
        storageState: 'e2e/.auth/super-admin.json',
      },
    },
    // F-04, F-05: stubbed API, no backend needed
    {
      name: 'f04-f05-stubbed',
      testMatch: ['e2e/F-04-*.spec.js', 'e2e/F-05-*.spec.js'],
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // F-22: routing, stubbed API, no backend needed
    {
      name: 'f22-stubbed',
      testMatch: 'e2e/F-22-*.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // F-15: stubbed API, no backend needed
    {
      name: 'f15-stubbed',
      testMatch: 'e2e/F-15-*.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // F-16: stubbed API, no backend needed
    {
      name: 'f16-stubbed',
      testMatch: 'e2e/F-16-*.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // F-14: stubbed API, no backend needed
    {
      name: 'f14-stubbed',
      testMatch: 'e2e/F-14-*.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // F-17: stubbed API, no backend needed
    {
      name: 'f17-stubbed',
      testMatch: 'e2e/F-17-*.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // F-19: stubbed API, no backend needed
    {
      name: 'f19-stubbed',
      testMatch: 'e2e/F-19-edit-course.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // F-21: stubbed API, no backend needed
    {
      name: 'f21-stubbed',
      testMatch: 'e2e/F-21-*.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // F-23: admin Home on /admin/overview, stubbed API, no backend needed
    {
      name: 'f23-stubbed',
      testMatch: 'e2e/F-23-*.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // G-01: people get their course (Invite with Courses, Edit a person), stubbed API, no backend needed
    {
      name: 'g01-stubbed',
      testMatch: 'e2e/G-01-*.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // G-02: default Sales training for every product (Sales track card, learner lines). Stubbed API, no backend needed
    {
      name: 'g02-stubbed',
      testMatch: 'e2e/G-02-*.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // G-03: default customers, objection groups and AI buyers; Build the AI buyers; fresh versions. Stubbed API, no backend needed
    {
      name: 'g03-stubbed',
      testMatch: 'e2e/G-03-*.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // G-04: Add a buyer out of Beta, with a mood and a short prompt. Stubbed API, no backend needed
    {
      name: 'g04-stubbed',
      testMatch: 'e2e/G-04-*.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // G-06: the Super Admin check and the closing plan of 28 Dec 2026 (both modules), stubbed API, no backend needed
    {
      name: 'g06-stubbed',
      testMatch: 'e2e/G-06-*.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // F-24: delete a draft product, stubbed API, no backend needed
    {
      name: 'f24-stubbed',
      testMatch: 'e2e/F-24-delete-product.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // F-25: AI buyers tab, stubbed API, no backend needed
    {
      name: 'f25-stubbed',
      testMatch: 'e2e/F-25-*.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // F-19 live run: real API and database, one throw-away product in E2E Test Co, no AI (needs frontend/.env.e2e and a running `npm run dev`)
    {
      name: 'f19-live',
      testMatch: 'e2e/F-19-edit-course-live.spec.js',
      workers: 1,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
        storageState: 'e2e/.auth/super-admin.json',
      },
    },
    // F-24 live run: deletes the F-19 throw-away product in E2E Test Co (needs frontend/.env.e2e and a running `npm run dev`)
    {
      name: 'f24-live',
      testMatch: 'e2e/F-24-delete-product-live.spec.js',
      workers: 1,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
        storageState: 'e2e/.auth/super-admin.json',
      },
    },
    // F-18: the prototype, no backend needed
    {
      name: 'f18-prototype',
      testMatch: 'e2e/F-18-*.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // G-07: one Learning stage, drills and the role play chat, in the prototype; no backend needed
    {
      name: 'g07-prototype',
      testMatch: 'e2e/G-07-*.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // Step 7: the learner's real screens, stubbed API, no backend needed
    {
      name: 'g07-stubbed',
      testMatch: 'e2e/L-07-*.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // G-08: "Forgot password?" by email, stubbed API, no backend needed
    {
      name: 'g08-stubbed',
      testMatch: 'e2e/G-08-*.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // G-09: the sample screens and the shared design parts, no backend needed
    {
      name: 'g09-stubbed',
      testMatch: 'e2e/G-09-*.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // app: authenticated tests with API (company_admin)
    {
      name: 'app:company-admin',
      testMatch: 'e2e/F-01-*.spec.js',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
        storageState: 'e2e/.auth/company-admin.json',
      },
    },
    // app: authenticated tests with API (learner1)
    {
      name: 'app:learner1',
      testMatch: 'e2e/F-01-*.spec.js',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
        storageState: 'e2e/.auth/learner1.json',
      },
    },
    // app: authenticated tests with API (learner2)
    {
      name: 'app:learner2',
      testMatch: 'e2e/F-01-*.spec.js',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
        storageState: 'e2e/.auth/learner2.json',
      },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'npm run dev',
        url: `http://localhost:${PORT}`,
        reuseExistingServer: true,
        timeout: 120_000,
      },
});
