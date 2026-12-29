import { test, expect } from './fixtures.js';
import { PID, PROG, product, stubAdmin } from './adminStub.js';

/**
 * G-02: every product without its own Sales training gets the default, with its name. The API is stubbed
 * (adminStub.js), so this spec writes no data and needs no backend.
 * - Super Admin, Sales track: the card says Default or Own content, with the right note.
 * - Learner (a product called Acme): the Beta lines name the Acme sales team, not MeraWork's.
 */
const topic = (id, title) => ({
  id,
  title,
  note: `${title} note`,
  learned: title,
  learn: { blocks: [{ t: 'p', text: `${title} lesson.` }], remember: 'ask first.' },
  see: { title: `See it: ${title}`, who: 'HR head', text: 'What does Acme do for a team like mine?', good: { text: 'Good.', why: 'Why.' }, poor: { text: 'Poor.', why: 'Why.' }, note: ['Used:', 'one.'] },
  tryIt: { title: `Try it: ${title}`, who: 'Sales head', text: 'Tell me quickly.', choices: ['One?', 'Two', 'Three'], heading: 'Parts', steps: ['A question'] },
  quiz: [{ q: 'A question?', options: ['Yes', 'No'] }],
});

const CALLING = {
  id: 'calling',
  name: 'Calling',
  purpose: 'sales',
  required: false,
  beta: true,
  icon: 'phone',
  text: 'What to say on a sales call, from hello to the next step.',
  short: ['Opening'],
  topics: [{ title: 'Opening the call', note: 'Say who you are and why you are calling.' }],
  example: {
    title: 'Opening the call',
    icon: 'calls',
    sub: 'See it · an example call',
    call: [['you', 'Hello, this is Asha from Acme. Is this a good time for two minutes?'], ['buyer', 'Two minutes is fine.']],
    why: [['Asks for time first', 'The customer agrees to talk.']],
  },
};

/** GET /learn/programs/:id/sales, as salesView returns it. */
const sales = (origin, { isAdmin = true } = {}) => ({
  available: true,
  isAdmin,
  origin,
  steps: [
    { key: 'learn', name: 'Learn it', minutes: 4, note: 'A short lesson.' },
    { key: 'see', name: 'See it', minutes: 2, note: 'A customer’s words.' },
    { key: 'try', name: 'Try it', minutes: 3, note: 'You reply.' },
    { key: 'quiz', name: 'Quiz', note: '5 questions.' },
  ],
  basics: { id: 'basics', name: 'Sales basics', passMark: 80, topics: [topic('words', 'The words salespeople use'), topic('steps', 'The steps of a sale')] },
  beta: [CALLING],
  progress: {},
});

const see = (page) => page.getByRole('complementary', { name: 'What learners see in Sales training' });

test.describe('G-02: the Sales track says where Sales training comes from', () => {
  test('a product with the default: the Default pill and its note', async ({ page, consoleErrors }) => {
    await stubAdmin(page, { sales: sales('default') });
    await page.goto(`/admin/products/${PID}?view=tracks&track=sales`);
    await expect(see(page).getByRole('list', { name: 'Topics of Sales basics' })).toContainText('1. The words salespeople use');
    await expect(see(page).locator('.tq-chead .tq-pill')).toHaveText('Default');
    await expect(see(page)).toContainText('Every product gets this Sales training, with its name. Editing comes with Tracks.');
    await expect(see(page)).not.toContainText('Set in a data file');
    await expect(page.getByText('Learners do not see these modules while the product has Sales training')).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('MeraWork (its own file): Own content and the data file note', async ({ page }) => {
    await stubAdmin(page, { products: [product('live', { name: 'MeraWork', slug: 'merawork' })], sales: sales('file') });
    await page.goto(`/admin/products/${PID}?view=tracks&track=sales`);
    await expect(see(page).locator('.tq-chead .tq-pill')).toHaveText('Own content');
    await expect(see(page)).toContainText('Set in a data file for now; editing comes with Tracks.');
    await expect(see(page)).not.toContainText('Every product gets this Sales training');
  });
});

test.describe('G-02: learners read the product\'s own sales team', () => {
  const ACME = { id: 'acme-id', name: 'Acme', slug: 'acme' };
  /** A learner of Acme who finished Product learning, so Sales training is open. */
  const learner = (page) =>
    stubAdmin(page, {
      role: 'learner',
      sales: sales('default', { isAdmin: false }),
      routes: {
        'GET /learn/programs': { programs: [{ id: PROG, name: 'Acme sales training', type: 'course', settings: {}, product: ACME }] },
        [`GET /learn/programs/${PROG}`]: {
          program: { id: PROG, name: 'Acme sales training', product: ACME, settings: {}, product_id: ACME.id },
          isAdmin: false,
          modules: [{ id: 'm1', sort_order: 1, title: 'Meet Acme', kind: 'product', summary: '', objectives: [], unlocked: true, complete: true, lessonsDone: 1, lessonsTotal: 1, hasQuiz: false, quizPassed: false, lessons: [{ id: 'l1', sort_order: 1, title: 'What it does', completed: true }], quiz: null }],
          totals: { modules: 1, modulesComplete: 1, lessons: 1, lessonsComplete: 1, lessonsThisWeek: 0 },
          sales: { topics: 2, passed: 0, complete: false },
        },
      },
    });

  // 23 Dec 2026: "More ways to sell" (Calling, Emails) left Sales learning.
  // RETIRED: 'Sales training: "The final list comes from the Acme sales team."'
  test('Sales learning: the topics, no early previews, and no other product named', async ({ page }) => {
    await learner(page);
    await page.goto(`/learn/programs/${PROG}/sales`);
    await expect(page.getByRole('heading', { name: 'How a topic works' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'More ways to sell' })).toHaveCount(0);
    await expect(page.getByText(/MeraWork/)).toHaveCount(0);
  });

  test('a Beta preview (Calling): "…with input from the Acme sales team."', async ({ page }) => {
    await learner(page);
    await page.goto(`/learn/programs/${PROG}/sales/more/calling`);
    await expect(page.getByText(/Topics and examples will change with input from the Acme sales team\./)).toBeVisible();
    await expect(page.getByText(/MeraWork/)).toHaveCount(0);
  });
});
