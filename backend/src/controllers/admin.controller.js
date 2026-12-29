import prisma from '../config/database.js';
import config from '../config/index.js';
import { USER_STATUS } from '../config/roles.js';
import { istPeriodStart } from '../utils/time.js';
import { budgetCaps } from '../ai/budget.js';
import { QUEUES } from '../queues/index.js';
import AppError from '../utils/AppError.js';
import catchAsync from '../utils/catchAsync.js';
import { reviewContentUpdate as reviewUpdate } from '../services/sync/syncChanges.service.js';
import * as keepUpToDate from '../services/sync/updateRevisions.service.js';
import { setPendingMove } from '../services/sync/pageMoves.service.js';
import { enqueue } from '../queues/enqueue.js';
import { capture } from '../services/activity-log/activity-log.service.js';
import { accessibleProductIds } from '../services/users/access.service.js';
import { adminOverview } from '../services/scoring/overview.service.js';
import { defaultProgramSettings } from '../config/programDefaults.js';
import { QUIZ_PASS_MARK } from '../services/quiz/quiz.service.js';
import { canManageUser, orgWhere, productOrgWhere } from '../services/users/policy.js';
import * as productStatus from '../services/admin/productStatus.service.js';
// Retired in F-23 (19 Dec 2026): the admin Home uses GET /admin/overview (services/scoring/overview.service.js),
// which has every company, the six learner stages and real help reasons. Kept for reference;
// see docs/super-admin/features/F-23-admin-home.md.
// import * as dashboard from '../services/admin/dashboard.service.js';

/** AI cost page data: spend today and this month, by route, plus daily spend for the last 14 days (doc 09 step 6.4). */
export const aiUsage = catchAsync(async (req, res) => {
  const result = {};
  const caps = await budgetCaps();
  // Fourteen whole IST days, today included; a day without AI calls counts as 0
  const days = Array.from({ length: 14 }, (_, i) => new Date(istPeriodStart('day').getTime() - (13 - i) * 86_400_000));
  const rows = await prisma.$queryRaw`
    SELECT to_char(date_trunc('day', created_at AT TIME ZONE 'Asia/Kolkata'), 'YYYY-MM-DD') AS day,
           SUM(cost_usd)::float AS cost_usd, COUNT(*)::int AS calls
    FROM ai_usage_log
    WHERE environment = ${config.env} AND created_at >= ${days[0]}
    GROUP BY 1 ORDER BY 1`;
  const byDay = new Map(rows.map((r) => [r.day, r]));
  result.daily = days.map(istDate).map((day) => byDay.get(day) || { day, cost_usd: 0, calls: 0 });
  for (const period of ['day', 'month']) {
    const since = istPeriodStart(period);
    const rows = await prisma.ai_usage_log.groupBy({
      by: ['route', 'model', 'status'],
      where: { environment: config.env, created_at: { gte: since } },
      _sum: { cost_usd: true, input_tokens: true, output_tokens: true, cached_tokens: true },
      _count: { _all: true },
    });
    result[period] = {
      since,
      totalUsd: rows.reduce((n, r) => n + Number(r._sum.cost_usd || 0), 0),
      capUsd: caps[period],
      byRoute: rows.map((r) => ({
        route: r.route,
        model: r.model,
        status: r.status,
        calls: r._count._all,
        costUsd: Number(r._sum.cost_usd || 0),
        inputTokens: r._sum.input_tokens || 0,
        outputTokens: r._sum.output_tokens || 0,
        cachedTokens: r._sum.cached_tokens || 0,
      })),
    };
  }
  result.range = await usageInRange(req.validated || {});
  res.json({ success: true, keyAlias: config.ai.keyAlias, environment: config.env, ...result });
});

// Routes a learner's own use triggers; every other route is course building (doc 15, Phase 5)
const LEARNER_ROUTES = new Set([
  'assistant_answer', 'roleplay_practice', 'roleplay_certification', 'score_practice', 'score_certification', 'practice_persona',
  'drill_customer', 'drill_feedback',
]);
const IST = '+05:30';
const istDate = (d) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);

/** Sums rows grouped by [key, route] into one entry per key, split into learner use and building. */
function sumBy(rows, key) {
  const out = new Map();
  for (const r of rows) {
    const id = r[key] || null;
    const e = out.get(id) || { id, calls: 0, costUsd: 0, learnerUsd: 0, buildUsd: 0 };
    const cost = Number(r._sum.cost_usd || 0);
    e.calls += r._count._all;
    e.costUsd += cost;
    if (LEARNER_ROUTES.has(r.route)) e.learnerUsd += cost;
    else e.buildUsd += cost;
    out.set(id, e);
  }
  return [...out.values()].sort((a, b) => b.costUsd - a.costUsd);
}

/**
 * AI spend for a date range (IST days, both ends included; default this month so far),
 * by company, by product and by route (doc 15, Phase 5). Calls logged before 8 Dec
 * carry no company or product and are shown as "Unassigned".
 */
async function usageInRange({ from, to }) {
  const today = istDate(new Date());
  const toDay = to || today;
  const fromDay = from || `${toDay.slice(0, 8)}01`;
  if (fromDay > toDay) throw new AppError('The start date is after the end date.', 422);
  const where = {
    environment: config.env,
    created_at: { gte: new Date(`${fromDay}T00:00:00${IST}`), lt: new Date(new Date(`${toDay}T00:00:00${IST}`).getTime() + 86_400_000) },
  };
  const group = (by) => prisma.ai_usage_log.groupBy({
    by, where, _sum: { cost_usd: true, input_tokens: true, output_tokens: true, cached_tokens: true }, _count: { _all: true },
  });
  const [orgRows, productRows, routeRows] = await Promise.all([
    group(['organization_id', 'route']),
    group(['product_id', 'route']),
    group(['route', 'model', 'status']),
  ]);
  const byCompany = sumBy(orgRows, 'organization_id');
  const byProduct = sumBy(productRows, 'product_id');

  const [orgs, products] = await Promise.all([
    prisma.organizations.findMany({ where: { id: { in: byCompany.map((c) => c.id).filter(Boolean) } }, select: { id: true, name: true } }),
    prisma.products.findMany({
      where: { id: { in: byProduct.map((p) => p.id).filter(Boolean) } },
      select: { id: true, name: true, organization: { select: { name: true } } },
    }),
  ]);
  const orgName = new Map(orgs.map((o) => [o.id, o.name]));
  const product = new Map(products.map((p) => [p.id, p]));

  return {
    from: fromDay,
    to: toDay,
    totalUsd: byCompany.reduce((n, c) => n + c.costUsd, 0),
    calls: byCompany.reduce((n, c) => n + c.calls, 0),
    byCompany: byCompany.map((c) => ({ ...c, name: c.id ? orgName.get(c.id) || 'Deleted company' : null })),
    byProduct: byProduct.map((p) => ({
      ...p,
      name: p.id ? product.get(p.id)?.name || 'Deleted product' : null,
      owner: p.id ? product.get(p.id)?.organization?.name || null : null,
    })),
    byRoute: routeRows.map((r) => ({
      route: r.route,
      model: r.model,
      status: r.status,
      calls: r._count._all,
      costUsd: Number(r._sum.cost_usd || 0),
      inputTokens: r._sum.input_tokens || 0,
      outputTokens: r._sum.output_tokens || 0,
      cachedTokens: r._sum.cached_tokens || 0,
    })).sort((a, b) => b.costUsd - a.costUsd),
  };
}

/** "Re-sync now" button (doc 10 E2 fallback): queues a website sync for one product. */
export const runSyncNow = catchAsync(async (req, res) => {
  const product = await prisma.products.findFirst({ where: { id: req.params.productId, ...orgWhere(req.user) } });
  if (!product) throw new AppError('Product not found.', 404);
  // Kept on the product until a check finishes, so a retry at night still pairs the pages
  if (req.body?.moved_from) await setPendingMove(product.id, req.body.moved_from);
  const jobId = await enqueue(
    QUEUES.WEBSITE_SYNC,
    'website-sync',
    { productId: product.id, initial: false, requestedBy: req.user.id },
    {
      jobId: `sync-${product.id}-${Date.now()}`,
      // A second click joins the check that waits or runs. After a move, a running check may have started with the
      // old address, so one more follows it.
      deduplication: { id: `sync-${product.id}`, ...(req.body?.moved_from ? { keepLastIfActive: true } : {}) },
    },
  );
  res.status(202).json({ success: true, jobId });
});

/** Self-registered users waiting for approval. */
export const pendingUsers = catchAsync(async (req, res) => {
  const users = await prisma.users.findMany({
    where: { ...orgWhere(req.user), status: USER_STATUS.PENDING },
    select: { id: true, name: true, email: true, source: true, email_verified_at: true, created_at: true },
    orderBy: { created_at: 'asc' },
  });
  res.json({ success: true, users });
});

export const approveUser = catchAsync(async (req, res) => {
  const user = await prisma.users.findFirst({
    where: { id: req.params.userId, ...orgWhere(req.user) },
  });
  if (!user) throw new AppError('User not found.', 404);
  if (!canManageUser(req.user, user)) throw new AppError('You cannot approve this user.', 403);
  if (user.status !== USER_STATUS.PENDING) throw new AppError('This user is not waiting for approval.', 409);
  if (user.source === 'self_signup' && !user.email_verified_at) {
    throw new AppError('This person has not verified their email yet.', 409);
  }
  await prisma.users.update({
    where: { id: user.id },
    data: { status: USER_STATUS.ACTIVE, approved_by: req.user.id, approved_at: new Date() },
  });
  await capture(user.organization_id, req.user.id, 'APPROVE', 'USER', user.id, user.name, { status: user.status }, { status: USER_STATUS.ACTIVE });
  res.json({ success: true });
});

/** Sign-up switch and which products are open (published) for sign-up and learning. */
export const signupSettings = catchAsync(async (req, res) => {
  const setting = await prisma.app_settings.findUnique({ where: { key: 'signup_enabled' } });
  const products = await prisma.products.findMany({
    where: orgWhere(req.user),
    select: { id: true, name: true, status: true },
    orderBy: { name: 'asc' },
  });
  res.json({ success: true, enabled: setting ? setting.value === true : config.signup.enabledDefault, products });
});

export const updateSignupSetting = catchAsync(async (req, res) => {
  const old = await prisma.app_settings.findUnique({ where: { key: 'signup_enabled' } });
  await prisma.app_settings.upsert({
    where: { key: 'signup_enabled' },
    create: { key: 'signup_enabled', value: req.body.enabled, updated_by: req.user.id },
    update: { value: req.body.enabled, updated_by: req.user.id },
  });
  // It is a setting of the whole app, so it is kept under the admin's own company
  const org = req.user.organization_id;
  await capture(org, req.user.id, 'UPDATE', 'SETTINGS', org, 'Public sign-up', { enabled: old ? old.value === true : config.signup.enabledDefault }, { enabled: req.body.enabled });
  res.json({ success: true, enabled: req.body.enabled });
});

/** Sets a live product back to draft (8A: the route takes nothing else). Learners who have the course keep it. */
export const updateProductStatus = catchAsync(async (req, res) => {
  const product = await prisma.products.findFirst({ where: { id: req.params.productId, ...orgWhere(req.user) } });
  if (!product) throw new AppError('Product not found.', 404);
  const updated = await prisma.products.update({ where: { id: product.id }, data: { status: req.body.status } });
  await capture(product.organization_id, req.user.id, 'UPDATE', 'PRODUCT', product.id, product.name, { status: product.status }, { status: updated.status });
  res.json({ success: true, product: { id: updated.id, name: updated.name, status: updated.status } });
});

/** Daily-sync approval queue, with the latest sync runs. */
export const contentUpdates = catchAsync(async (req, res) => {
  // Product managers see the updates of their assigned products only
  // ?productId= narrows it to one product (the product page, doc 15 Phase 4)
  const accessible = await accessibleProductIds(req.user);
  const productIds = req.validated?.productId ? accessible.filter((id) => id === req.validated.productId) : accessible;
  const scope = { product_id: { in: productIds }, product: productOrgWhere(req.user) };
  const [updates, runs, counts] = await Promise.all([
    prisma.content_updates.findMany({
      where: { ...scope, status: req.validated?.status || 'pending' },
      include: { product: { select: { name: true } } },
      orderBy: { created_at: 'desc' },
      take: 200,
    }),
    prisma.sync_runs.findMany({ where: { product_id: { in: productIds } }, orderBy: { started_at: 'desc' }, take: 10 }),
    prisma.content_updates.groupBy({ by: ['status'], where: scope, _count: { _all: true } }),
  ]);
  res.json({
    success: true,
    updates,
    runs,
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])),
  });
});

/** G-06: the decision on an update is logged under the company of its product, not the admin's own. */
async function logDecision(user, update, decision, counts = {}) {
  const product = await prisma.products.findUnique({ where: { id: update.product_id }, select: { organization_id: true } });
  await capture(product?.organization_id, user.id, decision === 'approved' ? 'APPROVE' : 'REJECT', 'CONTENT_UPDATE', update.id,
    update.summary || update.url, { status: 'pending' }, { status: decision, ...counts });
}

/** Approve or reject one daily-sync item (doc 09 step 6.5). */
export const reviewContentUpdate = catchAsync(async (req, res) => {
  const result = await reviewUpdate({
    id: req.params.id,
    decision: req.body.decision,
    userId: req.user.id,
    organizationId: req.user.organization_id,
  });
  await logDecision(req.user, result.update, req.body.decision);
  res.json({ success: true, ...result });
});

/** Admin Panel home: actions, learners by stage, this week, who may need help. */
export const overview = catchAsync(async (req, res) => {
  res.json({ success: true, ...(await adminOverview(req.user, { orgId: req.user.role === 'super_admin' ? req.query.orgId : undefined })) });
});

/** Settings page (read only): AI limits, per-learner daily limits and the rules new products start with. */
export const settingsOverview = catchAsync(async (req, res) => {
  const signup = await prisma.app_settings.findUnique({ where: { key: 'signup_enabled' } });
  const defaults = defaultProgramSettings('');
  res.json({
    success: true,
    ai: { dailyUsd: config.ai.caps.dailyUsd, monthlyUsd: config.ai.caps.monthlyUsd },
    limits: config.limits,
    rules: {
      quizPassMark: QUIZ_PASS_MARK,
      strictOrder: defaults.strict_order,
      overallPassMark: defaults.overall_pass_mark,
      certRequired: defaults.cert_required_personas,
      practiceNeedsCourse: true,
      pilotCertificates: true,
    },
    signupEnabled: signup ? signup.value === true : config.signup.enabledDefault,
  });
});

/** Org filter for update decisions: a Super Admin works across companies. */
const updateOrg = (user) => (user.role === 'super_admin' ? null : user.organization_id);

/** One list for the product page: sources, then every change, newest first (F-16). */
export const productUpdates = catchAsync(async (req, res) => {
  res.json({ success: true, ...(await keepUpToDate.listProductUpdates(req.params.productId)) });
});

/** Starts AI revisions of the lessons a change touches (F-16). Only an admin action starts them. */
export const draftUpdateRevisions = catchAsync(async (req, res) => {
  const out = await keepUpToDate.draftRevisionsForUpdate({
    id: req.params.id,
    organizationId: updateOrg(req.user),
    userId: req.user.id,
    preset: req.body.preset,
    note: req.body.note,
    lessonIds: req.body.lessonIds,
    enqueueRewrite: (data) => enqueue(QUEUES.GENERATE, 'lesson-revision', data, { attempts: 1 }),
  });
  res.status(202).json({ success: true, ...out });
});

/** Approves a change and the revisions picked, then rechecks the questions (F-16). */
export const approveUpdate = catchAsync(async (req, res) => {
  const out = await keepUpToDate.approveUpdateWithRevisions({
    id: req.params.id, organizationId: updateOrg(req.user), userId: req.user.id, revisionIds: req.body.revisionIds,
  });
  await logDecision(req.user, out.update, 'approved', { approvedRevisions: out.approvedRevisions, rejectedRevisions: out.rejectedRevisions });
  res.json({ success: true, ...out });
});

/** Rejects a change and its draft revisions (F-16). */
export const rejectUpdate = catchAsync(async (req, res) => {
  const out = await keepUpToDate.rejectUpdate({ id: req.params.id, organizationId: updateOrg(req.user), userId: req.user.id });
  await logDecision(req.user, out.update, 'rejected', { rejectedRevisions: out.rejectedRevisions });
  res.json({ success: true, ...out });
});

// Retired in F-23 (19 Dec 2026): the admin Home uses GET /admin/overview (services/scoring/overview.service.js),
// which has every company, the six learner stages and real help reasons. Kept for reference;
// see docs/super-admin/features/F-23-admin-home.md.
// /** Dashboard data: learners by stage, action items, who needs help (F-12). */
// export const getDashboard = catchAsync(async (req, res) => {
//   let organizationId = req.user.organization_id;
//
//   // Super Admin can filter by companyId; Company Admin cannot
//   if (req.validated?.companyId) {
//     if (req.user.role !== 'super_admin') {
//       return res.status(403).json({
//         success: false,
//         error: 'You can only view dashboard for your organization',
//       });
//     }
//     organizationId = req.validated.companyId;
//   }
//
//   const data = await dashboard.getDashboardData(organizationId);
//   res.json({ success: true, ...data });
// });

/** Product overview: step and review parts (F-12). */
export const getProductOverview = catchAsync(async (req, res) => {
  const loaded = await prisma.products.findUnique({
    where: { id: req.params.productId },
    select: { id: true, organization_id: true, name: true, slug: true, status: true, created_at: true, ...productStatus.STATUS_SELECT },
  });

  if (!loaded) {
    return res.status(404).json({ success: false, error: 'Product not found' });
  }

  // Access control
  if (req.user.role !== 'super_admin' && loaded.organization_id !== req.user.organization_id) {
    return res.status(403).json({ success: false, error: 'You do not have access to this product' });
  }

  const programId = loaded.programs[0]?.id;
  const [objections, buyers] = await Promise.all([
    prisma.objections.findMany({ where: { product_id: loaded.id, status: 'approved' }, select: { id: true } }),
    programId ? prisma.personas.findMany({ where: { program_id: programId, status: 'approved' }, select: { id: true } }) : [],
  ]);
  const product = { ...productStatus.withStatusFields(loaded), objections, buyers };
  const step = productStatus.productStepInfo(product);
  const reviewParts = productStatus.reviewParts(product);

  res.json({
    success: true,
    product,
    step,
    reviewParts,
  });
});
