import { test, expect } from './fixtures.js';
import { ORG, PID, product, stubAdmin } from './adminStub.js';

/**
 * F-23: the admin Home on GET /admin/overview (the V2AdminHome board on real data).
 * The API is stubbed (adminStub.js), so this spec writes no data and needs no backend.
 */
const PID2 = '44444444-4444-4444-8444-444444444444';
const ORG_B = { id: '33333333-3333-4333-8333-333333333333', name: 'Beta Co' };

const products = [
  product('live', { id: PID, name: 'MeraWork' }),
  product('ready', { id: PID2, name: 'Beta course', owner: ORG_B, companies: [{ ...ORG_B, assigned_at: '2026-12-16T10:00:00Z', owner: true }] }),
];

const counts = (c = {}) => ({ not_started: 0, learning: 0, sales: 0, practise: 0, certification: 0, certified: 0, ...c });

/** GET /admin/overview for every company, and for Beta Co alone. */
const OVERVIEW_ALL = {
  scope: { orgId: null, all: true },
  actions: [
    { kind: 'plan_approval', product: 'Beta course', productId: PID2, title: 'Course plan ready', text: '4 modules planned · the build waits until you approve it', waitingDays: 3 },
    { kind: 'module_review', product: 'MeraWork', productId: PID, title: 'Module 14 is ready for review', text: 'Objection handling', waitingDays: 1 },
    { kind: 'go_live', product: 'Beta course', productId: PID2, title: 'Ready to go live', text: 'Every module is approved', waitingDays: 0 },
    { kind: 'signup', product: 'AAPNA', userId: 'u9', title: 'Neha Shah is waiting for approval', text: 'Signed up · waiting for your approval', waitingDays: 2 },
  ],
  stages: { counts: counts({ not_started: 2, learning: 5, sales: 1, practise: 3, certification: 1, certified: 4 }), total: 16 },
  week: { active: 9, activeMonth: 8, invited: 16, lessons: 23, quizFirstPass: null, quizFirstTries: 0, practiceCallsPerLearner: 2.5, practiceCalls: 5 },
  help: [{ id: 'h1', name: 'Asha Rao', email: 'a@x.com', company: 'AAPNA', stage: 'learning', reason: 'No lesson finished for 9 days · on module 3', sameCompany: true, programId: 'prog1' }],
  stageByUser: {},
  learnersByProduct: { [PID]: 7, [PID2]: 2 },
  ai: { monthUsd: 12, perActiveLearnerUsd: 1.5 },
};
const OVERVIEW_B = {
  ...OVERVIEW_ALL,
  scope: { orgId: ORG_B.id, all: false },
  actions: [OVERVIEW_ALL.actions[2]],
  stages: { counts: counts({ learning: 2 }), total: 2 },
  week: { active: 1, activeMonth: 1, invited: 2, lessons: 4, quizFirstPass: 50, quizFirstTries: 2, practiceCallsPerLearner: null, practiceCalls: 0 },
  help: [],
  learnersByProduct: { [PID2]: 2 },
  ai: { monthUsd: 4, perActiveLearnerUsd: 4 },
};
const EMPTY = {
  scope: { orgId: null, all: true },
  actions: [],
  stages: { counts: counts(), total: 0 },
  week: { active: 0, activeMonth: 0, invited: 0, lessons: 0, quizFirstPass: null, quizFirstTries: 0, practiceCallsPerLearner: null, practiceCalls: 0 },
  help: [],
  stageByUser: {},
  learnersByProduct: {},
  ai: { monthUsd: 0, perActiveLearnerUsd: null },
};

/**
 * Stubs the admin API plus the Home's calls. `overview(orgId)` answers GET /admin/overview, or returns
 * { status, json } for an error. Returns the overview and AI usage requests the page made.
 */
async function boot(page, { role = 'super_admin', overview = (orgId) => (orgId === ORG_B.id ? OVERVIEW_B : OVERVIEW_ALL) } = {}) {
  const seen = { overview: [], aiUsage: 0 };
  await stubAdmin(page, {
    role,
    products,
    routes: {
      'GET /admin/companies': { companies: [{ ...ORG, status: 'active' }, { ...ORG_B, status: 'active' }] },
      'GET /admin/ai/usage': () => {
        seen.aiUsage += 1;
        return { day: { totalUsd: 1.2, capUsd: 5 }, month: { totalUsd: 12, capUsd: 30 } };
      },
    },
  });
  // Registered after stubAdmin, so it answers first; it needs the query string, which stubAdmin drops
  await page.route('**/api/admin/overview**', async (route) => {
    const orgId = new URL(route.request().url()).searchParams.get('orgId');
    seen.overview.push(orgId);
    const r = overview(orgId, seen.overview.length);
    if (r && 'status' in r && 'json' in r) return route.fulfill({ status: r.status, json: r.json });
    return route.fulfill({ status: 200, json: { success: true, ...r } });
  });
  return seen;
}

const actionList = (page) => page.getByRole('list', { name: 'Needs your action' });
const helpList = (page) => page.getByRole('list', { name: 'Who may need help' });
const productsTable = (page) => page.getByRole('table', { name: 'Products' });

test.describe('F-23: admin Home on /admin/overview', () => {
  test('Super Admin, all companies: actions oldest first with their links, six stages, stats, help, AI cost and products', async ({ page, consoleErrors }) => {
    const seen = await boot(page);
    await page.goto('/admin');

    await expect(page.getByText('Super Admin · all companies')).toBeVisible();
    await expect(actionList(page).getByRole('listitem')).toHaveCount(4);
    expect(seen.overview).toEqual([null]);

    // Actions in the order the API gives (oldest first), each with its button, link and waiting time
    const rows = actionList(page).getByRole('listitem');
    await expect(page.getByText('4 items, oldest first')).toBeVisible();
    const expected = [
      ['Course plan ready', 'Approve plan', `/admin/products/${PID2}?view=build`, 'waiting 3 days'],
      ['Module 14 is ready for review', 'Review module', `/admin/products/${PID}?view=review`, 'waiting 1 day'],
      ['Ready to go live', 'Go live', `/admin/products/${PID2}?view=golive`, 'since today'],
      ['Neha Shah is waiting for approval', 'Review', '/admin/people?status=pending', 'waiting 2 days'],
    ];
    for (const [i, [title, cta, href, waiting]] of expected.entries()) {
      const row = rows.nth(i);
      await expect(row).toContainText(title);
      await expect(row).toContainText(waiting);
      await expect(row.getByRole('link', { name: cta })).toHaveAttribute('href', href);
    }
    await expect(rows.first()).toContainText('Beta course');

    // Six stages with their counts, and the split bar
    const stageCard = (k) => page.locator(`.tq-stagecard[data-stage="${k}"]`);
    for (const [k, label, n] of [['not_started', 'Not started', 2], ['learning', 'Learning', 5], ['sales', 'Sales learning', 1], ['practise', 'Practise', 3], ['certification', 'Certification', 1], ['certified', 'Certified', 4]]) {
      await expect(stageCard(k)).toContainText(label);
      await expect(stageCard(k).locator('.n')).toHaveText(String(n));
    }
    await expect(page.getByText('all companies · 16 learners')).toBeVisible();
    await expect(page.locator('.tq-split > span')).toHaveCount(6);
    await expect(page.getByRole('img', { name: /Not started 2, Learning 5, Sales learning 1, Practise 3, Certification 1, Certified 4/ })).toBeVisible();

    // This week's figures; no first tries gives "–"
    const stats = page.locator('.tq-stats');
    await expect(stats).toContainText('9 of 16');
    await expect(stats).toContainText('23');
    await expect(stats.locator('.tq-stat').nth(2).locator('.tq-stat-value')).toHaveText('–');
    await expect(stats.locator('.tq-stat').nth(3).locator('.tq-stat-value')).toHaveText('2.5');

    // Who may need help: stage pill and, in all companies, the company
    const help = helpList(page).getByRole('listitem');
    await expect(help).toHaveCount(1);
    await expect(help.first()).toContainText('Asha Rao');
    await expect(help.first()).toContainText('Learning');
    await expect(help.first()).toContainText('AAPNA');
    await expect(help.first()).toContainText('No lesson finished for 9 days');
    await expect(help.first().getByRole('link', { name: 'View progress' })).toHaveAttribute('href', '/manager?program=prog1&learner=h1');

    // AI cost: today, this month, per active learner and the link to the breakdown
    await expect(page.getByText('$1.20')).toBeVisible();
    await expect(page.getByTestId('ai-per-learner')).toContainText('$1.50');
    await expect(page.getByRole('link', { name: 'See AI cost' })).toHaveAttribute('href', '/admin/ai-cost');
    await expect(page.getByText('the caps are shared')).toHaveCount(0);

    // Products: the step in a few words and the learners
    const table = productsTable(page);
    await expect(table.getByRole('row', { name: /MeraWork/ })).toContainText('Live');
    await expect(table.getByRole('row', { name: /MeraWork/ })).toContainText('3 of 3 live');
    await expect(table.getByRole('row', { name: /MeraWork/ }).locator('td.num')).toHaveText('7');
    await expect(table.getByRole('row', { name: /Beta course/ })).toContainText('Everything is approved');
    await expect(table.getByRole('row', { name: /Beta course/ }).locator('td.num')).toHaveText('2');

    expect(consoleErrors).toEqual([]);
  });

  test('choosing a company asks the API for that company, and every card follows', async ({ page, consoleErrors }) => {
    const seen = await boot(page);
    await page.goto('/admin');
    await expect(actionList(page).getByRole('listitem')).toHaveCount(4);

    await page.getByLabel('Company').selectOption(ORG_B.id);

    await expect(page.getByText('Super Admin · Beta Co')).toBeVisible();
    await expect(actionList(page).getByRole('listitem')).toHaveCount(1);
    expect(seen.overview).toEqual([null, ORG_B.id]);
    await expect(actionList(page)).toContainText('Ready to go live');
    await expect(page.locator('.tq-stagecard[data-stage="learning"] .n')).toHaveText('2');
    await expect(page.getByText('Beta Co · 2 learners')).toBeVisible();
    await expect(page.locator('.tq-stats .tq-stat').nth(2).locator('.tq-stat-value')).toHaveText('50%');
    // Nobody in Practise: the week's total calls instead, as the classic dashboard does
    await expect(page.locator('.tq-stats .tq-stat').nth(3).locator('.tq-stat-value')).toHaveText('0');
    await expect(page.locator('.tq-stats .tq-stat').nth(3)).toContainText('this week, in all');
    await expect(page.getByText('Nobody is stuck right now.')).toBeVisible();
    await expect(page.getByText('Today and this month cover every company: the caps are shared.')).toBeVisible();
    await expect(page.getByTestId('ai-per-learner')).toContainText('$4.00');
    await expect(page.getByTestId('ai-per-learner')).toContainText('Beta Co');
    await expect(productsTable(page).getByRole('row')).toHaveCount(2); // header and Beta course
    await expect(productsTable(page)).toContainText('Beta course');
    await expect(productsTable(page)).not.toContainText('MeraWork');

    // Back to all companies
    await page.getByLabel('Company').selectOption('all');
    await expect(actionList(page).getByRole('listitem')).toHaveCount(4);
    expect(consoleErrors).toEqual([]);
  });

  test('Company Admin: own company, no filter, no AI cost, no company sent', async ({ page, consoleErrors }) => {
    const seen = await boot(page, { role: 'company_admin' });
    await page.goto('/admin');

    await expect(page.getByText('Company Admin · AAPNA')).toBeVisible();
    await expect(actionList(page).getByRole('listitem')).toHaveCount(4);
    await expect(page.getByLabel('Company')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'AI cost' })).toHaveCount(0);
    await expect(page.getByTestId('ai-per-learner')).toHaveCount(0);
    expect(seen.overview).toEqual([null]);
    expect(seen.aiUsage).toBe(0);

    // Their live course only, not another company's product
    const table = page.getByRole('table', { name: 'Your course' });
    await expect(table).toContainText('MeraWork');
    await expect(table).not.toContainText('Beta course');
    await expect(page.getByRole('main').getByRole('link', { name: 'Course preview' })).toHaveAttribute('href', '/learn');
    expect(consoleErrors).toEqual([]);
  });

  test('empty states: nothing waiting, nobody stuck, no learners', async ({ page, consoleErrors }) => {
    await boot(page, { overview: () => EMPTY });
    await page.goto('/admin');

    await expect(page.getByText('Nothing is waiting for you.')).toBeVisible();
    await expect(page.getByText('Nothing waiting')).toBeVisible();
    await expect(page.getByText('Nobody is stuck right now.')).toBeVisible();
    await expect(page.locator('.tq-split > span')).toHaveCount(0);
    await expect(page.locator('.tq-stagecard .n')).toHaveText(['0', '0', '0', '0', '0', '0']);
    await expect(page.getByTestId('ai-per-learner')).toContainText('–');
    expect(consoleErrors).toEqual([]);
  });

  test('an overview that fails shows the error in its cards, the rest of the page stays, and Try again loads it', async ({ page }) => {
    await boot(page, { overview: (_orgId, n) => (n === 1 ? { status: 500, json: { success: false, message: 'Down' } } : OVERVIEW_ALL) });
    await page.goto('/admin');

    await expect(page.getByText('Could not load what needs you.')).toBeVisible();
    await expect(page.getByText('Could not load the learners.')).toBeVisible();
    await expect(page.getByText('Could not load who may need help.')).toBeVisible();
    // The cards that do not use the overview still work
    await expect(productsTable(page)).toContainText('MeraWork');
    await expect(page.getByText('$1.20')).toBeVisible();

    await page.getByRole('button', { name: 'Try again' }).first().click();
    await expect(actionList(page).getByRole('listitem')).toHaveCount(4);
    await expect(page.getByText('Could not load what needs you.')).toHaveCount(0);
  });
});
