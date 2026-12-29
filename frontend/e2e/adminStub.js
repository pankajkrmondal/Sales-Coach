/**
 * A stand-in for the admin API, with the same shapes as the real one, so specs need no backend and write no
 * data. Keep it in step with backend productAdmin.service.js (products, setup) and course.controller.js.
 */
export const PID = '11111111-1111-4111-8111-111111111111';
export const PROG = '55555555-5555-4555-8555-555555555555';
export const ORG = { id: '22222222-2222-4222-8222-222222222222', name: 'AAPNA' };

export const STEPS = {
  add: { key: 'add', stage: null, tone: 'mist', step: 'Add', detail: 'No course yet', waiting: 'You: start the build' },
  reading: { key: 'build', stage: 'reading', busy: true, tone: 'info', step: 'Build', detail: 'Reading the website and documents', waiting: 'The AI · a few minutes' },
  planning: { key: 'build', stage: 'planning', busy: true, tone: 'info', step: 'Build', detail: 'Writing the course plan', waiting: 'The AI · a few minutes' },
  plan_ready: { key: 'build', stage: 'plan_ready', tone: 'info', step: 'Build', detail: 'Course plan written', waiting: 'Your approval · 3 hours' },
  writing: { key: 'build', stage: 'writing', busy: true, tone: 'info', step: 'Build', detail: 'Writing lessons and quizzes: 1 of 3 modules', waiting: 'The AI, on its own' },
  review: { key: 'review', stage: null, tone: 'warn', step: 'Review', detail: '1 of 3 modules approved', waiting: 'Your review' },
  ready: { key: 'ready', stage: null, tone: 'info', step: 'Go live', detail: 'Everything is approved', waiting: 'You: go live' },
  live: { key: 'live', stage: null, tone: 'good', step: 'Live', detail: '3 of 3 modules live', waiting: 'Nothing' },
};

/** One item of GET /admin/products. `step` is a name from STEPS; `problem` is { step, error }. */
export function product(step = 'review', { problem = null, ...rest } = {}) {
  return {
    id: PID,
    name: 'Demo',
    slug: 'demo',
    description: null,
    website_url: 'https://demo.com',
    sitemap_url: null,
    status: step === 'live' ? 'published' : 'draft',
    created_at: '2026-12-15T10:00:00Z',
    owner: ORG,
    companies: [{ ...ORG, assigned_at: '2026-12-15T10:00:00Z', owner: true }],
    program: { id: PROG, name: 'Demo sales training' },
    course: { modules: 3, published: step === 'live' ? 3 : 0, state: 'draft' },
    step: { busy: false, problem, ...STEPS[step], ...(problem ? { busy: false } : {}) },
    canEdit: true,
    ...rest,
  };
}

/** GET /admin/products/:id/setup for a product. */
export function setup(p, { counts = {}, onboarding = {}, ...rest } = {}) {
  return {
    product: { id: p.id, name: p.name, website_url: p.website_url, sitemap_url: null, exclude_paths: [], status: p.status, created_at: p.created_at, owner: p.owner },
    companies: p.companies,
    program: { ...p.program, status: 'draft' },
    onboarding,
    counts: {
      sources: [{ type: 'website', status: 'active', count: 42 }, { type: 'document', status: 'active', count: 2 }],
      chunks: { active: 310 },
      segments: {},
      objections: {},
      personas: {},
      modules: { draft: 3 },
      lessons: { planned: 6 },
      byKind: {},
      ...counts,
    },
    before_course: [],
    last_read_at: '2026-12-15T10:20:00Z',
    ...rest,
  };
}

const lesson = (id, title, status) => ({ id, title, status, sort_order: 1, revisions: [] });

/** The modules of GET /admin/products/:id/course: two of Product knowledge, one of Sales. */
export function courseModules(status = 'draft', written = 0) {
  return [
    ['m1', 'Meet the product', 'product', ['What it does', 'Who it is for']],
    ['m2', 'Plans and prices', 'product', ['The plans', 'Choosing a plan']],
    ['m3', 'Handling objections', 'skills', ['Listen first', 'Answer with proof']],
  ].map(([id, title, kind, lessons], i) => ({
    id,
    title,
    kind,
    status,
    sort_order: i + 1,
    lessons: lessons.map((t, n) => lesson(`${id}-${n}`, t, i < written ? 'draft' : 'planned')),
  }));
}

/**
 * Answers every /api call. `routes` maps 'METHOD /path' to a body, or to a function (body) => answer, where
 * an answer of { status, json } sets the status too. Returns the list of writes the page made.
 */
export async function stubAdmin(page, { products = [product()], modules = courseModules(), documents = [], setups = {}, segments = [], certificates = [], sales = { available: false, isAdmin: true }, role = 'super_admin', routes = {} } = {}) {
  const calls = [];
  // segments and certificates (F-21): GET /admin/products/:id/segments and /certificates answer these by default
  // sales (F-21 step 6): GET /learn/programs/:id/sales, none by default
  const state = { products, modules, documents, setups, segments, certificates, sales };
  await page.addInitScript(() => localStorage.setItem('sc_token', 'stub'));
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace(/^\/api/, '');
    const key = `${req.method()} ${path}`;
    const isJson = (req.headers()['content-type'] || '').includes('json');
    const body = isJson ? req.postDataJSON() : null;
    if (req.method() !== 'GET') calls.push({ key, body });
    const send = (json, status = 200) => route.fulfill({ status, json });

    if (key in routes) {
      const r = typeof routes[key] === 'function' ? await routes[key](body, state) : routes[key];
      return r && 'json' in r && 'status' in r ? send(r.json, r.status) : send(r);
    }
    if (key === 'GET /auth/me') {
      return send({ user: { id: 'u1', name: 'Test Admin', email: 't@e.com', role, organization_id: ORG.id, organization: ORG, must_change_password: false, status: 'active' } });
    }
    if (key === 'GET /admin/products') return send({ products: state.products });
    // G-06: the product page loads its own product only. A test's own product list answers this too.
    const one = req.method() === 'GET' && path.match(/^\/admin\/products\/([^/]+)$/);
    if (one) {
      const own = routes['GET /admin/products'];
      const answer = (typeof own === 'function' ? await own(body, state) : own) || { products: state.products };
      if (answer.status >= 400) return send(answer.json, answer.status);
      const found = (answer.json || answer).products?.find((x) => x.id === one[1]);
      return found ? send({ success: true, product: found }) : send({ success: false, message: 'Product not found.' }, 404);
    }
    if (key === 'GET /admin/companies') return send({ companies: [{ ...ORG, slug: 'aapna', status: 'active', users: 3, products: 1, teams: 1, admins: [] }] });
    const m = path.match(/^\/admin\/products\/([^/]+)\/(setup|course|documents|segments|certificates)$/);
    const p = m && state.products.find((x) => x.id === m[1]);
    if (p && req.method() === 'GET') {
      if (m[2] === 'setup') return send(setup(p, state.setups[p.id]));
      if (m[2] === 'course') return send({ program: { ...p.program, modules: state.modules } });
      if (m[2] === 'segments') return send({ segments: state.segments });
      if (m[2] === 'certificates') return send({ certificates: state.certificates });
      return send({ documents: state.documents });
    }
    if (key === `GET /learn/programs/${PROG}/sales`) return send(state.sales);
    // P9: Practise asks for its drills; none by default
    if (key === `GET /learn/programs/${PROG}/drills`) return send({ success: true, open: true, preview: false, messages: 6, usage: { used: 0, limit: 15 }, topics: [] });
    // F-25: the AI buyers tab in the track strip asks for both on every product page; none by default
    if (/^\/admin\/products\/[^/]+\/personas$/.test(path) && req.method() === 'GET') {
      return send({ success: true, program: { id: PROG, settings: {} }, options: {}, personas: [] });
    }
    if (/^\/admin\/products\/[^/]+\/objections$/.test(path) && req.method() === 'GET') return send({ success: true, objections: [] });
    if (key === `GET /admin/programs/${PROG}/tracks`) {
      const of = (id, name, kinds) => ({
        id,
        name,
        editable: true, // F-19: both tracks
        modules: state.modules.filter((x) => kinds.includes(x.kind)).map((x) => ({ ...x, lessons: x.lessons.length })),
      });
      return send({ tracks: [of('product', 'Product knowledge', ['product', 'segment']), of('sales', 'Sales', ['skills'])] });
    }
    return send({ success: false, message: `Not in the stub: ${key}` }, 404);
  });
  return { calls, state };
}
