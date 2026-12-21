/**
 * F-24: delete a draft product (Harish, 18 Dec: drafts only, from the Products list and Edit product).
 *
 * Only the Super Admin, after typing the product's name. Refused while the product is live, once a
 * learner has used it, and while the AI or the website check is working on it.
 *
 * One transaction removes everything that belongs only to the product: its course (modules, lessons,
 * revisions, passages, questions, quiz attempts, rubric, AI buyers and the admins' preview calls), the
 * admins' preview rows in learner tables, its sources and passages, customers, objections, sales calls,
 * API keys, website check runs and proposed updates, then the product with its company and product
 * assignments. Recording files of sales calls are removed after the commit.
 *
 * Kept: the AI cost log (ai_usage_log: "a log row must outlive a deleted product"), the activity log
 * (it gains a "Removed product" entry) and teams (their link to the product is cleared).
 */
import fs from 'node:fs/promises';
import prisma from '../../config/database.js';
import logger from '../../config/logger.js';
import { ROLES, TEAM_MEMBER_ROLES } from '../../config/roles.js';
import AppError from '../../utils/AppError.js';
import { capture } from '../activity-log/activity-log.service.js';
import * as productStatus from '../admin/productStatus.service.js';
import { STALE_AFTER_MS } from './onboarding.service.js';

/** People who learn. Their rows make a product "used"; admins' rows are previews. */
const LEARNING_ROLES = TEAM_MEMBER_ROLES;

/** Why a product cannot be deleted, or null. Pure, so it is unit-tested. */
export function deleteRefusal({ status, learners = 0, busy = false, syncing = false } = {}) {
  if (status === 'published') return 'This product is live. Only a draft can be deleted.';
  if (learners > 0) {
    return learners === 1
      ? '1 learner has used this product, so it cannot be deleted.'
      : `${learners} learners have used this product, so it cannot be deleted.`;
  }
  if (busy) return 'The AI is working on this product. You can delete it when it has finished.';
  if (syncing) return 'The website check is running on this product. You can delete it when it has finished.';
  return null;
}

/** True when the typed name is the product's name: spaces at either end are ignored, capitals count. */
export function nameMatches(typed, name) {
  return String(typed ?? '').trim() !== '' && String(typed ?? '').trim() === String(name ?? '').trim();
}

/**
 * Learners per product (Map productId → count): different people who are enrolled in or certified on
 * the product's courses, and people with a learning role who used them (calls that are not previews,
 * quizzes, lessons, Sales training, the Assistant). A learner taken off the course still counts.
 */
export async function learnersByProduct(productIds, db = prisma) {
  if (!productIds.length) return new Map();
  const people = new Map(productIds.map((id) => [id, new Set()]));
  const programs = await db.programs.findMany({ where: { product_id: { in: productIds } }, select: { id: true, product_id: true } });
  const productOf = new Map(programs.map((p) => [p.id, p.product_id]));
  const add = (programId, userId) => people.get(productOf.get(programId))?.add(userId);
  if (productOf.size) {
    const inPrograms = { in: [...productOf.keys()] };
    const learning = { role: { in: LEARNING_ROLES } };
    // Enrolments and certificates count whoever holds them
    for (const r of await db.enrollments.findMany({ where: { program_id: inPrograms }, select: { program_id: true, user_id: true } })) add(r.program_id, r.user_id);
    for (const r of await db.certificates.findMany({ where: { program_id: inPrograms }, select: { program_id: true, user_id: true } })) add(r.program_id, r.user_id);
    const calls = await db.roleplay_sessions.findMany({
      where: { is_preview: false, user: learning, persona: { program_id: inPrograms } },
      select: { user_id: true, persona: { select: { program_id: true } } },
      distinct: ['user_id', 'persona_id'],
    });
    for (const r of calls) add(r.persona.program_id, r.user_id);
    const quizzes = await db.quiz_attempts.findMany({
      where: { user: learning, module: { program_id: inPrograms } },
      select: { user_id: true, module: { select: { program_id: true } } },
      distinct: ['user_id', 'module_id'],
    });
    for (const r of quizzes) add(r.module.program_id, r.user_id);
    // These tables have no link to users: only the rows of people with a learning role count
    const loose = [
      ...(await db.sales_topic_progress.findMany({ where: { program_id: inPrograms }, select: { program_id: true, user_id: true }, distinct: ['program_id', 'user_id'] })),
      ...(await db.assistant_messages.findMany({ where: { program_id: inPrograms }, select: { program_id: true, user_id: true }, distinct: ['program_id', 'user_id'] })),
    ];
    const lessons = await db.lessons.findMany({ where: { module: { program_id: inPrograms } }, select: { id: true, module: { select: { program_id: true } } } });
    if (lessons.length) {
      const programOfLesson = new Map(lessons.map((l) => [l.id, l.module.program_id]));
      const read = await db.lesson_progress.findMany({ where: { lesson_id: { in: [...programOfLesson.keys()] } }, select: { lesson_id: true, user_id: true } });
      for (const r of read) loose.push({ program_id: programOfLesson.get(r.lesson_id), user_id: r.user_id });
    }
    const ids = [...new Set(loose.map((r) => r.user_id))];
    if (ids.length) {
      const learners = new Set((await db.users.findMany({ where: { id: { in: ids }, ...learning }, select: { id: true } })).map((u) => u.id));
      for (const r of loose) if (learners.has(r.user_id)) add(r.program_id, r.user_id);
    }
  }
  return new Map([...people].map(([id, set]) => [id, set.size]));
}

/** Products whose website check is running (a run older than the build steps' limit is taken as dead). */
export async function productsSyncing(productIds, db = prisma, now = Date.now()) {
  if (!productIds.length) return new Set();
  const runs = await db.sync_runs.findMany({
    where: { product_id: { in: productIds }, status: 'running', started_at: { gte: new Date(now - STALE_AFTER_MS) } },
    select: { product_id: true },
  });
  return new Set(runs.map((r) => r.product_id));
}

/**
 * For the Products list: Map productId → { canDelete, deleteNote }. Only the Super Admin deletes;
 * deleteNote says why a product cannot be deleted (null when it can, and for other roles).
 * items: [{ id, status, canEdit, busy }]
 */
export async function deleteStates(user, items, db = prisma) {
  if (user.role !== ROLES.SUPER_ADMIN) return new Map(items.map((p) => [p.id, { canDelete: false, deleteNote: null }]));
  // Live and busy products are refused anyway: only the others need the learner and website check queries
  const open = items.filter((p) => p.canEdit && p.status !== 'published' && !p.busy).map((p) => p.id);
  const learners = await learnersByProduct(open, db);
  const syncing = await productsSyncing(open, db);
  return new Map(items.map((p) => {
    const note = p.canEdit
      ? deleteRefusal({ status: p.status, learners: learners.get(p.id) || 0, busy: p.busy, syncing: syncing.has(p.id) })
      : 'You cannot edit this product.';
    return [p.id, { canDelete: !note, deleteNote: note }];
  }));
}

/**
 * Deletes a draft product and everything that belongs only to it (see the top of this file).
 * body: { name } — the product's name, typed to confirm. Returns { id, name, removed: counts }.
 */
export async function deleteProduct(actor, productId, { name } = {}, db = prisma) {
  if (actor.role !== ROLES.SUPER_ADMIN) throw new AppError('Only the Super Admin can delete a product.', 403);
  const files = [];
  const result = await db.$transaction(async (tx) => {
    // Lock the product row: going live or a build step cannot start while it is checked and removed
    await tx.$queryRaw`SELECT id FROM products WHERE id = ${productId}::uuid FOR UPDATE`;
    const product = await tx.products.findUnique({
      where: { id: productId },
      select: {
        id: true, organization_id: true, name: true, slug: true, website_url: true, created_at: true,
        organization: { select: { name: true } },
        companies: { select: { organization: { select: { name: true } } } },
        ...productStatus.STATUS_SELECT,
      },
    });
    if (!product) throw new AppError('Not found.', 404);
    if (!nameMatches(name, product.name)) throw new AppError('Type the product\'s name exactly as it is shown to delete it.', 400);
    const { busy } = productStatus.withStatusFields(product);
    const learners = (await learnersByProduct([productId], tx)).get(productId) || 0;
    const syncing = (await productsSyncing([productId], tx)).has(productId);
    const refusal = deleteRefusal({ status: product.status, learners, busy, syncing });
    if (refusal) throw new AppError(refusal, 409);

    const programIds = (await tx.programs.findMany({ where: { product_id: productId }, select: { id: true } })).map((p) => p.id);
    const inPrograms = { in: programIds };
    const lessonIds = (await tx.lessons.findMany({ where: { module: { program_id: inPrograms } }, select: { id: true } })).map((l) => l.id);
    const personaIds = (await tx.personas.findMany({ where: { program_id: inPrograms }, select: { id: true } })).map((p) => p.id);
    const inputs = await tx.sales_inputs.findMany({ where: { product_id: productId }, select: { file_path: true } });
    files.push(...inputs.map((i) => i.file_path).filter(Boolean));
    const removed = {
      modules: await tx.modules.count({ where: { program_id: inPrograms } }),
      lessons: lessonIds.length,
      questions: await tx.questions.count({ where: { module: { program_id: inPrograms } } }),
      buyers: personaIds.length,
      sources: await tx.kb_sources.count({ where: { product_id: productId } }),
      customers: await tx.product_segments.count({ where: { product_id: productId } }),
      objections: await tx.objections.count({ where: { product_id: productId } }),
      salesCalls: inputs.length,
    };

    // Admins' preview rows in learner tables: no link to the course, so removed by id
    if (lessonIds.length) await tx.lesson_progress.deleteMany({ where: { lesson_id: { in: lessonIds } } });
    await tx.sales_topic_progress.deleteMany({ where: { program_id: inPrograms } });
    await tx.assistant_messages.deleteMany({ where: { program_id: inPrograms } });
    // Calls before their buyers (a buyer cannot go while a call points to it); turns and scorecards go with them
    if (personaIds.length) await tx.roleplay_sessions.deleteMany({ where: { persona_id: { in: personaIds } } });
    // The courses, with modules, lessons, revisions, passages, questions, quiz attempts, buyers and rubric
    await tx.programs.deleteMany({ where: { product_id: productId } });
    // What was read, and what came from it
    await tx.kb_chunks.deleteMany({ where: { product_id: productId } });
    await tx.kb_sources.deleteMany({ where: { product_id: productId } });
    await tx.product_segments.deleteMany({ where: { product_id: productId } });
    await tx.objections.deleteMany({ where: { product_id: productId } });
    await tx.sales_inputs.deleteMany({ where: { product_id: productId } });
    await tx.api_keys.deleteMany({ where: { product_id: productId } });
    await tx.sync_runs.deleteMany({ where: { product_id: productId } });
    await tx.content_updates.deleteMany({ where: { product_id: productId } });
    // Teams stay; they no longer point at the product
    const teams = await tx.teams.updateMany({ where: { product_id: productId }, data: { product_id: null } });
    // Company and product assignments go with the product
    await tx.products.delete({ where: { id: productId } });
    // Last, so a log entry that cannot be written stops the delete. capture() returns null when its
    // write failed; that also aborted the transaction, so say so instead of reporting a delete.
    const logged = await capture(product.organization_id, actor.id, 'DELETE', 'PRODUCT', product.id, product.name, {
      name: product.name,
      slug: product.slug,
      website_url: product.website_url,
      status: product.status,
      owner: product.organization?.name || null,
      companies: product.companies.map((c) => c.organization.name),
      created_at: product.created_at,
      removed,
      teams_unlinked: teams.count,
    }, null, tx);
    if (!logged) throw new AppError('The delete could not be written to the activity log, so nothing was deleted. Try again.', 500);
    return { id: product.id, name: product.name, removed };
  }, { timeout: 60_000, maxWait: 10_000 }); // ~30 queries against a remote database
  for (const file of files) {
    await fs.unlink(file).catch((err) => {
      if (err.code !== 'ENOENT') logger.warn('Sales call file not removed after deleting its product', { file, error: err.message });
    });
  }
  return result;
}
