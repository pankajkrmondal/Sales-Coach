import dayjs from 'dayjs';
import { BUYERS, PERSONAS, ROLE_LABEL, baseLessonBlocks } from './data.js';
import { BASICS, TOPIC_STEPS } from './salesData.js';

/**
 * OPEN-ALL (development): every stage, Sales topic and topic step is open for the learner, so the
 * prototype can be checked without finishing the stage before. Set to false to bring the locks back.
 */
export const OPEN_ALL = false;

export const lessonKey = (productId, n, i) => `${productId}:${n}:${i}`;

/** A lesson as learners see it now: the approved text plus every approved update. */
export function lessonBlocks(product, n, i) {
  const key = lessonKey(product.id, n, i);
  // Oldest first, so an edit made on top of an earlier approved update applies after it
  const approved = product.updates
    .filter((u) => u.status === 'approved' && u.lessonKey === key)
    .sort((a, b) => (a.at < b.at ? -1 : 1));
  const base = baseLessonBlocks(product, n, i);
  if (!approved.length) return { blocks: base, changed: [] };
  // An undone update is left out, and so is the undo itself: the text is as it was before
  const standing = approved.filter((u) => !u.undone && !u.undoes);
  const apply = (text) => standing.reduce((t, u) => t.replace(u.before, u.after).trim(), text);
  const blocks = base
    .map((b) => (b.t === 'ul' ? { ...b, items: b.items.map(apply) } : { ...b, text: apply(b.text) }))
    .filter((b) => b.t === 'ul' || b.text !== '');
  return { blocks, changed: standing.map((u) => u.after).filter(Boolean) };
}

/** The paragraph "Change text yourself" edits: the lesson's last paragraph, as learners see it now. */
export function editableParagraph(product, n, i) {
  const paragraphs = lessonBlocks(product, n, i).blocks.filter((b) => b.t === 'p');
  return paragraphs[paragraphs.length - 1]?.text ?? '';
}

function average(values) {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
}

/**
 * The learner's course: module states and the next step. Same rule as the plan's
 * learner home card: first unfinished lesson in the first open module, else that
 * module's quiz, else the certification call. A module's quiz shows only once its
 * lessons are done (decided 11 Dec).
 */
export function courseView(state) {
  const product = state.products.find((p) => p.id === state.learner.productId);
  const { read, quiz } = state.learner;
  const settings = product.settings;
  let previousComplete = true;

  // Product learning is product knowledge only (17 Dec): the Sales track's modules and the Beta
  // tracks do not reach learners here
  const modules = product.modules.filter((m) => inProductLearning(trackOf(product, m.track))).map((m) => {
    const live = m.status === 'live';
    const done = (read[m.n] ?? []).filter((i) => i < m.lessons.length);
    const lessonsComplete = done.length >= m.lessons.length;
    const q = quiz[m.n];
    const quizPassed = !!q?.passed;
    const complete = live && lessonsComplete && quizPassed;
    const unlocked = live && (!settings.inOrder || previousComplete);
    previousComplete = settings.inOrder ? previousComplete && complete : true;
    let status = 'locked';
    if (!live) status = 'soon';
    else if (complete) status = 'done';
    else if (unlocked) status = 'open';
    return { ...m, live, read: done, lessonsComplete, quiz: q, quizPassed, complete, unlocked, status };
  });

  const doneCount = modules.filter((m) => m.complete).length;
  const allDone = doneCount === modules.length;
  const open = modules.find((m) => m.unlocked && !m.complete);
  let next;
  if (open && !open.lessonsComplete) {
    const i = open.lessons.findIndex((_, idx) => !open.read.includes(idx));
    next = { kind: 'lesson', module: open, i };
  } else if (open) {
    next = { kind: 'quiz', module: open };
  } else if (!allDone) {
    next = { kind: 'wait', module: modules.find((m) => !m.live) };
  } else {
    next = { kind: 'cert' };
  }

  // No skill scores until the first practice call
  const skills = state.learner.skills;
  const scored = !!skills;
  const readiness = scored ? Math.round(average(Object.values(skills))) : 0;
  const weakest = scored
    ? Object.entries(skills)
        .sort((a, b) => a[1] - b[1])
        .slice(0, 2)
        .map(([k]) => k)
    : [];
  // Product learning counts the modules of every required track in it
  const tracks = productTracks(product).filter(inProductLearning).map((t) => {
    const mods = modules.filter((m) => m.track === t.id);
    return { ...t, modules: mods, doneCount: mods.filter((m) => m.complete).length };
  });
  const counted = new Set(tracks.filter((t) => t.required && t.stages.learning).map((t) => t.id));
  const live = modules.filter((m) => m.live && counted.has(m.track));
  const liveDone = live.filter((m) => m.complete).length;

  return { product, settings, modules, tracks, doneCount, allDone, next, readiness, scored, skills, weakest, liveCount: live.length, liveDone };
}

// ---- Learning tracks (14 Dec 2026) -------------------------------------------------

/** A product's tracks, in order (every product has them; see pilotTracks in data.js). */
export function productTracks(product) {
  return product.tracks ?? [];
}

/** Product learning holds the tracks that teach the product; Sales training is its own part. */
export const inProductLearning = (track) => !track || (!track.beta && track.purpose !== 'sales');

export function trackOf(product, id) {
  return productTracks(product).find((t) => t.id === id);
}

// The look of a track by its purpose, as on the Learning tracks boards (Sales is amber)
const TRACK_LOOK = {
  product: { icon: 'products', tone: 'learn' },
  sales: { icon: 'target', tone: 'cert', pill: 'warn' },
  support: { icon: 'headphones', tone: 'practise', pill: 'info' },
  onboarding: { icon: 'flag', tone: 'done', pill: 'good' },
  partners: { icon: 'link', tone: 'pink' },
  internal: { icon: 'companies', tone: 'plum', pill: 'new' },
};
export const trackLook = (track) => TRACK_LOOK[track.purpose] ?? { icon: 'learn', tone: 'plum' };

/** "Learning, Practise, Certification" or "Learning only": the stages a track has on. */
export function trackStages(track) {
  const on = [track.stages.learning && 'Learning', track.stages.practise && 'Practise', track.stages.cert && 'Certification'].filter(Boolean);
  return on.length === 1 ? `${on[0]} only` : on.join(', ');
}

/** "Product knowledge": the names of the tracks in Product learning, for one line of text. */
export function trackNames(product) {
  const names = productTracks(product)
    .filter(inProductLearning)
    .map((t) => t.name);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] ?? '';
}

// ---- Sales training (17 Dec 2026) ---------------------------------------------------

/**
 * The learner's Sales basics: each topic's state (done, here, locked), its steps and the
 * next one to take. Topics open in order, and so do the three steps of a topic; the quiz
 * opens after See it (G-07: Try it moved to Practise as the topic's drill). A topic is done
 * when its quiz is passed, and it stays open after that.
 */
export function salesView(state) {
  const { steps, quiz, last } = state.learner.sales;
  let previousDone = true;
  const topics = BASICS.topics.map((t, i) => {
    const q = quiz[t.id];
    const done = !!q?.passed;
    // Retired by G-07: const stepsDone = done ? ['learn', 'see', 'try'] : steps[t.id] ?? [];
    // Saved data from before G-07 may still hold 'try': it is no longer a step, so it is left out
    const stepsDone = done ? ['learn', 'see'] : (steps[t.id] ?? []).filter((k) => k !== 'try');
    const status = done ? 'done' : previousDone || OPEN_ALL ? 'here' : 'locked';
    previousDone = previousDone && done;
    const at = TOPIC_STEPS.findIndex((s) => s.key !== 'quiz' && !stepsDone.includes(s.key));
    const now = at === -1 ? TOPIC_STEPS.length - 1 : at;
    return { ...t, n: i + 1, status, quizResult: q, stepsDone, now, nextStep: TOPIC_STEPS[now].key, count: done ? TOPIC_STEPS.length : stepsDone.length }; // Retired by G-07: count: done ? 4 : …
  });
  const doneCount = topics.filter((t) => t.status === 'done').length;
  return {
    category: BASICS,
    topics,
    total: topics.length,
    doneCount,
    allDone: doneCount === topics.length,
    next: topics.find((t) => t.status === 'here') ?? null,
    last: last && { ...last, title: BASICS.topics.find((t) => t.id === last.id)?.title },
  };
}

export const SALES_PATH = '/prototype/learn/sales';
export const topicPath = (topic, step = topic.status === 'done' ? 'learn' : topic.nextStep) => `${SALES_PATH}/${topic.id}/${step}`;
// G-07: Practise, its drills (Practise the basics) and its role play chats (Practise by role)
export const PRACTISE_PATH = '/prototype/learn/practise';
export const BASICS_PATH = `${PRACTISE_PATH}#basics`;
export const drillPath = (topic) => `${PRACTISE_PATH}/basics/${topic.id}`;
export const rolePath = (role) => `${PRACTISE_PATH}/role/${role.id}`;

// ---- The stages (Design v2, 14 Dec 2026; Sales training added 17 Dec; three stages G-07, 21 Dec) ----

/**
 * Since G-07 learners see three stages: Learning (its parts: Product learning, then Sales
 * learning), Practise and Certification. The parts keep their own keys and gates below:
 * Product learning, Sales learning (`sales`), Practise, then Certification; each opens only when the
 * one before it is finished. Product learning is finished when every live module's quiz is
 * passed at the pass mark, and it is left out for a learner who has it switched off;
 * Sales training when every Sales basics quiz is passed; Practise when readiness reaches the target (and, if the Super Admin set one, the
 * minimum number of scored calls); Certification when the learner has passed the set
 * number of certification calls. A finished stage stays finished (learner.finished), so a
 * module that goes live later or a rule change never locks a stage again.
 */
export function stagesFor(state, view = courseView(state)) {
  const s = view.settings;
  const L = state.learner;
  const f = L.finished ?? {};
  const calls = L.calls.length;
  const minCalls = Number(s.minCalls) > 0 ? Number(s.minCalls) : 0;
  const passedCert = (L.certCalls ?? []).filter((c) => c.passed);

  const learnOff = !!L.learnOff;
  const sales = salesView(state);
  const learningMet = view.liveCount > 0 && view.liveDone === view.liveCount;
  const learningDone = learnOff || !!f.learning || learningMet;
  const salesDone = learningDone && (!!f.sales || sales.allDone);
  const readinessMet = view.scored && view.readiness >= s.readiness;
  const callsMet = calls >= minCalls;
  const practiseDone = salesDone && (!!f.practise || (readinessMet && callsMet));
  const certDone = practiseDone && (!!f.cert || passedCert.length >= s.certBuyers);
  const current = !learningDone ? 'learning' : !salesDone ? 'sales' : !practiseDone ? 'practise' : !certDone ? 'cert' : 'certified';

  return {
    current,
    learnOff,
    // G-07 (21 Dec 2026): three stages. Product learning and Sales learning are the two parts of
    // Learning, so a learner with Product learning switched off has three stages too.
    // Retired: order: learnOff ? ['sales', 'practise', 'cert'] : ['learning', 'sales', 'practise', 'cert'],
    order: ['learn', 'practise', 'cert'],
    // Learning is finished when both of its parts are (the gates below do not change)
    learn: { done: salesDone, current: current === 'learning' || current === 'sales' },
    // What each stage needs, met or not, for the stage boxes and the menu
    learning: { done: learningDone, at: f.learning, met: learningMet },
    sales: { open: OPEN_ALL || learningDone, done: salesDone, at: f.sales, view: sales },
    practise: { open: OPEN_ALL || salesDone, done: practiseDone, at: f.practise, readinessMet, callsMet, calls, minCalls },
    cert: { open: OPEN_ALL || practiseDone, done: certDone, at: f.cert, passed: passedCert.length, need: s.certBuyers },
    // Without the kept "finished" dates: used to date a stage the moment it is finished
    met: { learning: learningMet, sales: sales.allDone, practise: readinessMet && callsMet, cert: passedCert.length >= s.certBuyers },
  };
}

// Retired by G-07 (four stages):
// /** "Stage 2 of 4", or "Stage 1 of 3" with Product learning switched off. */
// export const stageOf = (stages, key) => `Stage ${stages.order.indexOf(key) + 1} of ${stages.order.length}`;

/** The stage a part belongs to: Product learning and Sales learning are both Learning (G-07). */
export const stageKey = (key) => (key === 'learning' || key === 'sales' ? 'learn' : key);

/** "Stage 1 of 3" for Product learning or Sales learning, "Stage 2 of 3" for Practise. */
export const stageOf = (stages, key) => `Stage ${stages.order.indexOf(stageKey(key)) + 1} of ${stages.order.length}`;

/** The certification buyer the learner meets next: the first one not passed yet. */
export function certBuyer(state) {
  const passed = new Set((state.learner.certCalls ?? []).filter((c) => c.passed).map((c) => c.buyer));
  return BUYERS.find((b) => !passed.has(b.id)) ?? BUYERS[0];
}

export function certCallsToday(state) {
  return (state.learner.certCalls ?? []).filter((c) => dayjs(c.at).isSame(dayjs(), 'day')).length;
}

/** Each practice call, newest first, with the change from the call before it. */
export function callRows(state) {
  const sorted = [...state.learner.calls].sort((a, b) => (a.at < b.at ? -1 : 1));
  return sorted
    .map((c, i) => ({ ...c, buyerInfo: BUYERS.find((b) => b.id === c.buyer), change: i === 0 ? null : c.score - sorted[i - 1].score }))
    .reverse();
}

/** "CFO" for "Chief Financial Officer", as the Practise board writes a buyer in a table. */
export function shortTitle(title) {
  if (/financ/i.test(title)) return 'CFO';
  if (/technolog/i.test(title)) return 'CTO';
  // G-07: the two buyers added for Practise by role
  if (/human resources/i.test(title)) return 'CHRO';
  if (/operating/i.test(title)) return 'COO';
  return title;
}

/** Asha's stage, for the admin pages (the one learner whose progress the prototype keeps). */
export function learnerStage(state) {
  return stagesFor(state).current;
}

/** Learners in each stage for some companies: the example counts plus Asha where she belongs. */
export function stageCounts(state, companyIds) {
  const counts = { none: 0, learning: 0, sales: 0, practise: 0, cert: 0, certified: 0 };
  companyIds.forEach((id) => {
    const st = state.stats[id]?.stages;
    if (st) Object.keys(counts).forEach((k) => (counts[k] += st[k] ?? 0));
  });
  if (companyIds.includes(PERSONAS.learner.company)) counts[learnerStage(state)] += 1;
  return counts;
}

/** The stage of a person in People: Asha from her progress, the other examples from the help list. */
export function personStage(state, person) {
  if (person.role !== 'learner') return null;
  if (person.id === PERSONAS.learner.id) return learnerStage(state);
  if (person.status === 'Invited') return 'none';
  return state.needHelp.find((h) => h.id === person.id)?.stage ?? 'learning';
}

/** "Who may need help": Asha while she is in Product learning, then the example learners. */
export function helpList(state, companyIds) {
  const list = state.needHelp.filter((h) => companyIds.includes(h.company));
  const asha = PERSONAS.learner;
  if (companyIds.includes(asha.company) && learnerStage(state) === 'learning') {
    const view = courseView(state);
    const on = view.modules.find((m) => m.unlocked && !m.complete);
    if (on) list.unshift({ id: asha.id, company: asha.company, name: asha.name, stage: 'learning', reason: `On module ${on.n} for 9 days` });
  }
  return list;
}

export function callsToday(state) {
  return state.learner.calls.filter((c) => dayjs(c.at).isSame(dayjs(), 'day')).length;
}

export function callsLeft(state) {
  return Math.max(0, state.learner.dailyCallLimit - callsToday(state));
}

/**
 * The buyer to practise with next (V2Practise board): one who trains one of the learner's
 * two weakest skills, the least used first; with no scores yet, the buyer used least.
 */
export function recommendedBuyer(state) {
  const used = (id) => state.learner.calls.filter((c) => c.buyer === id).length;
  const byUse = [...BUYERS].sort((a, b) => used(a.id) - used(b.id));
  const { weakest } = courseView(state);
  return byUse.find((b) => weakest.includes(b.trains)) ?? byUse[0];
}

/** "Why: closing (58) is one of your two weakest skills. Rohan pushes back on price ..." */
export function whyBuyer(state, buyer) {
  const { skills, weakest } = courseView(state);
  const first = buyer.name.split(' ')[0];
  const about = buyer.note.split('. ')[0].replace(/\.$/, '');
  const trait = `${first} ${about.charAt(0).toLowerCase()}${about.slice(1)}.`;
  if (weakest.includes(buyer.trains)) return `Why: ${buyer.trains.toLowerCase()} (${skills[buyer.trains]}) is one of your two weakest skills. ${trait}`;
  const used = state.learner.calls.some((c) => c.buyer === buyer.id);
  return `Why: ${used ? `you have practised with ${first} least` : `you have not practised with ${first} yet`}. ${trait}`;
}

/** Where the learner's next step is: the lesson or quiz in Product learning, then the stage page. */
export function nextStepPath(view, stage) {
  const { next } = view;
  if (stage === 'cert' || stage === 'certified') return '/prototype/learn/certification';
  if (stage === 'practise') return '/prototype/learn/practise';
  if (stage === 'sales') return SALES_PATH;
  if (next.kind === 'lesson') return `/prototype/learn/lesson/${next.module.n}/${next.i}`;
  if (next.kind === 'quiz') return `/prototype/learn/quiz/${next.module.n}`;
  return SALES_PATH;
}

/** Where "Product learning" in the menu goes: the lesson the learner is on, else the first lesson. */
export function learnPath(view) {
  const { next } = view;
  if (next.kind === 'lesson') return `/prototype/learn/lesson/${next.module.n}/${next.i}`;
  if (next.kind === 'quiz') return `/prototype/learn/quiz/${next.module.n}`;
  return '/prototype/learn/lesson/1/0';
}

// ---- Products -------------------------------------------------------------

/** "since today", "waiting 1 day", "waiting 3 days" */
export function waitingText(at) {
  if (!at) return 'since today';
  const days = dayjs().startOf('day').diff(dayjs(at).startOf('day'), 'day');
  if (days <= 0) return 'since today';
  return `waiting ${days} day${days === 1 ? '' : 's'}`;
}

/** "Today", "Yesterday", "9 Dec" */
export function dayWhen(at) {
  if (!at) return '';
  const d = dayjs(at);
  if (d.isSame(dayjs(), 'day')) return 'Today';
  if (d.isSame(dayjs().subtract(1, 'day'), 'day')) return 'Yesterday';
  return d.format('D MMM');
}

const short = (text) => text.replace(/^waiting /, '');

/** Where a product stands, in plain words, for the home page and the products list. */
export function productInfo(p) {
  const n = p.modules.length;
  const count = (status) => p.modules.filter((m) => m.status === status).length;
  const pending = p.updates.filter((u) => u.status === 'pending');
  if (p.step === 'build') {
    if (p.stage === 'reading') return { tone: 'info', step: 'Build', detail: 'Reading the website and documents', waiting: 'The AI · a few minutes' };
    if (p.stage === 'plan_ready') return { tone: 'info', step: 'Build', detail: 'Course plan written', waiting: `Your approval · ${waitingText(p.planReadyAt)}` };
    return { tone: 'info', step: 'Build', detail: `Writing lessons and quizzes: ${count('review')} of ${n} modules`, waiting: 'The AI, on its own' };
  }
  if (p.step === 'review') {
    return { tone: 'warn', step: 'Review', detail: `${count('approved')} of ${n} modules approved`, waiting: 'Your review' };
  }
  if (p.step === 'ready') return { tone: 'info', step: 'Go live', detail: 'Everything is approved', waiting: 'You: go live' };
  const inReview = p.modules.filter((m) => m.status === 'review');
  let waiting = 'Nothing';
  if (inReview.length) waiting = `Your review of module ${inReview[0].n} · ${short(waitingText(inReview[0].readyAt))}`;
  else if (pending.length) waiting = `${pending.length} proposed updates`;
  return { tone: 'good', step: 'Live', detail: `${count('live')} of ${n} modules live`, waiting };
}

/** The four review parts: course plan, customers and objections, lessons and quizzes, AI buyers. */
export function reviewParts(p) {
  const modulesDone = p.modules.every((m) => m.status === 'approved' || m.status === 'live');
  return [p.step !== 'build', p.objectionsApproved, modulesDone, p.buyersApproved].filter(Boolean).length;
}

/** Learners invited to a product, in the companies that use it (the owner's own staff not counted). */
export function productLearners(state, p) {
  if (p.step !== 'live') return 0;
  return p.companies
    .filter((id) => !state.companies.find((c) => c.id === id)?.owner)
    .reduce((sum, id) => sum + (state.stats[id]?.invited ?? 0), 0);
}

/** The day of the latest Activity log entry about a product. */
export function productLastChange(state, p) {
  const entry = state.activity.find((a) => a.action.includes(p.name));
  return entry ? dayWhen(entry.at) : dayWhen(p.addedAt) || '—';
}

/** The "Needs your action" list of the Super Admin home, oldest first. */
export function adminActions(state, products) {
  const items = [];
  products.forEach((p) => {
    const base = `/prototype/admin/products/${p.id}`;
    if (p.step === 'build' && p.stage === 'plan_ready') {
      items.push({
        product: p.name,
        title: 'Course plan ready',
        detail: `The build is paused until you approve it · ${waitingText(p.planReadyAt)}`,
        cta: 'Approve plan',
        to: `${base}?view=build`,
        since: p.planReadyAt ?? new Date().toISOString(),
      });
    }
    p.modules
      .filter((m) => m.status === 'review')
      .slice(0, 2)
      .forEach((m) =>
        items.push({
          product: p.name,
          title: `Module ${m.n} is ready for review`,
          detail: `Lessons and quiz written and checked · ${waitingText(m.readyAt)}`,
          cta: 'Review module',
          to: `${base}?view=review&module=${m.n}`,
          since: m.readyAt ?? new Date().toISOString(),
        }),
      );
    const pending = p.updates.filter((u) => u.status === 'pending');
    if (pending.length) {
      const oldest = pending.reduce((a, u) => (u.at < a ? u.at : a), pending[0].at);
      const fromSite = pending.filter((u) => u.source === 'Website changed').length;
      items.push({
        product: p.name,
        title: `${pending.length} ${fromSite === pending.length ? 'website ' : 'proposed '}update${pending.length === 1 ? '' : 's'} to approve`,
        detail: `${fromSite ? `${fromSite} from website changes` : 'Your own edits'}${fromSite && fromSite < pending.length ? `, ${pending.length - fromSite} your own edit${pending.length - fromSite === 1 ? '' : 's'}` : ''} · ${waitingText(oldest)}`,
        cta: 'See updates',
        to: `${base}?view=update`,
        since: oldest,
      });
    }
    const flagged = p.modules.reduce((sum, m) => sum + (m.status === 'review' ? m.flagged.length : 0), 0);
    if (flagged) {
      const first = p.modules.find((m) => m.status === 'review' && m.flagged.length);
      items.push({
        product: p.name,
        title: `${flagged} quiz question${flagged === 1 ? '' : 's'} to fix`,
        detail: 'Flagged by the automatic check · kept out of the quiz',
        cta: 'Fix questions',
        to: `${base}?view=review&module=${first.n}`,
        since: first.readyAt ?? new Date().toISOString(),
      });
    }
    if (p.step === 'ready') {
      items.push({ product: p.name, title: 'Ready to go live', detail: 'All four review parts approved', cta: 'Go live', to: `${base}?view=golive`, since: new Date().toISOString() });
    }
  });
  // Oldest first; equal times keep the order above
  return items.map((it, i) => ({ ...it, i })).sort((a, b) => (a.since === b.since ? a.i - b.i : a.since < b.since ? -1 : 1));
}

// ---- Learner: path and week ---------------------------------------------------

/** "After two more lessons, the module 3 quiz opens." under the next-step band. */
export function afterThis(view) {
  const { next } = view;
  if (next.kind === 'lesson') {
    const left = next.module.lessons.length - next.module.read.length - 1;
    if (left > 0) return `After ${left === 1 ? 'one more lesson' : `${left === 2 ? 'two' : left === 3 ? 'three' : left} more lessons`}, the module ${next.module.n} quiz opens.`;
    return `After this lesson, the module ${next.module.n} quiz opens.`;
  }
  if (next.kind === 'quiz') return `Pass mark ${view.settings.passMark}%. Passing it opens ${next.module.n < view.modules.length ? `module ${next.module.n + 1}` : 'the next stage'}.`;
  if (next.kind === 'wait') return 'The next module is still being reviewed. It opens here when it is approved.';
  return '';
}

/** The "This week" tiles of the learner home, by stage. */
export function weekTiles(state, view, stages) {
  const weekAgo = dayjs().subtract(7, 'day');
  const calls = state.learner.calls.filter((c) => dayjs(c.at).isAfter(weekAgo));
  const target = view.settings.readiness;
  const q = state.learner.week.quiz;
  const started = view.modules.find((m) => m.unlocked && !m.complete);
  if (stages.current === 'learning') {
    const left = view.liveCount - view.liveDone;
    const notLive = view.modules.length - view.liveCount;
    return [
      {
        kicker: 'Lessons finished',
        value: state.learner.week.lessons,
        label: started ? `${view.doneCount ? `Module ${view.doneCount} done, ` : ''}module ${started.n} started` : `${view.doneCount} modules done`,
      },
      {
        kicker: 'Quiz results',
        value: q ? `${q.score}%` : '—',
        label: q ? `Module ${q.n} quiz, ${q.score >= view.settings.passMark ? (q.first ? 'passed first time' : 'passed') : 'not passed yet'}` : 'No quiz this week',
      },
      {
        kicker: 'Modules done',
        value: `${view.doneCount} of ${view.modules.length}`,
        label: `${left} to go before Sales learning opens${notLive ? `; ${notLive} more still in review` : ''}`,
      },
    ];
  }
  if (stages.current === 'sales') {
    const { doneCount, next, last } = stages.sales.view;
    return [
      { kicker: 'Topics finished', value: doneCount, label: doneCount ? `Topic ${next.n} is open` : 'Your first topic is ready' },
      {
        kicker: 'Latest quiz',
        value: last ? `${last.score}%` : '—',
        label: last ? `${last.title}, ${last.score >= stages.sales.view.category.passMark ? 'passed' : 'not passed yet'}` : 'No quiz yet',
      },
    ];
  }
  const sorted = [...state.learner.calls].sort((a, b) => (a.at < b.at ? -1 : 1));
  const latest = sorted[sorted.length - 1];
  const before = sorted[sorted.length - 2];
  const diff = latest && before ? latest.score - before.score : null;
  const cert = state.learner.certCalls ?? [];
  return [
    { kicker: 'Practice calls', value: calls.length, label: calls.length ? 'this week' : 'None yet this week' },
    {
      kicker: 'Latest practice score',
      value: latest ? `${latest.score}%` : '—',
      label: !latest ? 'Your first call is scored on six skills' : diff === null ? 'Your first scored call' : diff >= 0 ? `Up ${diff} from your call before` : `Down ${-diff} from your call before`,
    },
    stages.current === 'practise'
      ? { kicker: 'Readiness', value: `${view.readiness}%`, label: view.readiness >= target ? `Target ${target}% reached` : `${target - view.readiness} points to the ${target}% target` }
      : { kicker: 'Certification calls', value: cert.length, label: cert.some((c) => c.passed) ? 'Passed' : 'One scored call to pass' },
  ];
}

/** "Good morning", "Good afternoon" or "Good evening", for the greeting on the home pages. */
export function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function initials(name) {
  return name
    .split(' ')
    .map((x) => x[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function when(at) {
  const d = dayjs(at);
  if (d.isSame(dayjs(), 'day')) return `Today, ${d.format('HH:mm')}`;
  if (d.isSame(dayjs().subtract(1, 'day'), 'day')) return `Yesterday, ${d.format('HH:mm')}`;
  return d.format('D MMM, HH:mm');
}

// ---- The Activity log (ActivityLog boards, 17 Dec 2026) -----------------------------

/** What an entry did: its pill, and whether it is a change, learner activity or a sign-in. */
export const DID = {
  approved: { label: 'Approved', tone: 'info', none: 'Nobody approved anything' },
  changed: { label: 'Changed', tone: 'mist', none: 'Nobody changed anything' },
  proposed: { label: 'Proposed', tone: 'new', none: 'Nothing was proposed' },
  removed: { label: 'Removed', tone: 'warn', none: 'Nobody removed anyone or anything' },
  invited: { label: 'Invited', tone: 'good', none: 'Nobody was invited' },
  added: { label: 'Added', tone: 'good', none: 'Nothing was added' },
  rejected: { label: 'Rejected', tone: 'new', none: 'Nobody rejected anything' },
  checked: { label: 'Checked', tone: 'new' },
  sent: { label: 'Sent', tone: 'new' },
  finished: { label: 'Finished', tone: 'good', group: 'learner' },
  asked: { label: 'Asked', tone: 'new', group: 'learner' },
  shared: { label: 'Shared', tone: 'new', group: 'learner' },
  signin: { label: 'Signed in', tone: 'new', group: 'signin' },
  demo: { label: 'Prototype', tone: 'new', group: 'signin' },
  refused: { label: 'Refused', tone: 'bad', group: 'failed' },
  stopped: { label: 'Stopped', tone: 'bad', group: 'failed' },
};

/** The entries the signed-in admin may see: a Company Admin only their own company's. */
export function logFor(state) {
  if (state.role === 'super_admin') return state.activity;
  const company = PERSONAS[state.role]?.company;
  return state.activity.filter((a) => a.company === company);
}

/** "Super Admin", "Company Admin · Mera Work" or "Automatic". */
export function roleText(entry, state) {
  if (entry.role === 'system') return 'Automatic';
  const company = state && entry.role !== 'super_admin' && state.companies.find((c) => c.id === entry.company)?.name;
  return [ROLE_LABEL[entry.role], company].filter(Boolean).join(' · ');
}

/** The update or module an entry is about, as it stands now: waiting, approved, rejected … */
export function entryState(state, entry) {
  const product = state.products.find((p) => p.id === entry.productId);
  if (entry.updateId) {
    const u = product?.updates.find((x) => x.id === entry.updateId);
    if (!u) return null;
    return u.status === 'pending' ? 'waiting' : u.undone ? 'undone' : u.status;
  }
  // Only an entry that put something up for review can be waiting; an approval never is
  if (entry.did !== 'proposed' && entry.did !== 'added') return null;
  if (entry.moduleTitle) {
    const m = product?.modules.find((x) => x.title === entry.moduleTitle);
    return m && (m.status === 'review' ? 'waiting' : 'approved');
  }
  if (entry.step === 'plan') return product?.stage === 'plan_ready' ? 'waiting' : 'approved';
  if (entry.step === 'review') return product?.step === 'review' ? 'waiting' : 'approved';
  if (entry.trackId && !entry.productId) {
    const t = state.library.find((x) => x.id === entry.trackId);
    return t?.status === 'review' ? 'waiting' : null;
  }
  return null;
}

/** The result as it is now: a change that was waiting and has been decided since says so. */
export function entryResult(state, entry) {
  const now = entryState(state, entry);
  if (['approved', 'rejected'].includes(entry.did) || !/waiting for (your )?review/i.test(entry.result ?? '')) return entry.result;
  if (now === 'approved') return 'Approved since';
  if (now === 'undone') return 'Approved, then undone';
  if (now === 'rejected') return 'Rejected since';
  if (now === 'withdrawn') return 'Withdrawn since';
  return entry.result;
}

/** The words that differ, for the marks in "What changed": [{ text, changed }] for each side. */
export function wordDiff(before, after) {
  const a = before.split(/(\s+)/).filter(Boolean);
  const b = after.split(/(\s+)/).filter(Boolean);
  const len = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) len[i][j] = a[i] === b[j] ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1]);
  }
  const sides = [[], []];
  const push = (side, text, changed) => {
    const list = sides[side];
    const last = list[list.length - 1];
    if (last && last.changed === changed) last.text += text;
    else list.push({ text, changed });
  };
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      push(0, a[i], false);
      push(1, b[j], false);
      i += 1;
      j += 1;
    } else if (j >= b.length || (i < a.length && len[i + 1][j] >= len[i][j + 1])) {
      push(0, a[i], true);
      i += 1;
    } else {
      push(1, b[j], true);
      j += 1;
    }
  }
  // One space between two changed words is part of the change, not a gap in the mark
  return sides.map((list) =>
    list.reduce((out, part, k) => {
      const join = !part.changed && /^\s+$/.test(part.text) && list[k - 1]?.changed && list[k + 1]?.changed;
      const p = join ? { ...part, changed: true } : { ...part };
      const last = out[out.length - 1];
      if (last && last.changed === p.changed) last.text += p.text;
      else out.push(p);
      return out;
    }, []),
  );
}
