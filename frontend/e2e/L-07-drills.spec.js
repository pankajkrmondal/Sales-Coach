import { test, expect } from './fixtures.js';
import { PROG, stubAdmin } from './adminStub.js';

/**
 * Package 7D (P9, the screens): "Practise the basics" on Practise, and the drill page (approved pictures 06 to 08).
 * The API is stubbed with the answers of backend drills.test.js: no data is written and no AI is called.
 */
const ACME = { id: 'acme-id', name: 'Acme', slug: 'acme' };
const COURSE = `GET /learn/programs/${PROG}`;
const DRILLS = `/learn/programs/${PROG}/drills`;
const PRACTISE = `/learn/programs/${PROG}/roleplay`;
const DRILL = `${PRACTISE}/basics/price`;
const SEND = `POST ${DRILLS}/price/messages`;
const END = `POST ${DRILLS}/price/end`;
const LAST = `${PRACTISE}/basics/next`;
const STEPS = ['Listen', 'Ask', 'Answer', 'Check'];
const topic = (id, title, name, opener, result = null) => ({
  id, title, name, goal: 'Answer the objection', lead: 'The customer says no.', who: 'Finance head', opener, steps: STEPS.map((s) => ({ name: s, text: `${s} first` })), result,
});
const list = (extra = {}) => ({
  success: true, open: true, preview: false, messages: 6, usage: { used: 2, limit: 15 },
  topics: [
    topic('words', 'The words salespeople use', 'pitch in one or two sentences', 'Tell me quickly.', { best: 4, last: 3, of: 4, tries: 2, at: '2026-12-29T10:00:00Z' }),
    topic('price', 'Answering an objection', 'the price is too high', 'It is too expensive for us.'),
    topic('next', 'Agreeing the next step', 'the customer wants to think', 'Let me think about it.'),
  ],
  ...extra,
});
const course = (done = true) => ({
  program: { id: PROG, name: 'Acme course', product: ACME, settings: {}, product_id: ACME.id },
  isAdmin: false,
  modules: [1, 2].map((n) => ({
    id: `m${n}`, sort_order: n, title: `Module ${n}`, kind: 'product', summary: '', objectives: [], unlocked: true, complete: done || n === 1, lessonsDone: 1, lessonsTotal: 1,
    hasQuiz: true, quizReady: true, quizPassed: done, lessons: [{ id: `l${n}`, sort_order: 1, title: `Lesson ${n}`, completed: true }], quiz: null,
  })),
  totals: { modules: 2, modulesComplete: done ? 2 : 1, lessons: 2, lessonsComplete: 2, lessonsThisWeek: 0 },
  sales: null,
});
const hub = {
  program: { id: PROG, name: 'Acme course', product: ACME }, practiceOpen: true, certificationOpen: false, courseComplete: true, salesComplete: null, preview: false,
  totals: { modules: 2, modulesComplete: 2 }, turnCap: 16,
  usage: { practice: { used: 0, limit: 5 }, certification: { used: 0, limit: 2 } },
  certificationPersonas: [], practicePersonas: [], myPracticePersonas: [], options: {},
  roles: ['CEO', 'CFO'].map((name) => ({ name, summary: '', goals: [], pains: [], measures: [] })),
  readiness: { overall: null, passMark: 80, dimensions: [] }, practice: { overall: null, calls: 0 }, certificationMissing: [], recommended: null, sessions: [],
};
const FEEDBACK = {
  heading: 'The four steps in your reply', model: 'I understand. What are you comparing it with?', source: 'ai',
  steps: STEPS.map((name, i) => ({ name, used: i < 3, note: i < 3 ? `Good: ${name}` : 'End with a question.' })),
};
const customer = (text) => ({ from: 'customer', text });
const learnerSays = (text) => ({ from: 'learner', text });

/** A small drill server: it keeps the chat, as the real one does. */
function server({ preview = false, feedback = FEEDBACK } = {}) {
  let turns = [customer('It is too expensive for us.')];
  const drill = (extra) => ({ success: true, drill: { id: preview ? null : 'd1', topic_id: 'price', status: 'active', end_reason: null, turns, feedback: null, preview, ...extra } });
  return {
    [SEND]: ({ text, drillId }) => {
      if (!preview && !drillId) turns = turns.slice(0, 1);
      turns = [...turns, learnerSays(text)];
      if (turns.length === 6) return drill({ status: 'done', end_reason: 'complete', feedback });
      turns = [...turns, customer(`Answer ${turns.length / 2}`)];
      return drill();
    },
    [END]: () => drill({ status: 'done', end_reason: 'learner_ended', feedback }),
  };
}
const open = (page, url, { drills = list(), routes = {}, view = course() } = {}) =>
  stubAdmin(page, {
    role: 'learner',
    routes: {
      'GET /learn/programs': { programs: [{ id: PROG, name: 'Acme course', type: 'sales', settings: {}, product: ACME }] },
      [COURSE]: view,
      [`${COURSE}/readiness`]: { program: { id: PROG, name: 'Acme course' }, totals: view.totals, certificate: null, scorecards: [], readiness: { overall: null, passMark: 80, dimensions: [], requirements: {}, scorecards: { practice: 0 } } },
      [`${COURSE}/roleplay`]: hub,
      [`GET ${DRILLS}`]: drills,
      'GET /learn/assistant/status': { used: 0, limit: 60 },
      ...routes,
    },
  }).then(async ({ calls }) => {
    await page.goto(url);
    return calls;
  });
const box = (page) => page.getByLabel('Your reply');
const say = async (page, text) => {
  await box(page).fill(text);
  await box(page).press('Enter');
};
const chat = (page) => page.getByRole('region', { name: 'Drill chat with the Finance head' });
const feedback = (page) => page.getByRole('region', { name: 'Your feedback' });
const band = (page) => page.getByRole('region', { name: 'Practise the basics' });

test('Practise lists the drills first: the result, "Again" or "Start", and one main button', async ({ page }) => {
  await open(page, PRACTISE);
  const rows = band(page).getByRole('listitem');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText('1. The words salespeople use: pitch in one or two sentences');
  await expect(rows.nth(0)).toContainText('Done · 4 of 4 steps');
  await expect(rows.nth(1)).toContainText('Finance head: “It is too expensive for us.”');
  await expect(band(page)).toContainText('do not count towards your readiness');
  await expect(band(page)).toContainText('13 of 15 drills left today');
  await expect(band(page).locator('.tq-btn.primary')).toHaveCount(1);
  const roles = await page.getByRole('heading', { name: 'Practise by role' }).boundingBox();
  expect((await band(page).boundingBox()).y).toBeLessThan(roles.y);
  await page.screenshot({ path: 'test-results/shots/l07-basics.png', fullPage: true });
  await band(page).getByRole('link', { name: /Start: drill 2/ }).click();
  await expect(page).toHaveURL(DRILL);
  await expect(page.getByRole('heading', { level: 1, name: 'Drill 2: the price is too high' })).toBeVisible();
});

test('a failed list does not take the page away; no drills, no list', async ({ page }) => {
  let ok = false;
  await open(page, PRACTISE, { drills: () => (ok ? list() : { status: 500, json: { success: false, message: 'The server is busy.' } }) });
  await expect(band(page)).toContainText('The drills could not be loaded', { timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'Practise by role' })).toBeVisible();
  ok = true;
  await band(page).getByRole('button', { name: 'Try again' }).click();
  await expect(band(page).getByRole('listitem')).toHaveCount(3);
});

test('a course without drills shows no list', async ({ page }) => {
  await open(page, PRACTISE, { drills: list({ topics: [] }) });
  await expect(page.getByRole('heading', { name: 'Practise by role' })).toBeVisible();
  await expect(band(page)).toHaveCount(0);
});

test('a whole drill: three messages, then the steps, a model reply and the next drill', async ({ page }) => {
  let results = 0;
  const calls = await open(page, DRILL, { drills: () => { results += 1; return list(); }, routes: server() });
  await expect(chat(page)).toContainText('It is too expensive for us.');
  await expect(chat(page)).toContainText('1 of 6 messages');
  await expect(page.getByRole('complementary', { name: 'Your goal' }).getByRole('listitem')).toHaveCount(4);
  await page.screenshot({ path: 'test-results/shots/l07-drill.png', fullPage: true });
  await say(page, 'I understand.');
  await expect(chat(page)).toContainText('Answer 1');
  await expect(chat(page)).toContainText('3 of 6 messages');
  await expect(box(page)).toHaveValue('');
  await say(page, 'What do you compare it with?');
  await expect(chat(page)).toContainText('Answer 2');
  await say(page, 'It saves hours.');
  await expect(feedback(page)).toContainText('3 of 4 steps used');
  await expect(feedback(page)).toBeFocused();
  await expect(feedback(page)).toContainText('4. Check · add this');
  await expect(feedback(page)).toContainText('End with a question.');
  await expect(feedback(page)).toContainText('What are you comparing it with?');
  await expect(feedback(page)).toContainText('The AI checked your messages');
  await expect(page.getByText('6 of 6 messages')).toBeVisible();
  expect(calls.map((c) => c.body)).toEqual([
    { text: 'I understand.' }, { text: 'What do you compare it with?', drillId: 'd1' }, { text: 'It saves hours.', drillId: 'd1' },
  ]);
  expect(results).toBeGreaterThan(1); // the list is read again, so Practise shows the new result
  await page.screenshot({ path: 'test-results/shots/l07-drill-feedback.png', fullPage: true });
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  // Dark text on the light green button, once the colours have faded over
  await expect(feedback(page).getByRole('link', { name: /Next drill/ })).toHaveCSS('color', 'rgb(10, 14, 12)');
  await page.screenshot({ path: 'test-results/shots/l07-drill-feedback-dark.png', fullPage: true });
  await feedback(page).getByRole('link', { name: /Next drill: Agreeing the next step/ }).click();
  await expect(page).toHaveURL(LAST);
  await expect(chat(page)).toContainText('Let me think about it.');
  await expect(chat(page)).toContainText('1 of 6 messages');
});

test('"End drill" gives feedback early, "Try again" starts afresh; with nothing said it goes back', async ({ page }) => {
  const calls = await open(page, DRILL, { routes: server({ feedback: { ...FEEDBACK, source: 'words' } }) });
  await say(page, 'I understand.');
  await expect(chat(page)).toContainText('Answer 1');
  await page.getByRole('button', { name: 'End drill' }).click();
  await expect(feedback(page)).toContainText('only looked for certain words');
  await expect(page.getByText('You ended the drill.')).toBeVisible();
  expect(calls.at(-1)).toEqual({ key: END, body: { drillId: 'd1' } });
  await feedback(page).getByRole('button', { name: 'Try again' }).click();
  await expect(chat(page)).toContainText('1 of 6 messages');
  const before = calls.length;
  await page.getByRole('button', { name: 'End drill' }).click();
  await expect(page).toHaveURL(`${PRACTISE}#basics`);
  await expect(band(page)).toBeInViewport();
  expect(calls.length).toBe(before);
});

test('a message that fails stays in the box, and a drill that ended elsewhere still gives its feedback', async ({ page }) => {
  const good = server();
  let answer = { status: 502, json: { success: false, message: 'The AI did not answer. Try again.' } };
  const calls = await open(page, DRILL, { routes: { ...good, [SEND]: (body) => answer || good[SEND](body) } });
  await say(page, 'I understand.');
  await expect(chat(page).getByRole('alert')).toContainText('The AI did not answer.');
  await expect(box(page)).toHaveValue('I understand.');
  await expect(chat(page)).toContainText('1 of 6 messages');
  await expect(page.getByRole('button', { name: 'Show my feedback' })).toHaveCount(0);
  answer = null;
  await box(page).press('Enter');
  await expect(chat(page)).toContainText('Answer 1');
  await expect(chat(page).getByRole('alert')).toHaveCount(0);
  answer = { status: 409, json: { success: false, message: 'This drill has ended.' } };
  await say(page, 'It saves hours.');
  await expect(chat(page).getByRole('alert')).toContainText('This drill has ended.');
  await page.getByRole('button', { name: 'Show my feedback' }).click();
  await expect(feedback(page)).toContainText('3 of 4 steps used');
  expect(calls.at(-1)).toEqual({ key: END, body: { drillId: 'd1' } });
});

test('the daily limit says when more open, on the list and in the drill', async ({ page }) => {
  await open(page, PRACTISE, { drills: list({ usage: { used: 15, limit: 15 } }) });
  await expect(band(page)).toContainText('You have done all 15 drills for today. More open at midnight (IST).');
  await expect(band(page).getByRole('link')).toHaveCount(0);
  await expect(band(page).getByRole('button', { name: /Start: drill 2/ })).toBeDisabled();
  await page.goto(DRILL);
  await expect(chat(page)).toContainText('More open at midnight (IST).');
  await box(page).fill('Hello');
  await expect(page.getByRole('button', { name: 'Send' })).toBeDisabled();
});

test('the last drill of the day can be finished, and then offers no new one', async ({ page }) => {
  let used = 14;
  const good = server();
  await open(page, DRILL, { drills: () => list({ usage: { used, limit: 15 } }), routes: { ...good, [SEND]: (b) => { used = 15; return good[SEND](b); } } });
  for (const [i, text] of ['One.', 'Two.', 'Three.'].entries()) {
    await say(page, text);
    if (i < 2) await expect(chat(page)).toContainText(`Answer ${i + 1}`);
  }
  await expect(feedback(page)).toContainText('More open at midnight (IST).');
  await expect(feedback(page).getByRole('button', { name: 'Try again' })).toHaveCount(0);
  await expect(feedback(page).getByRole('link', { name: 'Back to Practise' })).toBeVisible();
});

test('a locked drill says why and what opens it; an unknown one leads back', async ({ page }) => {
  await open(page, DRILL, { drills: list({ open: false }), view: course(false) });
  await expect(page.getByRole('heading', { name: 'Practise opens when Learning is finished' })).toBeVisible();
  await expect(page.getByText(/You have finished 1 of 2 modules/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Continue Product learning/ })).toBeVisible();
  await expect(box(page)).toHaveCount(0);
});

test('an unknown drill leads back to Practise', async ({ page }) => {
  await open(page, `${PRACTISE}/basics/nothing`);
  await expect(page.getByText('This drill is not here')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Go to Practise the basics' })).toHaveAttribute('href', `${PRACTISE}#basics`);
});

test("an admin's preview sends the chat along and says that it is not saved", async ({ page }) => {
  const calls = await open(page, DRILL, { drills: list({ preview: true, open: false, usage: { used: 15, limit: 15 } }), routes: server({ preview: true }) });
  await expect(page.getByText(/Preview: this drill is not saved/)).toBeVisible();
  await say(page, 'I understand.');
  await expect(chat(page)).toContainText('Answer 1');
  await say(page, 'Why?');
  await expect(chat(page)).toContainText('Answer 2');
  const first = [customer('It is too expensive for us.'), learnerSays('I understand.'), customer('Answer 1')];
  expect(calls.map((c) => c.body)).toEqual([{ text: 'I understand.' }, { text: 'Why?', turns: first }]);
  await page.getByRole('button', { name: 'End drill' }).click();
  await expect(feedback(page)).toBeVisible();
  expect(calls.at(-1).body).toEqual({ turns: [...first, learnerSays('Why?'), customer('Answer 2')] });
});

test('phone: nothing is wider than the screen, and the feedback comes into view', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, PRACTISE, { routes: server() });
  await expect(band(page)).toBeVisible();
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await wide()).toBeLessThanOrEqual(0);
  await band(page).getByRole('link', { name: /Start: drill 2/ }).click();
  await say(page, 'I understand.');
  await expect(chat(page)).toContainText('Answer 1');
  expect(await wide()).toBeLessThanOrEqual(0);
  await page.screenshot({ path: 'test-results/shots/l07-drill-phone.png', fullPage: true });
  await page.getByRole('button', { name: 'End drill' }).click();
  await expect(feedback(page)).toBeInViewport();
});
