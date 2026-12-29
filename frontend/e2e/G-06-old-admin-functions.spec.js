import { test, expect } from './fixtures.js';
import { courseModules, ORG, PID, PROG, product, stubAdmin } from './adminStub.js';

/** G-06, package 6B: what only the old admin could do. The API is stubbed: no data is written and no AI is called. */
const TEXT = '# What it does\n\nThe old text of this lesson, long enough.';
const REWRITTEN = '# What it does\n\nThe new text that the AI wrote for you.';
const STOP = `POST /admin/programs/${PROG}/academy/stop`;
const LEARN = `POST /admin/products/${PID}/learning`;
const SETTINGS = `PUT /admin/products/${PID}/settings`;
const plan = (over = {}) => courseModules('outline_approved', 3).map((m) => ({
  ...m,
  outline: { summary: 'Old summary', objectives: ['Old goal'], concepts: [{ id: 'M01-C1', name: 'Core idea', description: '' }] },
  lessons: m.lessons.map((l, i) => ({ ...l, sort_order: i + 1, status: 'approved', content_md: TEXT, key_points: ['One point'], ...over })),
}));
const course = `/admin/products/${PID}?view=course`;
const shot = async (page, name) => {
  if (!process.env.SHOTS) return;
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
};

test.describe('G-06: stop and continue the writing', () => {
  test('Stop asks first, says that it is stopping, and Continue starts it again', async ({ page, consoleErrors }) => {
    const { calls, state } = await stubAdmin(page, {
      products: [product('writing')], modules: courseModules('outline_approved', 1),
      setups: { [PID]: { onboarding: { academy: { state: 'running' } } } },
      routes: {
        [STOP]: (_, s) => { s.setups = { [PID]: { onboarding: { academy: { state: 'running', stop_requested: true } } } }; return { success: true, stopping: true }; },
        [LEARN]: (_, s) => { s.products = [product('writing')]; s.setups = {}; return { status: 202, json: { steps: [] } }; },
      },
    });
    await page.goto(`/admin/products/${PID}`);
    await page.getByRole('button', { name: 'Stop writing' }).click();
    const ask = page.getByRole('dialog', { name: 'Stop writing?' });
    await expect(ask).toContainText('What is already written is kept.');
    expect(calls).toEqual([]);
    await ask.getByRole('button', { name: 'Stop writing' }).click();
    await expect(page.getByText('Stopping after the lesson or quiz in progress…')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Stop writing' })).toHaveCount(0);

    state.products = [product('writing', { problem: { step: 'academy', error: 'Stopped on request.' } })];
    state.setups = { [PID]: { onboarding: { academy: { state: 'stopped', stop_requested: true } } } };
    await expect(page.getByText('You stopped it. 1 of 3 modules have their lessons, and they are kept.')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Continue writing' }).click();
    await expect(page.getByRole('button', { name: 'Stop writing' })).toBeVisible();
    expect(calls.map((c) => c.key)).toEqual([STOP, LEARN]);
    expect(consoleErrors).toEqual([]);
  });

  test('stopped before the last quiz: the build step can continue; a reader cannot stop or continue', async ({ page }) => {
    const setups = { [PID]: { onboarding: { academy: { state: 'stopped', stop_requested: true } } } };
    const { state } = await stubAdmin(page, { products: [product('review')], modules: plan(), setups });
    await page.goto(`/admin/products/${PID}?view=build`);
    await expect(page.getByText('The lessons are written, some quizzes may not be')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue writing' })).toBeVisible();
    state.products = [product('review', { canEdit: false })];
    await page.reload();
    await expect(page.getByText('The lessons are written, some quizzes may not be')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue writing' })).toHaveCount(0);
    state.products = [product('writing', { canEdit: false })];
    await page.reload();
    await expect(page.getByRole('progressbar')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Stop writing' })).toHaveCount(0);
  });
});

test.describe('G-06: AI help in the course', () => {
  test('module: Check with AI fills in the texts, and only Save keeps them', async ({ page }) => {
    const { calls } = await stubAdmin(page, {
      products: [product('review')], modules: plan(),
      routes: {
        'POST /admin/modules/m1/outline/review': { proposal: { summary: 'New summary', objectives: ['New goal'], concepts: [{ id: 'M01-C1', name: 'Core idea', description: 'Clearer' }], changes: ['A shorter summary'] } },
        'PATCH /admin/modules/m1': (body) => ({ module: { id: 'm1', ...body } }),
      },
    });
    await page.goto(course);
    await page.getByRole('button', { name: 'Edit module Meet the product' }).click();
    const form = page.getByRole('form', { name: 'Edit module Meet the product' });
    const ai = form.getByRole('button', { name: 'Check with AI' });
    await form.getByLabel('Summary').fill('My own words');
    await expect(ai).toBeDisabled();
    await form.getByLabel('Summary').fill('Old summary');
    await form.getByLabel('What to look at').fill('shorter');
    await ai.click();
    await expect(form.getByLabel('Summary')).toHaveValue('New summary');
    await expect(form.getByText('A shorter summary')).toBeVisible();
    await expect(ai).toBeEnabled(); // another check may follow
    expect(calls.map((c) => c.key)).toEqual(['POST /admin/modules/m1/outline/review']);
    expect(calls[0].body).toEqual({ note: 'shorter' });
    await shot(page, '6b-module');
    await form.getByRole('button', { name: 'Save module' }).click();
    await expect.poll(() => calls.at(-1).body).toEqual({
      title: 'Meet the product', summary: 'New summary', objectives: ['New goal'], concepts: [{ id: 'M01-C1', name: 'Core idea', description: 'Clearer' }],
    });
  });

  test('lesson: write again asks first, follows the AI, also after closing, and shows the new text', async ({ page }) => {
    let job = 'active';
    const { calls, state } = await stubAdmin(page, {
      products: [product('review')], modules: plan(),
      routes: {
        'POST /admin/lessons/m1-0/regenerate': { status: 202, json: { jobId: 'j1' } },
        'GET /admin/jobs/j1': () => ({ job: { id: 'j1', state: job } }),
      },
    });
    await page.goto(course);
    const edit = page.getByRole('button', { name: 'Edit lesson What it does' });
    await edit.click();
    const form = page.getByRole('form', { name: 'Edit lesson What it does' });
    await form.getByRole('button', { name: 'Write again with AI' }).click();
    const ask = page.getByRole('dialog', { name: 'Write this lesson again?' });
    await expect(ask).toContainText('The old text is not kept.');
    await ask.getByLabel('Note for the AI').fill('shorter');
    await ask.getByRole('button', { name: 'Write again' }).click();
    await expect(form.getByText('The AI is writing this lesson.')).toBeVisible();
    await expect(form.getByLabel('Lesson text', { exact: true })).toBeDisabled();
    expect(calls).toEqual([{ key: 'POST /admin/lessons/m1-0/regenerate', body: { note: 'shorter' } }]);

    await form.getByRole('button', { name: 'Close' }).click();
    await edit.click();
    await expect(form.getByText('The AI is writing this lesson.')).toBeVisible();
    state.modules = plan().map((m) => ({ ...m, lessons: m.lessons.map((l) => (l.id === 'm1-0' ? { ...l, status: 'draft', content_md: REWRITTEN } : l)) }));
    job = 'completed';
    await expect(form.getByLabel('Lesson text', { exact: true })).toHaveValue(REWRITTEN);
    await expect(form.getByRole('button', { name: 'Approve lesson' })).toBeEnabled();
  });

  test('lesson: a failed job says why; a live lesson has no such button', async ({ page }) => {
    const { state } = await stubAdmin(page, {
      products: [product('review')], modules: plan(),
      routes: {
        'POST /admin/lessons/m1-0/regenerate': { status: 202, json: { jobId: 'j1' } },
        'GET /admin/jobs/j1': { job: { id: 'j1', state: 'failed', error: 'This lesson has no source pages.' } },
      },
    });
    await page.goto(course);
    await page.getByRole('button', { name: 'Edit lesson What it does' }).click();
    await page.getByRole('button', { name: 'Write again with AI' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Write again' }).click();
    await expect(page.getByText('The AI did not finish the lesson. This lesson has no source pages.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Write again with AI' })).toBeEnabled();
    state.modules = plan().map((m) => ({ ...m, status: 'published' }));
    await page.reload();
    await page.getByRole('button', { name: 'Edit lesson What it does' }).click();
    await expect(page.getByRole('button', { name: 'Start a draft' })).toBeVisible();
    await expect(page.getByRole('button', { name: /with AI/ })).toHaveCount(0);
  });

  test('quiz: the AI suggests the options around the answer you gave', async ({ page }) => {
    const { calls } = await stubAdmin(page, {
      products: [product('review')], modules: plan(),
      routes: {
        'GET /admin/modules/m1/questions': { counts: {}, questions: [] },
        'POST /admin/modules/m1/questions/suggest': { suggestion: { options: ['Sales', 'Every team', 'Support', 'Finance'], correct_option_text: 'Every team', explanation: 'It is for every team.', concept_id: 'M01-C1', difficulty: 'easy', problem: '' } },
      },
    });
    await page.goto(`${course}&quiz=m1`);
    const block = page.getByRole('listitem', { name: /Meet the product/ });
    await block.getByRole('button', { name: 'Add a question' }).click();
    const form = page.getByRole('form', { name: 'Add a question to Meet the product' });
    const ai = form.getByRole('button', { name: 'Suggest options with AI' });
    await ai.click();
    await expect(form.getByText('Write the question first: at least 15 characters.')).toBeVisible();
    await form.getByLabel('Question', { exact: true }).fill('Which teams is the product for?');
    await form.getByRole('textbox', { name: 'Option A' }).fill('Every team');
    await form.getByRole('radio', { name: 'Option A is correct' }).check();
    await ai.click();
    await expect(form.getByRole('textbox', { name: 'Option B' })).toHaveValue('Every team');
    await expect(form.getByRole('radio', { name: 'Option B is correct' })).toBeChecked();
    await expect(form.getByLabel('Explanation')).toHaveValue('It is for every team.');
    expect(calls).toEqual([{ key: 'POST /admin/modules/m1/questions/suggest', body: { stem: 'Which teams is the product for?', correct_answer: 'Every team' } }]);
  });
});

test.describe('G-06: reading and planning settings', () => {
  const setups = { [PID]: { settings: { website: { fetch_mode: 'auto', max_pages: 300 }, course: null }, counts: { modules: {}, lessons: {} } } };
  const opener = (page) => page.getByRole('button', { name: 'Show the settings for reading and the course plan' });

  test('before the plan: both parts, and only what changed is saved', async ({ page }) => {
    const { calls } = await stubAdmin(page, { products: [product('add')], modules: [], setups, routes: { [SETTINGS]: { success: true } } });
    await page.goto(`/admin/products/${PID}?view=added`);
    await opener(page).click();
    const save = page.getByRole('button', { name: 'Save these settings' });
    await expect(save).toBeDisabled();
    await page.getByLabel('Most pages to read').fill('0');
    await save.click();
    await expect(page.getByText('Give a whole number from 1 to 2000.')).toBeVisible();
    await page.getByLabel('Most pages to read').fill('300');
    await expect(page.getByText('Give a whole number from 1 to 2000.')).toHaveCount(0);
    await page.getByLabel('Lessons in a module').fill('2 to 3');
    await page.getByLabel('Modules you want').fill('Meet the product\n\nPrices');
    await page.getByLabel('Pages to keep out of the course').fill('/contact, /legal');
    await shot(page, '6b-settings');
    if (process.env.SHOTS) {
      await page.setViewportSize({ width: 390, height: 844 });
      await shot(page, '6b-settings-phone');
      await page.setViewportSize({ width: 1440, height: 900 });
    }
    await save.click();
    await expect.poll(() => calls).toEqual([{
      key: SETTINGS,
      body: { course: { target_modules: '10 to 15', lessons_per_module: '2 to 3', comparison_path: null, exclude_paths: ['/contact', '/legal'], suggested_outline: ['Meet the product', 'Prices'] } },
    }]);
  });

  test('after the plan only the reading can change; a reader sees neither', async ({ page }) => {
    const { calls, state } = await stubAdmin(page, {
      products: [product('live')], modules: plan(), setups: { [PID]: { ...setups[PID], counts: {} } }, routes: { [SETTINGS]: { success: true } },
    });
    await page.goto(`/admin/products/${PID}?view=added`);
    await opener(page).click();
    await expect(page.getByLabel('Lessons in a module')).toHaveCount(0);
    await expect(page.getByText('The course plan is already written.')).toBeVisible();
    await page.getByLabel('How pages are read').selectOption('browser');
    await page.getByRole('button', { name: 'Save these settings' }).click();
    await expect.poll(() => calls).toEqual([{ key: SETTINGS, body: { website: { fetch_mode: 'browser', max_pages: 300 } } }]);
    state.products = [product('live', { canEdit: false })];
    await page.reload();
    await expect(page.getByText('What was added')).toBeVisible();
    await expect(opener(page)).toHaveCount(0);
  });
});

test('G-06: People: a waiting sign-up is approved; one without a confirmed email is not', async ({ page }) => {
  const person = (id, name, more) => ({
    id, name, email: `${id}@x.com`, role: 'learner', status: 'pending', last_login_at: null, organization_id: ORG.id, programs: [], products: [], teams: [], canManage: true, email_unverified: false, ...more,
  });
  const people = [person('w1', 'Wen Wait'), person('w2', 'Una Unsure', { email_unverified: true })];
  const asked = [];
  const { calls } = await stubAdmin(page, {
    routes: {
      'GET /admin/users': () => ({ users: people }),
      'GET /admin/teams': { teams: [] },
      'GET /admin/overview': { stageByUser: {} },
      'POST /admin/users/w1/approve': () => { people[0].status = 'active'; return { success: true }; },
    },
  });
  page.on('request', (r) => r.url().includes('/admin/users?') && asked.push(new URL(r.url()).searchParams.get('status')));
  await page.goto('/admin/people?status=pending');
  await expect(page.getByLabel('Status')).toHaveValue('pending');
  await expect.poll(() => asked[0]).toBe('pending');
  await expect(page.getByRole('row', { name: 'Una Unsure' })).toContainText('Email not confirmed yet');
  await expect(page.getByRole('button', { name: 'Approve Una Unsure' })).toHaveCount(0);
  await shot(page, '6b-people');
  await page.getByRole('button', { name: 'Approve Wen Wait' }).click();
  await expect(page.getByText('Wen Wait can sign in now. They have no course yet: give them one with Edit.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve Wen Wait' })).toHaveCount(0);
  expect(calls.map((c) => c.key)).toEqual(['POST /admin/users/w1/approve']);
});
