import { test, expect } from './fixtures.js';
import { PROG, stubAdmin } from './adminStub.js';

/**
 * Package 7A: learner bugs 49 to 55, the two icons on Home, and the old parts that left Practise (P13).
 * The API is stubbed: no data is written and no AI is called.
 */
const ACME = { id: 'acme-id', name: 'Acme', slug: 'acme' };
const FAIL = { status: 500, json: { success: false, message: 'The server is busy.' } };
const COURSE = `GET /learn/programs/${PROG}`;
const mod = (n, extra) => ({
  id: `m${n}`, sort_order: n, title: `Module title ${n}`, kind: 'product', summary: '', objectives: [], unlocked: n === 1, complete: false, lessonsDone: 0, lessonsTotal: 1,
  hasQuiz: true, quizReady: true, quizPassed: false, lessons: [{ id: `l${n}`, sort_order: 1, title: `Lesson ${n}`, completed: false }], quiz: null, ...extra,
});
const course = (settings = {}, done = false) => {
  const modules = [1, 2].map((n) => mod(n, done ? { unlocked: true, complete: true, lessonsDone: 1, quizPassed: true } : {}));
  return {
    program: { id: PROG, name: 'Acme course', product: ACME, settings, product_id: ACME.id },
    isAdmin: false,
    modules,
    totals: { modules: 2, modulesComplete: done ? 2 : 0, lessons: 2, lessonsComplete: done ? 2 : 0, lessonsThisWeek: 0 },
    sales: null,
  };
};
const readiness = {
  program: { id: PROG, name: 'Acme course' }, totals: { modules: 2, modulesComplete: 2 }, certificate: null, scorecards: [],
  readiness: { overall: null, passMark: 80, dimensions: [], requirements: {}, scorecards: { practice: 0 } },
};
const buyer = (id, name, role) => ({ id, name, title: role, role, company: { name: 'Northwind', industry: 'Retail', employees: 200 }, scenario_brief: '', is_certification: false, mood: null, mood_label: null });
const hub = {
  program: { id: PROG, name: 'Acme course', product: ACME }, practiceOpen: true, certificationOpen: true, courseComplete: true, salesComplete: null, preview: false,
  totals: { modules: 2, modulesComplete: 2 }, turnCap: 16,
  usage: { practice: { used: 0, limit: 5 }, certification: { used: 0, limit: 2 } },
  certificationPersonas: [], practicePersonas: [buyer('b1', 'Ravi Menon', 'CEO'), buyer('b2', 'Asha Rao', 'CFO')], myPracticePersonas: [], options: {},
  roles: ['CEO', 'CFO'].map((name) => ({ name, summary: '', goals: [], pains: [], measures: [] })),
  readiness: { overall: null, passMark: 80, dimensions: [] }, practice: { overall: null, calls: 0 }, certificationMissing: [],
  recommended: { persona: buyer('b1', 'Ravi Menon', 'CEO'), reason: 'Start here.', weak: [] }, sessions: [],
};
const learner = (page, routes = {}, options = {}) =>
  stubAdmin(page, {
    role: 'learner',
    ...options,
    routes: {
      'GET /learn/programs': { programs: [{ id: PROG, name: 'Acme course', type: 'sales', settings: {}, product: ACME }] },
      [COURSE]: course(),
      [`${COURSE}/readiness`]: readiness,
      [`${COURSE}/roleplay`]: hub,
      'GET /learn/assistant/status': { used: 0, limit: 60 },
      ...routes,
    },
  });
/** A route that fails until heal() is called. */
const broken = (good) => {
  let ok = false;
  return { heal: () => { ok = true; }, route: () => (ok ? good : FAIL) };
};

test.describe('49: a failed load says so, and "Try again" loads it', () => {
  const cases = [
    ['Home, the course', '/learn', COURSE, course(), /Good (morning|afternoon|evening)/],
    ['Home, the list of courses', '/learn', 'GET /learn/programs', { programs: [{ id: PROG, name: 'Acme course', settings: {}, product: ACME }] }, /Good (morning|afternoon|evening)/],
    ['Sales learning, the course', `/learn/programs/${PROG}/sales`, COURSE, course(), 'No Sales learning for this course yet'],
    ['Certification, the buyers', `/learn/programs/${PROG}/readiness`, `${COURSE}/roleplay`, hub, null],
    ['Practise', `/learn/programs/${PROG}/roleplay`, `${COURSE}/roleplay`, hub, 'Practise by role'],
  ];
  for (const [name, path, key, good, after] of cases) {
    test(name, async ({ page }) => {
      const b = broken(good);
      await learner(page, { [key]: b.route });
      await page.goto(path);
      const alert = page.getByRole('alert').filter({ hasText: 'could not be loaded' });
      await expect(alert).toContainText('The server is busy.');
      await expect(page.getByText('You are not enrolled in a course yet')).toHaveCount(0);
      b.heal();
      await alert.getByRole('button', { name: 'Try again' }).click();
      await expect(alert).toHaveCount(0);
      if (after) await expect(page.getByText(after).first()).toBeVisible();
    });
  }
});

test.describe('51: Home and the lock on Practise', () => {
  const card = (page) => page.locator('.mw-path-card').filter({ has: page.getByRole('heading', { name: 'Practise', exact: true }) });

  test('the lock is off: Practise is open, and no text says that it opens later', async ({ page }) => {
    await learner(page, { [COURSE]: course({ practice_requires_course: false }) });
    await page.goto('/learn');
    await expect(card(page)).toContainText('Open now');
    await expect(card(page).getByRole('link', { name: /Practise/ })).toHaveAttribute('href', `/learn/programs/${PROG}/roleplay`);
    await expect(page.getByText(/to open Practise|before Practise opens/)).toHaveCount(0);
  });

  test('the lock is on: Practise says what opens it', async ({ page }) => {
    await learner(page);
    await page.goto('/learn');
    await expect(card(page)).toContainText('Opens when Learning is finished.');
    await expect(page.getByText('2 to go before Practise opens')).toBeVisible();
  });
});

test('Home: the icon tiles keep their colour and the lock after the stage bars its size', async ({ page }) => {
  await learner(page);
  await page.goto('/learn');
  const tile = page.locator('.mw-home-card-title .mw-icon-tile').first();
  await expect(tile).toBeVisible();
  const color = (sel) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).color);
  expect(await color('.mw-home-card-title .mw-icon-tile')).toBe(await color('.mw-path-card.current .mw-icon-tile'));
  const lock = await page.locator('.mw-next-stages .anticon').boundingBox();
  expect(lock.height).toBeGreaterThan(9);
  expect(lock.width).toBeLessThan(20);
  await page.screenshot({ path: 'test-results/shots/l07-home.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'test-results/shots/l07-home-phone.png' });
});

test.describe('53: the assistant', () => {
  const sse = (...events) => events.map(([e, d]) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`).join('');

  test('the connection closes early: "Thinking" stops and the question can be asked again', async ({ page }) => {
    await learner(page);
    const asked = [];
    await page.route('**/api/learn/assistant/ask', (route) => {
      asked.push(route.request().postDataJSON().question);
      const start = [['meta', { threadId: 't1', sources: [] }]];
      return route.fulfill({
        contentType: 'text/event-stream',
        body: asked.length === 1 ? sse(...start) : sse(...start, ['delta', { text: 'It is for every team.' }], ['done', { messageId: 'a1' }]),
      });
    });
    await page.goto(`/learn/programs/${PROG}`);
    await page.getByRole('button', { name: /Ask about this module/ }).click();
    const box = page.getByPlaceholder('Ask a question (Enter to send)');
    await box.fill('Who is it for?');
    await box.press('Enter');
    await expect(page.getByText('The connection closed before the answer was finished.')).toBeVisible();
    await expect(page.getByText('Thinking…')).toHaveCount(0);
    await page.screenshot({ path: 'test-results/shots/l07-ask-again.png' });
    await page.getByRole('button', { name: 'Ask again' }).click();
    await expect(page.getByText('It is for every team.')).toBeVisible();
    await expect(page.getByText('Who is it for?')).toHaveCount(1);
    await expect(page.getByText('The connection closed before the answer was finished.')).toHaveCount(0);
    expect(asked).toEqual(['Who is it for?', 'Who is it for?']);
  });

  test('a refused question (the daily limit) offers no "Ask again"', async ({ page }) => {
    await learner(page, { 'POST /learn/assistant/ask': { status: 429, json: { success: false, message: 'You have used all questions for today.' } } });
    await page.goto(`/learn/programs/${PROG}`);
    await page.getByRole('button', { name: /Ask about this module/ }).click();
    await page.getByPlaceholder('Ask a question (Enter to send)').fill('Who is it for?');
    await page.keyboard.press('Enter');
    await expect(page.getByText('You have used all questions for today.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ask again' })).toHaveCount(0);
  });
});

test('54: "Certificate not found" only when there is none', async ({ page }) => {
  let answer = FAIL;
  await learner(page, { 'GET /verify/ABC': () => answer });
  await page.goto('/verify/ABC');
  await expect(page.getByText('The certificate could not be checked')).toBeVisible();
  await expect(page.getByText('Certificate not found')).toHaveCount(0);
  answer = { status: 404, json: { success: false, message: 'Certificate not found.' } };
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Certificate not found')).toBeVisible();
});

test('55: the locked Sales learning page names no switch that does not exist', async ({ page }) => {
  await learner(page, {}, { sales: { available: true, isAdmin: false, progress: {}, beta: [], basics: { name: 'Sales basics', passMark: 80, topics: [] } } });
  await page.goto(`/learn/programs/${PROG}/sales`);
  await expect(page.getByRole('heading', { name: 'Sales learning opens when Product learning is finished' })).toBeVisible();
  await expect(page.getByText(/switch Product learning off/)).toHaveCount(0);
  await expect(page.getByText('Already know Acme? You can go through the lessons quickly, but you need to pass every module quiz.')).toBeVisible();
});

test('50 and P13: Practise has no draft tag, no "Other buyers" and no difficulty picker', async ({ page }) => {
  const { calls } = await learner(page, {
    [COURSE]: course({}, true),
    [`${COURSE}/roleplay`]: { ...hub, practicePersonas: hub.practicePersonas.map((p) => ({ ...p, status: 'draft' })) },
    'POST /learn/roleplay/sessions': { status: 409, json: { success: false, message: 'Stopped by the test.' } },
  });
  await page.goto(`/learn/programs/${PROG}/roleplay`);
  await expect(page.getByRole('heading', { name: 'Practise by role' })).toBeVisible();
  await expect(page.getByText('draft', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Other buyers')).toHaveCount(0);
  await expect(page.getByText('Buyer for practice')).toHaveCount(0);
  await page.screenshot({ path: 'test-results/shots/l07-practise.png', fullPage: true });
  // Every role still opens its buyer, and the call starts without a difficulty
  await page.getByRole('button', { name: /CFO/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Start conversation/ }).click();
  await expect(page.getByText('Stopped by the test.')).toBeVisible();
  expect(calls.at(-1)).toEqual({ key: 'POST /learn/roleplay/sessions', body: { personaId: 'b2', mode: 'practice' } });
});
