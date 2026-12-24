import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';
import {
  BUYERS,
  CERT_NO,
  DEFAULT_SETTINGS,
  FIRST_CALL_SHAPE,
  GENERIC_MODULES,
  NEW_MODULE_LESSONS,
  PERSONAS,
  ROLE_LABEL,
  SKILLS,
  STAGE_LABEL,
  PART_LABEL,
  TRACK_DRAFTS,
  TRACK_PURPOSES,
  learnerAt,
  makeModules,
  newRef,
  newTrack,
  pilotTracks,
  seedState,
} from './data.js';
import { BASICS, TOPIC_STEPS, drillTitle } from './salesData.js';
import { OPEN_ALL, salesView, stagesFor, trackOf } from './selectors.js';

/**
 * One shared state for every prototype screen, so what one role does shows up for the
 * others (approve a module and the learner sees it; go live and invitations go out).
 * Every action also writes an Activity log entry, as the real app will (plan step 2b).
 * The state lives in the browser only (localStorage), never in the real database.
 */
const STORAGE_KEY = 'sc.prototype.v1';
// The role is per browser tab, so one tab can be the Super Admin and another the User,
// both on the same example data (kept in step across tabs below).
const ROLE_KEY = 'sc.prototype.role';
// Bumped when the example data gains fields, so a browser with older data starts fresh
// (4: the three certification stages; 5: learning tracks; both 14 Dec 2026; 6: the
// Activity log's details and the track library; 7: Sales training; both 17 Dec 2026;
// 8: G-07 drills and role play buyers, 21 Dec 2026)
const DATA_VERSION = 8;

function savedRole() {
  try {
    return sessionStorage.getItem(ROLE_KEY) || null;
  } catch {
    return null;
  }
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && saved.version === DATA_VERSION) return { ...saved, role: savedRole() };
  } catch {
    /* no saved state, or storage unavailable */
  }
  return { ...seedState(), role: savedRole() };
}

// ---- helpers --------------------------------------------------------------

function persona(state) {
  return state.role ? PERSONAS[state.role] : null;
}

function companyName(state, id) {
  return state.companies.find((c) => c.id === id)?.name ?? '';
}

function productOf(state, id) {
  return state.products.find((p) => p.id === id);
}

/**
 * One Activity log entry. `meta` is what the log's columns and Details page show:
 *   did     the kind of change (see DID in selectors.js)
 *   item    what it was done to; place: where that is; result: what came of it
 *   before, after   the text or values, when there are any
 *   productId, updateId, moduleTitle   where "Open in Review" leads and what is waiting
 */
function log(state, action, { outcome = 'ok', system = false, company, ...meta } = {}) {
  const me = system ? null : persona(state);
  const entry = {
    id: newRef(),
    at: new Date().toISOString(),
    who: system ? 'System' : me?.name ?? 'Someone',
    role: system ? 'system' : state.role,
    company: company ?? (system ? 'internal' : me?.company),
    action,
    outcome,
    ref: newRef(),
    ...meta,
  };
  return { ...state, activity: [entry, ...state.activity].slice(0, 400) };
}

function aiCall(state, what, cost, productName, { system = false } = {}) {
  const me = system ? null : persona(state);
  const entry = {
    id: newRef(),
    at: new Date().toISOString(),
    what,
    product: productName,
    who: system ? 'System' : me?.name ?? 'Someone',
    cost,
    outcome: 'ok',
  };
  const round = (n) => Math.round(n * 1000) / 1000;
  return {
    ...state,
    aiCalls: [entry, ...state.aiCalls].slice(0, 400),
    ai: { ...state.ai, today: round(state.ai.today + cost), month: round(state.ai.month + cost) },
  };
}

/** A module as the log names it, with where it is and what "Open in Review" needs. */
function moduleMeta(p, mod) {
  return {
    item: `Module ${mod.n}, “${mod.title}”`,
    place: `${p.name} · ${trackOf(p, mod.track)?.name ?? 'Course'} track`,
    productId: p.id,
    moduleTitle: mod.title,
  };
}

/** The lesson a proposed update changes, as the log names it. */
function updateMeta(p, u) {
  const [, n, i] = u.lessonKey.split(':').map(Number);
  const mod = p.modules.find((m) => m.n === n);
  const where = { productId: p.id, updateId: u.id, before: u.before, after: u.after };
  if (!mod) return { ...where, item: u.title, place: p.name };
  return { ...where, item: `Lesson “${mod.lessons[i]}”`, place: `${p.name} · ${trackOf(p, mod.track)?.name} · Module ${n}` };
}

const RULE_WORDS = {
  passMark: ['Quiz pass mark', (v) => `${v}%`],
  readiness: ['Readiness', (v) => `${v}%`],
  minCalls: ['Minimum practice calls', (v) => v || 'none'],
  certBuyers: ['Certification calls to pass', (v) => v],
  inOrder: ['Modules in order', (v) => (v ? 'on' : 'off')],
  certTitle: ['Certificate name', (v) => v],
};

/** What a save of the rules changed, in words: the result line, and before and after. */
function ruleChanges(was, now) {
  const keys = Object.keys(RULE_WORDS).filter((k) => k in now && (was[k] || null) !== (now[k] || null));
  if (!keys.length) return { result: 'Saved, nothing changed' };
  const line = (s) => keys.map((k) => `${RULE_WORDS[k][0]}: ${RULE_WORDS[k][1](s[k])}`).join('. ');
  return {
    result: keys.map((k) => `${RULE_WORDS[k][0]}: ${RULE_WORDS[k][1](was[k])} → ${RULE_WORDS[k][1](now[k])}`).join(', '),
    before: line(was),
    after: line(now),
  };
}

function updateProduct(state, id, fn) {
  return { ...state, products: state.products.map((p) => (p.id === id ? fn(p) : p)) };
}

function updateModule(product, n, fn) {
  return { ...product, modules: product.modules.map((m) => (m.n === n ? fn(m) : m)) };
}

/**
 * Puts a product's modules in a new order (a list of their current numbers) and numbers
 * them 1, 2, 3… again. Everything keyed by a module's number moves with the module: the
 * learner's lessons read and quiz results, and the lesson keys of proposed updates. So
 * progress always follows the module, never its place in the list.
 */
function renumber(state, productId, order) {
  const map = Object.fromEntries(order.map((oldN, idx) => [oldN, idx + 1]));
  let next = updateProduct(state, productId, (p) => ({
    ...p,
    modules: order.map((oldN, idx) => ({ ...p.modules.find((m) => m.n === oldN), n: idx + 1 })),
    updates: p.updates.map((u) => {
      const [pid, n, i] = u.lessonKey.split(':');
      return map[n] ? { ...u, lessonKey: `${pid}:${map[n]}:${i}` } : u;
    }),
  }));
  if (state.learner.productId === productId) {
    const L = next.learner;
    const remap = (obj) => Object.fromEntries(Object.entries(obj ?? {}).map(([k, v]) => [map[k] ?? k, v]));
    const weekQuiz = L.week?.quiz && map[L.week.quiz.n] ? { ...L.week.quiz, n: map[L.week.quiz.n] } : L.week?.quiz;
    next = { ...next, learner: { ...L, read: remap(L.read), quiz: remap(L.quiz), week: { ...L.week, quiz: weekQuiz } } };
  }
  return next;
}

const EMPTY_STATS = { invited: 0, active: 0, lessonsWeek: 0, quizFirstTime: 0, callsPerLearner: 0, stages: { none: 0, learning: 0, sales: 0, practise: 0, cert: 0, certified: 0 } };

function bumpStat(state, companyId, key, by = 1) {
  const current = state.stats[companyId] ?? EMPTY_STATS;
  return { ...state, stats: { ...state.stats, [companyId]: { ...current, [key]: current[key] + by } } };
}

/** A newly invited learner has not started yet. */
function bumpNotStarted(state, companyId) {
  const current = state.stats[companyId] ?? EMPTY_STATS;
  const stages = current.stages ?? EMPTY_STATS.stages;
  return { ...state, stats: { ...state.stats, [companyId]: { ...current, stages: { ...stages, none: stages.none + 1 } } } };
}

const learnerName = () => PERSONAS.learner.name;

/**
 * After a learner action: date each stage the moment its rule is met, log it, and keep
 * the date, so the stage stays finished even if the rules or the course change later.
 */
function settle(state) {
  const st = stagesFor(state);
  const f = state.learner.finished ?? {};
  const add = {};
  if (!f.learning && st.met.learning) add.learning = 'Finished Learning · Product learning: every module quiz passed. Sales learning is open.';
  if ((st.learnOff || f.learning || add.learning) && !f.sales && st.met.sales) add.sales = 'Finished Learning · Sales learning: every Sales basics quiz passed. Practise is open.';
  if ((f.sales || add.sales) && !f.practise && st.met.practise) add.practise = 'Finished Practise: readiness target reached. Certification is open.';
  const keys = Object.keys(add);
  if (!keys.length) return state;
  const at = new Date().toISOString();
  let next = { ...state, learner: { ...state.learner, finished: { ...f, ...Object.fromEntries(keys.map((k) => [k, at])) } } };
  keys.forEach((k) => {
    // G-07: the item names the part of Learning that finished (both parts are the Learning stage)
    next = log(next, add[k], { did: 'finished', item: PART_LABEL[k] ? `Learning · ${PART_LABEL[k]}` : STAGE_LABEL[k], place: 'Training stage', result: k === 'learning' ? 'Sales learning open' : 'Next stage open' });
  });
  return next;
}

/** A learner tried to start a call in a stage that is still locked: refused and logged. */
function refuse(state, what, why) {
  return log(state, `Tried to start ${what}: refused, ${why}`, {
    outcome: 'failed',
    did: 'refused',
    item: what.charAt(0).toUpperCase() + what.slice(1),
    place: 'Training',
    result: why,
  });
}

// A product not yet live moves to "ready" once all four review parts are approved
function maybeReady(product) {
  if (product.step === 'live' || product.step === 'build') return product;
  const allApproved = product.modules.every((m) => m.status === 'approved' || m.status === 'live');
  if (allApproved && product.objectionsApproved && product.buyersApproved) return { ...product, step: 'ready' };
  return { ...product, step: 'review' };
}

/** A library track as one of a product's tracks, its modules numbered after the others. */
function attachTrack(product, t, status) {
  const start = product.modules.length;
  return {
    ...product,
    tracks: [...product.tracks, { id: t.id, name: t.name, purpose: t.purpose, stages: t.stages, required: false, requires: null, editable: true, beta: true }],
    modules: [
      ...product.modules,
      ...t.modules.map((title, idx) => ({
        n: start + idx + 1,
        title,
        track: t.id,
        status,
        lessons: NEW_MODULE_LESSONS,
        questions: 40,
        flagged: [],
        ...(status === 'review' ? { readyAt: new Date().toISOString() } : {}),
      })),
    ],
  };
}

/** The tracks a new product starts with: those ticked on Add a product, then one from the library. */
function startingTracks(state, { tracks = ['product', 'sales'], attach }, productId) {
  const pilot = pilotTracks().filter((t) => tracks.includes(t.id));
  const has = (id) => pilot.some((t) => t.id === id);
  let start = {
    tracks: pilot.map((t) => (t.requires && !has(t.requires) ? { ...t, requires: null } : t)),
    modules: makeModules(GENERIC_MODULES, 'planned', productId)
      .filter((m) => has(m.track))
      .map((m, idx) => ({ ...m, n: idx + 1 })),
  };
  tracks
    .filter((purpose) => !['product', 'sales'].includes(purpose))
    .forEach((purpose) => {
      start = attachTrack(start, { ...newTrack(purpose), id: purpose, name: TRACK_PURPOSES[purpose], modules: TRACK_DRAFTS[purpose] }, 'planned');
    });
  const fromLibrary = attach && state.library.find((t) => t.id === attach);
  return fromLibrary ? attachTrack(start, fromLibrary, 'planned') : start;
}

// Made before dispatching (the reducer must stay pure: React may run it twice)
export function productIdFor(name) {
  return `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'product'}-${newRef().slice(0, 4)}`;
}

// ---- reducer --------------------------------------------------------------

function reducer(state, a) {
  switch (a.type) {
    case 'RESET':
      return seedState();

    // Another tab changed the example data: take it, keep this tab's role
    case 'SYNC':
      return { ...a.state, role: state.role };

    case 'SET_ROLE': {
      const next = { ...state, role: a.role };
      return log(next, `Signed in as ${ROLE_LABEL[a.role]}`, { did: 'signin', item: ROLE_LABEL[a.role], result: 'Signed in' });
    }

    // ---- Admin journey: add, build, review, go live, keep up to date ----
    case 'PRODUCT_ADD': {
      const id = a.id;
      if (state.products.some((p) => p.id === id)) return state;
      const product = {
        id,
        name: a.name,
        website: a.website || '',
        owner: 'internal',
        companies: a.companies?.length ? a.companies : ['internal'],
        step: 'build',
        stage: 'reading',
        settings: { ...DEFAULT_SETTINGS, certTitle: `${a.name} Sales Certification` },
        objectionsApproved: false,
        buyersApproved: false,
        ...startingTracks(state, a, id),
        sources: { pages: a.website ? 36 : 0, lastCheck: 'just now', found: 0, documents: a.documents ?? [] },
        updates: [],
        addedAt: new Date().toISOString(),
      };
      const next = { ...state, products: [...state.products, product] };
      const what = [a.website && 'website', a.documents?.length && `${a.documents.length} document(s)`].filter(Boolean).join(' and ');
      return log(next, `Added product ${a.name} (${what}) and started the build`, {
        did: 'added',
        item: a.name,
        place: `Product · ${product.tracks.map((t) => t.name).join(', ')}`,
        result: 'Build started',
        productId: id,
      });
    }

    case 'PLAN_READY': {
      const p = productOf(state, a.productId);
      if (!p || p.stage !== 'reading') return state;
      let next = updateProduct(state, p.id, (x) => ({ ...x, stage: 'plan_ready', planReadyAt: new Date().toISOString() }));
      next = aiCall(next, `Read ${p.sources.pages} web pages and ${p.sources.documents.length} document(s)`, 0.12, p.name, { system: true });
      next = aiCall(next, 'Drafted customers and objections', 0.08, p.name, { system: true });
      next = aiCall(next, 'Drafted the course plan', 0.05, p.name, { system: true });
      next = log(next, `Course plan ready for ${p.name}: waiting for approval. Email sent to the Super Admin.`, {
        system: true,
        did: 'proposed',
        item: 'Course plan',
        place: p.name,
        result: 'Waiting for your review',
        productId: p.id,
        step: 'plan',
      });
      return next;
    }

    case 'PLAN_APPROVE': {
      const p = productOf(state, a.productId);
      let next = updateProduct(state, p.id, (x) => ({ ...x, stage: 'writing' }));
      next = log(next, `Approved the course plan of ${p.name} (${p.modules.length} modules). The build carries on by itself.`, {
        did: 'approved',
        item: 'Course plan',
        place: `${p.name} · ${p.modules.length} modules`,
        result: 'The build carries on by itself',
        productId: p.id,
      });
      return next;
    }

    case 'BUILD_TICK': {
      const p = productOf(state, a.productId);
      if (!p || p.stage !== 'writing') return state;
      const writing = p.modules.find((m) => m.status === 'writing');
      if (writing) {
        const flagged =
          writing.n % 3 === 0
            ? [{ id: newRef(), text: `Which statement about module ${writing.n} is correct?`, problem: 'Two of the answer choices could both be right.' }]
            : [];
        let next = updateProduct(state, p.id, (x) => updateModule(x, writing.n, (m) => ({ ...m, status: 'review', flagged, readyAt: new Date().toISOString() })));
        next = aiCall(next, `Wrote 4 lessons for module ${writing.n}`, 0.09, p.name, { system: true });
        next = aiCall(next, `Wrote and checked 40 quiz questions for module ${writing.n}`, 0.06, p.name, { system: true });
        return next;
      }
      const planned = p.modules.find((m) => m.status === 'planned');
      if (planned) return updateProduct(state, p.id, (x) => updateModule(x, planned.n, (m) => ({ ...m, status: 'writing' })));
      let next = updateProduct(state, p.id, (x) => ({ ...x, stage: 'done', step: 'review' }));
      next = aiCall(next, 'Built 5 AI buyers from the objections', 0.07, p.name, { system: true });
      next = log(next, `${p.name} is ready for review: ${p.modules.length} modules, lessons and quizzes written and checked. Email sent to the Super Admin.`, {
        system: true,
        did: 'proposed',
        item: `${p.modules.length} modules`,
        place: p.name,
        result: 'Waiting for your review',
        productId: p.id,
        step: 'review',
      });
      return next;
    }

    case 'QUESTION_FIX': {
      const p = productOf(state, a.productId);
      let next = updateProduct(state, p.id, (x) =>
        updateModule(x, a.n, (m) => ({ ...m, flagged: m.flagged.filter((f) => f.id !== a.id) })),
      );
      next = log(next, `Fixed a flagged quiz question in module ${a.n} of ${p.name}: "${a.text}"`, {
        did: 'changed',
        item: `Quiz question “${a.text}”`,
        place: `${p.name} · Module ${a.n}`,
        result: 'Flag cleared',
        productId: p.id,
      });
      return next;
    }

    case 'QUESTION_REMOVE': {
      const p = productOf(state, a.productId);
      let next = updateProduct(state, p.id, (x) =>
        updateModule(x, a.n, (m) => ({ ...m, questions: m.questions - 1, flagged: m.flagged.filter((f) => f.id !== a.id) })),
      );
      next = log(next, `Removed a flagged quiz question from module ${a.n} of ${p.name}`, {
        did: 'removed',
        item: 'Quiz question',
        place: `${p.name} · Module ${a.n}`,
        result: 'Left out of the quiz',
        productId: p.id,
      });
      return next;
    }

    case 'MODULE_APPROVE': {
      const p = productOf(state, a.productId);
      const mod = p.modules.find((m) => m.n === a.n);
      const goesLive = p.step === 'live';
      const passed = mod.questions - mod.flagged.length;
      let next = updateProduct(state, p.id, (x) =>
        maybeReady(updateModule(x, a.n, (m) => ({ ...m, status: goesLive ? 'live' : 'approved' }))),
      );
      next = log(
        next,
        `Approved module ${a.n} of ${p.name}: ${mod.lessons.length} lessons and ${passed} quiz questions${
          mod.flagged.length ? ` (${mod.flagged.length} flagged left out)` : ''
        }${goesLive ? '. It is live to learners now.' : ''}`,
        { did: 'approved', ...moduleMeta(p, mod), result: goesLive ? 'Now live for learners' : 'Goes live with the product' },
      );
      return next;
    }

    case 'OBJECTIONS_APPROVE': {
      const p = productOf(state, a.productId);
      let next = updateProduct(state, p.id, (x) => maybeReady({ ...x, objectionsApproved: true }));
      return log(next, `Approved the customers and objections of ${p.name}`, {
        did: 'approved',
        item: 'Customers and objections',
        place: p.name,
        result: 'Used in practice calls',
        productId: p.id,
      });
    }

    case 'BUYERS_APPROVE': {
      const p = productOf(state, a.productId);
      let next = updateProduct(state, p.id, (x) => maybeReady({ ...x, buyersApproved: true }));
      return log(next, `Approved the 5 AI buyers of ${p.name}`, {
        did: 'approved',
        item: '5 AI buyers',
        place: p.name,
        result: 'Ready for practice calls',
        productId: p.id,
      });
    }

    case 'SETTINGS_SAVE': {
      const p = productOf(state, a.productId);
      const s = a.settings;
      let next = updateProduct(state, p.id, (x) => ({ ...x, settings: { ...x.settings, ...s } }));
      next = log(
        next,
        `Saved the certification rules of ${p.name}: quiz pass mark ${s.passMark}%, readiness ${s.readiness}%, minimum practice calls ${
          s.minCalls ? s.minCalls : 'none'
        }, ${s.certBuyers} certification call${s.certBuyers === 1 ? '' : 's'} to pass, modules in order ${s.inOrder ? 'on' : 'off'}`,
        { did: 'changed', item: 'Certification rules', place: p.name, ...ruleChanges(p.settings, s), productId: p.id },
      );
      return p.id === state.learner.productId ? settle(next) : next;
    }

    case 'GO_LIVE': {
      const p = productOf(state, a.productId);
      const invited = a.inviteTeam ? state.people.filter((x) => x.team === a.inviteTeam) : [];
      let next = updateProduct(state, p.id, (x) => ({
        ...x,
        step: 'live',
        liveSince: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
        companies: Array.from(new Set(['internal', ...(a.companies ?? [])])),
        settings: { ...x.settings, ...a.settings },
        modules: x.modules.map((m) => (m.status === 'approved' ? { ...m, status: 'live' } : m)),
      }));
      next = log(next, `${p.name} went live${invited.length ? `: invitations sent to ${invited.length} people` : ''}`, {
        did: 'approved',
        item: p.name,
        place: 'Product',
        result: 'Now live for learners',
        productId: p.id,
      });
      if (invited.length) {
        next = log(next, `Emailed ${invited.length} invitations to the ${p.name} sales training`, {
          system: true,
          did: 'invited',
          item: `${invited.length} ${invited.length === 1 ? 'person' : 'people'}`,
          place: `${p.name} sales training`,
          result: 'Invitation emails sent',
        });
      }
      return next;
    }

    case 'WEBSITE_CHECK': {
      const p = productOf(state, a.productId);
      let next = aiCall(state, `Compared ${p.sources.pages} web pages with the last check`, 0.05, p.name);
      const hasU4 = p.updates.some((u) => u.id === 'u4');
      if (p.id === 'merawork' && !hasU4) {
        next = updateProduct(next, p.id, (x) => ({
          ...x,
          sources: { ...x.sources, lastCheck: 'just now', found: 1 },
          updates: [
            {
              id: 'u4',
              source: 'Website changed',
              title: 'Integrations page',
              affects: 'Module 6, lesson 1',
              lessonKey: 'merawork:6:0',
              before: 'MeraWork connects with the tools the team already uses.',
              after: 'MeraWork connects with the tools the team already uses, and the website now lists two new connections.',
              status: 'pending',
              at: new Date().toISOString(),
            },
            ...x.updates,
          ],
        }));
        next = aiCall(next, 'Sorted 1 website change and drafted the lesson update', 0.02, p.name);
        return log(next, `Checked the website of ${p.name} now: 1 change found, 1 proposed update`, {
          did: 'proposed',
          ...updateMeta(productOf(next, p.id), productOf(next, p.id).updates[0]),
          item: 'Integrations page changed',
          result: 'Waiting for your review',
        });
      }
      next = updateProduct(next, p.id, (x) => ({ ...x, sources: { ...x.sources, lastCheck: 'just now', found: 0 } }));
      return log(next, `Checked the website of ${p.name} now: no changes found`, { did: 'checked', item: 'Website', place: p.name, result: 'No changes found', productId: p.id });
    }

    case 'DOC_ADD': {
      const p = productOf(state, a.productId);
      let next = updateProduct(state, p.id, (x) => ({
        ...x,
        sources: { ...x.sources, documents: [...x.sources.documents, a.name] },
      }));
      next = aiCall(next, `Read the document "${a.name}"`, 0.03, p.name);
      return log(next, `Added the document "${a.name}" to ${p.name}. Changes it brings come back as proposed updates.`, {
        did: 'added',
        item: `Document “${a.name}”`,
        place: p.name,
        result: 'Read by the AI',
        productId: p.id,
      });
    }

    case 'UPDATE_PROPOSE': {
      const p = productOf(state, a.productId);
      const update = {
        id: newRef(),
        source: 'Your edit',
        title: a.title,
        affects: a.affects,
        lessonKey: a.lessonKey,
        before: a.before,
        after: a.after,
        status: 'pending',
        at: new Date().toISOString(),
      };
      const next = updateProduct(state, p.id, (x) => ({ ...x, updates: [update, ...x.updates] }));
      return log(next, `Proposed a change to ${a.affects.toLowerCase()} of ${p.name}`, {
        did: 'changed',
        ...updateMeta(p, update),
        result: 'Text edited, waiting for review',
      });
    }

    // "Undo this change" on a log entry. A change still waiting is withdrawn: learners never
    // saw it. One that is live comes back as a new proposed update with the old text.
    case 'UPDATE_UNDO': {
      const p = productOf(state, a.productId);
      const u = p?.updates.find((x) => x.id === a.id);
      if (!u || p.updates.some((x) => x.undoes === u.id && x.status === 'pending')) return state;
      const at = new Date().toISOString();
      const meta = updateMeta(p, u);
      if (u.status === 'pending') {
        const next = updateProduct(state, p.id, (x) => ({
          ...x,
          updates: x.updates.map((y) => (y.id === u.id ? { ...y, status: 'withdrawn', decidedAt: at } : y)),
        }));
        return log(next, `Withdrew the proposed change to ${meta.item} of ${p.name}. Learners keep the current text.`, {
          did: 'removed',
          ...meta,
          result: 'Withdrawn, learners keep the live text',
        });
      }
      if (u.status !== 'approved' || u.undone) return state;
      const update = {
        id: newRef(),
        source: 'Undo',
        title: `${u.title} · earlier text`,
        affects: u.affects,
        lessonKey: u.lessonKey,
        before: u.after,
        after: u.before,
        undoes: u.id,
        status: 'pending',
        at,
      };
      const next = updateProduct(state, p.id, (x) => ({ ...x, updates: [update, ...x.updates] }));
      return log(next, `Asked to undo the change to ${meta.item} of ${p.name}: the old text is a proposed update`, {
        did: 'proposed',
        ...updateMeta(p, update),
        result: 'Old text proposed, waiting for review',
      });
    }

    case 'AI_REWRITE': {
      const p = productOf(state, a.productId);
      return aiCall(state, `Rewrote lesson text: "${a.preset}"`, 0.006, p.name);
    }

    case 'UPDATE_EDIT': {
      const p = productOf(state, a.productId);
      let next = updateProduct(state, p.id, (x) => ({
        ...x,
        updates: x.updates.map((u) => (u.id === a.id ? { ...u, after: a.after } : u)),
      }));
      const was = p.updates.find((u) => u.id === a.id);
      return log(next, `Edited a proposed update of ${p.name}`, {
        did: 'changed',
        ...updateMeta(p, { ...was, after: a.after }),
        result: 'Text edited, waiting for review',
      });
    }

    case 'UPDATE_SET': {
      const p = productOf(state, a.productId);
      const ids = a.ids;
      const decided = p.updates.filter((u) => ids.includes(u.id));
      const ok = a.status === 'approved';
      const at = new Date().toISOString();
      const undone = ok ? decided.map((u) => u.undoes).filter(Boolean) : [];
      let next = updateProduct(state, p.id, (x) => ({
        ...x,
        updates: x.updates.map((u) => {
          if (ids.includes(u.id)) return { ...u, status: a.status, decidedAt: at };
          return undone.includes(u.id) ? { ...u, undone: true } : u;
        }),
      }));
      // One entry per update, so each has its own details and can be undone on its own
      decided.forEach((u) => {
        next = log(
          next,
          `${ok ? 'Approved' : 'Rejected'} the update "${u.title}" of ${p.name}${
            ok ? '. Learners see the new text now; quiz questions on it are checked again.' : '. Learners keep the current text.'
          }`,
          { did: ok ? 'approved' : 'rejected', ...updateMeta(p, u), result: ok ? 'Now live for learners' : 'Learners keep the live text' },
        );
      });
      return next;
    }

    // ---- Learning tracks: add a module to a track, or move one within its track ----
    case 'MODULE_ADD': {
      const p = productOf(state, a.productId);
      const track = p && trackOf(p, a.track);
      if (!track?.editable || p.step === 'build' || !a.title?.trim()) return state;
      const hand = a.how === 'hand' && a.lessons?.length;
      const copied = a.how === 'template';
      const tempN = p.modules.length + 1;
      const mod = {
        n: tempN,
        title: a.title.trim(),
        track: track.id,
        status: 'review',
        lessons: hand ? a.lessons : NEW_MODULE_LESSONS,
        questions: 40,
        flagged: [],
        readyAt: new Date().toISOString(),
        written: hand ? 'hand' : copied ? 'template' : 'ai',
      };
      // At the end of its track, which may be followed by other tracks
      const lastOfTrack = p.modules.reduce((at, m, idx) => (m.track === track.id ? idx : at), p.modules.length - 1);
      const order = p.modules.map((m) => m.n);
      order.splice(lastOfTrack + 1, 0, tempN);
      let next = updateProduct(state, p.id, (x) => ({ ...x, modules: [...x.modules, mod] }));
      next = renumber(next, p.id, order);
      next = updateProduct(next, p.id, maybeReady);
      const at = lastOfTrack + 2;
      if (hand) {
        next = aiCall(next, `Tidied ${mod.lessons.length} lessons written by hand for "${mod.title}"`, 0.01, p.name);
        next = aiCall(next, `Wrote and checked 40 quiz questions for "${mod.title}"`, 0.06, p.name);
      } else {
        next = aiCall(next, `${copied ? 'Fitted 4 template lessons to the product' : 'Drafted 4 lessons from the sources'} for "${mod.title}"`, 0.09, p.name);
        next = aiCall(next, `Wrote and checked 40 quiz questions for "${mod.title}"`, 0.06, p.name);
      }
      return log(
        next,
        `Added the module "${mod.title}" to the ${track.name} track of ${p.name} (module ${at}): ${
          hand ? `${mod.lessons.length} lessons written by hand, quiz by the AI` : copied ? 'copied from a template' : 'drafted by the AI from the sources'
        }. It waits for review; learners see it once it is approved.`,
        { did: 'added', ...moduleMeta(p, { ...mod, n: at }), result: 'Waiting for your review' },
      );
    }

    // With the arrows (`dir`: one place up or down) or by dragging (`to`: the module it is dropped on)
    case 'MODULE_MOVE': {
      const p = productOf(state, a.productId);
      const idx = p.modules.findIndex((m) => m.n === a.n);
      const j = a.to ? p.modules.findIndex((m) => m.n === a.to) : idx + a.dir;
      const mod = p.modules[idx];
      const other = p.modules[j];
      const track = mod && trackOf(p, mod.track);
      if (!track?.editable || !other || j === idx || other.track !== mod.track) return state;
      const order = p.modules.map((m) => m.n);
      order.splice(j, 0, order.splice(idx, 1)[0]);
      const next = renumber(state, p.id, order);
      const list = (x) =>
        productOf(x, p.id)
          .modules.filter((m) => m.track === track.id)
          .map((m) => `${m.n}. ${m.title}`)
          .join(' · ');
      return log(next, `Moved the module "${mod.title}" ${j < idx ? 'up' : 'down'} in the ${track.name} track of ${p.name}: it is module ${j + 1} now`, {
        did: 'changed',
        item: `Module “${mod.title}”`,
        place: `${p.name} · ${track.name} track`,
        result: `Moved: module ${idx + 1} → ${j + 1}`,
        before: list(state),
        after: list(next),
        productId: p.id,
      });
    }

    // ---- The track library (Beta, 17 Dec 2026): the Tracks page ----
    case 'TRACK_CREATE': {
      if (state.library.some((t) => t.id === a.id)) return state;
      const from = state.library.find((t) => t.id === a.from);
      const track = {
        ...newTrack(a.purpose),
        id: a.id,
        modules: a.how === 'template' ? [...(from?.modules ?? [])] : a.how === 'ai' ? TRACK_DRAFTS[a.purpose] : [],
      };
      const start = { ai: 'drafted by the AI', template: `copied from ${from?.name}`, hand: 'to be written by hand' }[a.how];
      let next = { ...state, library: [...state.library, track] };
      if (a.how === 'ai') next = aiCall(next, `Drafted ${track.modules.length} modules for the track "${track.name}"`, 0.09, track.name);
      return log(next, `Created the track "${track.name}", ${start}`, {
        did: 'added',
        item: `Track “${track.name}”`,
        place: `Tracks · ${TRACK_PURPOSES[a.purpose]}`,
        result: 'Saved as a draft',
        trackId: track.id,
      });
    }

    case 'TRACK_SAVE': {
      const was = state.library.find((t) => t.id === a.id);
      if (!was) return state;
      const now = { ...was, ...a.changes };
      const lines = (t) => [
        `Name: ${t.name}`,
        // A track's own stages keep the word Learning: not every track teaches the product
        `Stages: ${['learning', 'practise', 'cert'].filter((k) => t.stages[k]).map((k) => (k === 'learning' ? 'Learning' : STAGE_LABEL[k])).join(', ')}`,
        `The AI plays: ${t.plays || 'not set'}`,
        `Skills: ${t.skills.join(', ') || 'none'}`,
        `Certificate: ${t.certTitle || 'not set'}`,
        `Requires: ${t.requires || 'nothing'}`,
        `Modules: ${t.modules.join(', ') || 'none'}`,
      ];
      // Only the lines that changed
      const [a1, b1] = [lines(was), lines(now)];
      const changed = a1.map((_, i) => i).filter((i) => a1[i] !== b1[i]);
      if (!changed.length) return state;
      return log({ ...state, library: state.library.map((t) => (t.id === a.id ? now : t)) }, `Saved the settings of the track "${now.name}"`, {
        did: 'changed',
        item: `Track “${now.name}”`,
        place: 'Tracks · Settings',
        result: 'Settings saved',
        before: changed.map((i) => a1[i]).join('. '),
        after: changed.map((i) => b1[i]).join('. '),
        trackId: a.id,
      });
    }

    case 'TRACK_STATUS': {
      const t = state.library.find((x) => x.id === a.id);
      if (!t || t.status === a.status) return state;
      const live = a.status === 'live';
      const next = { ...state, library: state.library.map((x) => (x.id === a.id ? { ...x, status: a.status } : x)) };
      return log(next, `${live ? 'Approved' : 'Sent for review'} the track "${t.name}"`, {
        did: live ? 'approved' : 'proposed',
        item: `Track “${t.name}”`,
        place: 'Tracks',
        result: live ? 'Live in the library' : 'Waiting for your review',
        trackId: t.id,
      });
    }

    case 'TRACK_ATTACH': {
      const p = productOf(state, a.productId);
      const t = state.library.find((x) => x.id === a.trackId);
      if (!p || !t || p.step === 'build' || trackOf(p, t.id)) return state;
      const next = updateProduct(state, p.id, (x) => maybeReady(attachTrack(x, t, 'review')));
      const n = `${t.modules.length} module${t.modules.length === 1 ? '' : 's'}`;
      return log(next, `Added the track "${t.name}" to ${p.name}: ${n} to review`, {
        did: 'added',
        item: `Track “${t.name}”`,
        place: p.name,
        result: `${n} to review`,
        productId: p.id,
        trackId: t.id,
      });
    }

    case 'CHANGES_ASKED': {
      const p = productOf(state, a.productId);
      return log(state, `Asked for changes to module ${a.n} of ${p.name}: "${a.note}"`, {
        did: 'changed',
        ...moduleMeta(p, p.modules.find((m) => m.n === a.n)),
        result: `Changes asked for: ${a.note}`,
      });
    }

    case 'ACCESS_DENIED':
      return log(state, `Tried to open ${a.what}: refused, not allowed for ${ROLE_LABEL[state.role]}`, {
        outcome: 'failed',
        did: 'refused',
        item: a.what.charAt(0).toUpperCase() + a.what.slice(1),
        place: 'Page',
        result: `Not allowed for ${ROLE_LABEL[state.role]}`,
      });

    // ---- People, teams, companies ----
    case 'INVITE_RESEND': {
      const person = state.people.find((x) => x.id === a.id);
      let next = log(state, `Sent the invitation to ${person.name} again`, {
        company: person.company,
        did: 'invited',
        item: `${person.name}, ${ROLE_LABEL[person.role]}`,
        place: companyName(state, person.company),
        result: 'Invitation sent again',
      });
      return log(next, `Emailed the invitation to ${person.name}`, {
        system: true,
        company: person.company,
        did: 'sent',
        item: `Invitation to ${person.name}`,
        place: companyName(state, person.company),
        result: 'Email sent',
      });
    }

    case 'PERSON_INVITE': {
      const person = {
        id: newRef(),
        name: a.name,
        email: a.email,
        company: a.company,
        role: a.role,
        team: a.team || null,
        status: 'Invited',
        lastActive: 'Never',
      };
      let next = { ...state, people: [...state.people, person] };
      if (a.role === 'learner') next = bumpNotStarted(bumpStat(next, a.company, 'invited'), a.company);
      return log(next, `Invited ${a.name} as ${ROLE_LABEL[a.role]} (${companyName(state, a.company)})`, {
        company: a.company,
        did: 'invited',
        item: `${a.name}, ${ROLE_LABEL[a.role]}`,
        place: companyName(state, a.company),
        result: 'Invitation email sent',
      });
    }

    case 'TEAM_CREATE': {
      const team = { id: newRef(), name: a.name, company: a.company, product: a.product };
      let next = {
        ...state,
        teams: [...state.teams, team],
        people: state.people.map((x) => (a.members?.includes(x.id) ? { ...x, team: team.id } : x)),
      };
      return log(next, `Created the team "${a.name}" with ${a.members?.length ?? 0} people (${companyName(state, a.company)})`, {
        company: a.company,
        did: 'added',
        item: `Team “${a.name}”`,
        place: companyName(state, a.company),
        result: `${a.members?.length ?? 0} people in the team`,
      });
    }

    case 'COMPANY_ADD': {
      const company = { id: a.id ?? newRef(), name: a.name, owner: false, active: true, createdAt: new Date().toISOString() };
      let next = {
        ...state,
        companies: [...state.companies, company],
        stats: { ...state.stats, [company.id]: EMPTY_STATS },
      };
      return log(next, `Added the company ${a.name}`, { did: 'added', item: a.name, place: 'Company', result: 'Ready for its people' });
    }

    case 'COMPANY_ACTIVE': {
      const name = companyName(state, a.id);
      const next = { ...state, companies: state.companies.map((c) => (c.id === a.id ? { ...c, active: a.active } : c)) };
      return log(next, a.active ? `Turned on the company ${name}: its people can sign in again` : `Turned off the company ${name}: nobody there can sign in`, {
        did: 'changed',
        item: name,
        place: 'Company',
        result: a.active ? 'Turned on' : 'Turned off, nobody there can sign in',
      });
    }

    case 'PERSON_STATUS': {
      const person = state.people.find((x) => x.id === a.id);
      const next = { ...state, people: state.people.map((x) => (x.id === a.id ? { ...x, status: a.status } : x)) };
      return log(next, `${a.status === 'Disabled' ? 'Turned off' : 'Turned on'} the sign-in of ${person.name}`, {
        company: person.company,
        did: a.status === 'Disabled' ? 'removed' : 'changed',
        person: a.status === 'Disabled',
        item: `${person.name}, ${ROLE_LABEL[person.role]}`,
        place: companyName(state, person.company),
        result: a.status === 'Disabled' ? 'Cannot sign in, progress kept' : 'Can sign in again',
      });
    }

    case 'PASSWORD_RESET': {
      const person = state.people.find((x) => x.id === a.id);
      return log(state, `Reset the password of ${person.name}: a one-time password was shown to the admin`, {
        company: person.company,
        did: 'changed',
        item: `Password of ${person.name}`,
        place: companyName(state, person.company),
        result: 'One-time password given',
      });
    }

    case 'REVIEW_INVITE': {
      const p = productOf(state, a.productId);
      let next = log(state, `Asked ${a.email} to review ${p.name}: link to the review checklist only`, {
        did: 'invited',
        item: a.email,
        place: `${p.name} · Review`,
        result: 'Can open the checklist only',
        productId: p.id,
      });
      return log(next, `Emailed the review invitation for ${p.name} to ${a.email}`, {
        system: true,
        did: 'sent',
        item: `Review invitation to ${a.email}`,
        place: p.name,
        result: 'Email sent',
      });
    }

    case 'PRODUCT_ASSIGN': {
      const p = productOf(state, a.productId);
      let next = updateProduct(state, p.id, (x) => ({ ...x, companies: Array.from(new Set([...x.companies, a.companyId])) }));
      return log(next, `Gave ${companyName(state, a.companyId)} access to ${p.name}`, {
        did: 'changed',
        item: p.name,
        place: companyName(state, a.companyId),
        result: 'The company can use it now',
        productId: p.id,
      });
    }

    // ---- Learner journey ----
    case 'LESSON_READ': {
      const read = state.learner.read[a.n] ?? [];
      if (read.includes(a.i)) return state;
      let next = {
        ...state,
        learner: {
          ...state.learner,
          read: { ...state.learner.read, [a.n]: [...read, a.i] },
          week: { ...state.learner.week, lessons: state.learner.week.lessons + 1 },
        },
      };
      next = bumpStat(next, 'mera', 'lessonsWeek');
      return settle(log(next, `Finished lesson "${a.title}" (module ${a.n})`, { did: 'finished', item: `Lesson “${a.title}”`, place: `Module ${a.n}`, result: 'Read' }));
    }

    case 'QUIZ_SUBMIT': {
      const prev = state.learner.quiz[a.n];
      const entry = {
        best: Math.max(prev?.best ?? 0, a.score),
        tries: (prev?.tries ?? 0) + 1,
        passed: !!prev?.passed || a.passed,
        last: a.score,
      };
      let next = {
        ...state,
        learner: {
          ...state.learner,
          quiz: { ...state.learner.quiz, [a.n]: entry },
          week: { ...state.learner.week, quiz: { n: a.n, score: a.score, first: entry.tries === 1 && a.passed } },
          // A failed quiz asks the learner to read the module again (a retake of a passed quiz changes nothing)
          read: entry.passed ? state.learner.read : { ...state.learner.read, [a.n]: [] },
        },
      };
      return settle(
        log(next, `Took the module ${a.n} quiz: ${a.score}%, ${a.passed ? 'passed' : 'not passed'} (pass mark ${a.passMark}%)`, {
          did: 'finished',
          item: `Module ${a.n} quiz`,
          place: `Pass mark ${a.passMark}%`,
          result: `${a.score}%, ${a.passed ? 'passed' : 'not passed'}`,
        }),
      );
    }

    case 'ASK_LESSON': {
      let next = aiCall(state, 'Answered a question about a lesson', 0.004, 'MeraWork');
      return log(next, `Asked about the lesson "${a.title}"`, { did: 'asked', item: `Lesson “${a.title}”`, place: 'Ask about this lesson', result: 'Answered by the AI' });
    }

    // ---- Sales training: the steps of a topic, then its quiz ----
    case 'SALES_STEP': {
      const st = stagesFor(state);
      const topic = salesView(state).topics.find((t) => t.id === a.topic);
      const at = TOPIC_STEPS.findIndex((s) => s.key === a.step);
      if (!topic || at === -1 || a.step === 'quiz') return state;
      if (!OPEN_ALL && (!st.sales.open || topic.status === 'locked' || at > topic.now)) return refuse(state, `the topic “${topic.title}”`, 'the step before it is not finished');
      const done = topic.stepsDone.includes(a.step);
      let next = state;
      if (!done) {
        const { sales } = state.learner;
        next = { ...state, learner: { ...state.learner, sales: { ...sales, steps: { ...sales.steps, [topic.id]: [...topic.stepsDone, a.step] } } } };
      }
      const place = `Sales learning · ${topic.title}`;
      // Retired by G-07: Try it is no longer a step (its practice is the drill in Practise, DRILL_DONE).
      // // Try it gives feedback each time; the other steps are logged once
      // if (a.step === 'try') {
      //   next = aiCall(next, 'Gave feedback on a sales training reply', 0.006, 'MeraWork');
      //   return log(next, `Tried a reply in the topic "${topic.title}": ${a.used} of ${a.of} steps used`, { did: 'finished', item: 'Try it', place, result: `${a.used} of ${a.of} steps used` });
      // }
      // Each step is logged once
      if (done) return state;
      const { name } = TOPIC_STEPS[at];
      return log(next, `Finished "${name}" in the topic "${topic.title}"`, { did: 'finished', item: name, place, result: 'Done' });
    }

    case 'SALES_QUIZ_SUBMIT': {
      const st = stagesFor(state);
      const topic = salesView(state).topics.find((t) => t.id === a.topic);
      if (!topic) return state;
      if (!OPEN_ALL && (!st.sales.open || topic.status === 'locked' || topic.nextStep !== 'quiz')) return refuse(state, `the quiz of “${topic.title}”`, 'the steps before it are not finished');
      const { passMark } = BASICS;
      const passed = a.score >= passMark;
      const prev = topic.quizResult;
      const entry = { best: Math.max(prev?.best ?? 0, a.score), tries: (prev?.tries ?? 0) + 1, passed: !!prev?.passed || passed, last: a.score };
      const { sales } = state.learner;
      const next = {
        ...state,
        learner: {
          ...state.learner,
          sales: {
            quiz: { ...sales.quiz, [topic.id]: entry },
            last: { id: topic.id, score: a.score },
            // As with a module: a failed quiz asks the learner to go through the topic again
            steps: entry.passed ? sales.steps : { ...sales.steps, [topic.id]: [] },
          },
        },
      };
      return settle(
        log(next, `Took the quiz of the topic "${topic.title}": ${a.score}%, ${passed ? 'passed' : 'not passed'} (pass mark ${passMark}%)`, {
          did: 'finished',
          item: `Quiz: ${topic.title}`,
          place: `Sales learning · pass mark ${passMark}%`,
          result: `${a.score}%, ${passed ? 'passed' : 'not passed'}`,
        }),
      );
    }

    case 'CALL_DONE': {
      const buyer = BUYERS.find((b) => b.id === a.buyer);
      if (!stagesFor(state).practise.open) return refuse(state, `a practice call with ${buyer.name}`, 'Practise opens when Learning is finished');
      // The first call sets the six skills; later calls move them a quarter of the way to the new score
      const first = !state.learner.skills;
      const skills = { ...state.learner.skills };
      SKILLS.forEach((s) => {
        skills[s] = first
          ? Math.max(0, Math.min(100, a.score + FIRST_CALL_SHAPE[s]))
          : Math.round(skills[s] + (a.score - skills[s]) * 0.25);
      });
      let next = {
        ...state,
        learner: {
          ...state.learner,
          skills,
          calls: [...state.learner.calls, { id: newRef(), buyer: a.buyer, score: a.score, at: new Date().toISOString() }],
        },
      };
      next = aiCall(next, 'Played the buyer in a practice call', 0.018, 'MeraWork');
      next = aiCall(next, 'Scored a practice call', 0.03, 'MeraWork');
      return settle(log(next, `Finished a practice call with ${buyer.name}: score ${a.score}`, { did: 'finished', item: `Practice call with ${buyer.name}`, place: 'Practise', result: `Score ${a.score}` }));
    }

    // G-07: a drill of Practise the basics. A warm-up: it keeps the steps used, and never
    // changes readiness, the six skills or the stages
    case 'DRILL_DONE': {
      const topic = BASICS.topics.find((t) => t.id === a.topic);
      if (!topic) return state;
      const name = drillTitle(topic);
      if (!stagesFor(state).practise.open) return refuse(state, `the drill “${name}”`, 'Practise opens when Learning is finished');
      const drills = state.learner.drills ?? {};
      const prev = drills[topic.id];
      const entry = { best: Math.max(prev?.best ?? 0, a.used), last: a.used, of: a.of, tries: (prev?.tries ?? 0) + 1, at: new Date().toISOString() };
      let next = { ...state, learner: { ...state.learner, drills: { ...drills, [topic.id]: entry } } };
      next = aiCall(next, 'Played the buyer in a drill', 0.004, 'MeraWork');
      next = aiCall(next, 'Gave feedback on a drill', 0.006, 'MeraWork');
      return log(next, `Did the drill "${name}": ${a.used} of ${a.of} steps used`, {
        did: 'finished',
        item: `Drill: ${name}`,
        place: 'Practise · Practise the basics',
        result: `${a.used} of ${a.of} steps used`,
      });
    }

    // G-07: the learner rates a buyer reply in the role play chat (the app keeps it to improve the buyers)
    case 'BUYER_REPLY_RATED': {
      const buyer = BUYERS.find((b) => b.id === a.buyer);
      const result = a.good ? 'Realistic reply' : 'Unrealistic or wrong';
      return log(state, `Rated a reply of ${buyer.name} in a practice call: ${result}`, { did: 'rated', item: `Reply of ${buyer.name}`, place: 'Practise · Practise by role', result });
    }

    case 'CERT_CALL_DONE': {
      const buyer = BUYERS.find((b) => b.id === a.buyer);
      const st = stagesFor(state);
      if (!st.cert.open) return refuse(state, `a certification call with ${buyer.name}`, 'Certification opens when Practise is finished');
      if (st.cert.done) return state;
      const passed = a.score >= a.passScore;
      const certCalls = [...(state.learner.certCalls ?? []), { id: newRef(), buyer: a.buyer, score: a.score, passed, at: new Date().toISOString() }];
      let next = { ...state, learner: { ...state.learner, certCalls } };
      next = aiCall(next, 'Played the certification buyer', 0.02, 'MeraWork');
      next = aiCall(next, 'Scored a certification call', 0.03, 'MeraWork');
      next = log(next, `Took the certification call with ${buyer.name}: ${a.score}%, ${passed ? 'passed' : 'not passed'} (${a.passScore}% to pass)`, {
        did: 'finished',
        item: `Certification call with ${buyer.name}`,
        place: 'Certification',
        result: `${a.score}%, ${passed ? 'passed' : 'not passed'}`,
      });
      if (!stagesFor(next).met.cert) return next;
      // Passed the last call needed: the certificate is issued straight away
      const at = new Date().toISOString();
      next = {
        ...next,
        learner: { ...next.learner, certificate: { no: CERT_NO, at, score: a.score }, finished: { ...next.learner.finished, cert: at } },
      };
      next = log(next, `Finished Certification: certificate ${CERT_NO} issued`, { did: 'finished', item: 'Certification', place: 'Training stage', result: `Certificate ${CERT_NO} issued` });
      return log(next, `Emailed the certificate ${CERT_NO} to ${learnerName()}`, {
        system: true,
        company: PERSONAS.learner.company,
        did: 'sent',
        item: `Certificate ${CERT_NO}`,
        place: learnerName(),
        result: 'Email sent',
      });
    }

    case 'STAGE_REFUSED':
      return refuse(state, a.what, a.why);

    case 'CERT_SHARE':
      return log(state, a.how === 'pdf' ? `Downloaded the certificate ${CERT_NO} as a PDF` : `Copied the check link of the certificate ${CERT_NO}`, {
        did: 'shared',
        item: `Certificate ${CERT_NO}`,
        place: 'Certification',
        result: a.how === 'pdf' ? 'Downloaded as a PDF' : 'Check link copied',
      });

    // The Prototype chip's stage switch: sets Asha's example progress (logged, like any change)
    case 'DEMO_STAGE': {
      const product = productOf(state, state.learner.productId);
      const next = { ...state, learner: { ...learnerAt(a.stage, product), learnOff: state.learner.learnOff } };
      const where = PART_LABEL[a.stage] ? `Learning: ${PART_LABEL[a.stage]}` : STAGE_LABEL[a.stage];
      return log(next, `Prototype: set ${learnerName()}'s example progress to ${where}`, { did: 'demo', item: `${learnerName()}’s example progress`, place: 'Prototype menu', result: `Set to ${where}` });
    }

    // The chip's Product learning switch: Asha starts again, with or without the product part
    case 'DEMO_LEARN': {
      const fresh = learnerAt('learning', productOf(state, state.learner.productId));
      const learner = a.off ? { ...fresh, learnOff: true, read: {}, quiz: {}, week: { lessons: 0, quiz: null } } : fresh;
      return log({ ...state, learner }, `Prototype: switched Product learning ${a.off ? 'off' : 'on'} for ${learnerName()}`, {
        did: 'demo',
        item: `Product learning for ${learnerName()}`,
        place: 'Prototype menu',
        result: a.off ? 'Off: starts with Sales learning' : 'On: starts with Product learning',
      });
    }

    default:
      return state;
  }
}

// ---- provider -------------------------------------------------------------

const ProtoContext = createContext(null);

export function ProtoProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);

  useEffect(() => {
    const { role, ...shared } = state;
    try {
      // Unchanged text fires no storage event, so tabs do not echo each other
      localStorage.setItem(STORAGE_KEY, JSON.stringify(shared));
      if (role) sessionStorage.setItem(ROLE_KEY, role);
      else sessionStorage.removeItem(ROLE_KEY);
    } catch {
      /* storage full or unavailable: the prototype still works for this visit */
    }
  }, [state]);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        const next = JSON.parse(e.newValue);
        if (next?.version === DATA_VERSION) dispatch({ type: 'SYNC', state: next });
      } catch {
        /* ignore a half-written value */
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Background work the real app does in its job queue: reading sources, then writing the course
  useEffect(() => {
    const timers = [];
    const reading = state.products.find((p) => p.stage === 'reading');
    const writing = state.products.find((p) => p.stage === 'writing');
    if (reading) timers.push(setTimeout(() => dispatch({ type: 'PLAN_READY', productId: reading.id }), 2500));
    if (writing) timers.push(setTimeout(() => dispatch({ type: 'BUILD_TICK', productId: writing.id }), 700));
    return () => timers.forEach(clearTimeout);
  }, [state.products]);

  const act = useCallback((type, payload = {}) => {
    const action = { type, ...payload };
    dispatch(action);
    return action;
  }, []);

  const value = useMemo(() => ({ state, act, me: persona(state) }), [state, act]);
  return <ProtoContext.Provider value={value}>{children}</ProtoContext.Provider>;
}

export function useProto() {
  const ctx = useContext(ProtoContext);
  if (!ctx) throw new Error('useProto must be used inside ProtoProvider');
  return ctx;
}

export { companyName, productOf };
