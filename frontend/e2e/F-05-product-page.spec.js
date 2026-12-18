import { test, expect } from './fixtures.js';
import { stubAdmin, product, courseModules, STEPS, PID, PROG } from './adminStub.js';

/** F-05: the product page, its steps, Added and Build. Stubbed API in the real shapes. */
const LEARN = `POST /admin/products/${PID}/learning`;
const APPROVE = `POST /admin/programs/${PROG}/outline/approve`;
const open = (page, view) => page.goto(`/admin/products/${PID}${view ? `?view=${view}` : ''}`);
const steps = (page) => page.getByRole('list', { name: 'Steps' }).getByRole('listitem');

test.describe('F-05: Product page', () => {
  for (const [name, heading, note] of [
    ['add', 'The build has not started', 'Not started'],
    ['reading', 'Reading the website and documents', 'Reading your material'],
    ['planning', 'Writing the course plan', 'Writing the course plan'],
    ['plan_ready', 'Course plan ready for you', 'Waiting for you'],
  ]) {
    test(`Build while the product is at "${name}"`, async ({ page, consoleErrors }) => {
      await stubAdmin(page, { products: [product(name)], modules: name === 'plan_ready' ? courseModules() : [] });
      await open(page);
      await expect(page.getByRole('heading', { name: 'Demo', exact: true })).toBeVisible();
      await expect(page.locator('.tq-build').getByText(heading, { exact: true })).toBeVisible();
      await expect(steps(page).nth(1)).toContainText(note);
      expect(consoleErrors).toEqual([]);
    });
  }

  test('while writing, the steps and the bar show the same module', async ({ page }) => {
    await stubAdmin(page, { products: [product('writing')], modules: courseModules('outline_approved', 1) });
    await open(page);
    await expect(steps(page).nth(1)).toContainText('Writing module 2 of 3');
    await expect(page.locator('.tq-build').getByText('Writing module 2 of 3')).toBeVisible();
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '33');
  });

  test('a stopped build shows why, and Try again carries on', async ({ page }) => {
    const reason = 'Not enough OpenRouter credit: $8.69 left.';
    const { calls } = await stubAdmin(page, {
      products: [product('planning', { problem: { step: 'academy', error: reason } })],
      modules: [],
      routes: {
        [LEARN]: (_, state) => {
          state.products = [product('planning')];
          return { status: 202, json: { steps: [] } };
        },
      },
    });
    await open(page);
    await expect(page.getByText(reason)).toBeVisible();
    await expect(steps(page).nth(1)).toContainText('Stopped');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByText(reason)).toHaveCount(0);
    expect(calls.map((c) => c.key)).toEqual([LEARN]);
  });

  test('the plan lists both tracks; approving it starts the writing', async ({ page }) => {
    const { calls } = await stubAdmin(page, {
      products: [product('plan_ready')],
      routes: {
        [APPROVE]: (_, state) => {
          state.products = [product('writing')];
          state.modules = courseModules('outline_approved');
          return { modules: 3, academy: { started: true, jobId: 'j' } };
        },
      },
    });
    await open(page);
    await page.getByRole('button', { name: 'Review the course plan' }).click();
    const plan = page.getByRole('dialog');
    await expect(plan.getByText('Product knowledge track')).toBeVisible();
    await expect(plan.getByText('Sales track')).toBeVisible();
    await expect(plan.getByText('The plans · Choosing a plan · quiz')).toBeVisible();
    await plan.getByRole('button', { name: 'Approve course plan' }).click();
    await expect(page.locator('.tq-build').getByText('Writing module 1 of 3')).toBeVisible();
    await expect(plan).toBeHidden();
    expect(calls.map((c) => c.key)).toEqual([APPROVE]);
  });

  test('approved, but the writing did not start: the reason is shown', async ({ page }) => {
    await stubAdmin(page, {
      products: [product('plan_ready')],
      routes: {
        [APPROVE]: (_, state) => {
          state.products = [product('writing', { problem: { step: 'academy', error: 'The AI has not started writing the lessons.' } })];
          state.modules = courseModules('outline_approved');
          return { modules: 3, academy: { started: false, reason: 'The queue is not reachable.' } };
        },
      },
    });
    await open(page);
    await page.getByRole('button', { name: 'Review the course plan' }).click();
    await page.getByRole('button', { name: 'Approve course plan' }).click();
    await expect(page.getByText('The queue is not reachable.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  });

  test('a refused approval stays in the plan with the reason', async ({ page }) => {
    await stubAdmin(page, { products: [product('plan_ready')], routes: { [APPROVE]: { status: 409, json: { message: 'These modules have no lessons: Basics' } } } });
    await open(page);
    await page.getByRole('button', { name: 'Review the course plan' }).click();
    await page.getByRole('button', { name: 'Approve course plan' }).click();
    await expect(page.getByRole('dialog').getByRole('alert')).toContainText('These modules have no lessons: Basics');
  });

  test('someone who cannot edit the product can read the plan, not approve it', async ({ page }) => {
    await stubAdmin(page, { products: [product('plan_ready', { canEdit: false })], role: 'company_admin' });
    await open(page);
    await page.getByRole('button', { name: 'Review the course plan' }).click();
    await expect(page.getByRole('dialog').getByText('Sales track')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Approve course plan' })).toHaveCount(0);
  });

  test('a product that is not there says so', async ({ page }) => {
    await stubAdmin(page, { products: [] });
    await open(page);
    await expect(page.getByRole('heading', { name: 'This product is not here' })).toBeVisible();
    await page.getByRole('link', { name: 'Back to products' }).click();
    await expect(page).toHaveURL(/\/admin\/products$/);
  });

  test('a live product gets the fifth step', async ({ page }) => {
    await stubAdmin(page, { products: [product('live', { step: { busy: false, problem: null, ...STEPS.live, waiting: '2 proposed updates' } })] });
    await open(page, 'build');
    await expect(steps(page)).toHaveCount(5);
    await expect(steps(page).nth(4)).toContainText('2 proposed updates');
  });
});

test.describe('F-05: Edit a product', () => {
  const PATCH = `PATCH /admin/products/${PID}`;
  const READ = `POST /admin/products/${PID}/onboarding/ingest`;
  const SYNC = `POST /admin/products/${PID}/sync`;
  const DOC = `POST /admin/products/${PID}/documents`;
  const docs = [{ id: 'd1', title: 'Price list' }, { id: 'd2', title: 'Brochure' }];
  const writes = { [PATCH]: {}, [READ]: { status: 202, json: {} }, [SYNC]: { status: 202, json: {} }, [DOC]: { status: 201, json: {} }, 'DELETE /admin/documents/d1': {}, 'DELETE /admin/documents/d2': {} };
  const noCourse = { [PID]: { counts: { modules: {} } } };
  const website = (page) => page.getByRole('textbox', { name: 'Website' });
  const save = (page) => page.getByRole('button', { name: 'Save changes' });

  test('is the Add a product form, filled in', async ({ page, consoleErrors }) => {
    const labels = () => page.locator('form .tq-label, form legend').allInnerTexts();
    await stubAdmin(page, { products: [product('review')], documents: docs });
    await page.goto('/admin/products/new');
    await expect(page.getByLabel('Product name')).toBeVisible();
    const onAdd = await labels();
    await open(page, 'build');
    await page.getByRole('button', { name: 'Edit product' }).click();
    await expect(page).toHaveURL(/view=added/);
    await expect(page.getByLabel('Product name')).toHaveValue('Demo');
    await expect(website(page)).toHaveValue('https://demo.com');
    await expect(page.locator('form .tq-tag')).toContainText(['Price list', 'Brochure']);
    expect(await labels()).toEqual(onAdd);
    await expect(save(page)).toBeDisabled(); // nothing changed yet
    expect(consoleErrors).toEqual([]);
  });

  test('a new name only saves the name, and reads nothing again', async ({ page }) => {
    const { calls } = await stubAdmin(page, { products: [product('review')], routes: writes });
    await open(page, 'added');
    await page.getByLabel('Product name').fill('Demo Pro');
    await save(page).click();
    await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
    expect(calls).toEqual([{ key: PATCH, body: { name: 'Demo Pro', website_url: 'https://demo.com', sitemap_url: null, exclude_paths: [] } }]);
  });

  test('before there is a course, a corrected website is read again', async ({ page }) => {
    const { calls } = await stubAdmin(page, { products: [product('reading', { problem: { step: 'ingest', error: 'No readable pages found.' } })], modules: [], setups: noCourse, routes: writes });
    await open(page, 'added');
    await website(page).fill('https://right.com');
    await expect(page.getByRole('group', { name: 'Is this the same website?' })).toHaveCount(0); // F-19 step 4: no course, no question
    await save(page).click();
    await expect(page).toHaveURL(/view=build/);
    expect(calls.map((c) => c.key)).toEqual([PATCH, READ]);
    expect(calls[0].body).toMatchObject({ website_url: 'https://right.com', sitemap_url: 'https://right.com/sitemap.xml' });
  });

  test('with a course, a new website is checked and waits for approval', async ({ page }) => {
    const { calls } = await stubAdmin(page, { products: [product('live')], routes: writes });
    await open(page, 'added');
    await website(page).fill('https://new.com');
    await save(page).click();
    // F-19 step 4: the default answer is "the same website at a new address"
    await expect(page.getByText(/The new address is being read/)).toBeVisible();
    expect(calls.map((c) => c.key)).toEqual([PATCH, SYNC]);
  });

  test('F-19 step 4: the moved-website question shows only with a course and a new address', async ({ page }) => {
    const question = page.getByRole('group', { name: 'Is this the same website?' });
    await stubAdmin(page, { products: [product('live')], routes: writes });
    await open(page, 'added');
    await expect(question).toHaveCount(0);
    await page.getByLabel('Product name').fill('Demo Pro');
    await expect(question).toHaveCount(0); // a new name is not a move
    await website(page).fill('https://new.com');
    await expect(question).toBeVisible();
    await expect(page.getByRole('radio', { name: /The same website at a new address/ })).toBeChecked();
    await website(page).fill('https://demo.com');
    await expect(question).toHaveCount(0);
  });

  test('F-19 step 4: the same website at a new address sends the old address with the check', async ({ page }) => {
    const { calls } = await stubAdmin(page, { products: [product('live')], routes: writes });
    await open(page, 'added');
    await website(page).fill('https://new.com');
    await save(page).click();
    await expect(page.getByText('Saved. The new address is being read; pages that only moved keep their lessons.')).toBeVisible();
    expect(calls.map((c) => c.key)).toEqual([PATCH, SYNC]);
    expect(calls[1].body).toEqual({ moved_from: 'https://demo.com' });
  });

  test('F-19 step 4: a different website is checked as today, with the note about review', async ({ page }) => {
    const { calls } = await stubAdmin(page, { products: [product('live')], routes: writes });
    await open(page, 'added');
    await website(page).fill('https://other.com');
    await page.getByRole('radio', { name: /A different website/ }).check();
    await expect(page.getByText('Every page will need review and may use AI credit.')).toBeVisible();
    await save(page).click();
    await expect(page.getByText(/what changed will wait for you in Keep up to date/)).toBeVisible();
    expect(calls.map((c) => c.key)).toEqual([PATCH, SYNC]);
    expect(calls[1].body).toEqual({});
  });

  test('documents: replace one, remove one and undo, nothing sent before saving', async ({ page }) => {
    const { calls } = await stubAdmin(page, { products: [product('live')], documents: docs, routes: writes });
    await open(page, 'added');
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Replace Price list' }).click();
    await (await chooser).setFiles({ name: 'prices-2027.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') });
    await expect(page.getByText('will become prices-2027.pdf')).toBeVisible();
    await page.getByRole('button', { name: 'Remove Brochure' }).click();
    await page.getByRole('button', { name: 'Undo the change to Brochure' }).click();
    await page.getByRole('button', { name: 'Remove Brochure' }).click();
    expect(calls).toEqual([]);
    await save(page).click();
    await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
    expect(calls.map((c) => c.key)).toEqual([DOC, 'DELETE /admin/documents/d2']);
  });

  test('the last source cannot be taken away', async ({ page }) => {
    const { calls } = await stubAdmin(page, { products: [product('review')], routes: writes });
    await open(page, 'added');
    await website(page).fill('');
    await save(page).click();
    await expect(page.getByRole('alert')).toContainText('Keep the website, a document or pasted text');
    expect(calls).toEqual([]);
  });

  test('a refused change shows the reason and keeps what was typed', async ({ page }) => {
    await stubAdmin(page, { products: [product('review')], routes: { [PATCH]: { status: 409, json: { message: 'A product called "Other" already exists.' } } } });
    await open(page, 'added');
    await page.getByLabel('Product name').fill('Other');
    await save(page).click();
    await expect(page.getByRole('alert')).toContainText('A product called "Other" already exists.');
    await expect(page.getByLabel('Product name')).toHaveValue('Other');
  });

  for (const [who, p, text] of [
    ['while the AI is working', product('writing'), 'The AI is working on this product.'],
    ['for a company that does not own it', product('review', { canEdit: false }), 'Only the company that owns this product'],
  ]) {
    test(`is read only ${who}`, async ({ page }) => {
      await stubAdmin(page, { products: [p], documents: docs });
      await open(page, 'added');
      await expect(page.getByText(text)).toBeVisible();
      await expect(page.getByLabel('Product name')).toBeDisabled();
      await expect(save(page)).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Replace Price list' })).toHaveCount(0);
    });
  }
});
