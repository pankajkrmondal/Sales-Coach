/**
 * F-15: certification rules of a product (program settings) and "Go live".
 *
 * Rules live in `programs.settings` (no schema change). Go live is one transaction:
 * rules saved, product published, companies assigned, learners of those companies enrolled.
 * The emails go out after it commits, and who was told is kept in `settings.go_live.notified_user_ids`,
 * so a second call changes nothing and sends nothing twice.
 */
import { z } from 'zod';
import prisma from '../../config/database.js';
import config from '../../config/index.js';
import logger from '../../config/logger.js';
import { ROLES } from '../../config/roles.js';
import AppError from '../../utils/AppError.js';
import { defaultProgramSettings } from '../../config/programDefaults.js';
import { sendEmail } from '../email/email.service.js';
import { goLiveTemplate } from '../email/templates.js';
import { capture } from '../activity-log/activity-log.service.js';
import { programPassMark } from '../quiz/quiz.service.js';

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

/** Rules of a product. A Company Admin may read them only for a product assigned to their company. */
export async function getProgramSettings(user, productId) {
  const { product, program } = await productWithProgram(productId);
  if (user.role !== ROLES.SUPER_ADMIN) {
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
    goLive: program.settings?.go_live ? { at: program.settings.go_live.at } : null,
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

  const modules = await prisma.modules.findMany({ where: { program_id: program.id }, select: { status: true } });
  if (!modules.length || modules.some((m) => m.status !== 'published')) {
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
  });

  // After the commit: a failed email never undoes go live
  const { sent, failed } = await notify({ product, userIds: result.toNotify, orgs });
  if (sent.length) {
    const fresh = await prisma.programs.findUnique({ where: { id: program.id }, select: { settings: true } });
    const go = fresh.settings?.go_live || goLiveState;
    await prisma.programs.update({
      where: { id: program.id },
      data: { settings: { ...fresh.settings, go_live: { ...go, notified_user_ids: [...new Set([...(go.notified_user_ids || []), ...sent])] } } },
    });
  }

  if (product.status !== 'published' || result.toEnrol.length) {
    await capture(product.organization_id, actor.id, 'UPDATE', 'PRODUCT', product.id, product.name,
      { status: product.status }, { status: 'published', companies: orgIds.length, enrolled: result.toEnrol.length });
  }

  return {
    productId: product.id,
    status: 'published',
    companies: orgs.map((o) => ({ id: o.id, name: o.name })),
    enrolled: result.toEnrol.length,
    invited: sent.length,
    invitationsFailed: failed.length,
    alreadyLive: product.status === 'published',
  };
}

async function notify({ product, userIds, orgs }) {
  const sent = [];
  const failed = [];
  if (!userIds.length) return { sent, failed };
  const users = await prisma.users.findMany({ where: { id: { in: userIds } }, select: { id: true, email: true, organization_id: true } });
  const orgName = new Map(orgs.map((o) => [o.id, o.name]));
  for (const u of users) {
    try {
      const t = goLiveTemplate({
        productName: product.name,
        company: orgName.get(u.organization_id) || product.organization.name,
        appName: 'Sales Coach',
        appUrl: config.cors.frontendUrl,
      });
      await sendEmail({ to: u.email, subject: t.subject, text: t.text });
      sent.push(u.id);
    } catch (err) {
      logger.error('Go-live email failed', { userId: u.id, error: err.message });
      failed.push(u.id);
    }
  }
  return { sent, failed };
}
