import { test, expect } from './fixtures.js';
import { PROG, stubAdmin } from './adminStub.js';

/**
 * Package 7F: every learner screen in the standard design (D6), locked things say why (D11), messages say what
 * happened (D12), and the tables of calls work with the keyboard (D16).
 * The API is stubbed: no data is written and no AI is called.
 */
const ACME = { id: 'acme-id', name: 'Acme', slug: 'acme' };
const COURSE = `GET /learn/programs/${PROG}`;
const BASE = `/learn/programs/${PROG}`;
const AT = '2026-12-20T10:00:00Z';
const mod = (n, open, done) => ({
  id: `m${n}`, sort_order: n, title: `Module title ${n}`, kind: 'product', summary: 'What it covers.', objectives: ['Say what it does'], unlocked: open, complete: done, lessonsDone: done ? 1 : 0, lessonsTotal: 1,
  hasQuiz: true, quizReady: true, quizPassed: done, lessons: [{ id: `l${n}`, sort_order: 1, title: `Lesson ${n}`, completed: done }], quiz: null,
});
/** A course of five modules, of which the first `done` are finished. */
const course = (done) => ({
  program: { id: PROG, name: 'Acme course', product: ACME, settings: {}, product_id: ACME.id },
  isAdmin: false, quizPassMark: 80,
  modules: [1, 2, 3, 4, 5].map((n) => mod(n, n <= done + 1, n <= done)),
  totals: { modules: 5, modulesComplete: done, lessons: 5, lessonsComplete: done, lessonsThisWeek: 0 },
  sales: null,
});
const buyer = (id, name, role, extra = {}) => ({ id, name, title: role, role, company: { name: 'Northwind', industry: 'Retail', employees: 200 }, scenario_brief: '', is_certification: false, mood: null, mood_label: null, ...extra });
const dims = [{ key: 'discovery', name: 'Discovery', score: 84 }, { key: 'closing', name: 'Closing', score: 62 }];
const session = (id, mode, name, score) => ({ id, mode, started_at: AT, persona: { name, title: 'CEO' }, is_preview: false, score, status: 'finished', scoring: 'done', end_reason: 'next_step', first: true, change: null });
const readiness = {
  overall: 84, passMark: 80, band: 'ready', source: 'practice', dimensions: dims, practice: { overall: 84, calls: 5, reached: true },
  requirements: { courseComplete: true, required: 1, passedBuyers: 0 }, scorecards: { practice: 5, certification: 1 },
};
const drills = (result) => ({
  success: true, open: true, preview: false, messages: 6, usage: { used: 0, limit: 15 },
  topics: [{ id: 'words', title: 'The words', name: 'a short pitch', goal: '', lead: '', who: 'A buyer', opener: 'Tell me quickly.', steps: [], result }],
});
const DONE = { best: 4, last: 3, of: 4, tries: 2, at: AT };
const quiz = (extra = {}) => ({
  module: { id: 'm5', title: 'Module title 5', sort_order: 5 }, program: { id: PROG, name: 'Acme course' }, passMark: 80, quizSize: 1, passed: false, canStart: true, blockedReason: null,
  relearn: [], lastWeakConcepts: [], attempts: [], ...extra,
});

function learner(page, { done = 5, used = {}, result = DONE, routes = {} } = {}) {
  const view = course(done);
  return stubAdmin(page, {
    role: 'learner',
    routes: {
      'GET /learn/programs': { programs: [{ id: PROG, name: 'Acme course', type: 'sales', settings: {}, product: ACME }] },
      [COURSE]: view,
      [`${COURSE}/readiness`]: {
        program: { id: PROG, name: 'Acme course' }, totals: view.totals, certificate: null, readiness,
        scorecards: [{ sessionId: 'c-call', mode: 'certification', ended_at: AT, persona: 'Meera Shah', is_preview: false, overall: 71 }],
        certification: { open: true, started: true, practiceComplete: true, noPracticeBuyer: false, minPracticeCalls: 5, missing: [] },
      },
      [`${COURSE}/roleplay`]: {
        program: { id: PROG, name: 'Acme course', product: ACME }, practiceOpen: true, courseComplete: true, salesComplete: null, preview: false,
        certificationOpen: true, certificationStarted: true, practiceComplete: true, noPracticeBuyer: false, minPracticeCalls: 5, certificationMissing: [],
        totals: view.totals, turnCap: 16, practice: readiness.practice,
        usage: { practice: { used: used.practice ?? 0, limit: 5 }, certification: { used: used.certification ?? 0, limit: 2 } },
        certificationPersonas: [buyer('c1', 'Meera Shah', 'CEO', { is_certification: true }), buyer('c2', 'Omar Khan', 'CFO', { is_certification: true })],
        practicePersonas: [buyer('b1', 'Ravi Menon', 'CEO')], myPracticePersonas: [], options: {},
        roles: ['CEO', 'CFO'].map((name) => ({ name, summary: 'Asks about the return.', goals: [], pains: [], measures: [] })),
        readiness, recommended: { persona: buyer('b1', 'Ravi Menon', 'CEO'), reason: 'Your closing is the lowest.', weak: [] },
        sessions: [session('p-call', 'practice', 'Ravi Menon', 84)],
      },
      [`${COURSE}/drills`]: drills(result),
      'GET /learn/assistant/status': { used: used.questions ?? 0, limit: 60 },
      ...routes,
    },
  });
}
const shot = (page, name) => page.screenshot({ path: `test-results/shots/7f-${name}.png`, fullPage: true });
const bg = (locator) => locator.evaluate((el) => getComputedStyle(el).backgroundImage);

test('D16: a call opens with the keyboard, on Certification and on Practise', async ({ page }) => {
  await learner(page);
  await page.goto(`${BASE}/readiness`);
  const row = page.getByRole('row').filter({ hasText: '71%' });
  await expect(row.getByRole('link', { name: 'Meera Shah' })).toHaveAttribute('href', '/learn/roleplay/c-call');
  await shot(page, 'certification');
  await row.getByRole('link').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/learn\/roleplay\/c-call$/);
  await page.goBack();
  await expect(page).toHaveURL(/readiness$/); // the click was counted once
  await row.getByRole('cell').last().click(); // the rest of the row still works with the mouse
  await expect(page).toHaveURL(/c-call$/);

  await page.goto(`${BASE}/roleplay`);
  await page.getByRole('link', { name: /Open the conversation with Ravi Menon/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/learn\/roleplay\/p-call$/);
});

test('D11: with no tries left, Certification and Practise say why Start is locked', async ({ page }) => {
  await learner(page, { used: { certification: 2, practice: 5 } });
  await page.goto(`${BASE}/readiness`);
  await expect(page.getByRole('button', { name: 'Start', exact: true }).first()).toBeDisabled();
  await expect(page.getByText('You have used all 2 tries for today. More open at midnight (IST).')).toBeVisible();
  await page.goto(`${BASE}/roleplay`);
  await page.getByRole('button', { name: /CEO/ }).click();
  const brief = page.getByRole('dialog');
  await expect(brief.getByRole('button', { name: /Start conversation/ })).toBeDisabled();
  await expect(brief).toContainText('You have used all 5 practice conversations for today. More open at midnight (IST).');
});

test('D6: Practise has one violet button: the next drill, then the recommended call', async ({ page }) => {
  const call = page.getByRole('button', { name: 'Start practice conversation' });
  await learner(page, { result: null });
  await page.goto(`${BASE}/roleplay`);
  expect(await bg(page.getByRole('link', { name: /Start: drill 1/ }))).toContain('gradient');
  await expect(call).toHaveClass(/outline/);
  await learner(page);
  await page.goto(`${BASE}/roleplay`);
  await expect(page.getByRole('link', { name: /Do again: drill 1/ })).toBeVisible();
  await expect(call).toHaveClass(/primary/);
  expect(await bg(call)).toContain('gradient');
  await shot(page, 'practise');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('button', { name: 'Close menu' })).toHaveCount(0);
  await page.waitForTimeout(600); // the menu slides away
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await shot(page, 'practise-phone');
});

test('D11: a locked module and a locked quiz say what opens them', async ({ page }) => {
  await learner(page, { done: 0, routes: { 'GET /learn/modules/m5/quiz': quiz({ canStart: false, blockedReason: 'Read every lesson of this module first.' }) } });
  await page.goto(`${BASE}?module=m3`);
  await expect(page.getByText('Opens when module 2 is finished.')).toBeVisible();
  await page.goto(BASE);
  await page.getByRole('button', { name: /Modules 3 to 5/ }).click();
  await expect(page.getByText('Modules open one by one, as you pass each quiz.')).toBeVisible();
  await shot(page, 'course');
  await page.goto('/learn/modules/m5/quiz');
  await expect(page).toHaveTitle(/Module 5 quiz/);
  await expect(page.getByText('Read every lesson of this module first.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Start the quiz/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Back to the course' }).click();
  await expect(page).toHaveURL(new RegExp(`${BASE}$`));
});

test('D12: the quiz of the last module does not promise a next module', async ({ page }) => {
  await learner(page, {
    routes: {
      'GET /learn/modules/m5/quiz': quiz(),
      'POST /learn/modules/m5/quiz/attempts': { attemptId: 'a1', questions: [{ id: 'q1', stem: 'What does it do?', options: ['This', 'That'] }] },
      'POST /learn/quiz/attempts/a1/submit': {
        passed: true, score: 100, correct: 1, total: 1, passMark: 80, relearnLessons: [], weakConcepts: [],
        results: [{ question_id: 'q1', stem: 'What does it do?', options: ['This', 'That'], chosen_index: 0, correct_index: 0, correct: true, explanation: '', lesson: null }],
      },
    },
  });
  await page.goto('/learn/modules/m5/quiz');
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await page.getByText('This', { exact: true }).click();
  await shot(page, 'quiz');
  await page.getByRole('button', { name: 'Finish and see my score' }).click();
  await expect(page.getByText('Module 5 is done, and so is Product learning.')).toBeVisible();
  await expect(page.getByText('The next module is open.')).toHaveCount(0);
});

test('D11: the assistant says that today\'s questions are used up', async ({ page }) => {
  await learner(page, { used: { questions: 60 } });
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Ask about this module' }).click();
  await expect(page.getByText('You have asked all 60 questions for today. More open at midnight (IST).')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send' })).toBeDisabled();
});

test('a lesson that cannot be loaded says so, and the scorecard follows the standard', async ({ page }) => {
  let ok = false;
  const API = '/learn/roleplay/sessions/p-call';
  await learner(page, {
    routes: {
      'GET /learn/lessons/l1': () => (ok
        ? { lesson: { id: 'l1', sort_order: 1, title: 'Lesson 1', content_md: 'Some text.', key_points: ['Ask first.'], resources: [], completed: false }, module: { ...mod(1, true, false) }, program: { id: PROG, name: 'Acme course' }, prev: null, next: null }
        : { status: 500, json: { success: false, message: 'The server is busy.' } }),
      [`GET ${API}`]: {
        success: true,
        session: { id: 'p-call', mode: 'practice', status: 'finished', stage: 'close', reached: 'close', difficulty: 'realistic', end_reason: 'next_step', is_preview: false, learnerTurns: 9, turnCap: 16, user: { id: 'u1', name: 'Test Admin' }, programId: PROG },
        persona: { id: 'b1', name: 'Ravi Menon', title: 'CEO', role: 'CEO', company: { name: 'Northwind', employees: 60 }, mood_label: null }, mood: null, turns: [],
      },
      [`GET ${API}/evaluation`]: {
        success: true, scorable: true,
        evaluation: {
          status: 'done', mode: 'practice', overall: 73, passMark: 80, band: 'training_required',
          dimensions: dims.map((d) => ({ ...d, evidence_quote: 'What do you use today?', reason: 'You asked before you pitched.' })),
          feedback: {
            summary: 'A calm call.', strengths: ['You asked first.'], improvements: ['Agree a date.'], factual_errors: [{ claim: 'It is free.', correct_fact: 'It has a trial.' }],
            objections: [{ status: 'partly', note: 'Price came back.' }], recommended_modules: [{ sort_order: 2, title: 'Pricing' }],
          },
        },
      },
    },
  });
  await page.goto('/learn/lessons/l1');
  const alert = page.getByRole('alert').filter({ hasText: 'This lesson could not be loaded' });
  await expect(alert).toContainText('The server is busy.');
  ok = true;
  await alert.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Lesson 1' })).toBeVisible();
  await expect(page).toHaveTitle(/Lesson 1/);
  await expect(page.getByRole('button', { name: 'Previous' })).toHaveCount(0);
  await shot(page, 'lesson');

  await page.goto('/learn/roleplay/p-call');
  await expect(page.getByRole('heading', { name: 'Scorecard' })).toBeVisible();
  await expect(page.getByText('73%')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Closing: 62, pass mark 80' })).toBeVisible();
  await expect(page.getByText('partly handled')).toBeVisible();
  await expect(page.getByText('Module 2: Pricing')).toBeVisible();
  await shot(page, 'scorecard');
});

test('Sales learning follows the dark theme, and a topic names the tab', async ({ page }) => {
  const topic = (id, title) => ({
    id, title, note: 'In one sentence.', learned: title, learn: { blocks: [{ t: 'p', text: 'Ask first.' }], remember: 'Ask first.' },
    see: { title: 'See it', who: 'CEO', text: 'Hello?', good: { text: 'a', why: 'b' }, poor: { text: 'c', why: 'd' } }, quiz: [{ q: 'Which one?', options: ['This', 'That'] }],
  });
  await page.addInitScript(() => window.localStorage.setItem('sc.theme', 'dark'));
  await learner(page, {
    routes: {
      [`${COURSE}/sales`]: {
        available: true, isAdmin: false, progress: {}, beta: [], steps: [{ key: 'learn', name: 'Learn it', note: 'Read.', minutes: 3 }, { key: 'see', name: 'See it', note: 'Compare.', minutes: 2 }, { key: 'quiz', name: 'Quiz', note: 'Pass.' }],
        basics: { name: 'Sales basics', passMark: 80, topics: [topic('t1', 'The words'), topic('t2', 'The objection')] },
      },
    },
  });
  await page.goto(`${BASE}/sales`);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const card = page.locator('.tq-card.here');
  await expect(card).toContainText('0 of 2 topics done');
  expect(await bg(card)).toBe('none'); // no light panel under light text
  await shot(page, 'sales-dark');
  await page.goto(`${BASE}/sales/topics/t1/learn`);
  await expect(page).toHaveTitle(/The words/);
  await expect(page.getByRole('button', { name: 'Mark as read and continue' })).toBeVisible();
  await page.goto(`${BASE}/sales/topics/t9/learn`);
  await expect(page.getByText('This topic is not here')).toBeVisible();
});
