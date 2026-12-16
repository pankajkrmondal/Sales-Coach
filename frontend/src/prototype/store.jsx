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
  learnerAt,
  makeModules,
  newRef,
  pilotTracks,
  seedState,
} from './data.js';
import { stagesFor, trackOf } from './selectors.js';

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
// (4: the three certification stages; 5: learning tracks; both 14 Dec 2026)
const DATA_VERSION = 5;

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

function log(state, action, { outcome = 'ok', system = false, company } = {}) {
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

const EMPTY_STATS = { invited: 0, active: 0, lessonsWeek: 0, quizFirstTime: 0, callsPerLearner: 0, stages: { none: 0, learning: 0, practise: 0, cert: 0, certified: 0 } };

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
  if (!f.learning && st.met.learning) add.learning = 'Finished Learning: every module quiz passed. Practise is open.';
  if ((f.learning || add.learning) && !f.practise && st.met.practise) add.practise = 'Finished Practise: readiness target reached. Certification is open.';
  const keys = Object.keys(add);
  if (!keys.length) return state;
  const at = new Date().toISOString();
  let next = { ...state, learner: { ...state.learner, finished: { ...f, ...Object.fromEntries(keys.map((k) => [k, at])) } } };
  keys.forEach((k) => {
    next = log(next, add[k]);
  });
  return next;
}

/** A learner tried to start a call in a stage that is still locked: refused and logged. */
function refuse(state, what, why) {
  return log(state, `Tried to start ${what}: refused, ${why}`, { outcome: 'failed' });
}

// A product not yet live moves to "ready" once all four review parts are approved
function maybeReady(product) {
  if (product.step === 'live' || product.step === 'build') return product;
  const allApproved = product.modules.every((m) => m.status === 'approved' || m.status === 'live');
  if (allApproved && product.objectionsApproved && product.buyersApproved) return { ...product, step: 'ready' };
  return { ...product, step: 'review' };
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
      return log(next, `Signed in as ${ROLE_LABEL[a.role]}`);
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
        tracks: pilotTracks(),
        modules: makeModules(GENERIC_MODULES, 'planned', id),
        sources: { pages: a.website ? 36 : 0, lastCheck: 'just now', documents: a.documents ?? [] },
        updates: [],
        addedAt: new Date().toISOString(),
      };
      const next = { ...state, products: [...state.products, product] };
      const what = [a.website && 'website', a.documents?.length && `${a.documents.length} document(s)`].filter(Boolean).join(' and ');
      return log(next, `Added product ${a.name} (${what}) and started the build`);
    }

    case 'PLAN_READY': {
      const p = productOf(state, a.productId);
      if (!p || p.stage !== 'reading') return state;
      let next = updateProduct(state, p.id, (x) => ({ ...x, stage: 'plan_ready', planReadyAt: new Date().toISOString() }));
      next = aiCall(next, `Read ${p.sources.pages} web pages and ${p.sources.documents.length} document(s)`, 0.12, p.name, { system: true });
      next = aiCall(next, 'Drafted customers and objections', 0.08, p.name, { system: true });
      next = aiCall(next, 'Drafted the course plan', 0.05, p.name, { system: true });
      next = log(next, `Course plan ready for ${p.name}: waiting for approval. Email sent to the Super Admin.`, { system: true });
      return next;
    }

    case 'PLAN_APPROVE': {
      const p = productOf(state, a.productId);
      let next = updateProduct(state, p.id, (x) => ({ ...x, stage: 'writing' }));
      next = log(next, `Approved the course plan of ${p.name} (${p.modules.length} modules). The build carries on by itself.`);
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
      next = log(next, `${p.name} is ready for review: ${p.modules.length} modules, lessons and quizzes written and checked. Email sent to the Super Admin.`, { system: true });
      return next;
    }

    case 'QUESTION_FIX': {
      const p = productOf(state, a.productId);
      let next = updateProduct(state, p.id, (x) =>
        updateModule(x, a.n, (m) => ({ ...m, flagged: m.flagged.filter((f) => f.id !== a.id) })),
      );
      next = log(next, `Fixed a flagged quiz question in module ${a.n} of ${p.name}: "${a.text}"`);
      return next;
    }

    case 'QUESTION_REMOVE': {
      const p = productOf(state, a.productId);
      let next = updateProduct(state, p.id, (x) =>
        updateModule(x, a.n, (m) => ({ ...m, questions: m.questions - 1, flagged: m.flagged.filter((f) => f.id !== a.id) })),
      );
      next = log(next, `Removed a flagged quiz question from module ${a.n} of ${p.name}`);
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
      );
      return next;
    }

    case 'OBJECTIONS_APPROVE': {
      const p = productOf(state, a.productId);
      let next = updateProduct(state, p.id, (x) => maybeReady({ ...x, objectionsApproved: true }));
      return log(next, `Approved the customers and objections of ${p.name}`);
    }

    case 'BUYERS_APPROVE': {
      const p = productOf(state, a.productId);
      let next = updateProduct(state, p.id, (x) => maybeReady({ ...x, buyersApproved: true }));
      return log(next, `Approved the 5 AI buyers of ${p.name}`);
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
      next = log(next, `${p.name} went live${invited.length ? `: invitations sent to ${invited.length} people` : ''}`);
      if (invited.length) {
        next = log(next, `Emailed ${invited.length} invitations to the ${p.name} sales training`, { system: true });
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
          sources: { ...x.sources, lastCheck: 'just now' },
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
        return log(next, `Checked the website of ${p.name} now: 1 change found, 1 proposed update`);
      }
      next = updateProduct(next, p.id, (x) => ({ ...x, sources: { ...x.sources, lastCheck: 'just now' } }));
      return log(next, `Checked the website of ${p.name} now: no changes found`);
    }

    case 'DOC_ADD': {
      const p = productOf(state, a.productId);
      let next = updateProduct(state, p.id, (x) => ({
        ...x,
        sources: { ...x.sources, documents: [...x.sources.documents, a.name] },
      }));
      next = aiCall(next, `Read the document "${a.name}"`, 0.03, p.name);
      return log(next, `Added the document "${a.name}" to ${p.name}. Changes it brings come back as proposed updates.`);
    }

    case 'UPDATE_PROPOSE': {
      const p = productOf(state, a.productId);
      let next = updateProduct(state, p.id, (x) => ({
        ...x,
        updates: [
          {
            id: newRef(),
            source: 'Your edit',
            title: a.title,
            affects: a.affects,
            lessonKey: a.lessonKey,
            before: a.before,
            after: a.after,
            status: 'pending',
            at: new Date().toISOString(),
          },
          ...x.updates,
        ],
      }));
      return log(next, `Proposed a change to ${a.affects.toLowerCase()} of ${p.name}`);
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
      return log(next, `Edited a proposed update of ${p.name}`);
    }

    case 'UPDATE_SET': {
      const p = productOf(state, a.productId);
      const ids = a.ids;
      const titles = p.updates.filter((u) => ids.includes(u.id)).map((u) => u.title);
      let next = updateProduct(state, p.id, (x) => ({
        ...x,
        updates: x.updates.map((u) => (ids.includes(u.id) ? { ...u, status: a.status, decidedAt: new Date().toISOString() } : u)),
      }));
      const verb = a.status === 'approved' ? 'Approved' : 'Rejected';
      next = log(
        next,
        `${verb} ${ids.length === 1 ? `the update "${titles[0]}"` : `${ids.length} updates`} of ${p.name}${
          a.status === 'approved' ? '. Learners see the new text now; quiz questions on it are checked again.' : '. Learners keep the current text.'
        }`,
      );
      return next;
    }

    // ---- Learning tracks: add a module to a track, or move one within its track ----
    case 'MODULE_ADD': {
      const p = productOf(state, a.productId);
      const track = p && trackOf(p, a.track);
      if (!track?.editable || p.step === 'build' || !a.title?.trim()) return state;
      const hand = a.how === 'hand' && a.lessons?.length;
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
        written: hand ? 'hand' : 'ai',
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
        next = aiCall(next, `Drafted 4 lessons from the sources for "${mod.title}"`, 0.09, p.name);
        next = aiCall(next, `Wrote and checked 40 quiz questions for "${mod.title}"`, 0.06, p.name);
      }
      return log(
        next,
        `Added the module "${mod.title}" to the ${track.name} track of ${p.name} (module ${at}): ${
          hand ? `${mod.lessons.length} lessons written by hand, quiz by the AI` : 'drafted by the AI from the sources'
        }. It waits for review; learners see it once it is approved.`,
      );
    }

    case 'MODULE_MOVE': {
      const p = productOf(state, a.productId);
      const idx = p.modules.findIndex((m) => m.n === a.n);
      const j = idx + a.dir;
      const mod = p.modules[idx];
      const other = p.modules[j];
      const track = mod && trackOf(p, mod.track);
      if (!track?.editable || !other || other.track !== mod.track) return state;
      const order = p.modules.map((m) => m.n);
      [order[idx], order[j]] = [order[j], order[idx]];
      const next = renumber(state, p.id, order);
      return log(next, `Moved the module "${mod.title}" ${a.dir < 0 ? 'up' : 'down'} in the ${track.name} track of ${p.name}: it is module ${j + 1} now`);
    }

    case 'CHANGES_ASKED': {
      const p = productOf(state, a.productId);
      return log(state, `Asked for changes to module ${a.n} of ${p.name}: "${a.note}"`);
    }

    case 'ACCESS_DENIED':
      return log(state, `Tried to open ${a.what}: refused, not allowed for ${ROLE_LABEL[state.role]}`, { outcome: 'failed' });

    // ---- People, teams, companies ----
    case 'INVITE_RESEND': {
      const person = state.people.find((x) => x.id === a.id);
      let next = log(state, `Sent the invitation to ${person.name} again`, { company: person.company });
      return log(next, `Emailed the invitation to ${person.name}`, { system: true, company: person.company });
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
      return log(next, `Invited ${a.name} as ${ROLE_LABEL[a.role]} (${companyName(state, a.company)})`, { company: a.company });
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
      });
    }

    case 'COMPANY_ADD': {
      const company = { id: a.id ?? newRef(), name: a.name, owner: false, active: true, createdAt: new Date().toISOString() };
      let next = {
        ...state,
        companies: [...state.companies, company],
        stats: { ...state.stats, [company.id]: EMPTY_STATS },
      };
      return log(next, `Added the company ${a.name}`);
    }

    case 'COMPANY_ACTIVE': {
      const name = companyName(state, a.id);
      const next = { ...state, companies: state.companies.map((c) => (c.id === a.id ? { ...c, active: a.active } : c)) };
      return log(next, a.active ? `Turned on the company ${name}: its people can sign in again` : `Turned off the company ${name}: nobody there can sign in`);
    }

    case 'PERSON_STATUS': {
      const person = state.people.find((x) => x.id === a.id);
      const next = { ...state, people: state.people.map((x) => (x.id === a.id ? { ...x, status: a.status } : x)) };
      return log(next, `${a.status === 'Disabled' ? 'Turned off' : 'Turned on'} the sign-in of ${person.name}`, { company: person.company });
    }

    case 'PASSWORD_RESET': {
      const person = state.people.find((x) => x.id === a.id);
      return log(state, `Reset the password of ${person.name}: a one-time password was shown to the admin`, { company: person.company });
    }

    case 'REVIEW_INVITE': {
      const p = productOf(state, a.productId);
      let next = log(state, `Asked ${a.email} to review ${p.name}: link to the review checklist only`);
      return log(next, `Emailed the review invitation for ${p.name} to ${a.email}`, { system: true });
    }

    case 'PRODUCT_ASSIGN': {
      const p = productOf(state, a.productId);
      let next = updateProduct(state, p.id, (x) => ({ ...x, companies: Array.from(new Set([...x.companies, a.companyId])) }));
      return log(next, `Gave ${companyName(state, a.companyId)} access to ${p.name}`);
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
      return settle(log(next, `Finished lesson "${a.title}" (module ${a.n})`));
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
        log(next, `Took the module ${a.n} quiz: ${a.score}%, ${a.passed ? 'passed' : 'not passed'} (pass mark ${a.passMark}%)`),
      );
    }

    case 'ASK_LESSON': {
      let next = aiCall(state, 'Answered a question about a lesson', 0.004, 'MeraWork');
      return log(next, `Asked about the lesson "${a.title}"`);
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
      return settle(log(next, `Finished a practice call with ${buyer.name}: score ${a.score}`));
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
      next = log(next, `Took the certification call with ${buyer.name}: ${a.score}%, ${passed ? 'passed' : 'not passed'} (${a.passScore}% to pass)`);
      if (!stagesFor(next).met.cert) return next;
      // Passed the last call needed: the certificate is issued straight away
      const at = new Date().toISOString();
      next = {
        ...next,
        learner: { ...next.learner, certificate: { no: CERT_NO, at, score: a.score }, finished: { ...next.learner.finished, cert: at } },
      };
      next = log(next, `Finished Certification: certificate ${CERT_NO} issued`);
      return log(next, `Emailed the certificate ${CERT_NO} to ${learnerName()}`, { system: true, company: PERSONAS.learner.company });
    }

    case 'STAGE_REFUSED':
      return refuse(state, a.what, a.why);

    case 'CERT_SHARE':
      return log(state, a.how === 'pdf' ? `Downloaded the certificate ${CERT_NO} as a PDF` : `Copied the check link of the certificate ${CERT_NO}`);

    // The Prototype chip's stage switch: sets Asha's example progress (logged, like any change)
    case 'DEMO_STAGE': {
      const product = productOf(state, state.learner.productId);
      const next = { ...state, learner: learnerAt(a.stage, product) };
      const where = a.stage === 'certified' ? 'Certified' : `the start of ${STAGE_LABEL[a.stage]}`;
      return log(next, `Prototype: set ${learnerName()}'s example progress to ${where}`);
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
