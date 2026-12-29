/**
 * Product status calculations: step (Add, Build, Review, Go live, Keep up to date) and review parts.
 * Pure functions derived from frontend/src/pages/admin2/derive/productStep.js.
 * No side effects, fully testable.
 */
import { isStepBusy } from '../products/onboarding.service.js';
import { learnedModules } from '../course/learnedModules.js';

/**
 * Format a timestamp as a readable "when" string.
 * Returns: "just now", "HH:mm", relative time, or "DD MMM YYYY"
 */
function dayWhen(ts) {
  if (!ts) return '';
  const now = new Date();
  const date = new Date(ts);
  const ago = Math.floor((now - date) / 1000);

  if (ago < 3600) return 'just now';
  if (ago < 86400) {
    const h = String(date.getHours()).padStart(2, '0');
    const m = String(date.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  }
  if (ago < 2592000) {
    const days = Math.floor(ago / 86400);
    return days === 1 ? '1 day ago' : `${days} days ago`;
  }
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const d = date.getDate();
  const m = months[date.getMonth()];
  const y = date.getFullYear();
  return `${d} ${m} ${y}`;
}

/**
 * Format waiting time as "< 1 min", "X mins", "X hours", or "DD MMM"
 */
function waitingText(ts) {
  if (!ts) return '';
  const now = new Date();
  const date = new Date(ts);
  const ago = Math.floor((now - date) / 1000);

  if (ago < 60) return '< 1 min';
  if (ago < 3600) return `${Math.floor(ago / 60)} mins`;
  if (ago < 86400) return `${Math.floor(ago / 3600)} hours`;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const d = date.getDate();
  const m = months[date.getMonth()];
  return `${d} ${m}`;
}

/**
 * Where a product stands, in plain words, for the products list.
 * Derives from: step (product.step), stage (product.stage), modules status, updates status.
 * Returns: { tone, step, detail, waiting, key, stage, busy, problem }. `step` is the label on screen;
 * `key` (add | build | review | ready | live) and `stage` are what the screens decide on.
 */
export function productStepInfo(product) {
  const { step: key = null, stage = null, busy = false, problem = null } = product || {};
  return { ...stepText(product), key, stage, busy, problem };
}

function stepText(product) {
  if (!product) return { tone: 'mist', step: 'Unknown', detail: '', waiting: '' };

  const modules = product.modules || [];
  const updates = product.updates || [];
  const n = modules.length;
  const count = (status) => modules.filter((m) => m.status === status).length;
  const pending = updates.filter((u) => u.status === 'pending');

  // Add step: sources are in, the course has not been started
  if (product.step === 'add') {
    return { tone: 'mist', step: 'Add', detail: 'No course yet', waiting: 'You: start the build' };
  }

  // Build step
  if (product.step === 'build') {
    if (product.problem) return { tone: 'warn', step: 'Build', detail: 'The build has stopped', waiting: 'You: try again' };
    if (product.stage === 'planning') {
      return { tone: 'info', step: 'Build', detail: 'Writing the course plan', waiting: 'The AI · a few minutes' };
    }
    if (product.stage === 'reading') {
      return { tone: 'info', step: 'Build', detail: 'Reading the website and documents', waiting: 'The AI · a few minutes' };
    }
    if (product.stage === 'plan_ready') {
      return { tone: 'info', step: 'Build', detail: 'Course plan written', waiting: `Your approval · ${waitingText(product.planReadyAt)}` };
    }
    return { tone: 'info', step: 'Build', detail: `Writing lessons and quizzes: ${count('review')} of ${n} modules`, waiting: 'The AI, on its own' };
  }

  // Review step
  if (product.step === 'review') {
    return { tone: 'warn', step: 'Review', detail: `${count('approved') + count('live')} of ${n} modules approved`, waiting: 'Your review' };
  }

  // Ready step
  if (product.step === 'ready') {
    return { tone: 'info', step: 'Go live', detail: 'Everything is approved', waiting: 'You: go live' };
  }

  // Live step
  const inReview = modules.filter((m) => m.status === 'review');
  // G-06: everything that waits, not only modules and updates. todo: from waiting.service.js. waitingAt: where to do it.
  const list = [
    ...(inReview.length ? [{ title: `Your review of module ${inReview[0].n} · ${waitingText(inReview[0].readyAt)}`, at: { view: 'review' } }] : []),
    ...(pending.length ? [{ title: `${pending.length} proposed update${pending.length === 1 ? '' : 's'}`, at: { view: 'update' } }] : []),
    ...(product.todo || []),
  ];
  const waiting = list.length ? `${list[0].title}${list.length > 1 ? ', and more' : ''}` : 'Nothing';
  return { tone: 'good', step: 'Live', detail: `${count('live')} of ${n} modules live`, waiting, waitingAt: list[0]?.at || null };
}

/**
 * Last change date for a product: from activity log if available, else product created date.
 */
export function productLastChange(product) {
  if (product.updatedAt) return dayWhen(product.updatedAt);
  if (product.createdAt) return dayWhen(product.createdAt);
  return '—';
}

/**
 * Calculate review parts for a product: checklist of what needs reviewing.
 * Returns: { coursePlan, customers, lessons, buyers } with counts and status.
 */
export function reviewParts(product) {
  if (!product) return { coursePlan: {}, customers: {}, lessons: {}, buyers: {} };

  const modules = product.modules || [];
  const objections = product.objections || [];
  const buyers = product.buyers || [];

  return {
    coursePlan: {
      status: product.step === 'review' || product.step === 'live' ? 'done' : 'pending',
      detail: modules.length > 0 ? `${modules.length} modules` : 'No modules yet',
    },
    customers: {
      status: objections.length > 0 ? 'done' : 'pending',
      detail: objections.length > 0 ? `${objections.length} objections` : 'No objections added',
    },
    lessons: {
      status: modules.filter((m) => m.status === 'approved' || m.status === 'live').length === modules.length ? 'done' : 'pending',
      detail: `${modules.filter((m) => m.status === 'approved' || m.status === 'live').length} of ${modules.length} approved`,
    },
    buyers: {
      status: buyers.length > 0 ? 'done' : 'pending',
      detail: buyers.length > 0 ? `${buyers.length} AI buyers` : 'No AI buyers',
    },
  };
}

/** The fields of a product (and its sales course) needed to work out its step. */
export const STATUS_SELECT = {
  status: true,
  onboarding: true,
  programs: {
    where: { type: 'sales' },
    take: 1,
    select: {
      id: true,
      modules: { select: { id: true, kind: true, status: true, sort_order: true, approved_at: true, created_at: true, lessons: { select: { status: true } } } },
    },
  },
  content_updates: { select: { id: true, status: true } },
};

/** The background steps of a build, in the order they run (products.onboarding keys). */
const PREP_STEPS = ['ingest', 'segments', 'objections', 'academy_prep'];

/** Why a build that is not running stopped: { step, error }, or null. The first failure is the cause. */
function buildProblem(onboarding, steps, now) {
  for (const step of steps) {
    const run = onboarding[step];
    // The sources were changed and read again after the build stopped there: that is solved
    if (step === 'academy_prep' && onboarding.ingest?.state === 'done' && onboarding.ingest.finished_at > run?.finished_at) continue;
    if (run?.state === 'failed') return { step, error: run.error || 'This step failed.' };
    if (['queued', 'running'].includes(run?.state) && !isStepBusy(run, now)) {
      return { step, error: 'This step stopped part-way.' };
    }
    // The run that wrote the plan also ends with a stop_reason ("approve it"): that is not a problem
    if (step === 'academy' && run?.stop_reason && !run.result?.outline) return { step, error: run.stop_reason };
  }
  return null;
}

/**
 * Adds what productStepInfo and reviewParts read (step, stage, busy, problem, planReadyAt, modules
 * with n/readyAt and simple statuses, updates) to a product loaded with STATUS_SELECT.
 * Module statuses: draft (plan not approved), building (plan approved, lessons being written),
 * review (lessons written, not published), live (published).
 * Build stages: reading, planning (the AI writes the course plan), plan_ready, writing.
 */
export function withStatusFields(product, now = Date.now()) {
  const all = product.programs?.[0]?.modules || [];
  // P8: Sales modules do not count. A course of only Sales modules keeps them, so it does not look empty.
  const raw = learnedModules(all).length ? learnedModules(all) : all;
  const written = (m) => m.lessons?.length > 0 && m.lessons.every((l) => l.status !== 'planned');
  const modules = raw
    .map((m) => ({
      id: m.id,
      n: m.sort_order,
      readyAt: m.approved_at || m.created_at,
      status: m.status === 'published' ? 'live' : m.status === 'outline_approved' ? (written(m) ? 'review' : 'building') : 'draft',
    }))
    .sort((a, b) => a.n - b.n);
  const has = (s) => modules.some((m) => m.status === s);
  const onboarding = product.onboarding || {};
  const prepBusy = PREP_STEPS.some((s) => isStepBusy(onboarding[s], now));
  const academyBusy = isStepBusy(onboarding.academy, now);
  const busy = prepBusy || academyBusy;
  let step;
  let stage = null;
  let problem = null;
  let planReadyAt = null;
  if (product.status === 'published' && has('live')) step = 'live';
  else if (!modules.length) {
    problem = busy ? null : buildProblem(onboarding, [...PREP_STEPS, 'academy'], now);
    step = busy || problem ? 'build' : 'add';
    if (step === 'build') stage = academyBusy || problem?.step === 'academy' ? 'planning' : 'reading';
  } else if (has('draft')) {
    step = 'build';
    stage = 'plan_ready';
    planReadyAt = raw.reduce((t, m) => (!t || m.created_at < t ? m.created_at : t), null);
  } else if (has('building') || academyBusy) {
    step = 'build';
    stage = 'writing';
    // Plan approved, nothing running and lessons missing: the writing never started (no credit, for example)
    problem = busy ? null : buildProblem(onboarding, ['academy'], now) || { step: 'academy', error: 'The AI has not started writing the lessons.' };
  } else if (has('review')) step = 'review';
  else step = 'ready'; // every module approved; going live publishes the product
  return { ...product, step, stage, busy, problem, planReadyAt, modules, updates: product.content_updates || [] };
}
