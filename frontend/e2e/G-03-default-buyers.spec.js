import { test, expect } from './fixtures.js';
import { stubAdmin, product, courseModules, PID, PROG } from './adminStub.js';

/**
 * G-03: default customer roles, objection groups and AI buyers for every product. Stubbed API in the real shapes
 * (GET /admin/products/:id/setup settings and origin; GET .../personas presets, readiness, build, newObjections,
 * replaces): no backend, no data written.
 */
const ROLES = ['CEO', 'CFO', 'CHRO', 'CIO/CTO', 'COO'];
const DEFAULTS = {
  segments: ROLES.map((name) => ({ dimension: 'role', name, url: null })),
  objection_groups: {
    groups: [
      { key: 'trust', label: 'Trust: privacy, security, compliance and data', focus: '"Is our data safe?"', urls: [], target: '10 to 14' },
      { key: 'pricing', label: 'Price, plans, trial and return on investment', focus: '"Too expensive"', urls: [], target: '10 to 14' },
      { key: 'adoption', label: 'Adoption, rollout and setup', focus: '"It will be hard to roll out"', urls: [], target: '10 to 14' },
      { key: 'proof', label: 'Proof: does it work for companies like ours?', focus: 'Sceptical buyers', urls: [], target: '10 to 16' },
    ],
    competitor_groups: { focus: 'Objections from buyers who use {{competitor}}.', target: '10 to 14', max: 3 },
  },
  personas: [
    ['practice-ceo', 'CEO', 100, false],
    ['practice-cfo', 'CFO', 60, false],
    ['practice-chro', 'CHRO', 1000, false],
    ['practice-cio-cto', 'CIO/CTO', 1200, false],
    ['practice-coo', 'COO', 300, false],
    ['cert-ceo', 'CEO', 100, true],
    ['cert-chro', 'CHRO', 1000, true],
    ['cert-coo', 'COO', 300, true],
  ].map(([key, role, employees, cert]) => ({ key, label: `${cert ? 'Certification' : 'Practice'}: ${role}`, role, employees, is_certification: cert })),
};
const ORIGIN_DEFAULT = { segments: 'default', objection_groups: 'default', personas: 'default', facts: 'saved', course: 'none', website: 'saved' };

const preset = (p, state = 'todo', extra = {}) => ({ industry: null, size: null, team: null, need: null, ...p, state, ...extra });
const hidden = (n) => ({ objection_id: `lib${n}`, raise_as: `Concern ${n}`, when: 'Early', satisfied_when: `Proof ${n}`, library: { id: `lib${n}`, category: 'price', objection: `Library ${n}`, response: 'Answer' } });
const BUYER = (id, status, name, role, extra = {}) => ({
  id, name, role, status, is_certification: false, sessions: 0, industry: null, company_size: null, team_type: null, need: null,
  newObjections: 0, replaces: null, created_at: '2026-12-10T10:00:00Z',
  card: { name, title: role, company: { name: 'Acme Widgets', employees: 100 }, hidden_objections: [hidden(1), hidden(2), hidden(3)] },
  ...extra,
});

/**
 * A product on the defaults. `buyers` is the state of GET .../personas: { personas, presets, readiness, build };
 * `afterBuild` is what it becomes once Build the AI buyers has run (first answer busy, the next one done).
 */
function api({ step = 'review', setupState, buyers = {}, afterBuild = null, routes: extra = {}, ...rest } = {}) {
  const s = setupState || { settings: structuredClone({ ...DEFAULTS, facts: { top_competitors: ['Acme', 'Zeta'] } }), origin: { ...ORIGIN_DEFAULT }, estimates: { objections: 1.8 } };
  const b = {
    personas: [],
    presets: DEFAULTS.personas.map((p) => preset(p)),
    readiness: { ready: true, reason: null, todo: 8, waiting: 0, built: 0 },
    build: null,
    options: { role: ROLES },
    ...buyers,
  };
  // Build the AI buyers: running for 1.5 s after the POST (the refetch right after it), then done (the next poll, 4 s)
  let startedAt = 0;
  const routes = {
    [`GET /admin/products/${PID}/personas`]: () => {
      if (startedAt && Date.now() - startedAt < 1500) {
        return { success: true, program: { id: PROG, settings: {} }, ...b, build: { state: 'running', busy: true, result: null, error: null } };
      }
      if (startedAt && afterBuild) Object.assign(b, afterBuild);
      return { success: true, program: { id: PROG, settings: {} }, ...b };
    },
    [`POST /admin/products/${PID}/onboarding/personas`]: () => ((startedAt = Date.now()), { success: true, jobId: 'j1' }),
    [`POST /admin/products/${PID}/onboarding/segments`]: { success: true, jobId: 'j2' },
    [`PUT /admin/products/${PID}/settings`]: (body) => {
      for (const [k, v] of Object.entries(body)) {
        if (v === null) {
          s.settings[k] = structuredClone(DEFAULTS[k]);
          s.origin[k] = 'default';
        } else {
          s.settings[k] = v;
          s.origin[k] = 'saved';
        }
      }
      return { success: true, settings: s.settings, origin: s.origin };
    },
    [`GET /admin/products/${PID}/updates`]: { sources: { websitePages: 12, documents: [], lastRun: null }, updates: [] },
    // Review opens on the first module, with its quiz
    'GET /admin/modules/m1/questions': { success: true, questions: [] },
    ...extra,
  };
  return { products: [product(step)], modules: courseModules(step === 'review' ? 'outline_approved' : 'published', 3), setups: { [PID]: s }, routes, ...rest };
}

const openTab = (page) => page.goto(`/admin/products/${PID}?view=buyers`);
const openPart4 = async (page) => {
  await page.goto(`/admin/products/${PID}?view=review`);
  await page.locator('.tq-check-item').filter({ hasText: /AI buyers/ }).click();
  await expect(page.getByRole('heading', { name: 'AI buyers', level: 2 })).toBeVisible();
};
const card = (page, name) => page.getByRole('region', { name: new RegExp(`^${name}`) });

test.describe('G-03: default customers, objection groups and AI buyers', () => {
  test('Review part 4 with no buyers: Build the AI buyers, the running state, the buyers appear', async ({ page, consoleErrors }) => {
    const built = DEFAULTS.personas.map((p, i) => BUYER(`b${i + 1}`, 'draft', `Buyer ${i + 1}`, p.role, { is_certification: p.is_certification }));
    const { calls } = await stubAdmin(page, api({
      afterBuild: {
        personas: built,
        presets: DEFAULTS.personas.map((p, i) => preset(p, 'built', { persona: { id: `b${i + 1}`, name: `Buyer ${i + 1}`, status: 'draft' } })),
        readiness: { ready: false, reason: 'Every buyer preset is built.', todo: 0, waiting: 0, built: 8 },
        build: { state: 'done', busy: false, result: { built: 8, failed: [] }, error: null },
      },
    }));
    await openPart4(page);
    await expect(page.locator('.tq-check-item').filter({ hasText: /AI buyers/ })).toContainText('Not built yet');
    const box = page.getByLabel('Build the AI buyers', { exact: true });
    await expect(box).toContainText('No AI buyers yet. They are built from the approved customers and objections.');
    await expect(box).toContainText('8 buyers · about $0.72 of AI credit · a few minutes');
    await box.getByRole('button', { name: 'Build the AI buyers' }).click();
    await expect(page.getByText('Building the AI buyers… This page updates when they are ready.')).toBeVisible();
    // The list polls every 4 s while the build runs
    await expect(page.getByText('Buyer 8')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: 'Approve the AI buyers' })).toBeVisible();
    await expect(page.getByLabel('Build the AI buyers', { exact: true })).toHaveCount(0);
    expect(calls).toEqual([{ key: `POST /admin/products/${PID}/onboarding/personas`, body: {} }]);
    expect(consoleErrors).toEqual([]);
  });

  test('not ready: the button is off and says why; waiting presets are listed', async ({ page }) => {
    await stubAdmin(page, api({
      buyers: {
        presets: DEFAULTS.personas.map((p) => (p.role === 'CFO' ? preset(p, 'waiting', { reason: 'Approve the CFO profile first (Review, part 2).' }) : preset(p))),
        readiness: { ready: false, reason: 'Approve at least 3 objections first (Review, part 2).', todo: 7, waiting: 1, built: 0 },
      },
    }));
    await openPart4(page);
    const box = page.getByLabel('Build the AI buyers', { exact: true });
    await expect(box.getByRole('button', { name: 'Build the AI buyers' })).toBeDisabled();
    await expect(box).toContainText('Approve at least 3 objections first (Review, part 2).');
    await expect(box.getByRole('list', { name: 'Buyers waiting' })).toContainText('Practice: CFO: Approve the CFO profile first (Review, part 2).');
  });

  test('failed presets are listed with the reason; Try again builds what is missing', async ({ page }) => {
    const personas = DEFAULTS.personas.slice(0, 7).map((p, i) => BUYER(`b${i + 1}`, 'draft', `Buyer ${i + 1}`, p.role, { is_certification: p.is_certification }));
    const { calls } = await stubAdmin(page, api({
      buyers: {
        personas,
        presets: DEFAULTS.personas.map((p, i) => (i < 7 ? preset(p, 'built') : preset(p))),
        readiness: { ready: true, reason: null, todo: 1, waiting: 0, built: 7 },
        build: { state: 'done', busy: false, result: { built: 7, failed: [{ name: 'cert-coo', error: 'The persona could not be built: scenario brief is empty.' }] }, error: null },
      },
    }));
    await openPart4(page);
    const box = page.getByLabel('Build the AI buyers', { exact: true });
    await expect(box.getByRole('alert')).toContainText('1 buyer could not be built:');
    await expect(box.getByRole('list', { name: 'Buyers not built' })).toContainText('cert-coo: The persona could not be built: scenario brief is empty.');
    await box.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByText('Building the AI buyers… This page updates when they are ready.')).toBeVisible();
    expect(calls).toEqual([{ key: `POST /admin/products/${PID}/onboarding/personas`, body: {} }]);
  });

  test('Customers: Default, add a role with no page, Changed, then Use the default again', async ({ page, consoleErrors }) => {
    const { calls } = await stubAdmin(page, api({ step: 'live' }));
    await openTab(page);
    const customers = card(page, 'Customers');
    await expect(customers.getByText('Default', { exact: true })).toBeVisible();
    await customers.getByRole('button', { name: 'Show the customers' }).click();
    await expect(customers.getByRole('list', { name: 'Customers' }).getByRole('listitem')).toHaveCount(5);
    await expect(customers).toContainText("Role · Written from the product's material");
    await expect(customers.getByRole('button', { name: 'Write the profiles' })).toBeVisible();
    await expect(customers).toContainText('5 profiles · about $0.50 of AI credit');

    await customers.getByRole('button', { name: 'Change the customers' }).click();
    await customers.getByRole('button', { name: 'Add a customer' }).click();
    const row = customers.getByRole('listitem', { name: 'customer 6' });
    await row.getByLabel('Name').fill('VP Sales');
    await customers.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Customers saved.')).toBeVisible();
    await expect(customers.getByText('Changed', { exact: true })).toBeVisible();
    await expect(customers.getByRole('list', { name: 'Customers' })).toContainText('VP Sales');

    await customers.getByRole('button', { name: 'Use the default again' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Use the default', exact: true }).click();
    await expect(page.getByText('The default customers apply again.')).toBeVisible();
    await expect(customers.getByText('Default', { exact: true })).toBeVisible();
    expect(calls).toEqual([
      { key: `PUT /admin/products/${PID}/settings`, body: { segments: [...DEFAULTS.segments, { dimension: 'role', name: 'VP Sales', url: null }] } },
      { key: `PUT /admin/products/${PID}/settings`, body: { segments: null } },
    ]);
    expect(consoleErrors).toEqual([]);
  });

  test('Customers: a bad page is caught before saving; Write the profiles starts the AI', async ({ page }) => {
    const { calls } = await stubAdmin(page, api({ step: 'live' }));
    await openTab(page);
    const customers = card(page, 'Customers');
    await customers.getByRole('button', { name: 'Show the customers' }).click();
    await customers.getByRole('button', { name: 'Change the customers' }).click();
    await customers.getByRole('listitem', { name: 'customer 1 (CEO)' }).getByLabel('Page').fill('mera.work/ceo');
    await customers.getByRole('button', { name: 'Save' }).click();
    await expect(customers.getByText('Use a full web address starting with https://, or leave it empty.')).toBeVisible();
    await customers.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Leave without saving' }).click();
    await customers.getByRole('button', { name: 'Write the profiles' }).click();
    await expect(page.getByText('The AI has started. This tab is read only until it finishes.')).toBeVisible();
    expect(calls).toEqual([{ key: `POST /admin/products/${PID}/onboarding/segments`, body: {} }]);
  });

  test('Objection groups: the competitor groups, edit and save keeps the templates', async ({ page }) => {
    const { calls } = await stubAdmin(page, api({ step: 'live' }));
    await openTab(page);
    const groups = card(page, 'Objection groups');
    await expect(groups).toContainText('6 groups');
    await groups.getByRole('button', { name: 'Show the objection groups' }).click();
    await expect(groups.getByLabel('Competitor groups')).toContainText('Now: Acme, Zeta.');
    await expect(groups.getByRole('list', { name: 'Objection groups' })).toContainText("Searches the product's material");
    await groups.getByRole('button', { name: 'Change the objection groups' }).click();
    const trust = groups.getByRole('listitem', { name: /^group 1/ });
    await trust.getByLabel('Pages').fill('https://demo.com/security/');
    await groups.getByRole('button', { name: 'Add a group' }).click();
    // The row's name follows what is typed: "group 5 (Support and service)"
    const added = groups.getByRole('listitem', { name: /^group 5/ });
    await added.getByLabel('Name').fill('Support and service');
    await added.getByLabel('What buyers object to').fill('"What if it breaks?", response times, support hours.');
    await groups.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Objection groups saved.')).toBeVisible();
    const body = calls[0].body.objection_groups;
    expect(calls[0].key).toBe(`PUT /admin/products/${PID}/settings`);
    expect(body.competitor_groups).toEqual(DEFAULTS.objection_groups.competitor_groups);
    expect(body.groups[0]).toEqual({ ...DEFAULTS.objection_groups.groups[0], urls: ['https://demo.com/security/'] });
    expect(body.groups[4]).toEqual({ key: 'support-and-service', label: 'Support and service', focus: '"What if it breaks?", response times, support hours.', urls: [], target: '10 to 14' });
  });

  test('Buyer presets: their states; a server refusal keeps the form', async ({ page }) => {
    const { calls } = await stubAdmin(page, api({
      step: 'live',
      buyers: {
        presets: DEFAULTS.personas.map((p) =>
          p.key === 'practice-ceo'
            ? preset(p, 'built', { persona: { id: 'b1', name: 'Asha Rao', status: 'approved' } })
            : p.role === 'CFO' ? preset(p, 'waiting', { reason: 'Approve the CFO profile first (Review, part 2).' }) : preset(p)),
        personas: [BUYER('b1', 'approved', 'Asha Rao', 'CEO')],
      },
      routes: { [`PUT /admin/products/${PID}/settings`]: { status: 400, json: { success: false, message: 'Preset keys must be unique' } } },
    }));
    await openTab(page);
    const presets = card(page, 'Buyer presets');
    await presets.getByRole('button', { name: 'Show the buyer presets' }).click();
    const list = presets.getByRole('list', { name: 'Buyer presets' });
    await expect(list.getByRole('listitem').filter({ hasText: 'Practice: CEO' })).toContainText('Built: Asha Rao');
    await expect(list.getByRole('listitem').filter({ hasText: 'Practice: CFO' })).toContainText('Approve the CFO profile first');
    await expect(presets.getByRole('button', { name: 'Build the missing buyers (6)' })).toBeVisible();

    await presets.getByRole('button', { name: 'Change the buyer presets' }).click();
    const first = presets.getByRole('listitem', { name: /^preset 1/ });
    await first.getByLabel('Employees').fill('150');
    await presets.getByRole('button', { name: 'Save' }).click();
    await expect(presets.getByRole('alert')).toContainText('Preset keys must be unique');
    await expect(first.getByLabel('Employees')).toHaveValue('150');
    expect(calls[0].body.personas[0]).toEqual({ key: 'practice-ceo', label: 'Practice: CEO', role: 'CEO', employees: 150, is_certification: false, industry: null, size: null, team: null, need: null });
  });

  test('a Company Admin reads the lists: no Change, no Write, no Build', async ({ page }) => {
    await stubAdmin(page, { ...api({ step: 'live' }), role: 'company_admin' });
    await openTab(page);
    for (const [name, noun] of [['Customers', 'customers'], ['Objection groups', 'objection groups'], ['Buyer presets', 'buyer presets']]) {
      const c = card(page, name);
      await expect(c.getByText('Default', { exact: true })).toBeVisible();
      await c.getByRole('button', { name: `Show the ${noun}` }).click();
      await expect(c.getByRole('button', { name: `Change the ${noun}` })).toHaveCount(0);
    }
    await expect(page.getByRole('button', { name: 'Write the profiles' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Write the objections' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Build the/ })).toHaveCount(0);
  });

  test('a buyer built before newer objections: the count, Build a fresh version, the draft opens', async ({ page }) => {
    const ravi = BUYER('b1', 'approved', 'Ravi Menon', 'CFO', { industry: 'Finance', newObjections: 6, card: { name: 'Ravi Menon', title: 'CFO', company: { name: 'Acme', employees: 60 }, hidden_objections: [hidden(1), hidden(2), hidden(3)] } });
    const personas = [ravi];
    const { calls } = await stubAdmin(page, api({
      step: 'live',
      buyers: { personas, options: { role: ROLES, industry: [] } },
      routes: {
        [`POST /admin/products/${PID}/personas`]: () => {
          const mira = BUYER('b9', 'draft', 'Mira Joshi', 'CFO', { replaces: { id: 'b1', name: 'Ravi Menon' }, created_at: '2026-12-19T10:00:00Z' });
          personas.push(mira);
          return { success: true, persona: mira, costUsd: 0.09 };
        },
      },
    }));
    await openTab(page);
    const buyers = card(page, 'AI buyers');
    const news = buyers.getByLabel('New objections for Ravi Menon');
    await expect(news).toContainText('6 new objections since this buyer was built.');
    await news.getByRole('button', { name: 'Build a fresh version of Ravi Menon' }).click();
    await expect(page.getByText('Mira Joshi is built as a draft. It used $0.09 of AI credit.', { exact: false })).toBeVisible();
    await expect(page.getByRole('form', { name: 'Edit AI buyer Mira Joshi' })).toBeVisible();
    await expect(buyers).toContainText('Replaces Ravi Menon');
    await expect(buyers.getByLabel('New objections for Ravi Menon')).toContainText('A fresh version, Mira Joshi, is waiting for your approval.');
    // The AI's industry for Ravi (not an approved customer) is not sent; employees and use are
    expect(calls).toEqual([{ key: `POST /admin/products/${PID}/personas`, body: { role: 'CFO', is_certification: false, employees: 60 } }]);
  });
});
