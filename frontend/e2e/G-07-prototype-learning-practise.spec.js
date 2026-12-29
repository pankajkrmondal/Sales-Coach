import { test, expect } from './fixtures.js';

/**
 * G-07: one Learning stage, drills and the role play chat, in the Phase 1 prototype (21 Dec 2026;
 * docs/super-admin/features/G-07-learning-and-practise.md, approved images in docs/g07-design).
 * Three stages: Learning (Product learning, then Sales learning), Practise, Certification.
 * Practise has the drills of "Practise the basics" (warm-ups) and "Practise by role" (scored
 * conversations). No backend: the prototype keeps example data in the browser, and its buyers
 * follow a script (roleplayData.js).
 */

const HOME = '/prototype/learn';
const SALES = `${HOME}/sales`;
const PRACTISE = `${HOME}/practise`;

async function signIn(page, role = 'User') {
  await page.goto('/prototype');
  await page.getByRole('button', { name: `Sign in as ${role}` }).click();
  await expect(page.getByRole('navigation', { name: 'Main menu' })).toBeVisible();
}

const setStage = async (page, value) => {
  await page.locator('#proto-stage').selectOption(value);
  await expect(page.locator('#proto-stage')).toHaveValue(value);
};
const menu = (page) => page.getByRole('navigation', { name: 'Main menu' });
const menuLink = (page, name, exact = false) => menu(page).getByRole('link', { name, exact });
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('sc.prototype.v1')));
const learner = async (page) => (await saved(page)).learner;
const reply = (page) => page.getByRole('textbox', { name: 'Your reply' });

/**
 * Sends a message and waits for the buyer's answer: the scripted buyer "types" for a moment, and
 * a message sent while it types is not taken (as in the app).
 */
async function say(page, text) {
  await expect(reply(page)).toBeVisible();
  const bubbles = page.locator('.tq-chatlog .tq-msg .bub');
  const before = await bubbles.count();
  await reply(page).fill(text);
  await page.keyboard.press('Enter');
  await expect(bubbles).toHaveCount(before + 2);
  await expect(page.locator('.tq-dots')).toHaveCount(0);
}

test('1. one Learning stage: the menu group folds, and Home says stage 1 of 3', async ({ page, consoleErrors }) => {
  await signIn(page);
  await expect(page.getByText('You are in stage 1 of 3: Learning. Finish Product learning to open Sales learning.')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Your stages' }).locator('> li')).toHaveCount(3);
  await expect(menuLink(page, 'Learning', true)).toBeVisible();
  await expect(menuLink(page, 'Product learning')).toBeVisible();
  await expect(menuLink(page, 'Sales learning, locked')).toBeVisible();

  // The chevron hides and shows the two parts (Harish's check, 21 Dec)
  const toggle = menu(page).getByRole('button', { name: 'Hide the parts of Learning' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await toggle.click();
  await expect(menuLink(page, 'Product learning')).toHaveCount(0);
  await expect(menuLink(page, 'Sales learning, locked')).toHaveCount(0);
  await menu(page).getByRole('button', { name: 'Show the parts of Learning' }).click();
  await expect(menuLink(page, 'Product learning')).toBeVisible();

  await setStage(page, 'sales');
  await expect(page.getByText('You are in stage 1 of 3: Learning. Finish Sales learning to open Practise.')).toBeVisible();
  await expect(menuLink(page, 'Product learning, done')).toBeVisible();
  await expect(menuLink(page, 'Sales learning, 3 of 5')).toBeVisible();
  await page.goto(SALES);
  await expect(page.getByText('Stage 1 of 3 · Learning · Sales learning')).toBeVisible();
  await expect(page.getByText('Hands-on practice is in Practise')).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test('2. a topic is Learn it, See it and the quiz; an old Try it link opens See it', async ({ page, consoleErrors }) => {
  await signIn(page);
  await setStage(page, 'sales');
  await page.goto(`${SALES}/objection/learn`);
  await expect(page.locator('.tq-rail > li')).toHaveCount(3);
  await expect(page.getByText('Step 1 of 3 · Learn it')).toBeVisible();
  await page.getByRole('button', { name: 'Mark as read and continue' }).click();
  await expect(page.getByRole('heading', { name: 'See it: the customer already has something' })).toBeVisible();
  // Practise is not open yet: the drill is named, without a link
  await expect(page.getByText('Try it out loud in Practise')).toBeVisible();
  await expect(page.getByText('When Sales basics is finished, Practise has a short AI chat for this topic')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Start the drill' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Go to the quiz' }).click();
  await expect(page.getByRole('button', { name: 'Start the quiz' })).toBeVisible();
  expect((await learner(page)).sales.steps.objection).toEqual(['learn', 'see']);

  await page.goto(`${SALES}/objection/try`);
  await expect(page).toHaveURL(/\/sales\/objection\/see$/);
  await expect(page.getByRole('heading', { name: 'See it: the customer already has something' })).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test('3. Practise stays locked until both parts of Learning are done, also by address', async ({ page, consoleErrors }) => {
  await signIn(page);
  await expect(menuLink(page, 'Practise, locked')).toBeVisible();
  for (const path of [PRACTISE, `${PRACTISE}/basics/objection`, `${PRACTISE}/role/cfo`]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: 'Practise opens when Learning is finished' })).toBeVisible();
  }
  await setStage(page, 'sales');
  await page.goto(`${PRACTISE}/role/cfo`);
  await expect(page.getByRole('heading', { level: 1, name: 'Practise opens when Learning is finished' })).toBeVisible();
  expect((await saved(page)).activity[0].action).toBe('Tried to start a practice call with Nandita Kulkarni: refused, Practise opens when Learning is finished');

  // Once open, See it links to the topic's drill
  await setStage(page, 'practise');
  await page.goto(`${SALES}/objection/see`);
  await page.getByRole('link', { name: 'Start the drill' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Drill 4: the price is too high' })).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test('4. a drill: the chat, feedback on the steps, saved without changing readiness', async ({ page, consoleErrors }) => {
  await signIn(page);
  await setStage(page, 'practise');
  const before = await learner(page);
  await page.goto(PRACTISE);
  await expect(page.getByRole('heading', { name: 'Practise the basics' })).toBeVisible();
  await expect(page.getByText('Done · 4 of 4 steps')).toBeVisible();
  await page.getByRole('link', { name: 'Start: drill 4. Answering an objection: the price is too high' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Drill 4: the price is too high' })).toBeVisible();
  await expect(page.getByText('Warm-up · does not count towards readiness')).toBeVisible();
  await expect(page.locator('.tq-chathead .count')).toHaveText('1 of 6 messages');
  await expect(page.getByRole('heading', { name: 'Answer the objection in four steps' })).toBeVisible();
  await say(page, 'I understand. What are you comparing the price with?');
  await expect(page.getByText('Our spreadsheets. They cost us nothing.')).toBeVisible();
  await expect(page.locator('.tq-chathead .count')).toHaveText('3 of 6 messages');
  // The buyer's last line ends the drill
  await reply(page).fill('Spreadsheets take your team hours every week. MeraWork fills the timesheets from the recorded time.');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Your feedback' })).toBeVisible();
  await expect(page.getByText('3 of 4 steps used')).toBeVisible();
  await expect(page.getByText('4. Check · add this')).toBeVisible();
  await expect(page.getByText('The buyer ended the chat. Your feedback is ready.')).toBeVisible();
  await expect(page.getByText('5 of 6 messages')).toBeVisible();

  const after = await saved(page);
  expect(after.learner.drills.objection).toMatchObject({ best: 3, last: 3, of: 4, tries: 1 });
  expect(after.learner.skills).toEqual(before.skills);
  expect(after.learner.calls).toHaveLength(before.calls.length);
  expect(after.activity[0].action).toBe('Did the drill "the price is too high": 3 of 4 steps used');

  // Try again starts a fresh chat; End drill with nothing said goes back to Practise
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('.tq-chathead .count')).toHaveText('1 of 6 messages');
  await page.getByRole('button', { name: 'End drill' }).click();
  await expect(page).toHaveURL(/\/learn\/practise#basics$/);
  await expect(page.getByText('Done · 3 of 4 steps').nth(1)).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test('5. a role play: concerns raised and settled, the sentiment moving, the scorecard and review', async ({ page, consoleErrors }) => {
  test.slow();
  await signIn(page);
  await setStage(page, 'practise');
  const before = await learner(page);
  await page.goto(PRACTISE);
  await expect(page.getByRole('heading', { name: 'Practise by role' })).toBeVisible();
  await expect(page.locator('.tq-roles > *')).toHaveCount(5);
  await expect(page.getByText(/^Recommended for you: /)).toBeVisible();
  await page.getByRole('link', { name: /^Practise with the CFO, Nandita Kulkarni/ }).click();

  await expect(page).toHaveURL(/\/learn\/practise\/role\/cfo$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Nandita Kulkarni' })).toBeVisible();
  await expect(page.locator('.tq-rp-side')).toContainText('0 of 16 messages used');
  const stages = page.getByRole('list', { name: 'Stages of the conversation' });
  await expect(stages.locator('[aria-current="step"]')).toContainText('Discovery · now');
  const concerns = page.getByRole('region', { name: 'Concerns' });
  await expect(concerns).toContainText('None raised yet');

  await say(page, 'Thanks. Before I explain anything, how do you track the hours your team works today?');
  await expect(page.getByText('▲ That landed well')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Buyer sentiment: Interested, 3 of 4' })).toBeVisible();
  await expect(concerns).toContainText('1 raised · 0 settled');
  // Passing over the concern she just raised cools her
  await say(page, 'OK, noted.');
  await expect(page.getByText('▼ That cooled the buyer')).toBeVisible();
  await say(page, 'MeraWork records the work time, so the timesheet fills in by itself and billing goes out on time.');
  await expect(concerns).toContainText('2 raised · 1 settled');
  await expect(stages.locator('[aria-current="step"]')).toContainText('Pitch · now');
  await say(page, 'It is ₹400 per person per month, and it saves each team lead about two hours a week.');
  await say(page, 'Most teams see it back in the first month, because bills go out sooner.');
  await expect(concerns).toContainText('Is this spying on employees?');
  await expect(concerns).toContainText('Still open: address this before you close');
  await say(page, 'A fair question. What matters most to them: what is recorded, or who can see it?');
  await page.getByRole('button', { name: 'Realistic reply' }).click();
  await say(page, 'I understand. You decide who can see what, and I can send our privacy page for your team leads. Would that settle it?');
  await expect(concerns).toContainText('3 raised · 3 settled');
  // The hidden concern comes out only when asked about
  await say(page, 'Before that, is anything else holding you back?');
  await expect(page.getByText('We tried a tool last year, and nobody used it after a month.').first()).toBeVisible();
  await reply(page).fill('We run a two-week pilot with one team, and our team helps with the setup. Shall I book it for Tuesday?');
  await page.keyboard.press('Enter');

  await expect(page.getByRole('heading', { level: 1, name: 'Your scorecard: Nandita Kulkarni, CFO' })).toBeVisible();
  await expect(page.getByText('Nandita agreed a next step.')).toBeVisible();
  const review = page.getByRole('region', { name: 'Buyer concerns review' });
  await expect(review).toContainText('4 settled · 0 left open · 0 not uncovered');
  await expect(page.getByText('Your readiness now')).toBeVisible();

  const after = await saved(page);
  expect(after.learner.calls).toHaveLength(before.calls.length + 1);
  expect(after.learner.calls.at(-1).buyer).toBe('nandita');
  expect(after.learner.skills).not.toEqual(before.skills);
  expect(after.activity[0].action).toMatch(/^Finished a practice call with Nandita Kulkarni: score \d+$/);
  expect(after.activity.some((a) => a.action === 'Rated a reply of Nandita Kulkarni in a practice call: Realistic reply')).toBe(true);
  expect(consoleErrors).toEqual([]);
});

test('5b. a role play ended early: the pace tip, open and hidden concerns in the review, an old call link', async ({ page, consoleErrors }) => {
  test.slow();
  await signIn(page);
  await setStage(page, 'practise');
  // The Home band and old links to a call open the role page of that buyer
  await page.goto(`${PRACTISE}?buyer=rohan`);
  await expect(page).toHaveURL(/\/learn\/practise\/role\/ceo$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Rohan Deshmukh' })).toBeVisible();

  for (let i = 0; i < 12; i += 1) await say(page, 'Tell me more about how your managers plan the week.');
  await expect(page.locator('.tq-rp-side')).toContainText('12 of 16 messages used');
  await expect(page.getByText('4 messages left.')).toBeVisible();

  await page.getByRole('button', { name: 'End conversation' }).click();
  await expect(page.getByText('End this conversation?')).toBeVisible();
  await page.locator('.ant-popconfirm').getByRole('button', { name: 'End conversation' }).click();
  await expect(page.getByText('You ended the conversation.')).toBeVisible();
  const review = page.getByRole('region', { name: 'Buyer concerns review' });
  await expect(review).toContainText('0 settled · 3 left open · 1 not uncovered');
  await expect(review).toContainText('Not uncovered');
  await expect(review).toContainText('What would settle it: Offer a one-page summary and a demo date before the board meeting.');
  expect(consoleErrors).toEqual([]);
});

test('6. admin: one Learning count for both parts, and a preview drill saves nothing', async ({ page, consoleErrors }) => {
  await signIn(page, 'Company Admin');
  // Mera Work: 7 in Product learning, 3 in Sales learning, and Asha (Product learning)
  await expect(page.locator('.tq-stagecard')).toHaveCount(5);
  await expect(page.locator('.tq-stagecard').filter({ has: page.getByText('Learning', { exact: true }) }).locator('.n')).toHaveText('11');
  await expect(page.locator('.tq-stagecard').filter({ hasText: 'Sales training' })).toHaveCount(0);

  await setStage(page, 'practise');
  const before = await learner(page);
  await page.goto(`${PRACTISE}/basics/words`);
  await expect(page.getByRole('heading', { level: 1, name: 'Drill 1: pitch in one or two sentences' })).toBeVisible();
  await say(page, 'Your team types hours from memory. MeraWork gives you accurate hours for payroll.');
  await reply(page).fill('Would a short demo on Tuesday help?');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Preview: this drill is not saved.')).toBeVisible();
  expect(await learner(page)).toEqual(before);
  expect(consoleErrors).toEqual([]);
});

// G-07 step 6 (21 Dec): the Super Admin's AI buyers tab, a look-only copy of the real one (F-25, G-03, G-04)
test('7. the AI buyers tab: roles, buyers with their mood, the objections, and nothing is saved', async ({ page, consoleErrors }) => {
  await signIn(page, 'Super Admin');
  const before = await saved(page);
  await page.goto('/prototype/admin/products/merawork?view=review');
  const tab = page.getByRole('navigation', { name: 'Tracks of this product' }).getByRole('link', { name: /AI buyers/ });
  await expect(tab).toContainText('8 buyers · 211 objections');
  await tab.click();
  await expect(tab).toHaveAttribute('aria-current', 'page');
  await expect(page.getByText('Who learners practise with, and the objections they raise. Learners meet only approved buyers.')).toBeVisible();

  // Practise by role: the five roles, each with its practice buyer
  const roles = page.getByRole('list', { name: 'Learners can practise with (5)' });
  await expect(roles.locator('> li')).toHaveCount(5);
  await expect(roles).toContainText('Nandita Kulkarni');

  // The buyers: five practice buyers and three certification buyers; Rohan plays Tough
  await expect(page.getByRole('heading', { name: 'AI buyers · 8 buyers · 8 approved' })).toBeVisible();
  await expect(page.getByText('CEO at Kestrelway Interiors, Pune · Practice buyer · Tough mood · 14 calls')).toBeVisible();
  await page.getByRole('button', { name: 'Edit buyer Rohan Deshmukh' }).click();
  const form = page.getByRole('form', { name: 'Edit AI buyer Rohan Deshmukh' });
  await expect(form.getByText('How the buyer plays')).toBeVisible();
  await expect(form.getByLabel('Mood')).toHaveValue('tough');
  await expect(form.getByRole('group', { name: /^Hidden objection \d$/ })).toHaveCount(4);
  await form.getByRole('button', { name: 'Save buyer' }).click();
  await expect(page.getByText(/In the app this saves Rohan Deshmukh.*Look only: nothing changed\./)).toBeVisible();
  await form.getByRole('button', { name: 'Close' }).click();

  // Retire asks first, as in the app, then changes nothing
  await page.getByRole('button', { name: 'Retire buyer Meera Iyer' }).click();
  await page.getByRole('button', { name: 'Retire', exact: true }).click();
  await expect(page.getByText(/In the app Meera Iyer is retired.*Look only: nothing changed\./)).toBeVisible();

  // The objections: search and category filter the examples
  await page.getByRole('searchbox', { name: 'Search the objections' }).fill('data');
  await expect(page.getByText('3 objections match')).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search the objections' }).fill('');
  await page.getByLabel('Category').selectOption('price');
  await expect(page.getByText('2 objections match')).toBeVisible();

  // What the AI builds buyers from: the default presets, each built
  await page.getByRole('button', { name: 'Show the buyer presets' }).click();
  await expect(page.getByRole('list', { name: 'Buyer presets' }).locator('> li')).toHaveCount(8);
  await expect(page.getByText('Built: Imran Sheikh')).toBeVisible();

  expect(await saved(page)).toEqual(before);
  expect(consoleErrors).toEqual([]);
});
