/**
 * F-15: certification rules of a product (program settings) and "Go live".
 *
 * Rules live in `programs.settings` (no schema change). Go live is one transaction:
 * rules saved, product published, companies assigned, learners of those companies enrolled.
 * The emails go out after it commits, in the background (sendLiveEmails), and who was told is kept in
 * `settings.go_live.notified_user_ids`, so a second call changes nothing and sends nothing twice.
 */
import { z } from 'zod';
import prisma from '../../config/database.js';
import config from '../../config/index.js';
import logger from '../../config/logger.js';
import { ROLES } from '../../config/roles.js';
import { canAccessProduct } from '../users/policy.js';
import AppError from '../../utils/AppError.js';
import { defaultProgramSettings } from '../../config/programDefaults.js';
import { sendEmail } from '../email/email.service.js';
import { goLiveTemplate } from '../email/templates.js';
import { capture } from '../activity-log/activity-log.service.js';
import { programPassMark } from '../quiz/quiz.service.js';
import { QUEUES } from '../../queues/index.js';
import { enqueue } from '../../queues/enqueue.js';
import { learnedModules } from '../course/learnedModules.js';

export const PASS_MARKS = [60, 80, 100];

/** The rules a Super Admin may change. Every field is optional (a partial update). */
export const rulesSchema = z.object({
  pass_mark: z.number({ error: 'Choose 60, 80 or 100.' }).refine((v) => PASS_MARKS.includes(v), 'The quiz pass mark must be 60, 80 or 100.'),
  overall_pass_mark: z.number({ error: 'Enter a whole number from 50 to 100.' }).int('Enter a whole number from 50 to 100.')
    .min(50, 'Enter a whole number from 50 to 100.').max(100, 'Enter a whole number from 50 to 100.'),
  strict_order: z.boolean(),
  certificate_title: z.string().trim().min(1, 'Enter the certificate title.').max(200, 'Use 200 characters or fewer.'),
  min_practice_calls: z.number().int('Leave it blank, or enter a whole number from 1 to 50.')
    .min(1, 'Leave it blank, or enter a whole number from 1 to 50.').max(50, 'Leave it blank, or enter a whole number from 1 to 50.').nullable(),
  cert_required_personas: z.number({ error: 'Enter a whole number from 1 to 5.' }).int('Enter a whole number from 1 to 5.')
    .min(1, 'Enter a whole number from 1 to 5.').max(5, 'Enter a whole number from 1 to 5.'),
  // F-21: the two switches /admin/classic sets through roleplay-settings (same keys), now with the other rules.
  // Practise opens only once the learning is finished (roleplayGates); off: from the start.
  practice_requires_course: z.boolean({ error: 'Choose on or off.' }),
  // A sales lead confirmed the scoring: new certificates are no longer marked "Pilot" (doc 10 B14)
  scoring_confirmed: z.boolean({ error: 'Choose on or off.' }),
}).partial().strict();

export const rulesPatchSchema = rulesSchema.refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const goLiveSchema = z.object({
  organizationIds: z.array(z.string().uuid()).max(200).default([]),
  inviteTeamIds: z.array(z.string().uuid()).max(50).default([]),
  settings: rulesSchema.optional(),
}).strict();

const RULE_KEYS = [
  'pass_mark', 'overall_pass_mark', 'strict_order', 'certificate_title', 'min_practice_calls', 'cert_required_personas',
  'practice_requires_course', 'scoring_confirmed', // F-21
];

/** The rules with today's defaults filled in (what learners get when nothing was saved). */
export function effectiveRules(settings, productName = 'the product') {
  const s = settings || {};
  const d = defaultProgramSettings(productName);
  return {
    pass_mark: programPassMark(s),
    overall_pass_mark: Number(s.overall_pass_mark) || d.overall_pass_mark,
    strict_order: s.strict_order !== false,
    certificate_title: s.certificate_title || d.certificate_title,
    min_practice_calls: Number(s.min_practice_calls) > 0 ? Number(s.min_practice_calls) : null,
    cert_required_personas: Number(s.cert_required_personas) || d.cert_required_personas,
    // As the learner side reads them: roleplay.service.js roleplayGates, certificate.service.js is_pilot
    practice_requires_course: s.practice_requires_course !== false,
    scoring_confirmed: s.scoring_confirmed === true,
  };
}

/** Merges a validated patch into the stored settings; only the rules (RULE_KEYS) are touched. */
export function mergeRules(settings, patch) {
  const next = { ...(settings || {}) };
  for (const key of RULE_KEYS) {
    if (patch[key] === undefined) continue;
    if (key === 'min_practice_calls' && patch[key] === null) delete next[key];
    else next[key] = patch[key];
  }
  return next;
}

/**
 * Pure planner for go live: who to enrol and who to tell.
 * @param {{ learners: {id:string, organization_id:string}[], enrolledIds: string[], notifiedIds: string[], inviteUserIds: string[] }} input
 */
export function planGoLive({ learners, enrolledIds = [], notifiedIds = [], inviteUserIds = [] }) {
  const enrolled = new Set(enrolledIds);
  const notified = new Set(notifiedIds);
  const toEnrol = [...new Set(learners.map((l) => l.id))].filter((id) => !enrolled.has(id));
  const toNotify = [...new Set(inviteUserIds)].filter((id) => !notified.has(id));
  return { toEnrol, toNotify };
}

async function productWithProgram(productId) {
  const product = await prisma.products.findUnique({
    where: { id: productId },
    select: {
      id: true, name: true, organization_id: true, status: true,
      organization: { select: { name: true } },
      programs: { where: { type: 'sales' }, select: { id: true, settings: true }, take: 1 },
    },
  });
  if (!product) throw new AppError('Product not found.', 404);
  const program = product.programs[0];
  if (!program) throw new AppError('This product has no sales program.', 409);
  return { product, program };
}

/** Rules of a product. A Company Admin may read them only for a product assigned to their company, a Product Manager only for their own products. */
export async function getProgramSettings(user, productId) {
  const { product, program } = await productWithProgram(productId);
  if (user.role === ROLES.PRODUCT_MANAGER) {
    if (!canAccessProduct(user, product)) throw new AppError('Product not found.', 404);
  } else if (user.role !== ROLES.SUPER_ADMIN) {
    const assigned = await prisma.product_companies.findUnique({
      where: { product_id_organization_id: { product_id: productId, organization_id: user.organization_id } },
      select: { product_id: true },
    });
    if (!assigned) throw new AppError('Product not found.', 404);
  }
  return {
    productId: product.id,
    live: product.status === 'published',
    settings: effectiveRules(program.settings, product.name),
    goLive: program.settings?.go_live?.at ? { at: program.settings.go_live.at } : null,
  };
}

export async function updateProgramSettings(actor, productId, patch) {
  const { product, program } = await productWithProgram(productId);
  const before = effectiveRules(program.settings, product.name);
  const settings = mergeRules(program.settings, patch);
  await prisma.programs.update({ where: { id: program.id }, data: { settings } });
  const after = effectiveRules(settings, product.name);
  await capture(product.organization_id, actor.id, 'UPDATE', 'SETTINGS', product.id, `${product.name}: certification rules`, before, after);
  return { productId, settings: after };
}

/**
 * Go live. Everything before the commit is all-or-nothing; the emails come after it.
 * Safe to call twice: a second call changes no row and sends no email to anyone already told.
 */
export async function goLive(actor, productId, body) {
  const { product, program } = await productWithProgram(productId);

  const modules = await prisma.modules.findMany({ where: { program_id: program.id }, select: { kind: true, status: true } });
  const needed = learnedModules(modules); // P8: Sales modules do not count
  if (!needed.length || needed.some((m) => m.status !== 'published')) {
    throw new AppError('Approve every module in the review before going live.', 409);
  }

  const orgIds = [...new Set([product.organization_id, ...body.organizationIds])];
  const orgs = await prisma.organizations.findMany({ where: { id: { in: orgIds } }, select: { id: true, name: true, status: true } });
  if (orgs.length !== orgIds.length) throw new AppError('One of the companies was not found.', 400);
  if (orgs.some((o) => o.status === 'disabled')) throw new AppError('One of the companies is turned off.', 409);

  let inviteUsers = [];
  if (body.inviteTeamIds.length) {
    const teams = await prisma.teams.findMany({
      where: { id: { in: body.inviteTeamIds }, organization_id: { in: orgIds } },
      select: { id: true, members: { select: { user_id: true } } },
    });
    if (teams.length !== body.inviteTeamIds.length) throw new AppError('One of the teams is not in the companies you chose.', 400);
    inviteUsers = teams.flatMap((t) => t.members.map((m) => m.user_id));
  }

  const merged = body.settings ? mergeRules(program.settings, body.settings) : { ...(program.settings || {}) };
  const goLiveState = merged.go_live || { at: new Date().toISOString(), by: actor.id, notified_user_ids: [] };

  const result = await prisma.$transaction(async (tx) => {
    const learners = await tx.users.findMany({
      where: { organization_id: { in: orgIds }, role: ROLES.LEARNER, status: 'active' },
      select: { id: true, organization_id: true },
    });
    const enrolledRows = await tx.enrollments.findMany({ where: { program_id: program.id }, select: { user_id: true } });
    const learnerIds = new Set(learners.map((l) => l.id));
    const invitable = inviteUsers.filter((id) => learnerIds.has(id));
    const plan = planGoLive({
      learners,
      enrolledIds: enrolledRows.map((r) => r.user_id),
      notifiedIds: goLiveState.notified_user_ids,
      inviteUserIds: invitable,
    });

    await tx.product_companies.deleteMany({ where: { product_id: product.id, organization_id: { notIn: orgIds } } });
    await tx.product_companies.createMany({
      data: orgIds.map((organization_id) => ({ product_id: product.id, organization_id, assigned_by: actor.id })),
      skipDuplicates: true,
    });
    if (plan.toEnrol.length) {
      await tx.enrollments.createMany({ data: plan.toEnrol.map((user_id) => ({ user_id, program_id: program.id })), skipDuplicates: true });
    }
    await tx.products.update({ where: { id: product.id }, data: { status: 'published' } });
    await tx.programs.update({ where: { id: program.id }, data: { settings: { ...merged, go_live: goLiveState } } });
    return plan;
  }, { timeout: 60_000, maxWait: 10_000 }); // a large course against a remote database

  // After the commit, in the background: a failed email never undoes go live, and nobody waits for it
  const invited = await queueLiveEmails(product.id, result.toNotify);

  if (product.status !== 'published' || result.toEnrol.length) {
    await capture(product.organization_id, actor.id, 'UPDATE', 'PRODUCT', product.id, product.name,
      { status: product.status }, { status: 'published', companies: orgIds.length, enrolled: result.toEnrol.length });
  }

  return {
    productId: product.id,
    status: 'published',
    companies: orgs.map((o) => ({ id: o.id, name: o.name })),
    enrolled: result.toEnrol.length,
    invited, // on the way: the worker sends them
    alreadyLive: product.status === 'published',
  };
}

/** The learners who can sign in, of the given companies. */
const activeLearners = (orgIds) => ({ organization_id: { in: orgIds }, role: ROLES.LEARNER, status: 'active' });

/**
 * P5: checks, before anything is saved, that the learners of these companies can be enrolled now.
 * @param {string[]} orgIds the companies whose learners are enrolled and told
 * @param {string[]} assignedIds every company that has the course after the change
 */
export async function assertCanEnrol(productId, orgIds, assignedIds) {
  if (orgIds.some((id) => !assignedIds.includes(id))) throw new AppError('One of the companies does not have this course.', 400);
  const { product, program } = await productWithProgram(productId);
  if (product.status !== 'published') throw new AppError('This course is not live yet. Learners are enrolled when it goes live.', 409);
  const off = await prisma.organizations.count({ where: { id: { in: orgIds }, status: 'disabled' } });
  if (off) throw new AppError('This company is turned off. Turn it on first.', 409);
  return program;
}

/** Enrols the learners of these companies in a live course. Returns { toEnrol, toNotify } (user ids). */
export async function enrolCompanies(tx, program, orgIds) {
  const learners = await tx.users.findMany({ where: activeLearners(orgIds), select: { id: true, organization_id: true } });
  const ids = learners.map((l) => l.id);
  const rows = await tx.enrollments.findMany({ where: { program_id: program.id, user_id: { in: ids } }, select: { user_id: true } });
  const plan = planGoLive({
    learners,
    enrolledIds: rows.map((r) => r.user_id),
    notifiedIds: program.settings?.go_live?.notified_user_ids,
    inviteUserIds: ids,
  });
  if (plan.toEnrol.length) {
    await tx.enrollments.createMany({ data: plan.toEnrol.map((user_id) => ({ user_id, program_id: program.id })), skipDuplicates: true });
  }
  return plan;
}

/**
 * Hands the "course is live" emails to the worker, so nobody waits for them. Without the job queue
 * this process sends them itself. Returns how many are on the way.
 */
export async function queueLiveEmails(productId, userIds) {
  if (!userIds.length) return 0;
  const data = { productId, userIds };
  try {
    await enqueue(QUEUES.EMAIL, 'live-emails', data);
  } catch (err) {
    logger.warn('Live emails: no job queue, sending from the server', { productId, error: err.message });
    sendLiveEmails(data).catch((e) => logger.error('Live emails failed', { productId, error: e.message }));
  }
  return userIds.length;
}

/** Notes who was told. The lock keeps rules that are saved at the same moment. */
async function noteTold(programId, userId) {
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM programs WHERE id = ${programId}::uuid FOR UPDATE`;
    const { settings } = await tx.programs.findUniqueOrThrow({ where: { id: programId }, select: { settings: true } });
    const told = settings?.go_live?.notified_user_ids || [];
    await tx.programs.update({
      where: { id: programId },
      data: { settings: { ...settings, go_live: { ...settings?.go_live, notified_user_ids: [...new Set([...told, userId])] } } },
    });
  });
}

/**
 * The job: tells learners that their course is live, each of them once. Who can no longer open it is left out.
 * A failed email does not stop the others; the error at the end makes the queue try again, for the failed ones only.
 */
export async function sendLiveEmails({ productId, userIds }, send = sendEmail) {
  const { product, program } = await productWithProgram(productId);
  if (product.status !== 'published') return { sent: 0 };
  const told = new Set(program.settings?.go_live?.notified_user_ids || []);
  const companies = await prisma.product_companies.findMany({
    where: { product_id: productId },
    select: { organization: { select: { id: true, name: true, status: true } } },
  });
  const open = new Map(companies.filter((c) => c.organization.status !== 'disabled').map((c) => [c.organization.id, c.organization.name]));
  const users = await prisma.users.findMany({
    where: { ...activeLearners([...open.keys()]), id: { in: userIds.filter((id) => !told.has(id)) } },
    select: { id: true, email: true, organization_id: true },
  });
  let failed = 0;
  for (const u of users) {
    try {
      const t = goLiveTemplate({
        productName: product.name,
        company: open.get(u.organization_id),
        appName: 'Sales Coach',
        appUrl: config.cors.frontendUrl,
      });
      await send({ to: u.email, subject: t.subject, text: t.text });
    } catch (err) {
      logger.error('Go-live email failed', { userId: u.id, error: err.message });
      failed += 1;
      continue;
    }
    await noteTold(program.id, u.id);
  }
  if (failed) throw new Error(`${failed} of ${users.length} live emails could not be sent`);
  return { sent: users.length };
}
