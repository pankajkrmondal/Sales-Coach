import { test, expect } from './fixtures.js';
import { stubAdmin, product, courseModules, PID, PROG } from './adminStub.js';

/**
 * F-25: AI buyers and objections in their own tab on the product page (?view=buyers). Stubbed API in the real
 * shapes (GET /admin/products/:id/personas and /objections): no backend, no data written.
 */
const hidden = (n) => ({ objection_id: `lib${n}`, raise_as: `Concern ${n}`, when: 'Early', satisfied_when: `Proof ${n}`, library: { id: `lib${n}`, category: 'price', objection: `Library ${n}`, response: 'Answer' } });
const BUYER = (id, status, name, role, extra = {}) => ({
  id, name, role, status, is_certification: false, sessions: 0,
  card: { name, title: role, company: { name: 'Acme Widgets' }, hidden_objections: [hidden(1), hidden(2), hidden(3)] },
  ...extra,
});
const OBJ = (id, status, objection, extra = {}) => ({
  id, product_id: PID, group_key: 'general', category: 'price', objection, response: 'It pays for itself within a month.',
  proof_point: null, competitor: null, segment_tags: [], source_urls: [], status, ...extra,
});

/** MeraWork-like: CFO and CHRO have practice buyers, CEO only a certification buyer. */
function api({ people, objs } = {}) {
  const personas = people || [
    BUYER('b1', 'approved', 'Ravi Menon', 'CFO'),
    BUYER('b2', 'approved', 'Leela Iyer', 'CHRO'),
    BUYER('b3', 'approved', 'Kabir Shah', 'CEO', { is_certification: true }),
    BUYER('b4', 'draft', 'Anu Das', 'CHRO'),
    BUYER('b5', 'auto', 'Learner Made', 'CEO'),
  ];
  const objections = objs || [
    OBJ('o1', 'draft', 'It costs too much for a small team.'),
    OBJ('o2', 'approved', 'We already use another tool.', { category: 'competitor', competitor: 'OtherCo' }),
    OBJ('o3', 'approved', 'Our data must stay in India.', { category: 'privacy_trust', response: 'Data is stored in Mumbai.' }),
    OBJ('o4', 'rejected', 'An old objection nobody raises.'),
  ];
  const routes = {
    [`GET /admin/products/${PID}/personas`]: () => ({ success: true, program: { id: PROG, settings: {} }, options: { role: ['CEO', 'CFO', 'CHRO'] }, personas }),
    [`GET /admin/products/${PID}/objections`]: () => ({ success: true, objections }),
    // A live product opens on Keep it up to date
    [`GET /admin/products/${PID}/updates`]: { sources: { websitePages: 12, documents: [], lastRun: null }, updates: [] },
    [`GET /admin/products/${PID}/sales-inputs`]: { inputs: [] },
    'POST /admin/objections/review': (b) => {
      objections.filter((o) => b.ids.includes(o.id)).forEach((o) => (o.status = b.decision));
      return { success: true, updated: b.ids.length };
    },
  };
  for (const o of objections) routes[`PATCH /admin/objections/${o.id}`] = (b) => (Object.assign(o, b, { status: 'draft' }), { success: true, objection: o });
  for (const p of personas) routes[`POST /admin/personas/${p.id}/status`] = (b) => ((p.status = b.status), { success: true, persona: p });
  return { products: [product('live')], modules: courseModules('published', 3), routes };
}
const open = (page) => page.goto(`/admin/products/${PID}?view=buyers`);
const buyersCard = (page) => page.getByRole('region', { name: /^AI buyers/ });
const objectionsCard = (page) => page.getByRole('region', { name: /^Objections/ });
const roles = (page) => page.getByRole('region', { name: 'Practise by role' });

test.describe('F-25: AI buyers tab', () => {
  test('the track strip tab shows the counts and opens the view with both lists open', async ({ page, consoleErrors }) => {
    await stubAdmin(page, api());
    await page.goto(`/admin/products/${PID}`);
    const tab = page.getByRole('navigation', { name: 'Tracks of this product' }).getByRole('link', { name: /AI buyers/ });
    // Learner-built and retired buyers, and rejected objections, are not counted
    await expect(tab).toContainText('4 buyers · 3 approved · 3 objections');
    await tab.click();
    await expect(page).toHaveURL(/view=buyers/);
    await expect(tab).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('.tq-crumb')).toContainText('AI buyers');
    await expect(buyersCard(page).getByText('Ravi Menon')).toBeVisible();
    await expect(buyersCard(page).getByText('Learner Made')).toHaveCount(0);
    await expect(objectionsCard(page).getByText('It costs too much for a small team.', { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Show the AI buyers' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Show the objections' })).toHaveCount(0);
    expect(consoleErrors).toEqual([]);
  });

  test('Practise by role: the roles learners see, and a role with no practice buyer', async ({ page }) => {
    await stubAdmin(page, api());
    await open(page);
    const covered = roles(page).getByRole('list', { name: /Learners can practise with/ });
    await expect(covered.getByRole('listitem')).toHaveCount(2);
    await expect(covered).toContainText('CFO');
    await expect(covered).toContainText('Ravi Menon');
    await expect(covered).toContainText('CHRO');
    const missing = roles(page).getByRole('list', { name: /No practice buyer/ });
    // A certification buyer does not count for practice
    await expect(missing).toContainText('CEO');
    await expect(missing).toContainText('learners do not see this role');
    await expect(roles(page).getByRole('link', { name: 'Preview as a learner' })).toHaveAttribute('href', `/learn/programs/${PROG}/roleplay`);
  });

  test('"Add a CEO buyer" opens Add a buyer with CEO filled in; Cancel needs no question', async ({ page }) => {
    await stubAdmin(page, api());
    await open(page);
    // 23 Dec 2026: the button says "Add a new buyer" and the form opens on its own
    await roles(page).getByRole('button', { name: 'Add a new CEO buyer' }).click();
    const form = page.getByRole('form', { name: 'Add a buyer' });
    await expect(form).toBeVisible();
    await expect(form.getByLabel('Role')).toHaveValue('CEO');
    await expect(roles(page)).toHaveCount(0);
    await form.getByRole('button', { name: 'Cancel' }).click();
    await expect(form).toHaveCount(0);
    await expect(roles(page)).toBeVisible();
    await expect(page.getByText('Leave without saving?')).toHaveCount(0);
  });

  test('approve a waiting buyer, retire one, and approve the waiting objection', async ({ page }) => {
    const { calls } = await stubAdmin(page, api());
    await open(page);
    await buyersCard(page).getByRole('button', { name: 'Approve buyer Anu Das' }).click();
    await expect(page.getByText('1 buyer approved. Learners can meet them.')).toBeVisible();
    await buyersCard(page).getByRole('button', { name: 'Retire buyer Ravi Menon' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Retire', exact: true }).click();
    await expect(page.getByText('Buyer retired. Learners no longer meet them.')).toBeVisible();
    await objectionsCard(page).getByRole('button', { name: 'Approve all waiting (1)' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Approve', exact: true }).click();
    await expect(page.getByText('1 objection approved.', { exact: false })).toBeVisible();
    expect(calls).toEqual([
      { key: 'POST /admin/personas/b4/status', body: { status: 'approved' } },
      { key: 'POST /admin/personas/b1/status', body: { status: 'retired' } },
      { key: 'POST /admin/objections/review', body: { ids: ['o1'], decision: 'approved' } },
    ]);
  });

  test('edit an objection there', async ({ page }) => {
    const { calls } = await stubAdmin(page, api());
    await open(page);
    await objectionsCard(page).getByRole('button', { name: /^Edit objection: We already use/ }).click();
    const form = page.getByRole('form', { name: 'Edit objection' });
    await form.getByLabel('Suggested answer').fill('Teams switch in a day, and we import your data.');
    await form.getByRole('button', { name: 'Save objection' }).click();
    await expect(page.getByText('Saved. Approve it to use it in training again.')).toBeVisible();
    expect(calls[0].key).toBe('PATCH /admin/objections/o2');
    expect(calls[0].body).toMatchObject({ response: 'Teams switch in a day, and we import your data.' });
  });

  test('a buyer opens in the editor', async ({ page }) => {
    await stubAdmin(page, api());
    await open(page);
    await buyersCard(page).getByRole('button', { name: 'Edit buyer Ravi Menon' }).click();
    await expect(page.getByRole('form', { name: 'Edit AI buyer Ravi Menon' })).toBeVisible();
  });

  test('search and the category filter narrow the objections', async ({ page }) => {
    await stubAdmin(page, api());
    await open(page);
    const box = objectionsCard(page);
    await box.getByLabel('Search the objections').fill('mumbai'); // the answer counts too
    await expect(box.getByRole('status')).toHaveText('1 objection match');
    await expect(box.getByText('Our data must stay in India.', { exact: false })).toBeVisible();
    await expect(box.getByText('It costs too much', { exact: false })).toHaveCount(0);
    await box.getByLabel('Search the objections').fill('');
    await box.getByLabel('Category').selectOption({ label: 'Competitor' });
    await expect(box.getByText('We already use another tool.', { exact: false })).toBeVisible();
    await expect(box.getByText('Our data must stay in India.', { exact: false })).toHaveCount(0);
    await box.getByLabel('Search the objections').fill('nothing like this');
    await expect(box.getByRole('status')).toHaveText('No objection matches');
  });

  test('read only (the AI is working): everything shows, nothing can be changed', async ({ page }) => {
    await stubAdmin(page, { ...api(), products: [product('writing')] });
    await open(page);
    await expect(page.getByText('You can read the buyers and objections now', { exact: false })).toBeVisible();
    await expect(buyersCard(page).getByText('Ravi Menon')).toBeVisible();
    await expect(buyersCard(page).getByRole('button', { name: /^(Approve|Retire)/ })).toHaveCount(0);
    await expect(objectionsCard(page).getByRole('button', { name: /^(Edit|Approve|Reject)/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Add a/ })).toHaveCount(0);
  });

  test('a Company Admin edits but does not add buyers', async ({ page }) => {
    await stubAdmin(page, { ...api(), role: 'company_admin' });
    await open(page);
    await expect(buyersCard(page).getByRole('button', { name: 'Approve buyer Anu Das' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Add a/ })).toHaveCount(0);
  });

  test('no buyers or objections yet: the tab and the view say so', async ({ page }) => {
    await stubAdmin(page, { products: [product('review')] });
    await page.goto(`/admin/products/${PID}?view=buyers`);
    await expect(page.getByRole('link', { name: /AI buyers/ })).toContainText('None yet');
    await expect(roles(page)).toContainText('No buyer roles are approved yet');
    await expect(buyersCard(page)).toContainText('No AI buyers yet');
    await expect(objectionsCard(page)).toContainText('No objections yet');
  });
});
