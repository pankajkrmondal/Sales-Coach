import { test, expect } from './fixtures.js';
import { PID, courseModules, product, stubAdmin } from './adminStub.js';

/**
 * G-06, package 6F: customer profiles are edited or written again by the AI, and "Ask for changes" on a module in
 * Review sends a note and the chosen lessons to the AI. The API is stubbed: no data is written and no AI is called.
 */
const PROFILE = {
  summary: 'Runs finance.', pains: ['Late reports', 'No overview'], goals: ['Close faster'], measures: [], proof_points: [],
  objections: [{ objection: 'Too expensive', supported_answer: 'It pays back in a year.' }], faqs: [{ question: 'Is it safe?', answer: 'Yes.' }],
};
const customer = (more = {}) => ({ id: 's1', dimension: 'role', name: 'CFO', status: 'approved', source_url: null, profile: PROFILE, ...more });
const questions = { 'GET /admin/modules/m1/questions': { success: true, counts: {}, questions: [] } };
const written = () => courseModules('outline_approved', 3);
const review = (page) => page.goto(`/admin/products/${PID}?view=review`);
const openCustomers = async (page) => {
  await review(page);
  await page.locator('.tq-check-item').filter({ hasText: 'Customers and objections' }).click();
};
const shot = async (page, name) => {
  if (!process.env.SHOTS) return;
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
};

test.describe('P6: customer profiles', () => {
  test('editing says what it does, saves the whole profile, and it waits for approval', async ({ page }) => {
    const { calls, state } = await stubAdmin(page, {
      products: [product('review')], modules: written(), segments: [customer()],
      routes: {
        ...questions,
        'PATCH /admin/segments/s1': (body) => {
          state.segments = [customer({ status: 'draft', profile: body })];
          return { success: true, segment: state.segments[0] };
        },
      },
    });
    await openCustomers(page);
    await page.getByRole('button', { name: 'Edit customer CFO' }).click();
    const form = page.getByRole('form', { name: 'Edit customer CFO' });
    await expect(form).toContainText('learners do not see this role on their Practise page meanwhile');
    await expect(form.getByRole('button', { name: 'Save profile' })).toBeDisabled();
    await form.getByLabel('Summary').fill('Owns the budget.');
    await form.getByLabel('Pains').fill('Late reports\n\nSlow month end');
    await form.getByRole('button', { name: 'Remove question 1' }).click();
    await form.getByRole('button', { name: 'Add an objection' }).click();
    const second = form.getByRole('group', { name: 'Objections they raise, 2' });
    await second.getByLabel('Answer').fill('It takes a day.');
    await shot(page, '6f-customer');
    if (process.env.SHOTS) {
      await page.setViewportSize({ width: 390, height: 844 });
      await shot(page, '6f-customer-phone');
      await page.setViewportSize({ width: 1440, height: 900 });
    }
    await form.getByRole('button', { name: 'Save profile' }).click();
    await expect(form.getByText('An answer has no objection. Write it, or remove the row.')).toBeVisible();
    expect(calls).toEqual([]);
    await second.getByLabel('The customer says').fill('Too much work');
    await form.getByRole('button', { name: 'Save profile' }).click();
    await expect(page.getByText('Saved. Approve CFO to use the profile.')).toBeVisible();
    expect(calls[0].body).toEqual({
      ...PROFILE, summary: 'Owns the budget.', pains: ['Late reports', 'Slow month end'], faqs: [],
      objections: [...PROFILE.objections, { objection: 'Too much work', supported_answer: 'It takes a day.' }],
    });
    await expect(form).toHaveCount(0);
    await expect(page.getByText('Owns the budget.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Approve customer CFO' })).toBeVisible();
  });

  test('closing with changes asks first', async ({ page }) => {
    await stubAdmin(page, { products: [product('review')], modules: written(), segments: [customer()], routes: questions });
    await openCustomers(page);
    await page.getByRole('button', { name: 'Edit customer CFO' }).click();
    const form = page.getByRole('form', { name: 'Edit customer CFO' });
    await form.getByLabel('Summary').fill('Something else');
    await form.getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: 'Keep editing' }).click();
    await expect(form.getByLabel('Summary')).toHaveValue('Something else');
  });

  test('write again asks first, follows the AI and shows the new profile', async ({ page }) => {
    let job = 'active';
    const { calls, state } = await stubAdmin(page, {
      products: [product('review')], modules: written(), segments: [customer()],
      routes: {
        ...questions,
        'POST /admin/segments/s1/regenerate': { status: 202, json: { jobId: 'j1' } },
        'GET /admin/jobs/j1': () => ({ job: { id: 'j1', state: job } }),
      },
    });
    await openCustomers(page);
    await page.getByRole('button', { name: 'Write again with AI: CFO' }).click();
    const ask = page.getByRole('dialog', { name: 'Write CFO again?' });
    await expect(ask).toContainText('also what you changed by hand');
    await ask.getByRole('button', { name: 'Write again' }).click();
    await expect(page.getByText('The AI is writing this profile.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Edit customer CFO' })).toHaveCount(0);
    expect(calls.map((c) => c.key)).toEqual(['POST /admin/segments/s1/regenerate']);
    state.segments = [customer({ status: 'draft', profile: { ...PROFILE, summary: 'Written new.' } })];
    job = 'completed';
    await expect(page.getByText('Written new.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Approve customer CFO' })).toBeVisible();
  });

  test('who may only read gets neither', async ({ page }) => {
    await stubAdmin(page, { products: [product('review', { canEdit: false })], modules: written(), segments: [customer()], routes: questions });
    await openCustomers(page);
    await expect(page.getByRole('button', { name: 'Show the profile of CFO' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Edit customer|with AI/ })).toHaveCount(0);
  });
});

test.describe('P7: ask for changes', () => {
  const ASK = 'POST /admin/modules/m1/ask-for-changes';

  test('a note and at least one lesson; the module waits until the AI has finished', async ({ page }) => {
    let job = { id: 'j1', state: 'active' };
    const { calls } = await stubAdmin(page, {
      products: [product('review')], modules: written(),
      routes: { ...questions, [ASK]: { status: 202, json: { jobId: 'j1' } }, 'GET /admin/jobs/j1': () => ({ job }) },
    });
    await review(page);
    await page.getByRole('button', { name: 'Ask for changes' }).click();
    const ask = page.getByRole('dialog', { name: 'Ask for changes to module 1' });
    const send = ask.getByRole('button', { name: 'Send to the AI' });
    await ask.getByLabel('What should change').fill('Shorter, please');
    await expect(send).toBeDisabled();
    await ask.getByLabel('Who it is for').check();
    await shot(page, '6f-ask');
    await send.click();
    await expect(page.getByText('The AI is writing the lessons again.')).toBeVisible();
    expect(calls).toEqual([{ key: ASK, body: { note: 'Shorter, please', lessonIds: ['m1-1'] } }]);
    await expect(page.getByRole('button', { name: 'Approve module 1' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Edit lesson What it does' })).toHaveCount(0);

    job = { id: 'j1', state: 'completed', result: { written: 1, failures: [{ title: 'What it does', error: 'No source pages.' }] } };
    await expect(page.getByText('The AI wrote 1 lesson again. Read them, then approve the module.')).toBeVisible();
    await expect(page.getByText('Not written again: What it does (No source pages.). Their old text stays.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Approve module 1' })).toBeEnabled();
  });

  test('a refusal stays in the dialog, with the note', async ({ page }) => {
    await stubAdmin(page, {
      products: [product('review')], modules: written(),
      routes: { ...questions, [ASK]: { status: 409, json: { success: false, message: 'The AI is building this course.' } } },
    });
    await review(page);
    await page.getByRole('button', { name: 'Ask for changes' }).click();
    const ask = page.getByRole('dialog');
    await ask.getByLabel('What should change').fill('Shorter, please');
    await ask.getByLabel('What it does').check();
    await ask.getByRole('button', { name: 'Send to the AI' }).click();
    await expect(ask).toContainText('The AI is building this course.');
    await expect(ask.getByLabel('What should change')).toHaveValue('Shorter, please');
  });

  test('not offered once the module is approved', async ({ page }) => {
    await stubAdmin(page, { products: [product('ready')], modules: courseModules('published', 3), routes: questions });
    await review(page);
    await page.locator('.tq-check-item').filter({ hasText: 'Lessons and quizzes' }).click();
    await expect(page.getByText('This module is approved.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ask for changes' })).toHaveCount(0);
  });
});
