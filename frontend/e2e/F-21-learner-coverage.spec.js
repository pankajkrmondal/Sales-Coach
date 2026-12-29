import { test, expect } from './fixtures.js';
import { stubAdmin, product, courseModules, PID, PROG } from './adminStub.js';

/**
 * F-21: everything a learner sees, set from the product page. Stubbed API in the real shapes: no backend,
 * no data written. One describe per step of docs/super-admin/features/F-21-learner-coverage.md.
 */
const ADD = 'POST /admin/products';
const LEARN = `POST /admin/products/${PID}/learning`;
const SETTINGS = `PUT /admin/products/${PID}/settings`;
const open = (page, view) => page.goto(`/admin/products/${PID}${view ? `?view=${view}` : ''}`);
const advanced = (page) => page.getByRole('button', { name: /^Advanced/ });

/** An API where adding works, and the new product is then being read. */
const adding = (routes = {}) => ({
  products: [],
  routes: {
    [ADD]: (body, state) => {
      state.products = [product('reading', { name: body.name, website_url: body.website_url })];
      return { status: 201, json: { product: { id: PID, name: body.name } } };
    },
    [SETTINGS]: { settings: {} },
    [LEARN]: { status: 202, json: { steps: ['ingest'], jobId: 'j1' } },
    ...routes,
  },
});

test.describe('F-21 step 1: what the AI knows', () => {
  test('on Add, the facts typed are saved before the build starts, and only the facts part', async ({ page, consoleErrors }) => {
    const { calls } = await stubAdmin(page, adding());
    await page.goto('/admin/products/new');
    await page.getByLabel('Product name').fill('Acme');
    await page.getByRole('textbox', { name: 'Website' }).fill('https://acme.com');
    await advanced(page).click();
    await expect(page.getByRole('group', { name: 'What the AI knows' })).toContainText('Used when the AI writes the lessons');
    await page.getByLabel('What the product is').fill('Acme is time tracking for small teams.');
    await page.getByLabel('Pricing rule').fill('$5 per user per month.');
    await page.getByLabel('Top competitors').fill('Toggl, Harvest, ');
    await page.getByRole('button', { name: 'Build the training' }).click();
    await expect(page).toHaveURL(/view=build/);
    expect(calls.map((c) => c.key)).toEqual([ADD, SETTINGS, LEARN]);
    expect(calls[1].body).toEqual({
      facts: { buyer_summary: 'Acme is time tracking for small teams.', pricing_rule: '$5 per user per month.', top_competitors: ['Toggl', 'Harvest'] },
    });
    expect(consoleErrors).toEqual([]);
  });

  test('on Add, no facts typed: no settings call (the F-04 sequence is unchanged)', async ({ page }) => {
    const { calls } = await stubAdmin(page, adding());
    await page.goto('/admin/products/new');
    await page.getByLabel('Product name').fill('Acme');
    await page.getByRole('textbox', { name: 'Website' }).fill('https://acme.com');
    await page.getByRole('button', { name: 'Build the training' }).click();
    await expect(page).toHaveURL(/view=build/);
    expect(calls.map((c) => c.key)).toEqual([ADD, LEARN]);
  });

  test('a fact that could not be saved is reported, and the build still starts', async ({ page }) => {
    const { calls } = await stubAdmin(page, adding({ [SETTINGS]: { status: 400, json: { message: 'Nothing to save' } } }));
    await page.goto('/admin/products/new');
    await page.getByLabel('Product name').fill('Acme');
    await page.getByRole('textbox', { name: 'Website' }).fill('https://acme.com');
    await advanced(page).click();
    await page.getByLabel('Pricing rule').fill('$5 per user per month.');
    await page.getByRole('button', { name: 'Build the training' }).click();
    await expect(page).toHaveURL(/view=build/);
    await expect(page.getByText(/What the AI knows was not saved: Nothing to save/)).toBeVisible();
    expect(calls.map((c) => c.key)).toEqual([ADD, SETTINGS, LEARN]);
  });

  test('more than 20 competitors are refused before anything is sent', async ({ page }) => {
    const { calls } = await stubAdmin(page, adding());
    await page.goto('/admin/products/new');
    await page.getByLabel('Product name').fill('Acme');
    await page.getByRole('textbox', { name: 'Website' }).fill('https://acme.com');
    await advanced(page).click();
    await page.getByLabel('Top competitors').fill(Array.from({ length: 21 }, (_, i) => `Rival ${i + 1}`).join(', '));
    await page.getByRole('button', { name: 'Build the training' }).click();
    await expect(page.getByText('Up to 20 competitors.')).toBeVisible();
    expect(calls).toEqual([]);
  });

  test('Edit product shows the saved facts and saves a change as the facts part only', async ({ page, consoleErrors }) => {
    const facts = { buyer_summary: 'Demo is a CRM.', pricing_rule: '$10 a month.', top_competitors: ['Zoho'] };
    const { calls } = await stubAdmin(page, {
      products: [product('live')],
      setups: { [PID]: { settings: { facts } } },
      routes: {
        [SETTINGS]: (body, state) => {
          state.setups[PID] = { settings: { facts: body.facts } };
          return { settings: { facts: body.facts } };
        },
      },
    });
    await open(page, 'added');
    await advanced(page).click();
    await expect(page.getByLabel('What the product is')).toHaveValue('Demo is a CRM.');
    await expect(page.getByLabel('Pricing rule')).toHaveValue('$10 a month.');
    await expect(page.getByLabel('Top competitors')).toHaveValue('Zoho');
    await expect(page.getByRole('group', { name: 'What the AI knows' })).toContainText('Lessons already written keep their text.');
    const save = page.getByRole('button', { name: 'Save changes' });
    await expect(save).toBeDisabled(); // nothing changed yet
    await page.getByLabel('Pricing rule').fill('$12 a month.');
    await save.click();
    await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
    expect(calls).toEqual([{ key: SETTINGS, body: { facts: { ...facts, pricing_rule: '$12 a month.' } } }]);
    expect(consoleErrors).toEqual([]);
  });
});

// ── Step 2: customers in Review ──────────────────────────────────────
const PROFILE = (name) => ({
  summary: `${name} want fewer hours lost to admin.`,
  pains: ['Hours lost to admin'],
  goals: ['Save time'],
  measures: [],
  objections: [{ objection: 'It costs too much.', supported_answer: 'It pays back in a month.' }],
  faqs: [],
  proof_points: [],
});
/** A row of GET /admin/products/:id/segments. profile null: the AI has not written it yet. */
const SEG = (id, dimension, name, status, profile = PROFILE(name)) => ({ id, product_id: PID, dimension, name, source_url: null, profile, status });
/** In the order the API gives them: by dimension, then name. */
const customers = () => [
  SEG('s2', 'industry', 'Retail', 'approved'),
  SEG('s4', 'role', 'Finance head', 'draft'),
  SEG('s1', 'role', 'Operations lead', 'draft'),
  SEG('s3', 'size', 'SMBs', 'draft', null),
];
const OBJ = (id, status) => ({ id, product_id: PID, category: 'price', objection: `Objection ${id}`, response: 'An answer.', segment_tags: [], status });
const REVIEW_OBJ = `POST /admin/objections/review`;
const approveSeg = (id) => `POST /admin/segments/${id}/approve`;

/** Review with the modules waiting, the objections given and the customers given. */
function reviewing({ segments = customers(), objections = [OBJ('o1', 'draft'), OBJ('o2', 'approved')], products, routes = {} } = {}) {
  const segRoutes = {};
  for (const s of segments) {
    segRoutes[approveSeg(s.id)] = () => ((s.status = 'approved'), { success: true, segment: s });
  }
  return {
    products,
    modules: courseModules('outline_approved', 3),
    segments,
    routes: {
      [`GET /admin/products/${PID}/objections`]: () => ({ success: true, objections }),
      [`GET /admin/products/${PID}/personas`]: { success: true, program: { id: PROG, settings: {} }, options: {}, personas: [] },
      'GET /admin/modules/m1/questions': { success: true, counts: {}, questions: [] },
      [REVIEW_OBJ]: (b) => {
        objections.filter((o) => b.ids.includes(o.id)).forEach((o) => (o.status = b.decision));
        return { success: true, updated: b.ids.length };
      },
      ...segRoutes,
      ...routes,
    },
  };
}
const part2 = (page) => page.getByRole('button', { name: /2\. Customers and objections/ });

test.describe('F-21 step 2: customers in Review', () => {
  test('part 2 lists the customers with their status, and one is approved on its own', async ({ page, consoleErrors }) => {
    const { calls } = await stubAdmin(page, reviewing());
    await open(page, 'review');
    await expect(part2(page)).toContainText('2 customers to approve');
    await part2(page).click();
    await expect(page.getByRole('heading', { name: 'Customers (4)' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Objections (2)' })).toBeVisible();
    const list = page.getByRole('list', { name: 'Customers' });
    const row = (name) => list.getByRole('listitem').filter({ hasText: name });
    await expect(list.getByRole('listitem')).toHaveCount(4);
    await expect(row('Retail')).toContainText('Industry');
    await expect(row('Retail')).toContainText('Approved');
    await expect(row('Operations lead')).toContainText('Role');
    await expect(row('Operations lead')).toContainText('Needs your review');
    await expect(row('SMBs')).toContainText('Company size');
    await expect(row('SMBs')).toContainText('Not written yet');
    await expect(row('SMBs')).toContainText('The AI has not written this profile yet');
    // Only the written drafts can be approved; the unwritten one has no profile to show
    await expect(page.getByRole('button', { name: /^Approve customer / })).toHaveCount(2);
    // G-06 (29 Dec 2026): package 6F, it can be written by hand or by the AI
    await expect(row('SMBs').getByRole('button')).toHaveText(['Edit', 'Write with AI']);

    await page.getByRole('button', { name: 'Show the profile of Operations lead' }).click();
    await expect(row('Operations lead')).toContainText('Hours lost to admin');
    await expect(row('Operations lead')).toContainText('Objections they raise');
    await expect(row('Operations lead')).toContainText('It costs too much. Answer: It pays back in a month.');

    await page.getByRole('button', { name: 'Approve customer Operations lead' }).click();
    await expect(page.getByText('Operations lead approved.')).toBeVisible();
    await expect(row('Operations lead')).toContainText('Approved');
    await expect(part2(page)).toContainText('1 customer to approve');
    expect(calls).toEqual([{ key: approveSeg('s1'), body: null }]);
    expect(consoleErrors).toEqual([]);
  });

  test("the part's one button approves the objections, then each customer waiting", async ({ page }) => {
    const { calls } = await stubAdmin(page, reviewing());
    await open(page, 'review');
    await part2(page).click();
    await expect(page.getByText('Approves 1 objection and 2 customers.')).toBeVisible();
    await page.getByRole('button', { name: 'Approve customers and objections' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Approve', exact: true }).click();
    await expect(page.getByText('Customers and objections approved.')).toBeVisible();
    expect(calls.map((c) => c.key)).toEqual([REVIEW_OBJ, approveSeg('s4'), approveSeg('s1')]);
    expect(calls[0].body).toEqual({ ids: ['o1'], decision: 'approved' });
    await expect(page.getByRole('button', { name: /^Approve customers/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Approve customer / })).toHaveCount(0);
    await expect(part2(page)).not.toContainText('to approve');
  });

  test('only customers waiting: the button says so, and a refusal shows the reason', async ({ page }) => {
    const { calls } = await stubAdmin(
      page,
      reviewing({
        segments: [SEG('s1', 'role', 'Operations lead', 'draft')],
        objections: [OBJ('o2', 'approved')],
        routes: { [approveSeg('s1')]: { status: 409, json: { success: false, message: 'This segment has no generated profile yet.' } } },
      }),
    );
    await open(page, 'review');
    await part2(page).click();
    await expect(page.getByText('Approves 1 customer.')).toBeVisible();
    await page.getByRole('button', { name: 'Approve the customers' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Approve', exact: true }).click();
    await expect(page.getByText('This segment has no generated profile yet.')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Customers' })).toContainText('Needs your review');
    expect(calls.map((c) => c.key)).toEqual([approveSeg('s1')]);
  });

  test('read only: the customers show, with nothing to approve', async ({ page }) => {
    // Read only: canEdit false (a company the product is assigned to reads the owner's content)
    await stubAdmin(page, reviewing({ products: [product('review', { canEdit: false })], objections: [OBJ('o2', 'approved')] }));
    await open(page, 'review');
    await expect(part2(page)).not.toContainText('to approve');
    await part2(page).click();
    await expect(page.getByRole('list', { name: 'Customers' }).getByRole('listitem')).toHaveCount(4);
    await expect(page.getByRole('button', { name: /^Approve/ })).toHaveCount(0);
  });

  test('no customers: part 2 is as before', async ({ page, consoleErrors }) => {
    const { calls } = await stubAdmin(page, reviewing({ segments: [] }));
    await open(page, 'review');
    await part2(page).click();
    await expect(page.getByText('2 common objections, each with a suggested answer', { exact: false })).toBeVisible();
    await expect(page.getByRole('heading', { name: /^Customers \(/ })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: /^Objections \(/ })).toHaveCount(0);
    await expect(page.getByText('Approves 1 objection.')).toBeVisible();
    await page.getByRole('button', { name: 'Approve customers and objections' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Approve', exact: true }).click();
    await expect(page.getByText('Customers and objections approved.')).toBeVisible();
    expect(calls).toEqual([{ key: REVIEW_OBJ, body: { ids: ['o1'], decision: 'approved' } }]);
    expect(consoleErrors).toEqual([]);
  });
});

// ── Step 3: Add a buyer (Beta) ───────────────────────────────────────
const BUILD = `POST /admin/products/${PID}/personas`;
const hiddenObj = (n) => ({ objection_id: `lib${n}`, raise_as: `Concern ${n}`, when: 'Early', satisfied_when: `Proof ${n}`, library: { id: `lib${n}`, category: 'price', objection: `Library item ${n}`, response: 'Answer' } });
/** A persona as the API returns it, with a card the buyer editor can show. */
const BUYER = (id, status, name, extra = {}) => ({
  id,
  name,
  role: 'Operations lead',
  status,
  is_certification: false,
  sessions: 0,
  card: {
    name,
    title: 'Operations lead',
    company: { name: 'Acme Widgets', industry: 'Retail', employees: 45, team_setup: 'Office', about: 'Sells widgets.' },
    scenario_brief: 'A short brief.',
    situation: 'Growing.',
    current_tools: 'Sheets',
    pains: ['Lost hours'],
    goals: ['Save time'],
    success_measures: ['Hours saved'],
    budget_and_process: 'Tight',
    personality: 'Direct',
    company_facts: ['45 staff'],
    hidden_objections: [hiddenObj(1), hiddenObj(2), hiddenObj(3)],
    next_step_conditions: 'Sees a demo.',
  },
  ...extra,
});
const OPTIONS = { role: ['Finance head', 'Operations lead'], industry: ['Retail'], size: [], team: [], need: [] };

/** Edit course with the AI buyers: the API builds Nina Shah as a draft, unless `routes` says otherwise. */
function buyersApi({ options = OPTIONS, products, role, routes = {} } = {}) {
  const people = [BUYER('b1', 'approved', 'Asha Rao')];
  return {
    products,
    role,
    routes: {
      [`GET /admin/products/${PID}/personas`]: () => ({ success: true, program: { id: PROG, settings: {} }, options, personas: people }),
      [BUILD]: (b) => {
        const p = BUYER('b9', 'draft', 'Nina Shah', { role: b.role, is_certification: b.is_certification });
        people.push(p);
        return { success: true, persona: p, costUsd: 0.1184 };
      },
      'POST /admin/personas/b9/status': (b) => {
        people.find((p) => p.id === 'b9').status = b.status;
        return { success: true, persona: people.find((p) => p.id === 'b9') };
      },
      ...routes,
    },
  };
}
const showBuyers = async (page) => {
  await open(page, 'course');
  await page.getByRole('button', { name: 'Show the AI buyers' }).click();
};

// G-04 (19 Dec 2026): RETIRED, test.describe('F-21 step 3: Add a buyer (Beta)', () => {
test.describe('F-21 step 3: Add a buyer (Beta until G-04)', () => {
  test('the AI builds a draft from approved customers; it opens in the editor to approve', async ({ page, consoleErrors }) => {
    const { calls } = await stubAdmin(page, buyersApi());
    await showBuyers(page);
    const add = page.getByRole('button', { name: 'Add a buyer' });
    // G-04 (19 Dec 2026): RETIRED, Add a buyer is no longer Beta: await expect(add.locator('xpath=..')).toContainText('Beta');
    await expect(add.locator('xpath=..')).not.toContainText('Beta');
    await add.click();
    const form = page.getByRole('form', { name: 'Add a buyer' });
    await expect(form).toContainText('It uses AI credit');
    // G-04 (19 Dec 2026): RETIRED, await expect(form).toContainText('Beta');
    await expect(form).not.toContainText('Beta');
    // Only kinds with approved customers are offered; role is required
    await expect(form.getByLabel('Company size')).toHaveCount(0);
    await expect(form.getByLabel('Role')).toContainText('Finance head');
    await form.getByLabel('Role').selectOption('Operations lead');
    await form.getByLabel('Industry').selectOption('Retail');
    await form.getByLabel('Employees').fill('45');
    // G-04 (19 Dec 2026): RETIRED, "Note to the AI" is now "Short prompt": await form.getByLabel('Note to the AI').fill('Sceptical about privacy.');
    // 23 Dec 2026: "Short prompt" is now "How the buyer feels and acts", and the mood is sent as a sentiment too
    await form.getByLabel('How the buyer feels and acts').fill('Sceptical about privacy.');
    await form.getByRole('button', { name: 'Build the buyer' }).click();
    await expect(page.getByText('Nina Shah is built as a draft. It used $0.12 of AI credit. Check the buyer, then approve them.')).toBeVisible();
    await expect(form).toHaveCount(0);
    const editor = page.getByRole('form', { name: 'Edit AI buyer Nina Shah' });
    await expect(editor).toBeVisible();
    await editor.getByRole('button', { name: 'Approve buyer' }).click();
    await expect(page.getByText('Buyer approved. Learners can meet them when the course is live.')).toBeVisible();
    expect(calls).toEqual([
      // G-04 (19 Dec 2026): RETIRED, { key: BUILD, body: { role: 'Operations lead', industry: 'Retail', employees: 45, is_certification: false, note: 'Sceptical about privacy.' } },
      { key: BUILD, body: { role: 'Operations lead', industry: 'Retail', employees: 45, is_certification: false, sentiment: 'busy', mood: 'realistic', prompt: 'Sceptical about privacy.' } },
      { key: 'POST /admin/personas/b9/status', body: { status: 'approved' } },
    ]);
    expect(consoleErrors).toEqual([]);
  });

  test('a certification buyer; a refusal keeps what was typed', async ({ page }) => {
    const { calls } = await stubAdmin(
      page,
      buyersApi({ routes: { [BUILD]: { status: 409, json: { success: false, message: 'The objection library needs at least 3 approved items first.' } } } }),
    );
    await showBuyers(page);
    await page.getByRole('button', { name: 'Add a buyer' }).click();
    const form = page.getByRole('form', { name: 'Add a buyer' });
    await form.getByLabel('Role').selectOption('Finance head');
    await form.getByRole('switch').click();
    // G-04 (19 Dec 2026): RETIRED, await form.getByLabel('Note to the AI').fill('Asks about payback.');
    await form.getByLabel('How the buyer feels and acts').fill('Asks about payback.');
    await form.getByRole('button', { name: 'Build the buyer' }).click();
    await expect(form.getByRole('alert')).toHaveText('The objection library needs at least 3 approved items first.');
    await expect(form.getByLabel('Role')).toHaveValue('Finance head');
    await expect(form.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
    // G-04 (19 Dec 2026): RETIRED, await expect(form.getByLabel('Note to the AI')).toHaveValue('Asks about payback.');
    await expect(form.getByLabel('How the buyer feels and acts')).toHaveValue('Asks about payback.');
    // G-04 (19 Dec 2026): RETIRED, expect(calls).toEqual([{ key: BUILD, body: { role: 'Finance head', is_certification: true, note: 'Asks about payback.' } }]);
    // A certification buyer is sent no mood (certification calls are always Realistic)
    expect(calls).toEqual([{ key: BUILD, body: { role: 'Finance head', is_certification: true, prompt: 'Asks about payback.' } }]);
  });

  test('a role is required, and Cancel with something typed asks first', async ({ page }) => {
    const { calls } = await stubAdmin(page, buyersApi());
    await showBuyers(page);
    await page.getByRole('button', { name: 'Add a buyer' }).click();
    const form = page.getByRole('form', { name: 'Add a buyer' });
    await form.getByLabel('Employees').fill('1');
    await form.getByRole('button', { name: 'Build the buyer' }).click();
    await expect(form.getByText('Choose a role.')).toBeVisible();
    await expect(form.getByText('Enter a whole number from 2 to 200,000, or leave it empty.')).toBeVisible();
    expect(calls).toEqual([]);
    await form.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Leave without saving' }).click();
    await expect(form).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Add a buyer' })).toBeVisible();
  });

  // 23 Dec 2026: a role can be typed. RETIRED: with no approved role the form had no "Build the buyer"
  test('no approved role yet: the form says so, and a role can be typed', async ({ page }) => {
    const { calls } = await stubAdmin(page, buyersApi({ options: { role: [], industry: ['Retail'] } }));
    await showBuyers(page);
    await page.getByRole('button', { name: 'Add a buyer' }).click();
    const form = page.getByRole('form', { name: 'Add a buyer' });
    await expect(form).toContainText('No role is approved yet: choose Type your own role, or approve a customer of the kind Role in Review');
    await form.getByLabel('Role', { exact: true }).selectOption({ label: 'Type your own role…' });
    await form.getByRole('button', { name: 'Build the buyer' }).click();
    await expect(form.getByText('Type a role, for example Head of Operations.')).toBeVisible();
    expect(calls).toEqual([]);
    await form.getByLabel('Your own role').fill(' Head of Operations ');
    await form.getByRole('button', { name: 'Build the buyer' }).click();
    await expect(page.getByText('Nina Shah is built as a draft.', { exact: false })).toBeVisible();
    expect(calls[0].body.role).toBe('Head of Operations');
  });

  test('read only: no Add a buyer', async ({ page }) => {
    await stubAdmin(page, buyersApi({ products: [product('review', { canEdit: false })] }));
    await showBuyers(page);
    await expect(page.getByText('Asha Rao')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add a buyer' })).toHaveCount(0);
  });

  test('a Company Admin who edits the course does not add buyers (Super Admin only)', async ({ page }) => {
    await stubAdmin(page, buyersApi({ role: 'company_admin' }));
    await showBuyers(page);
    await expect(page.getByRole('button', { name: 'Retire buyer Asha Rao' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add a buyer' })).toHaveCount(0);
  });

  test('on a phone the add form fits the screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubAdmin(page, buyersApi());
    await showBuyers(page);
    await page.getByRole('button', { name: 'Add a buyer' }).click();
    await expect(page.getByRole('form', { name: 'Add a buyer' })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

// ── Step 4: Practise and certificate switches on Go live ─────────────
const RULES_URL = `/admin/products/${PID}/program-settings`;
/** GET program-settings as goLive.service.js effectiveRules gives it, with the two F-21 switches. */
const RULES = { pass_mark: 80, overall_pass_mark: 80, strict_order: true, certificate_title: 'Certified Demo Sales Professional', min_practice_calls: null, cert_required_personas: 1, practice_requires_course: true, scoring_confirmed: false };
const goLiveApi = ({ live = false, settings = RULES, role } = {}) => ({
  products: [product(live ? 'live' : 'ready')],
  role,
  setups: { [PID]: { counts: { modules: { published: 3 } } } },
  routes: {
    [`GET ${RULES_URL}`]: { productId: PID, live, settings, goLive: null },
    [`PATCH ${RULES_URL}`]: (b) => ({ productId: PID, settings: { ...settings, ...b } }),
    [`POST /admin/products/${PID}/go-live`]: { enrolled: 2, invited: 0, invitationsFailed: 0 },
    'GET /admin/teams': { teams: [] },
  },
});
const afterLearning = (page) => page.getByRole('switch', { name: 'Practise opens after the learning' });
const confirmed = (page) => page.getByRole('switch', { name: 'Scoring confirmed by a sales lead' });

test.describe('F-21 step 4: Practise and certificate switches on Go live', () => {
  test('before go live: the switches show the saved values, the preview follows, and they go with the go-live request', async ({ page, consoleErrors }) => {
    const { calls } = await stubAdmin(page, goLiveApi());
    await open(page, 'golive');
    await page.getByRole('button', { name: 'Change the rules' }).click(); // 6H: the form opens on demand
    const preview = page.getByRole('region', { name: 'What learners and Company Admins see' });
    await expect(afterLearning(page)).toHaveAttribute('aria-checked', 'true');
    await expect(confirmed(page)).toHaveAttribute('aria-checked', 'false');
    await expect(preview).toContainText('It opens once the learning is finished.');
    await expect(preview).toContainText('It says “Pilot certificate” until a sales lead confirms the scoring.');
    await afterLearning(page).click();
    await confirmed(page).click();
    await expect(preview).toContainText('It is open from the start.');
    await expect(preview).not.toContainText('Pilot certificate');
    expect(calls).toEqual([]); // saved only with Go live, as the other rules
    await page.getByRole('button', { name: 'Go live and send invitations' }).click();
    await page.getByRole('button', { name: 'Go live', exact: true }).click();
    await expect(page.getByTestId('live-card')).toBeVisible();
    expect(calls).toHaveLength(1);
    expect(calls[0].key).toBe(`POST /admin/products/${PID}/go-live`);
    expect(calls[0].body.settings).toMatchObject({ practice_requires_course: false, scoring_confirmed: true, overall_pass_mark: 80 });
    expect(calls[0].body.settings.pass_mark).toBe(80);
    expect(consoleErrors).toEqual([]);
  });

  test('live: Save rules sends the switches with the other rules', async ({ page }) => {
    const { calls } = await stubAdmin(page, goLiveApi({ live: true, settings: { ...RULES, scoring_confirmed: true } }));
    await open(page, 'golive');
    await page.getByRole('button', { name: 'Change the rules' }).click();
    await expect(confirmed(page)).toHaveAttribute('aria-checked', 'true');
    await confirmed(page).click();
    await page.getByRole('button', { name: 'Save rules' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Change the rules' }).click(); // G-06 (28 Dec 2026): a live course asks first
    await expect(page.getByText('Rules saved.', { exact: false })).toBeVisible();
    expect(calls).toEqual([
      {
        key: `PATCH ${RULES_URL}`,
        body: { pass_mark: 80, overall_pass_mark: 80, strict_order: true, certificate_title: 'Certified Demo Sales Professional', min_practice_calls: null, cert_required_personas: 1, practice_requires_course: true, scoring_confirmed: false },
      },
    ]);
  });

  test('a Company Admin reads both in Settings', async ({ page }) => {
    await stubAdmin(page, goLiveApi({ live: true, role: 'company_admin', settings: { ...RULES, practice_requires_course: false, scoring_confirmed: true } }));
    await page.goto('/admin/settings');
    await expect(page.getByText('Certification rules: Demo')).toBeVisible();
    await expect(page.getByText('It is open from the start.', { exact: false })).toBeVisible();
    await expect(page.getByText('Pilot certificate', { exact: false })).toHaveCount(0);
    await expect(page.getByRole('switch')).toHaveCount(0);
  });
});

test.describe('F-21 step 5: Certificates in Keep up to date', () => {
  const cert = (id, name, rest = {}) => ({
    id,
    code: `SC-${id.toUpperCase()}`,
    title: 'Certified Demo Sales Professional',
    issued_at: '2026-12-16T10:00:00Z',
    is_pilot: false,
    overall: 84.5,
    status: 'valid',
    revoked_at: null,
    user: { name, email: `${name.toLowerCase()}@acme.com`, organization: { name: 'Acme' } },
    details: {},
    ...rest,
  });
  const REVOKE = 'POST /admin/certificates/c1/revoke';
  /** Keep it up to date needs its own calls answered; certificates come from stubAdmin's state. */
  const updateApi = ({ certificates = [], routes = {}, ...rest } = {}) => ({
    products: [product('live')],
    modules: courseModules('published', 3),
    certificates,
    routes: {
      [`GET /admin/products/${PID}/updates`]: { sources: { websitePages: 12, documents: [], lastRun: null }, updates: [] },
      [`GET /admin/products/${PID}/sales-inputs`]: { inputs: [] },
      ...routes,
    },
    ...rest,
  });
  const card = (page) => page.getByRole('region', { name: 'Certificates' });

  test('lists each certificate: learner, company, issued, score, status and Pilot; Revoke only on valid ones', async ({ page, consoleErrors }) => {
    await stubAdmin(page, updateApi({ certificates: [cert('c1', 'Asha', { is_pilot: true }), cert('c2', 'Ravi', { status: 'revoked', revoked_at: '2026-12-17T09:00:00Z' })] }));
    await open(page, 'update');
    await expect(card(page)).toContainText('1 valid of 2 given');
    const asha = card(page).getByRole('row', { name: /Asha/ });
    await expect(asha).toContainText('asha@acme.com');
    await expect(asha).toContainText('Acme');
    await expect(asha).toContainText('16 Dec 2026');
    await expect(asha).toContainText('85%');
    await expect(asha).toContainText('Valid');
    await expect(asha).toContainText('Pilot');
    await expect(asha.getByRole('link', { name: /Verify Asha/ })).toHaveAttribute('href', '/verify/SC-C1');
    const ravi = card(page).getByRole('row', { name: /Ravi/ });
    await expect(ravi).toContainText('Revoked 17 Dec 2026');
    await expect(ravi).not.toContainText('Pilot');
    await expect(card(page).getByRole('button', { name: /^Revoke/ })).toHaveCount(1);
    expect(consoleErrors).toEqual([]);
  });

  test('Revoke asks first: Cancel sends nothing, Revoke revokes and the list shows it', async ({ page }) => {
    const { calls } = await stubAdmin(
      page,
      updateApi({
        certificates: [cert('c1', 'Asha')],
        routes: {
          [REVOKE]: (body, state) => {
            state.certificates = state.certificates.map((c) => (c.id === 'c1' ? { ...c, status: 'revoked', revoked_at: '2026-12-19T09:00:00Z' } : c));
            return { certificate: { id: 'c1', status: 'revoked' } };
          },
        },
      }),
    );
    await open(page, 'update');
    await card(page).getByRole('button', { name: /^Revoke Asha/ }).click();
    const ask = page.getByRole('dialog').filter({ hasText: "Revoke Asha's certificate?" });
    await expect(ask).toContainText('must pass a new certification call');
    await ask.getByRole('button', { name: 'Cancel' }).click();
    await expect(ask).toBeHidden();
    expect(calls).toEqual([]);

    await card(page).getByRole('button', { name: /^Revoke Asha/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Revoke', exact: true }).click();
    await expect(page.getByText('The certificate is revoked.')).toBeVisible();
    await expect(card(page).getByRole('row', { name: /Asha/ })).toContainText('Revoked 19 Dec 2026');
    await expect(card(page).getByRole('button', { name: /^Revoke/ })).toHaveCount(0);
    expect(calls.map((c) => c.key)).toEqual([REVOKE]);
  });

  test('a refusal is shown and the certificate stays valid', async ({ page }) => {
    await stubAdmin(page, updateApi({ certificates: [cert('c1', 'Asha')], routes: { [REVOKE]: { status: 409, json: { success: false, message: 'This certificate is already revoked.' } } } }));
    await open(page, 'update');
    await card(page).getByRole('button', { name: /^Revoke Asha/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Revoke', exact: true }).click();
    await expect(page.getByText('The certificate was not revoked. This certificate is already revoked.')).toBeVisible();
    await expect(card(page).getByRole('row', { name: /Asha/ })).toContainText('Valid');
  });

  test('no certificates: says so', async ({ page }) => {
    await stubAdmin(page, updateApi());
    await open(page, 'update');
    await expect(card(page)).toContainText('No certificates yet.');
    await expect(card(page).getByRole('table')).toHaveCount(0);
  });

  test('read only: the list shows, with no Revoke', async ({ page }) => {
    await stubAdmin(page, updateApi({ products: [product('live', { canEdit: false })], certificates: [cert('c1', 'Asha')] }));
    await open(page, 'update');
    await expect(card(page).getByRole('row', { name: /Asha/ })).toContainText('Valid');
    await expect(card(page).getByRole('button', { name: /^Revoke/ })).toHaveCount(0);
  });
});

test.describe('F-21 step 6: Sales training made safe, and "Sales calls"', () => {
  const topic = (id, title) => ({ id, title, note: `${title} note` });
  const SALES = {
    available: true,
    isAdmin: true,
    steps: [],
    basics: { id: 'basics', name: 'Sales basics', passMark: 80, topics: [topic('t1', 'Listening first'), topic('t2', 'Handling price')] },
    beta: [{ id: 'calling', name: 'Calling', beta: true, topics: [{ title: 'Opening the call', note: 'Say who you are.' }] }],
    progress: {},
  };
  const salesTrack = (page) => open(page, 'tracks&track=sales');
  const see = (page) => page.getByRole('complementary', { name: 'What learners see in Sales training' });

  test('the Sales track shows what learners see in Sales training, read only, with Preview as a learner', async ({ page, consoleErrors }) => {
    await stubAdmin(page, { sales: SALES });
    await salesTrack(page);
    await expect(see(page).getByRole('list', { name: 'Topics of Sales basics' })).toContainText('1. Listening first');
    await expect(see(page).getByRole('list', { name: 'Topics of Sales basics' })).toContainText('2. Handling price');
    await expect(see(page)).toContainText('Required · pass at 80%');
    await expect(see(page).getByRole('list', { name: 'Topics of Calling' })).toContainText('Opening the call');
    await expect(see(page)).toContainText('Set in a data file for now; editing comes with Tracks.');
    await expect(see(page).getByRole('link', { name: 'Preview as a learner' })).toHaveAttribute('href', `/learn/programs/${PROG}/sales`);
    await expect(page.getByText('Learners do not see these modules while the product has Sales training')).toBeVisible();
    await expect(see(page).getByRole('button')).toHaveCount(0);
    expect(consoleErrors).toEqual([]);
  });

  test('a product without Sales training keeps the Product learning card, with no note', async ({ page }) => {
    await stubAdmin(page);
    await salesTrack(page);
    await expect(page.getByRole('complementary', { name: 'What learners see', exact: true })).toBeVisible();
    await expect(see(page)).toHaveCount(0);
    await expect(page.getByText('Learners do not see these modules')).toHaveCount(0);
  });

  test('the sales material screen is called "Sales calls": the track button, Keep up to date and the crumb', async ({ page }) => {
    await stubAdmin(page, {
      products: [product('live')],
      routes: {
        [`GET /admin/products/${PID}/updates`]: { sources: { websitePages: 12, documents: [], lastRun: null }, updates: [] },
        [`GET /admin/products/${PID}/sales-inputs`]: { inputs: [] },
      },
    });
    await salesTrack(page);
    await expect(page.getByRole('link', { name: 'Sales calls', exact: true })).toHaveAttribute('href', /view=inputs/);
    await open(page, 'update');
    await expect(page.getByRole('heading', { name: 'Sales calls', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Open Sales calls' }).click();
    await expect(page).toHaveURL(/view=inputs/);
    await expect(page.locator('.tq-crumb')).toContainText('Sales calls');
    await expect(page.getByText('Sales training', { exact: true })).toHaveCount(0);
  });
});
