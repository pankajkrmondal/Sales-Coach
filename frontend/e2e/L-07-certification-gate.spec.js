import { test, expect } from './fixtures.js';
import { PROG, stubAdmin } from './adminStub.js';

/**
 * Package 7B: certification opens after Practise (P11); the quiz pass mark and the buyer's mood on the learner's
 * screens (P12). The API is stubbed: no data is written and no AI is called.
 */
const ACME = { id: 'acme-id', name: 'Acme', slug: 'acme' };
const COURSE = `GET /learn/programs/${PROG}`;
const mod = (n, done) => ({
  id: `m${n}`, sort_order: n, title: `Module title ${n}`, kind: 'product', summary: '', objectives: [], unlocked: true, complete: done, lessonsDone: 1, lessonsTotal: 1,
  hasQuiz: true, quizReady: true, quizPassed: done, lessons: [{ id: `l${n}`, sort_order: 1, title: `Lesson ${n}`, completed: true }], quiz: null,
});
const course = ({ done = true, ...extra } = {}) => ({
  program: { id: PROG, name: 'Acme course', product: ACME, settings: {}, product_id: ACME.id },
  isAdmin: false,
  quizPassMark: 80,
  modules: [mod(1, done), mod(2, done)],
  totals: { modules: 2, modulesComplete: done ? 2 : 0, lessons: 2, lessonsComplete: 2, lessonsThisWeek: 0 },
  sales: null,
  ...extra,
});
const MISSING = [{ key: 'calls', text: '2 more practice calls' }, { key: 'readiness', text: 'Readiness 74%, target 80%' }];
const buyer = (id, name, role, extra = {}) => ({ id, name, title: role, role, company: { name: 'Northwind', industry: 'Retail', employees: 200 }, scenario_brief: '', is_certification: false, mood: null, mood_label: null, ...extra });
const dims = [{ key: 'discovery', name: 'Discovery', score: 74 }];
/** The learner's answers from the server; `gate` is what it decided. */
function learner(page, gate = {}, view = course(), reached = false) {
  const g = { certificationOpen: false, certificationStarted: false, practiceComplete: false, noPracticeBuyer: false, minPracticeCalls: 5, certificationMissing: MISSING, ...gate };
  const readiness = {
    overall: 74, passMark: 80, band: null, source: 'practice', dimensions: dims, practice: { overall: 74, calls: 3, reached },
    requirements: { courseComplete: true, required: 1, passedBuyers: 0 }, scorecards: { practice: 3, certification: 0 },
  };
  return stubAdmin(page, {
    role: 'learner',
    routes: {
      'GET /learn/programs': { programs: [{ id: PROG, name: 'Acme course', type: 'sales', settings: {}, product: ACME }] },
      [COURSE]: view,
      [`${COURSE}/readiness`]: {
        program: { id: PROG, name: 'Acme course' }, totals: view.totals, certificate: null, scorecards: [], readiness,
        certification: { open: g.certificationOpen, started: g.certificationStarted, practiceComplete: g.practiceComplete, noPracticeBuyer: g.noPracticeBuyer, minPracticeCalls: g.minPracticeCalls, missing: g.certificationMissing },
      },
      [`${COURSE}/roleplay`]: {
        program: { id: PROG, name: 'Acme course', product: ACME }, practiceOpen: true, courseComplete: true, salesComplete: true, preview: false, ...g,
        totals: view.totals, turnCap: 16, practice: readiness.practice,
        usage: { practice: { used: 0, limit: 5 }, certification: { used: 0, limit: 2 } },
        certificationPersonas: [buyer('c1', 'Meera Shah', 'CEO', { is_certification: true })],
        practicePersonas: [buyer('b1', 'Ravi Menon', 'CEO', { mood_label: 'Busy' }), buyer('b2', 'Asha Rao', 'CFO')], myPracticePersonas: [], options: {},
        roles: ['CEO', 'CFO'].map((name) => ({ name, summary: '', goals: [], pains: [], measures: [] })),
        readiness: { overall: 74, passMark: 80, dimensions: dims, source: 'practice' },
        recommended: null, sessions: [],
      },
      'GET /learn/assistant/status': { used: 0, limit: 60 },
    },
  });
}
const menu = (page) => page.getByRole('menuitem', { name: /Certification/ });
const lock = (page) => menu(page).getByLabel('locked');
const card = (page, name) => page.locator('.mw-path-card').filter({ has: page.getByRole('heading', { name, exact: true }) });

test('Practise is not finished: Certification, Home, Practise and the menu say what is missing', async ({ page }) => {
  await learner(page);
  await page.goto(`/learn/programs/${PROG}/readiness`);
  await expect(page.getByRole('heading', { name: 'Certification opens when Practise is finished' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Still missing' }).getByRole('listitem')).toHaveText(MISSING.map((m) => m.text));
  await expect(lock(page)).toBeVisible();
  await page.screenshot({ path: 'test-results/shots/l07-certification-locked.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'test-results/shots/l07-certification-locked-phone.png' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole('button', { name: /Go to Practise/ }).click();
  await expect(page.locator('.mw-rp-certlink')).toContainText('2 more practice calls · Readiness 74%, target 80%');
  await page.goto('/learn');
  await expect(page.locator('.mw-next')).toContainText('Still needed to open certification: 2 more practice calls · Readiness 74%, target 80%.');
  await expect(card(page, 'Certification')).toContainText('Opens when Practise is finished.');
  await expect(card(page, 'Practise')).toContainText('after at least 5 scored calls');
});

test('Practise is finished: Home leads to Certification, and a call can start', async ({ page }) => {
  await learner(page, { certificationOpen: true, practiceComplete: true, certificationMissing: [] });
  await page.goto('/learn');
  await expect(lock(page)).toHaveCount(0);
  await page.getByRole('button', { name: /Go to certification/ }).click();
  await expect(page).toHaveURL(new RegExp(`/learn/programs/${PROG}/readiness$`));
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('button', { name: /Start certification conversation/ })).toBeEnabled();
});

test('whoever started certification keeps it, and reads why', async ({ page }) => {
  await learner(page, { certificationOpen: true, certificationStarted: true, certificationMissing: [] });
  await page.goto(`/learn/programs/${PROG}/readiness`);
  await expect(page.getByText('74% in practice calls · you already started certification, so it stays open')).toBeVisible();
  await expect(page.getByText('At least 5 scored practice calls')).toBeVisible();
  await expect(lock(page)).toHaveCount(0);
});

test('a weaker call after the target was reached: certification stays open, and the pages say why', async ({ page }) => {
  await learner(page, { certificationOpen: true, practiceComplete: true, minPracticeCalls: 0, certificationMissing: [] }, course(), true);
  await page.goto(`/learn/programs/${PROG}/readiness`);
  await expect(page.getByText('74% in practice calls now · you reached the target before, so certification stays open')).toBeVisible();
  await expect(lock(page)).toHaveCount(0);
  await page.goto(`/learn/programs/${PROG}/roleplay`);
  await expect(page.getByText('You reached it before, so certification stays open.')).toBeVisible();
  await expect(page.getByText('Ready for certification')).toBeVisible();
});

test('a course without a practice buyer says who can add one', async ({ page }) => {
  await learner(page, { certificationOpen: true, practiceComplete: true, noPracticeBuyer: true, certificationMissing: [] });
  await page.goto(`/learn/programs/${PROG}/readiness`);
  await expect(page.getByText('This course has no buyer to practise with yet, so certification is open without practice calls. Your admin can add one.')).toBeVisible();
});

test('the quiz pass mark comes from the course', async ({ page }) => {
  await learner(page, {}, course({ done: false, quizPassMark: 60 }));
  await page.goto('/learn');
  await expect(page.locator('.mw-next')).toContainText('Score 60% or more');
  await expect(card(page, 'Learning')).toContainText('at 60% or more');
  await page.goto(`/learn/programs/${PROG}`);
  await expect(page.getByText('Pass it at 60% to open the next module')).toBeVisible();
  await expect(page.getByText(/80%/)).toHaveCount(0);
});

test('a role card shows the mood of its practice buyer', async ({ page }) => {
  await learner(page);
  await page.goto(`/learn/programs/${PROG}/roleplay`);
  const roles = page.locator('.mw-rp-role');
  await expect(roles.filter({ hasText: 'CEO' })).toContainText('Busy buyer');
  await expect(roles.filter({ hasText: 'CFO' }).locator('.mw-rp-role-mood')).toHaveCount(0);
  await page.screenshot({ path: 'test-results/shots/l07-practise-moods.png', fullPage: true });
});
