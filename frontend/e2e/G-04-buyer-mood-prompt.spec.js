import { test, expect } from './fixtures.js';
import { stubAdmin, product, courseModules, PID, PROG } from './adminStub.js';

/**
 * G-04 (19 Dec 2026): Add a buyer out of Beta, with a mood and a short prompt set by the Super Admin.
 * Stubbed API in the real shapes (GET/POST /admin/products/:id/personas, PATCH /admin/personas/:id): no backend,
 * no AI, no data written. Runs on the AI buyers tab (?view=buyers), where both lists are open.
 * Updated 28 Dec 2026 for the screens of 23 Dec: moods from real calls (sentiment) instead of Easy, Realistic and
 * Tough, "How the buyer feels and acts" instead of "Short prompt", and an editor that opens as a short card.
 */
const BUILD = `POST /admin/products/${PID}/personas`;
const hidden = (n) => ({ objection_id: `lib${n}`, raise_as: `Concern ${n}`, when: 'Early', satisfied_when: `Proof ${n}`, library: { id: `lib${n}`, category: 'price', objection: `Library ${n}`, response: 'Answer' } });
/** A full card, so the buyer editor can save it. */
const CARD = (name, role, extra = {}) => ({
  name,
  title: role,
  company: { name: 'Acme Widgets', industry: 'Retail', employees: 300, team_setup: 'Office', about: 'Sells widgets.' },
  scenario_brief: 'A short brief.',
  situation: 'Growing.',
  current_tools: 'Sheets',
  pains: ['Lost hours'],
  goals: ['Save time'],
  success_measures: ['Hours saved'],
  budget_and_process: 'Tight',
  personality: 'Direct',
  company_facts: ['300 staff'],
  hidden_objections: [hidden(1), hidden(2), hidden(3)],
  next_step_conditions: 'Sees a demo.',
  ...extra,
});
const BUYER = (id, status, name, role, { card = {}, ...extra } = {}) => ({
  id, name, role, status, is_certification: false, sessions: 0, newObjections: 0, replaces: null,
  card: CARD(name, role, card),
  ...extra,
});

/** Ravi has no mood (built before G-04), Tara a Tough mood and a prompt, Kabir is a certification buyer. */
function api({ people, role } = {}) {
  const personas = people || [
    BUYER('b1', 'approved', 'Ravi Menon', 'CFO'),
    BUYER('b2', 'approved', 'Tara Bose', 'CHRO', { card: { mood: 'tough', prompt: 'Busy; asks for proof twice.' } }),
    BUYER('b3', 'approved', 'Kabir Shah', 'CEO', { is_certification: true, card: { mood: 'tough' } }),
  ];
  const routes = {
    [`GET /admin/products/${PID}/personas`]: () => ({ success: true, program: { id: PROG, settings: {} }, options: { role: ['CEO', 'CFO', 'CHRO'], industry: ['Retail'] }, personas }),
    [`GET /admin/products/${PID}/objections`]: () => ({ success: true, objections: [] }),
    // A live product opens on Keep it up to date
    [`GET /admin/products/${PID}/updates`]: { sources: { websitePages: 12, documents: [], lastRun: null }, updates: [] },
    [`GET /admin/products/${PID}/sales-inputs`]: { inputs: [] },
    [BUILD]: (b) => {
      const extra = { ...(b.mood ? { mood: b.mood } : {}), ...(b.sentiment ? { sentiment: b.sentiment } : {}), ...(b.prompt ? { prompt: b.prompt } : {}) };
      const p = BUYER('b9', 'draft', 'Nina Shah', b.role, { is_certification: b.is_certification, card: extra });
      personas.push(p);
      routes['POST /admin/personas/b9/status'] = (s) => ((p.status = s.status), { success: true, persona: p });
      routes['PATCH /admin/personas/b9'] = (s) => (Object.assign(p, { card: s.card, status: 'draft' }), { success: true, persona: p });
      return { success: true, persona: p, costUsd: 0.1184 };
    },
  };
  for (const p of personas) {
    routes[`POST /admin/personas/${p.id}/status`] = (b) => ((p.status = b.status), { success: true, persona: p });
    routes[`PATCH /admin/personas/${p.id}`] = (b) => (Object.assign(p, { ...(b.card ? { card: b.card, name: b.card.name } : {}), status: 'draft' }), { success: true, persona: p });
  }
  return { products: [product('live')], modules: courseModules('published', 3), routes, role };
}
const open = (page) => page.goto(`/admin/products/${PID}?view=buyers`);
const buyersCard = (page) => page.getByRole('region', { name: /^AI buyers/ });
const addForm = (page) => page.getByRole('form', { name: 'Add a buyer' });
const FEEL = 'How the buyer feels and acts';
/** The editor opens as a short card; everything else is behind this link. */
const showAll = (form) => form.getByRole('button', { name: /^Show all details/ }).click();

test.describe('G-04: Add a buyer with a mood and a short prompt', () => {
  test('no Beta; the mood starts on Busy; its text follows the mood; the mood and the admin\'s own text are sent and kept on the draft', async ({ page, consoleErrors }) => {
    const { calls } = await stubAdmin(page, api());
    await open(page);
    const add = buyersCard(page).getByRole('button', { name: 'Add a buyer' });
    await expect(add.locator('xpath=..')).not.toContainText('Beta');
    await add.click();
    const form = addForm(page);
    await expect(form).not.toContainText('Beta');
    await expect(form.getByLabel('Note to the AI')).toHaveCount(0);
    await expect(form.getByLabel('Mood')).toHaveValue('busy');
    await expect(form.getByLabel(FEEL)).toHaveValue(/^Short on time/);
    await form.getByLabel('Role').selectOption('CFO');
    await form.getByLabel('Mood').selectOption('sceptical');
    await expect(form.getByLabel(FEEL)).toHaveValue(/^Doubts the claims/);
    await expect(form).toContainText('Used in every practice call with this buyer.');
    await form.getByLabel(FEEL).fill('  Burnt by a failed rollout last year.  ');
    await form.getByRole('button', { name: 'Build the buyer' }).click();
    await expect(page.getByText('Nina Shah is built as a draft.', { exact: false })).toBeVisible();
    // The mood is sent with the level it plays at
    expect(calls).toEqual([{ key: BUILD, body: { role: 'CFO', is_certification: false, sentiment: 'sceptical', mood: 'tough', prompt: 'Burnt by a failed rollout last year.' } }]);
    // The draft opens in the editor with the mood and the text
    const editor = page.getByRole('form', { name: 'Edit AI buyer Nina Shah' });
    await expect(editor.getByLabel('Mood')).toHaveValue('sceptical');
    await expect(editor.getByLabel(FEEL)).toHaveValue('Burnt by a failed rollout last year.');
    expect(consoleErrors).toEqual([]);
  });

  test('a certification buyer has no mood: the note says why, and none is sent', async ({ page }) => {
    const { calls } = await stubAdmin(page, api());
    await open(page);
    await buyersCard(page).getByRole('button', { name: 'Add a buyer' }).click();
    const form = addForm(page);
    await form.getByLabel('Role').selectOption('CEO');
    await form.getByRole('switch').click();
    await expect(form.getByLabel('Mood')).toHaveCount(0);
    await expect(form).toContainText('Certification calls are always Realistic, so every learner meets the same test.');
    await form.getByLabel(FEEL).fill('Asks for references.');
    await form.getByRole('button', { name: 'Build the buyer' }).click();
    await expect(page.getByText('Nina Shah is built as a draft.', { exact: false })).toBeVisible();
    expect(calls).toEqual([{ key: BUILD, body: { role: 'CEO', is_certification: true, prompt: 'Asks for references.' } }]);
  });

  test('changing only the mood counts as a change: Cancel asks first', async ({ page }) => {
    await stubAdmin(page, api());
    await open(page);
    await buyersCard(page).getByRole('button', { name: 'Add a buyer' }).click();
    await addForm(page).getByLabel('Mood').selectOption('interested');
    await addForm(page).getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Leave without saving' }).click();
    await expect(addForm(page)).toHaveCount(0);
  });

  test('the rows show the mood of a practice buyer only', async ({ page }) => {
    await stubAdmin(page, api());
    await open(page);
    const card = buyersCard(page);
    await expect(card.getByRole('listitem').filter({ hasText: 'Tara Bose' })).toContainText('Practice buyer · Tough mood');
    await expect(card.getByRole('listitem').filter({ hasText: 'Ravi Menon' })).not.toContainText('mood');
    await expect(card.getByRole('listitem').filter({ hasText: 'Kabir Shah' })).not.toContainText('mood');
  });

  test('Edit buyer: a buyer with no mood shows "Not set"; setting the mood and the text saves them in the card', async ({ page }) => {
    const { calls } = await stubAdmin(page, api());
    await open(page);
    await buyersCard(page).getByRole('button', { name: 'Edit buyer Ravi Menon' }).click();
    const editor = page.getByRole('form', { name: 'Edit AI buyer Ravi Menon' });
    await expect(editor.getByLabel('Mood')).toHaveValue('');
    await expect(editor.getByLabel('Mood').locator('option:checked')).toHaveText('Not set: realistic');
    await showAll(editor);
    await expect(editor.getByRole('group', { name: 'How the buyer plays' })).toBeVisible();
    await expect(editor).toContainText('Without a mood, the buyer acts like a real busy buyer.');
    await editor.getByLabel('Mood').selectOption('interested');
    await editor.getByLabel(FEEL).fill('Friendly, but short of time.');
    await editor.getByRole('button', { name: 'Save buyer' }).click();
    await expect(page.getByText('Saved. Learners can practise with this buyer.')).toBeVisible();
    expect(calls).toHaveLength(1);
    expect(calls[0].key).toBe('PATCH /admin/personas/b1');
    expect(calls[0].body.card).toMatchObject({ sentiment: 'interested', mood: 'easy', prompt: 'Friendly, but short of time.', name: 'Ravi Menon', personality: 'Direct' });
    expect(calls[0].body.card.hidden_objections).toHaveLength(3);
  });

  test('Edit buyer: clearing the text removes it from the card, the mood stays', async ({ page }) => {
    const { calls } = await stubAdmin(page, api());
    await open(page);
    await buyersCard(page).getByRole('button', { name: 'Edit buyer Tara Bose' }).click();
    const editor = page.getByRole('form', { name: 'Edit AI buyer Tara Bose' });
    // Built before the moods from real calls: the one closest to Tough is shown
    await expect(editor.getByLabel('Mood')).toHaveValue('sceptical');
    // A buyer with a mood is not offered "Not set"
    await expect(editor.getByLabel('Mood').locator('option')).toHaveText([
      'Interested', 'Busy', 'Needs approval', 'Already has a tool', 'Price-focused', 'Sceptical', 'Not interested', 'Annoyed',
    ]);
    await expect(editor.getByLabel(FEEL)).toHaveValue('Busy; asks for proof twice.');
    await editor.getByLabel(FEEL).fill('');
    await editor.getByRole('button', { name: 'Save buyer' }).click();
    await expect(page.getByText('Saved. Learners can practise with this buyer.')).toBeVisible();
    expect(calls[0].body.card).toMatchObject({ sentiment: 'sceptical', mood: 'tough' });
    expect('prompt' in calls[0].body.card).toBe(false);
  });

  test('Edit buyer: a certification buyer shows the note, not the mood', async ({ page }) => {
    await stubAdmin(page, api());
    await open(page);
    await buyersCard(page).getByRole('button', { name: 'Edit buyer Kabir Shah' }).click();
    const editor = page.getByRole('form', { name: 'Edit AI buyer Kabir Shah' });
    await expect(editor.getByLabel('Mood')).toHaveCount(0);
    await expect(editor.getByLabel(FEEL)).toBeVisible();
    await showAll(editor);
    await expect(editor.getByLabel('Mood')).toHaveCount(0);
    await expect(editor).toContainText('Certification calls are always Realistic, so every learner meets the same test.');
  });

  test('Build a fresh version keeps the mood and the short prompt', async ({ page }) => {
    const people = [
      BUYER('b2', 'approved', 'Tara Bose', 'CHRO', { newObjections: 2, card: { mood: 'tough', prompt: 'Busy; asks for proof twice.' } }),
      BUYER('b3', 'approved', 'Kabir Shah', 'CEO', { is_certification: true, newObjections: 1, card: { mood: 'tough', prompt: 'Asks for references.' } }),
    ];
    const { calls } = await stubAdmin(page, api({ people }));
    await open(page);
    await page.getByRole('button', { name: 'Build a fresh version of Tara Bose' }).click();
    await expect(page.getByText('Nina Shah is built as a draft.', { exact: false })).toBeVisible();
    await page.getByRole('form', { name: 'Edit AI buyer Nina Shah' }).getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: 'Build a fresh version of Kabir Shah' }).click();
    await expect.poll(() => calls.length).toBe(2);
    expect(calls[0]).toEqual({ key: BUILD, body: { role: 'CHRO', is_certification: false, employees: 300, mood: 'tough', prompt: 'Busy; asks for proof twice.' } });
    // A certification buyer's fresh version gets no mood
    expect(calls[1]).toEqual({ key: BUILD, body: { role: 'CEO', is_certification: true, employees: 300, prompt: 'Asks for references.' } });
  });

  test('read only (the AI is working): the mood and the text show, nothing can be changed', async ({ page }) => {
    await stubAdmin(page, { ...api(), products: [product('writing')] });
    await open(page);
    await expect(page.getByRole('button', { name: /^Add a/ })).toHaveCount(0);
    await buyersCard(page).getByRole('button', { name: 'Read buyer Tara Bose' }).click();
    const editor = page.getByRole('form', { name: 'AI buyer Tara Bose' });
    await expect(editor.getByLabel('Mood')).toHaveValue('sceptical');
    await expect(editor.getByLabel('Mood')).toBeDisabled();
    await expect(editor.getByLabel(FEEL)).toBeDisabled();
  });

  test('a Company Admin does not add buyers', async ({ page }) => {
    await stubAdmin(page, api({ role: 'company_admin' }));
    await open(page);
    await expect(buyersCard(page).getByRole('button', { name: 'Retire buyer Tara Bose' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Add a/ })).toHaveCount(0);
  });

  test('on a phone the add form fits the screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubAdmin(page, api());
    await open(page);
    await buyersCard(page).getByRole('button', { name: 'Add a buyer' }).click();
    await expect(addForm(page).getByLabel('Mood')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
