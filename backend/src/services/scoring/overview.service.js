/**
 * Admin Panel home (TrainIQ UI, Phase 3): what needs the admin, learners by stage,
 * this week's figures and who may need help.
 * Scope: a super admin sees every company (or the one chosen); a company admin their
 * own company; a product manager their own company's learners of their products.
 */
import prisma from '../../config/database.js';
import config from '../../config/index.js';
import { ADMIN_ROLES, ROLES, USER_STATUS } from '../../config/roles.js';
import { istPeriodStart } from '../../utils/time.js';
import { signupEnabled } from '../auth/signup.service.js';
import { accessibleProductIds } from '../users/access.service.js';
import { openEnrollment, programOpenTo, PROGRAM_OPEN_SELECT } from '../users/policy.js';
import { STATUS_SELECT, withStatusFields } from '../admin/productStatus.service.js';
import { waitingFor } from '../admin/waiting.service.js';
import { learnerReadiness, validCertificate } from './certificate.service.js';

const DAY = 24 * 60 * 60 * 1000;

// F-23: the whole overview is cached for 60 s per user and scope. Readiness is still worked out
// one learner at a time (learnerReadiness), so the admin Home must not run it on every visit.
const CACHE_TTL = 60 * 1000;
const cache = new Map();

/** The cache key: one entry per user and chosen company ("all" when none is chosen). */
export function cacheKey(user, orgId) {
  return `${user.id}:${orgId || 'all'}`;
}

/** "Ready to go live" items: products whose every module is approved (step "ready"), F-23. */
export function goLiveItems(products) {
  return products
    .filter((p) => p.step === 'ready')
    .map((p) => ({
      kind: 'go_live', product: p.name, productId: p.id,
      title: 'Ready to go live', text: 'Every module is approved · choose who learns it and send the invitations',
      // Waiting since the last module was approved
      since: (p.modules || []).reduce((t, m) => (m.readyAt && (!t || m.readyAt > t) ? m.readyAt : t), null),
    }));
}

/** AI spend per active learner, rounded to cents; null when nobody was active (F-23). */
export function perLearner(usd, activeLearners) {
  if (!activeLearners) return null;
  return Math.round((usd / activeLearners) * 100) / 100;
}
export const STAGES = ['not_started', 'learning', 'sales', 'practise', 'certification', 'certified'];

/**
 * The learner's stage, from progress, readiness and certificate. `salesComplete` is false
 * while a product with Sales training has topics left (true for products without it).
 */
export function stageOf({ lessonsComplete, courseComplete, salesComplete = true, overall, passMark, certified }) {
  if (certified) return 'certified';
  if (!lessonsComplete) return 'not_started';
  if (!courseComplete) return 'learning';
  if (!salesComplete) return 'sales';
  if (overall !== null && overall !== undefined && overall >= passMark) return 'certification';
  return 'practise';
}

function daysAgo(date, now = Date.now()) {
  return date ? Math.floor((now - new Date(date).getTime()) / DAY) : null;
}

export async function scopeFor(user, orgId) {
  const isSuper = user.role === ROLES.SUPER_ADMIN;
  const orgIds = isSuper ? (orgId ? [orgId] : null) : [user.organization_id];
  const productIds = user.role === ROLES.PRODUCT_MANAGER ? await accessibleProductIds(user) : null;
  return { isSuper, orgIds, productIds };
}

/** Items waiting for the admin, oldest first. */
async function actionItems(user, { isSuper, orgIds, productIds }) {
  const items = [];
  const now = Date.now();
  const productWhere = productIds
    ? { id: { in: productIds } }
    : isSuper
      // A chosen company: the products it owns and those assigned to it (F-23)
      ? (orgIds ? { OR: [{ organization_id: { in: orgIds } }, { companies: { some: { organization_id: { in: orgIds } } } }] } : {})
      : { organization_id: user.organization_id };
  {
    const products = (await prisma.products.findMany({ where: productWhere, select: { id: true, name: true, ...STATUS_SELECT } })).map((p) => withStatusFields(p));
    // Only a Super Admin can go live, so it is not a Product Manager's action (P3)
    if (user.role !== ROLES.PRODUCT_MANAGER) items.push(...goLiveItems(products));
    // G-06: quiz questions, lesson drafts, objections and certification buyers, each with its place (at).
    // Questions to fix have their own item below
    for (const [pid, todo] of await waitingFor(products)) {
      const product = products.find((p) => p.id === pid).name;
      items.push(...todo.filter((t) => t.kind !== 'quiz_fix').map(({ kind, title, text, since, at }) => ({ kind, product, productId: pid, title, text, since, at })));
    }
    const ids = products.map((p) => p.id);
    const name = (id) => products.find((p) => p.id === id)?.name || '';
    if (ids.length) {
      // Modules written and waiting for review: outline approved, no lesson still planned
      const modules = await prisma.modules.findMany({
        where: { status: 'outline_approved', program: { product_id: { in: ids } }, lessons: { some: {}, none: { status: 'planned' } } },
        select: { id: true, title: true, sort_order: true, approved_at: true, created_at: true, program: { select: { product_id: true } } },
        orderBy: { sort_order: 'asc' },
      }).catch(() => []);
      for (const m of modules) {
        items.push({
          kind: 'module_review', product: name(m.program.product_id), productId: m.program.product_id,
          title: `Module ${m.sort_order} is ready for review`,
          text: m.title, since: m.approved_at || m.created_at,
        });
      }
      // Draft outline waiting for approval
      const drafts = await prisma.modules.groupBy({
        by: ['program_id'], where: { status: 'draft', program: { product_id: { in: ids } } }, _count: { _all: true }, _min: { created_at: true },
      });
      if (drafts.length) {
        const programs = await prisma.programs.findMany({ where: { id: { in: drafts.map((d) => d.program_id) } }, select: { id: true, product_id: true } });
        for (const d of drafts) {
          const pid = programs.find((p) => p.id === d.program_id)?.product_id;
          items.push({
            kind: 'plan_approval', product: name(pid), productId: pid,
            title: 'Course plan ready', text: `${d._count._all} modules planned · the build waits until you approve it`, since: d._min.created_at,
          });
        }
      }
      // Quiz questions flagged by the automatic check
      const flagged = await prisma.questions.groupBy({
        by: ['module_id'], where: { status: 'flagged', module: { program: { product_id: { in: ids } } } }, _count: { _all: true }, _min: { created_at: true },
      });
      if (flagged.length) {
        const mods = await prisma.modules.findMany({ where: { id: { in: flagged.map((f) => f.module_id) } }, select: { id: true, program: { select: { product_id: true } } } });
        const byProduct = new Map();
        for (const f of flagged) {
          const pid = mods.find((m) => m.id === f.module_id)?.program.product_id;
          const cur = byProduct.get(pid) || { n: 0, since: f._min.created_at };
          cur.n += f._count._all;
          if (f._min.created_at < cur.since) cur.since = f._min.created_at;
          byProduct.set(pid, cur);
        }
        for (const [pid, v] of byProduct) {
          items.push({
            kind: 'questions', product: name(pid), productId: pid,
            title: `${v.n} quiz question${v.n === 1 ? '' : 's'} to fix`, text: 'Flagged by the automatic check · kept out of the quiz', since: v.since,
          });
        }
      }
      // Proposed updates from website changes
      const updates = await prisma.content_updates.groupBy({
        by: ['product_id'], where: { status: 'pending', product_id: { in: ids } }, _count: { _all: true }, _min: { created_at: true },
      });
      for (const u of updates) {
        items.push({
          kind: 'updates', product: name(u.product_id), productId: u.product_id,
          title: `${u._count._all} proposed update${u._count._all === 1 ? '' : 's'} to approve`, text: 'From changes on the product website', since: u._min.created_at,
        });
      }
    }
  }

  // G-06 (28 Dec 2026): old sign-ups that still wait show only while sign-up is on
  if (user.role !== ROLES.PRODUCT_MANAGER && (await signupEnabled())) {
    const orgWhere = orgIds ? { organization_id: { in: orgIds } } : {};
    const signups = await prisma.users.findMany({
      where: { ...orgWhere, status: USER_STATUS.PENDING, ...(isSuper && !orgIds ? { organization_id: user.organization_id } : {}) },
      select: { id: true, name: true, email_verified_at: true, source: true, created_at: true, organization: { select: { name: true } } },
      orderBy: { created_at: 'asc' }, take: 10,
    });
    for (const s of signups) {
      items.push({
        kind: 'signup', product: s.organization.name, userId: s.id,
        title: `${s.name} is waiting for approval`,
        text: s.source === 'self_signup' && !s.email_verified_at ? 'Signed up · email not verified yet' : 'Signed up · waiting for your approval',
        since: s.created_at,
      });
    }
  }

  return items
    .map((i) => ({ ...i, waitingDays: daysAgo(i.since, now) }))
    .sort((a, b) => new Date(a.since || 0) - new Date(b.since || 0));
}

export async function adminOverview(user, { orgId } = {}) {
  const key = cacheKey(user, orgId);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL) return hit.data;
  const data = await buildOverview(user, { orgId });
  cache.set(key, { at: Date.now(), data });
  return data;
}

async function buildOverview(user, { orgId } = {}) {
  const scope = await scopeFor(user, orgId);
  const { orgIds, productIds } = scope;
  const now = Date.now();
  const weekAgo = new Date(now - 7 * DAY);
  // The IST month, as the AI caps count it (F-23: was the server's local month)
  const monthStart = istPeriodStart('month');

  const learners = await prisma.users.findMany({
    where: {
      role: { notIn: ADMIN_ROLES },
      status: { not: USER_STATUS.DISABLED },
      ...(orgIds ? { organization_id: { in: orgIds } } : {}),
      ...(productIds ? { enrollments: { some: { program: { product_id: { in: productIds } } } } } : {}),
    },
    select: {
      id: true, name: true, email: true, role: true, status: true, last_login_at: true, created_at: true, organization_id: true,
      organization: { select: { name: true } },
      enrollments: {
        where: { program: { type: 'sales', ...(productIds ? { product_id: { in: productIds } } : {}) } },
        // Every course, oldest first: a learner stays enrolled when their company loses a course, so the
        // first one may be closed to them (openEnrollment below)
        select: { program_id: true, program: { select: { name: true, settings: true, product_id: true, ...PROGRAM_OPEN_SELECT } } },
        orderBy: { created_at: 'asc' },
      },
    },
    orderBy: { name: 'asc' },
  });

  const ids = learners.map((l) => l.id);
  const [lessonsWeek, attempts, practiceWeek] = ids.length ? await Promise.all([
    prisma.lesson_progress.count({ where: { user_id: { in: ids }, completed_at: { gte: weekAgo } } }),
    prisma.quiz_attempts.findMany({
      where: { user_id: { in: ids }, submitted_at: { not: null } },
      select: { user_id: true, module_id: true, passed: true, submitted_at: true, module: { select: { sort_order: true, program_id: true } } },
      orderBy: { submitted_at: 'asc' },
    }),
    prisma.roleplay_sessions.groupBy({
      by: ['user_id'], where: { user_id: { in: ids }, mode: 'practice', is_preview: false, started_at: { gte: weekAgo }, turns: { some: { speaker: 'learner' } } }, _count: { _all: true },
    }),
  ]) : [0, [], []];

  // First tries this week: the first submitted attempt of each learner and module
  const firstTry = new Map();
  for (const a of attempts) {
    const k = `${a.user_id}:${a.module_id}`;
    if (!firstTry.has(k)) firstTry.set(k, a);
  }
  const firstThisWeek = [...firstTry.values()].filter((a) => a.submitted_at >= weekAgo);
  const quizFirstPass = firstThisWeek.length ? Math.round((firstThisWeek.filter((a) => a.passed).length / firstThisWeek.length) * 100) : null;

  const rows = await Promise.all(learners.map(async (l) => {
    const enrolment = openEnrollment(l);
    let stage = 'not_started';
    let current = null;
    let lastLesson = null;
    if (enrolment) {
      const [{ view, readiness }, cert] = await Promise.all([learnerReadiness(l, enrolment.program_id), validCertificate(l.id, enrolment.program_id)]);
      const passMark = Number(enrolment.program.settings?.overall_pass_mark) || 80;
      stage = stageOf({
        lessonsComplete: view.totals.lessonsComplete,
        courseComplete: view.totals.modules > 0 && view.totals.modulesComplete === view.totals.modules,
        salesComplete: !view.sales || view.sales.complete,
        overall: readiness.overall,
        passMark,
        certified: !!cert,
      });
      const mods = view.modules || [];
      current = mods.find((m) => !m.complete) || null;
      lastLesson = await prisma.lesson_progress.findFirst({ where: { user_id: l.id }, orderBy: { completed_at: 'desc' }, select: { completed_at: true } });
    }
    return { l, stage, current, lastLesson: lastLesson?.completed_at || null, programId: enrolment?.program_id || null };
  }));

  const counts = Object.fromEntries(STAGES.map((s) => [s, rows.filter((r) => r.stage === s).length]));
  const inPractise = rows.filter((r) => r.stage === 'practise').length;
  const practiceCalls = practiceWeek.reduce((n, p) => n + p._count._all, 0);

  // Who may need help: no sign-in yet, no course, stuck on a module, or a quiz failed twice
  const help = [];
  for (const r of rows) {
    const { l } = r;
    if (r.stage === 'certified') continue;
    const failed = new Map();
    const openCourses = new Set(l.enrollments.filter((e) => programOpenTo(e.program, l.organization_id)).map((e) => e.program_id));
    for (const a of attempts) {
      if (a.user_id !== l.id || !openCourses.has(a.module?.program_id)) continue;
      if (a.passed) failed.set(a.module_id, -1);
      else if (failed.get(a.module_id) !== -1) failed.set(a.module_id, (failed.get(a.module_id) || 0) + 1);
    }
    const worst = [...failed.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1])[0];
    let reason = null;
    let weight = 0;
    if (!l.last_login_at) { reason = 'Has not signed in yet'; weight = daysAgo(l.created_at, now) || 0; }
    else if (!r.programId) {
      // Never had one, or their company lost it
      if (daysAgo(l.created_at, now) >= 3) { reason = 'Has no course'; weight = daysAgo(l.created_at, now); }
    } else if (worst) {
      const mod = attempts.find((a) => a.module_id === worst[0])?.module;
      reason = `Module ${mod?.sort_order ?? ''} quiz not passed after ${worst[1]} tries`; weight = 30 + worst[1];
    } else if (r.stage === 'learning' && r.lastLesson && daysAgo(r.lastLesson, now) >= 7) {
      reason = `No lesson finished for ${daysAgo(r.lastLesson, now)} days${r.current ? ` · on module ${r.current.sort_order}` : ''}`; weight = daysAgo(r.lastLesson, now);
    } else if (r.stage === 'not_started' && daysAgo(l.created_at, now) >= 3) {
      reason = `Signed in but has not started in ${daysAgo(l.created_at, now)} days`; weight = daysAgo(l.created_at, now);
    }
    if (reason) {
      help.push({
        id: l.id, name: l.name, email: l.email, company: l.organization.name, stage: r.stage, reason, weight,
        programId: r.programId, sameCompany: l.organization_id === user.organization_id,
      });
    }
  }
  help.sort((a, b) => b.weight - a.weight);

  const activeMonth = rows.filter((r) => r.l.last_login_at && new Date(r.l.last_login_at) >= monthStart).length;

  // Learners per product, for the Home's products table (F-23): those who can still open its course
  const learnersByProduct = {};
  for (const l of learners) {
    const open = new Set(l.enrollments.filter((e) => programOpenTo(e.program, l.organization_id)).map((e) => e.program.product_id));
    for (const productId of open) learnersByProduct[productId] = (learnersByProduct[productId] || 0) + 1;
  }

  // AI spend this IST month, for the Super Admin only; for the chosen company when there is one (F-23)
  let ai;
  if (scope.isSuper) {
    const spend = await prisma.ai_usage_log.aggregate({
      where: { environment: config.env, created_at: { gte: monthStart }, ...(orgIds ? { organization_id: { in: orgIds } } : {}) },
      _sum: { cost_usd: true },
    });
    const monthUsd = Number(spend._sum.cost_usd || 0);
    ai = { monthUsd, perActiveLearnerUsd: perLearner(monthUsd, activeMonth) };
  }

  return {
    scope: { orgId: orgId || null, all: scope.isSuper && !orgId },
    actions: await actionItems(user, scope),
    stages: { counts, total: rows.length },
    week: {
      active: rows.filter((r) => r.l.last_login_at && new Date(r.l.last_login_at) >= weekAgo).length,
      activeMonth,
      invited: rows.length,
      lessons: lessonsWeek,
      quizFirstPass,
      quizFirstTries: firstThisWeek.length,
      practiceCallsPerLearner: inPractise ? Math.round((practiceCalls / inPractise) * 10) / 10 : null,
      practiceCalls,
    },
    help: help.slice(0, 6).map(({ weight, ...h }) => h),
    // Stage of every learner in scope, for the People list
    stageByUser: Object.fromEntries(rows.map((r) => [r.l.id, r.stage])),
    learnersByProduct,
    ...(ai ? { ai } : {}),
  };
}
