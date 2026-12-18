import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from './fixtures.js';

/**
 * F-19 step 6: Edit course against the real API and database, with no AI.
 *
 * One throw-away product ("F19 Live Run") is written to E2E Test Co by backend/scripts/e2e-f19-fixture.mjs
 * before the run and removed after it. Needs `npm run dev` (API 5100, web 5174) and frontend/.env.e2e.
 * Runs as the E2E Super Admin. Every test is in order and shares the same product.
 */
const backend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'backend');
const fixture = (command) => execFileSync(process.execPath, ['scripts/e2e-f19-fixture.mjs', command], { cwd: backend, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

let ids;
test.describe.configure({ mode: 'serial' });
test.beforeAll(() => {
  try { fixture('remove'); } catch { /* nothing left from an earlier run */ }
  ids = JSON.parse(fixture('create').trim());
});
test.afterAll(() => {
  fixture('remove');
});

const open = (page) => page.goto(`/admin/products/${ids.productId}?view=course`);

/** A call to the real API as the signed-in user; returns { status, body }. */
async function api(page, method, url, body) {
  return page.evaluate(
    async ({ method, url, body }) => {
      const res = await fetch(`/api${url}`, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sc_token')}` },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: res.status, body: await res.json().catch(() => null) };
    },
    { method, url, body },
  );
}
const course = async (page) => (await api(page, 'GET', `/admin/products/${ids.productId}/course`)).body;
const allModules = (c) => c.program?.modules || [];
const lessonOf = (c, title) => allModules(c).flatMap((m) => m.lessons).find((l) => l.title === title);
const moduleOf = (c, title) => allModules(c).find((m) => m.title === title);

test.describe('F-19 live: Edit course in E2E Test Co', () => {
  test('the course opens with both modules and their lessons', async ({ page, consoleErrors }) => {
    await open(page);
    await expect(page.getByRole('heading', { name: /Sales track/ })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Lessons of Meet the product' }).getByRole('listitem')).toHaveCount(2);
    await expect(page.getByRole('list', { name: 'Lessons of Handling objections' }).getByRole('listitem')).toHaveCount(3);
    expect(consoleErrors.filter((e) => !/favicon/.test(e))).toEqual([]);
  });

  test('a module edit is saved', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Edit module Handling objections' }).click();
    await page.getByLabel('Module title').fill('Handling price objections');
    await page.getByLabel('Objectives').fill('Explain it\nAnswer a price objection');
    await page.getByRole('button', { name: 'Save module' }).click();
    await expect(page.getByText('Saved.')).toBeVisible();
    const m = moduleOf(await course(page), 'Handling price objections');
    expect(m).toBeTruthy();
    expect(m.outline.objectives).toEqual(['Explain it', 'Answer a price objection']);
  });

  test('a lesson is edited, saved and approved', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Edit lesson Price pushback' }).click();
    await page.getByLabel('Lesson text', { exact: true }).fill('# Price pushback\n\nAcknowledge, then show the value of the plan.');
    await page.getByRole('button', { name: 'Save lesson' }).click();
    await expect(page.getByText('Saved. Approve the lesson when it is ready.')).toBeVisible();
    await page.getByRole('button', { name: 'Approve lesson' }).click();
    await expect(page.getByText('Lesson approved.')).toBeVisible();
    const l = lessonOf(await course(page), 'Price pushback');
    expect(l.status).toBe('approved');
    expect(l.content_md).toContain('show the value of the plan');
  });

  test('a lesson is added with its text, moved and deleted', async ({ page }) => {
    await open(page);
    await page.getByRole('listitem', { name: /Handling price objections/ }).getByRole('button', { name: 'Add a lesson' }).click();
    await page.getByLabel('Lesson title').fill('Too busy');
    await page.getByLabel('Lesson text', { exact: true }).fill('Ask what would make it worth ten minutes.');
    await page.getByRole('button', { name: 'Add the lesson' }).click();
    await expect(page.getByText('"Too busy" is added at the end of the module.')).toBeVisible();
    let c = await course(page);
    expect(moduleOf(c, 'Handling price objections').lessons.map((l) => l.title)).toEqual(['Price pushback', 'We already have a tool', 'Not now', 'Too busy']);

    await page.getByRole('button', { name: 'Move Too busy up' }).click();
    await expect(page.getByRole('list', { name: 'Lessons of Handling price objections' }).getByRole('listitem').nth(2)).toContainText('Too busy');
    c = await course(page);
    expect(moduleOf(c, 'Handling price objections').lessons.map((l) => l.title)).toEqual(['Price pushback', 'We already have a tool', 'Too busy', 'Not now']);

    await page.getByRole('button', { name: 'Delete lesson Too busy' }).click();
    await page.getByRole('button', { name: 'Delete lesson', exact: true }).click();
    await expect(page.getByText(/"Too busy" is deleted/)).toBeVisible();
    c = await course(page);
    expect(moduleOf(c, 'Handling price objections').lessons.map((l) => l.title)).toEqual(['Price pushback', 'We already have a tool', 'Not now']);
  });

  test('a live module refuses lesson add, delete and move, and has no buttons for them', async ({ page }) => {
    await open(page);
    await expect(page.getByRole('button', { name: 'Delete lesson What it does' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Delete module Meet the product' })).toHaveCount(0);
    const [first] = ids.lessonIds.live;
    expect((await api(page, 'POST', `/admin/modules/${ids.moduleIds[0]}/lessons`, { title: 'Late lesson', content_md: 'A late lesson, with enough text to be valid.' })).status).toBe(409);
    expect((await api(page, 'DELETE', `/admin/lessons/${first}`)).status).toBe(409);
    expect((await api(page, 'POST', `/admin/lessons/${first}/move`, { direction: 'down' })).status).toBe(409);
    expect(moduleOf(await course(page), 'Meet the product').lessons.map((l) => l.title)).toEqual(['What it does', 'Who it is for']);
  });

  test('a live lesson changes through a draft, then goes live', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Edit lesson What it does' }).click();
    await page.getByRole('button', { name: 'Start a draft' }).click();
    const text = page.getByLabel('Draft text', { exact: true });
    await expect(text).toHaveValue(/The text of this lesson/);
    await text.fill('# What it does\n\nThe new text, with the new plan names.');
    await page.getByRole('button', { name: 'Save draft' }).click();
    await expect(page.getByText('Draft saved. Learners still see the live text.')).toBeVisible();
    // Learners still see the old text until the draft is approved
    expect(lessonOf(await course(page), 'What it does').content_md).toContain('The text of this lesson');
    await page.getByRole('button', { name: 'Approve draft' }).click();
    await page.getByRole('button', { name: 'Put it live' }).click();
    await expect(page.getByText(/The new text is live/)).toBeVisible();
    expect(lessonOf(await course(page), 'What it does').content_md).toContain('The new text, with the new plan names.');
  });

  test('a question of a module that is not live is edited and saved, with no Approve', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Show the quiz of Handling price objections' }).click();
    await expect(page.getByText('Questions can be approved once the module is live.')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Approve (question|all)/ })).toHaveCount(0);
    await page.getByRole('button', { name: /^Edit question: What do you do first/ }).click();
    const form = page.getByRole('form', { name: 'Edit question' });
    await form.getByLabel('Option C', { exact: true }).fill('Operations teams');
    await form.getByLabel('Option B is correct').check();
    await form.getByRole('button', { name: 'Save question' }).click();
    await expect(page.getByText('Saved. It can be approved once the module is live.')).toBeVisible();
    const res = await api(page, 'GET', `/admin/modules/${ids.moduleIds[1]}/questions`);
    const q = res.body.questions.find((x) => x.stem.startsWith('What do you do first'));
    expect(q.options[2]).toBe('Operations teams');
    expect(q.correct_option_text).toBe('Support teams');
    expect(q.status).not.toBe('verified');
  });

  test('a question of the live module is edited, saved, then approved', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Show the quiz of Meet the product' }).click();
    await page.getByRole('button', { name: /^Edit question: Which teams/ }).click();
    const form = page.getByRole('form', { name: 'Edit question' });
    await form.getByLabel('Option C', { exact: true }).fill('Operations teams');
    await form.getByRole('button', { name: 'Save question' }).click();
    await expect(page.getByText('Saved. Approve it to put it in the quiz.')).toBeVisible();
    const get = async () => (await api(page, 'GET', `/admin/modules/${ids.moduleIds[0]}/questions`)).body.questions.find((x) => x.stem.startsWith('Which teams'));
    // An edited question leaves the quiz until it is approved again
    expect((await get()).status).not.toBe('verified');
    await form.getByRole('button', { name: 'Approve question' }).click();
    await expect(page.getByText('Question approved. It is in the quiz.')).toBeVisible();
    const q = await get();
    expect(q.status).toBe('verified');
    expect(q.options[2]).toBe('Operations teams');
  });

  test('a module is added by hand, and Approve plan starts no AI', async ({ page }) => {
    await open(page);
    await page.getByRole('heading', { name: /Product knowledge track/ }).locator('..').getByRole('button', { name: 'Add a module' }).click();
    await expect(page.getByLabel(/The AI drafts it/)).toBeDisabled();
    await page.getByLabel('Module title').fill('Integrations');
    await page.getByRole('button', { name: 'Add the module' }).click();
    await expect(page.getByText('"Integrations" is added to the Product knowledge track.', { exact: false })).toBeVisible();
    const added = moduleOf(await course(page), 'Integrations');
    expect(added.status).toBe('draft');
    // Product knowledge sits before Sales in order, inside its own track
    const approve = page.getByRole('button', { name: 'Approve plan' });
    await expect(approve).toBeVisible();
    await approve.click();
    await expect(page.getByText('Plan approved.')).toBeVisible();
    const after = await course(page);
    expect(moduleOf(after, 'Integrations').status).toBe('outline_approved');
    // No AI run: the program does not use "questions before live", so Approve plan did not queue the academy
    const setup = await api(page, 'GET', `/admin/products/${ids.productId}/setup`);
    expect(setup.status).toBe(200);
    expect(setup.body.onboarding?.academy).toBeUndefined();
  });

  test('a module that is not live can be deleted; a live one cannot', async ({ page }) => {
    await open(page);
    expect((await api(page, 'DELETE', `/admin/modules/${ids.moduleIds[0]}`)).status).toBeGreaterThanOrEqual(400);
    await page.getByRole('button', { name: 'Delete module Integrations' }).click();
    await page.getByRole('button', { name: 'Delete module', exact: true }).click();
    await expect(page.getByText('"Integrations" is deleted.')).toBeVisible();
    expect(moduleOf(await course(page), 'Integrations')).toBeUndefined();
  });
});
