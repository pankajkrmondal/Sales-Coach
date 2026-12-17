import { test, expect } from './fixtures.js';

/**
 * F-18: Sales training in the Phase 1 prototype (learner side, 17 Dec 2026).
 * Product learning, Sales training, Practise, Certification. No backend: the prototype
 * keeps example data in the browser and never calls the API.
 */

const HOME = '/prototype/learn';
const SALES = `${HOME}/sales`;

/** Right answers of each topic quiz, by the text of the choice. */
const ANSWERS = {
  words: ['A person or company that may want to buy', 'A short reason why the product helps this customer', 'An objection', 'The person who can say yes', 'A follow-up'],
  steps: ['Contact', 'Ask about their work, and listen', 'When you know what the customer needs', 'Agree', 'Go back to Discover and ask'],
  questions: ['How do you collect timesheets today?', 'To check a fact', 'Wait for the answer', 'To learn what the customer needs', 'What do those two days cost you?'],
  objection: ['The customer needs to know something more', 'Time', 'Listen, Ask, Answer, Check', 'Show that you heard them, then ask what they compare it with', 'That you will check and come back with it'],
  'next-step': ['An action and a date', 'A 15-minute demo on Tuesday at 11', 'It is easy to choose one', 'A demo with their team', 'Wait for their answer'],
};
/** Right answers of the example quiz that most modules share. */
const MODULE_ANSWERS = [
  'Ask how much time the team spends filling in and checking them',
  'An agreed next step',
  'Find out what the buyer needs',
  'Hours saved and billing accuracy, in numbers',
  "Say you'll check and come back with it",
];
const TOPICS = Object.keys(ANSWERS);

async function signIn(page, role = 'User') {
  await page.goto('/prototype');
  await page.getByRole('button', { name: `Sign in as ${role}` }).click();
  await expect(page.getByRole('navigation', { name: 'Main menu' })).toBeVisible();
}

const setStage = (page, value) => page.locator('#proto-stage').selectOption(value);
const menuLink = (page, name) => page.getByRole('navigation', { name: 'Main menu' }).getByRole('link', { name });
const learner = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('sc.prototype.v1')).learner);

/** Learn it, See it, Try it: from the first step of a topic to its quiz. */
async function takeSteps(page) {
  await page.getByRole('button', { name: 'Mark as read and continue' }).click();
  await page.getByRole('button', { name: 'Try it yourself' }).click();
  await page.locator('input[name="reply"]').first().check();
  await page.getByRole('button', { name: 'Get feedback' }).click();
  await expect(page.getByRole('heading', { name: 'Your feedback' })).toBeVisible();
  await page.getByRole('button', { name: 'Go to the quiz' }).click();
}

async function takeQuiz(page, answers) {
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  for (let i = 0; i < answers.length; i += 1) {
    await page.getByRole('radio', { name: answers[i], exact: true }).check();
    await page.getByRole('button', { name: i === answers.length - 1 ? 'Submit answers' : 'Next' }).click();
  }
}

test('Sales training is locked until Product learning is finished, also by its address', async ({ page, consoleErrors }) => {
  await signIn(page);
  await expect(page.getByText('You are in stage 1 of 4: Product learning.')).toBeVisible();
  await expect(menuLink(page, 'Sales training, locked')).toBeVisible();

  for (const path of [SALES, `${SALES}/words/learn`, `${SALES}/calling`]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: 'Sales training opens when Product learning is finished' })).toBeVisible();
    await expect(page.getByText('You have finished 2 of 13 modules.')).toBeVisible();
  }
  await page.goto(`${HOME}/practise`);
  await expect(page.getByRole('heading', { level: 1, name: 'Practise opens when Sales training is finished' })).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test('passing the last module quiz opens Sales training', async ({ page, consoleErrors }) => {
  await signIn(page);
  // Put Asha one quiz away from finishing Product learning
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('sc.prototype.v1'));
    for (let n = 1; n <= 13; n += 1) {
      s.learner.read[n] = [0, 1, 2, 3];
      if (n < 13) s.learner.quiz[n] = { best: 80, tries: 1, passed: true, last: 80 };
    }
    localStorage.setItem('sc.prototype.v1', JSON.stringify(s));
  });
  await page.goto(`${HOME}/quiz/13`);
  await takeQuiz(page, MODULE_ANSWERS);
  await expect(page.getByRole('heading', { name: 'Passed: 100%' })).toBeVisible();
  await page.getByRole('link', { name: 'Go to Sales training' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Learn how to sell' })).toBeVisible();
  expect((await learner(page)).finished.learning).toBeTruthy();
  expect(consoleErrors).toEqual([]);
});

test('all five topics in order, then Practise opens', async ({ page, consoleErrors }) => {
  test.slow();
  await signIn(page);
  // Product learning off starts Sales training from its first topic
  await page.getByRole('checkbox', { name: 'Product learning' }).uncheck();
  await page.getByRole('link', { name: 'Start the topic' }).click();

  for (const [i, id] of TOPICS.entries()) {
    await expect(page).toHaveURL(new RegExp(`/sales/${id}/learn$`));
    await takeSteps(page);
    await takeQuiz(page, ANSWERS[id]);
    await expect(page.getByRole('heading', { name: 'Passed: 100%' })).toBeVisible();
    if (i < TOPICS.length - 1) await page.getByRole('link', { name: 'Start the next topic' }).click();
  }
  await expect(page.getByText('Practise is open.')).toBeVisible();
  await page.getByRole('link', { name: 'See what opens next' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Sales training is finished' })).toBeVisible();
  await page.getByRole('link', { name: 'Go to Practise' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Practise selling' })).toBeVisible();
  await expect(page.getByText('Stage 2 of 3 · Practise')).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test('a failed quiz starts the topic again, and progress is kept after a reload', async ({ page, consoleErrors }) => {
  await signIn(page);
  await setStage(page, 'sales');
  await expect(page.getByText('You are in stage 2 of 4: Sales training.')).toBeVisible();
  await page.getByRole('link', { name: 'Start the topic' }).click();

  // A later step or topic does not open by its address
  await page.goto(`${SALES}/objection/quiz`);
  await expect(page.getByRole('heading', { name: '“Quiz” is not open yet' })).toBeVisible();
  await page.goto(`${SALES}/next-step/learn`);
  await expect(page.getByRole('heading', { name: 'Topic 5 is locked' })).toBeVisible();

  await page.goto(`${SALES}/objection/learn`);
  await page.getByRole('button', { name: 'Mark as read and continue' }).click();
  await expect(page.getByRole('heading', { name: 'See it: the customer already has something' })).toBeVisible();
  await page.reload();
  expect((await learner(page)).sales.steps.objection).toEqual(['learn']);

  // A reply in the learner's own words: two of the four steps used
  await page.getByRole('button', { name: 'Try it yourself' }).click();
  await page.getByRole('radio', { name: 'Write my own' }).check();
  await expect(page.getByRole('button', { name: 'Get feedback' })).toBeDisabled();
  await page.getByLabel('Your own reply').fill('I understand. MeraWork gives you accurate hours for payroll and billing, so your team does not have to type them in.');
  await page.getByRole('button', { name: 'Get feedback' }).click();
  await expect(page.getByText('2 of 4 used')).toBeVisible();
  await page.getByRole('button', { name: 'Go to the quiz' }).click();

  const wrong = ['The call is over', 'Price', 'Listen, Ask, Answer, Check', 'Offer a discount', 'Your best guess'];
  await takeQuiz(page, wrong);
  await expect(page.getByRole('heading', { name: '20%: not yet' })).toBeVisible();
  await page.getByRole('button', { name: 'Go through the topic again' }).click();
  await takeSteps(page);
  await takeQuiz(page, ANSWERS.objection);
  await expect(page.getByRole('heading', { name: 'Passed: 100%' })).toBeVisible();
  await page.reload();
  expect((await learner(page)).sales.quiz.objection).toMatchObject({ best: 100, tries: 2, passed: true });
  await page.goto(SALES);
  await expect(page.getByText('4 of 5 topics done')).toBeVisible();

  // Failing a passed quiz later takes nothing away
  await page.goto(`${SALES}/objection/quiz`);
  await takeQuiz(page, wrong);
  await expect(page.getByText('You passed this quiz before, with 100%.')).toBeVisible();
  await page.goto(`${SALES}/next-step/learn`);
  await expect(page.getByRole('heading', { level: 1, name: 'Agreeing the next step' })).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test('Product learning off: three stages and no Product learning in the menu', async ({ page, consoleErrors }) => {
  await signIn(page);
  await page.getByRole('checkbox', { name: 'Product learning' }).uncheck();
  await expect(page.getByText('You already know MeraWork, so you start with stage 1 of 3: Sales training.')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Your stages' }).getByRole('listitem')).toHaveCount(3);
  await expect(menuLink(page, 'Product learning')).toHaveCount(0);
  await page.goto(`${HOME}/lesson/1/0`);
  await expect(page.getByRole('heading', { name: 'Product learning is switched off for you' })).toBeVisible();

  await page.getByRole('checkbox', { name: 'Product learning' }).check();
  await page.goto(HOME);
  await expect(page.getByRole('list', { name: 'Your stages' }).locator('> li')).toHaveCount(4);
  await expect(menuLink(page, 'Product learning')).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test('the Beta pages change no progress', async ({ page, consoleErrors }) => {
  await signIn(page);
  await setStage(page, 'sales');
  await page.goto(SALES);
  const before = await learner(page);
  for (const name of ['Calling', 'Emails']) {
    await page.getByRole('link', { name: `Preview ${name}` }).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await expect(page.getByText('This is an early preview.')).toBeVisible();
    await page.locator('.tq-crumb').getByRole('link', { name: 'Sales training' }).click();
  }
  expect(await learner(page)).toEqual(before);
  expect(consoleErrors).toEqual([]);
});

test('an admin previewing can open every topic and saves nothing', async ({ page, consoleErrors }) => {
  await signIn(page, 'Company Admin');
  const before = await learner(page);
  await page.goto(`${SALES}/next-step/learn`);
  await page.getByRole('button', { name: 'Go to See it' }).click();
  await page.getByRole('button', { name: 'Try it yourself' }).click();
  await page.locator('input[name="reply"]').first().check();
  await page.getByRole('button', { name: 'Get feedback' }).click();
  await page.getByRole('button', { name: 'Go to the quiz' }).click();
  await takeQuiz(page, ANSWERS['next-step']);
  await expect(page.getByText('Preview: this result is not saved.')).toBeVisible();
  expect(await learner(page)).toEqual(before);
  expect(consoleErrors).toEqual([]);
});

test('each stage in the chip opens its pages, and the admin counts add up', async ({ page, consoleErrors }) => {
  await signIn(page);
  for (const [stage, text] of [
    ['learning', 'You are in stage 1 of 4: Product learning.'],
    ['sales', 'You are in stage 2 of 4: Sales training.'],
    ['practise', 'You are in stage 3 of 4: Practise.'],
    ['cert', 'You are in stage 4 of 4: Certification.'],
    ['certified', 'You are certified.'],
  ]) {
    await page.goto(HOME);
    await setStage(page, stage);
    await expect(page.locator('#proto-stage')).toHaveValue(stage);
    await expect(page.getByText(text).first()).toBeVisible();
  }
  await page.goto(`${HOME}/certification`);
  await expect(page.getByRole('row', { name: /Sales training 5 topics/ })).toBeVisible();

  await page.locator('#proto-role').selectOption('company_admin');
  // Scoped to the counts: 23 example learners and Asha
  const counts = await page.locator('.tq-stagecard .n').allTextContents();
  expect(counts).toHaveLength(6);
  expect(counts.reduce((sum, n) => sum + Number(n), 0)).toBe(24);
  await expect(page.locator('.tq-stagecard').filter({ hasText: 'Sales training' }).locator('.n')).toHaveText('3');
  expect(consoleErrors).toEqual([]);
});
