import { test, expect } from './fixtures.js';
import { PID, courseModules, product, stubAdmin } from './adminStub.js';

/** G-06, package 3A (items 26 to 29): replace a document, publish only what is ticked, never bring old text back. */
const LIVE = 'What learners read today, long enough.';
const WAITING = 'The text that waits for approval, long enough.';
const L = 'm1-0';

const rev = (id, more = {}) => ({ id, lesson_id: id, lesson_title: `Lesson ${id}`, status: 'draft', ai_status: 'none', error: null, warnings: [], content_md: `New text of ${id}`, ...more });
const update = (id, revisions = []) => ({
  id, state: 'proposed', status: 'pending', kind: 'website', change_type: 'changed_fact', summary: `Change ${id}`, url: 'https://demo.com/a',
  diff: { added: ['New'], removed: ['Old'] }, chapter: null, error: null, lessons: [{ id: L, title: 'What it does' }], questions: 0, revisions, created_at: '2026-12-15T10:00:00Z',
});
const recheck = { checked: 0, flagged: 0, waiting: 0, failed: false };

/** A live course; its first lesson has the live text and, when given, a draft that waits. */
function live(draft = null) {
  const modules = courseModules('published', 3);
  for (const m of modules) for (const l of m.lessons) Object.assign(l, { status: 'approved', content_md: LIVE });
  if (draft) modules[0].lessons[0].revisions = [{ id: 'r9', origin: 'copy', ai_status: 'none', content_md: WAITING, content_update_id: null, ...draft }];
  return modules;
}

async function open(page, { updates = [], modules = live(), documents = [], routes = {} } = {}) {
  const stub = await stubAdmin(page, {
    products: [product('live')],
    modules,
    routes: { [`GET /admin/products/${PID}/updates`]: () => ({ sources: { websitePages: 3, documents, lastRun: null }, updates }), [`GET /admin/products/${PID}/sales-inputs`]: { inputs: [] }, ...routes },
  });
  await page.goto(`/admin/products/${PID}?view=update`);
  return stub;
}
/** 6H: the editor opens on demand. */
const openEditor = (page) => page.getByRole('button', { name: 'Choose a lesson' }).click();
const editor = (page) => page.getByLabel('Module 1 · What it does');
const put = (body, state) => {
  state.modules[0].lessons[0].revisions = [{ id: 'r9', origin: 'copy', ai_status: 'none', content_update_id: null, content_md: body.content_md }];
  return { revision: { id: 'r9' } };
};

test.describe('26: replace a document', () => {
  const documents = [{ id: 'd1', title: 'Price list' }, { id: 'd2', title: 'Brochure' }];
  const file = { name: 'prices-2027.txt', mimeType: 'text/plain', buffer: Buffer.from('New prices') };

  test('each document has its own Replace, which asks first and sends the id of the old one', async ({ page }) => {
    let sent = null;
    const { calls } = await open(page, { documents, routes: { [`POST /admin/products/${PID}/documents`]: { unchanged: false, document: { id: 'd1' } } } });
    page.on('request', (r) => { if (r.method() === 'POST' && r.url().endsWith('/documents')) sent = r.postData(); });
    const choose = async () => {
      const chooser = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: 'Replace Price list' }).click();
      await (await chooser).setFiles(file);
    };
    await choose();
    const dialog = page.getByRole('dialog', { name: 'Replace “Price list”?' });
    await expect(dialog).toContainText('prices-2027.txt');
    await expect(dialog).toContainText('Learners keep the current lessons until you approve');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    expect(calls).toEqual([]);

    await choose();
    await dialog.getByRole('button', { name: 'Replace the document' }).click();
    await expect(page.getByText('Price list is replaced. What changed comes back here as a proposed update.')).toBeVisible();
    await expect(dialog).toHaveCount(0);
    expect(calls).toHaveLength(1);
    expect(sent).toMatch(/name="replaceId"\s+d1\s/);
  });

  test('the same text says that nothing changed; a problem stays in the dialog; adding sends no old id', async ({ page }) => {
    let answer = { status: 422, json: { success: false, message: 'prices-2027.txt has almost no text.' } };
    let sent = null;
    await open(page, { documents, routes: { [`POST /admin/products/${PID}/documents`]: () => answer } });
    page.on('request', (r) => { if (r.method() === 'POST') sent = r.postData(); });
    await page.getByRole('button', { name: 'Replace Brochure' }).click();
    await page.getByLabel('The new file').setInputFiles(file);
    const dialog = page.getByRole('dialog', { name: 'Replace “Brochure”?' });
    await dialog.getByRole('button', { name: 'Replace the document' }).click();
    await expect(dialog.getByRole('alert')).toHaveText('prices-2027.txt has almost no text.');
    answer = { unchanged: true, document: { id: 'd2' } };
    await dialog.getByRole('button', { name: 'Replace the document' }).click();
    await expect(page.getByText('The new file has the same text, so nothing changes.')).toBeVisible();

    answer = { unchanged: false, document: { id: 'd3' } };
    await page.getByLabel('Add a document').setInputFiles(file);
    await expect(page.getByText('prices-2027.txt added.')).toBeVisible();
    expect(sent).not.toContain('replaceId');
  });
});

test('27: Approve all leaves out the lesson texts without a tick', async ({ page }) => {
  const { calls } = await open(page, {
    updates: [update('u1', [rev('a'), rev('b')]), update('u2', [rev('c')])],
    routes: { 'POST /admin/content-updates/u1/approve': { recheck }, 'POST /admin/content-updates/u2/approve': { recheck } },
  });
  await page.getByRole('checkbox', { name: 'Approve the new text of Lesson b' }).uncheck();
  await expect(page.getByText('A new text without a tick is rejected when you approve.')).toHaveCount(1);
  await page.getByRole('button', { name: 'Approve all 2' }).click();
  const dialog = page.getByRole('dialog', { name: 'Approve all 2 updates?' });
  await expect(dialog).toContainText('Learners see 2 new lesson texts straight away');
  await expect(dialog).toContainText('1 text without a tick is rejected');
  await dialog.getByRole('button', { name: 'Approve all 2' }).click();
  await expect(page.getByText('Approved 2 updates. Learners see the new text now.')).toBeVisible();
  expect(calls.map((c) => c.body)).toEqual([{ revisionIds: ['a'] }, { revisionIds: ['c'] }]);
});

test.describe('29: change text yourself', () => {
  test('starts from the text that waits, and saves into it', async ({ page }) => {
    const { calls } = await open(page, { modules: live({}), routes: { 'PATCH /admin/lesson-revisions/r9': put } });
    await openEditor(page);
    await expect(editor(page)).toHaveValue(WAITING);
    await expect(page.getByText('This is the text that waits for your approval, not the live one.')).toBeVisible();
    await editor(page).fill(`${WAITING} And more.`);
    await page.getByRole('button', { name: 'Save change' }).click();
    await expect(page.getByText('Saved as a proposed update.')).toBeVisible();
    await expect(editor(page)).toHaveValue(`${WAITING} And more.`);
    await expect(page.getByRole('button', { name: 'Save change' })).toBeDisabled();
    expect(calls).toEqual([{ key: 'PATCH /admin/lesson-revisions/r9', body: { content_md: `${WAITING} And more.` } }]);
  });

  test('loads again after an approval, so the old live text cannot come back', async ({ page }) => {
    const approve = (_b, state) => {
      Object.assign(state.modules[0].lessons[0], { content_md: WAITING, revisions: [] });
      return { recheck };
    };
    // The draft belongs to a decided update: it used to be hidden, and is listed now
    await open(page, { modules: live({ content_update_id: 'gone' }), routes: { 'POST /admin/lesson-revisions/r9/approve': approve } });
    await openEditor(page);
    await page.getByRole('button', { name: 'Approve', exact: true }).click();
    await expect(page.getByText('Up to date. Nothing is waiting for you.')).toBeVisible();
    await expect(editor(page)).toHaveValue(WAITING);
  });

  test('a text that somebody saved meanwhile is not overwritten without a word', async ({ page }) => {
    const { calls, state } = await open(page, { routes: { 'PATCH /admin/lesson-revisions/r9': put } });
    await openEditor(page);
    await expect(editor(page)).toHaveValue(LIVE);
    const typed = 'My own words for this lesson, long enough.';
    await editor(page).fill(typed);
    state.modules = live({});
    await page.getByRole('button', { name: 'Save change' }).click();
    await expect(page.getByText('This text changed while you were typing.')).toBeVisible();
    await expect(editor(page)).toHaveValue(typed);
    expect(calls).toEqual([]);
    await page.getByRole('button', { name: 'Load the new text' }).click();
    await expect(editor(page)).toHaveValue(WAITING);
  });

  test('the AI asks before it replaces a text that waits', async ({ page }) => {
    const { calls } = await open(page, { modules: live({}), routes: { [`POST /admin/lessons/${L}/revisions`]: { revision: { id: 'r9' } } } });
    await openEditor(page);
    await page.getByRole('button', { name: 'Shorter' }).click();
    const dialog = page.getByRole('dialog', { name: 'Replace the text that waits?' });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    expect(calls).toEqual([]);
    await page.getByRole('button', { name: 'Shorter' }).click();
    await dialog.getByRole('button', { name: 'Let the AI rewrite it' }).click();
    await expect(dialog).toHaveCount(0);
    expect(calls.map((c) => c.body.origin)).toEqual(['ai']);
  });

  test('a rewrite that has just finished shows its text in the editor of the update, not the old one', async ({ page }) => {
    const r = rev('a', { ai_status: 'running', content_md: LIVE });
    await open(page, { updates: [update('u1', [r])] });
    await expect(page.getByText('Writing…')).toBeVisible();
    Object.assign(r, { ai_status: 'none', content_md: 'What the AI wrote.' });
    await page.getByRole('button', { name: 'Edit the text' }).click({ timeout: 15_000 });
    await expect(page.getByLabel('New lesson text', { exact: true }).last()).toHaveValue('What the AI wrote.');
  });
});
