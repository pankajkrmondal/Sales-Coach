/**
 * Course approval and publishing (Road-Map doc 09 steps 2.2 and 2.4).
 *  - approveOutline: draft modules → outline_approved; maps chunks to modules
 *  - mapModuleChunks: module_chunks = current chunks of the module's lesson pages
 *  - publishModule: all lessons approved → module published, its chunks published
 *  - approveModule (F-14): lessons + questions + publish in one transaction
 * The approver and time are stored at each step.
 */
import prisma from '../../config/database.js';
import AppError from '../../utils/AppError.js';
import { mentionsDiscountAmount } from '../../utils/contentGuards.js';
import { QUIZ_SIZE } from '../quiz/rules.js';

/** Replaces the module's chunk mapping with the live chunks of its lessons' pages. */
export async function mapModuleChunks(moduleId, db = prisma) {
  const module = await db.modules.findUniqueOrThrow({
    where: { id: moduleId },
    include: { lessons: true, program: true },
  });
  const urls = [...new Set(module.lessons.flatMap((l) => l.plan?.source_urls || []))];
  await db.module_chunks.deleteMany({ where: { module_id: moduleId } });
  if (!urls.length) return { chunks: 0 };
  const inserted = await db.$executeRawUnsafe(
    `INSERT INTO module_chunks (module_id, chunk_id)
     SELECT $1::uuid, c.id
       FROM kb_chunks c JOIN kb_sources s ON s.id = c.source_id
      WHERE s.product_id = $2::uuid AND s.url = ANY($3::text[]) AND c.status <> 'superseded'
     ON CONFLICT DO NOTHING`,
    moduleId,
    module.program.product_id,
    urls,
  );
  return { chunks: inserted };
}

/** Approves every draft module of the program's outline in one step. */
export async function approveOutline({ programId, userId }) {
  const drafts = await prisma.modules.findMany({
    where: { program_id: programId, status: 'draft' },
    include: { _count: { select: { lessons: true } } },
  });
  if (!drafts.length) throw new AppError('There is no draft outline to approve.', 409);
  const empty = drafts.filter((m) => m._count.lessons === 0);
  if (empty.length) throw new AppError(`These modules have no lessons: ${empty.map((m) => m.title).join(', ')}`, 409);

  await prisma.modules.updateMany({
    where: { id: { in: drafts.map((m) => m.id) } },
    data: { status: 'outline_approved', approved_by: userId, approved_at: new Date() },
  });
  let chunks = 0;
  for (const m of drafts) chunks += (await mapModuleChunks(m.id)).chunks;
  return { modules: drafts.length, chunks };
}

/** Approves one written lesson. Refuses unwritten lessons and any discount mention. */
export async function approveLesson({ lessonId, userId }) {
  const lesson = await prisma.lessons.findUniqueOrThrow({ where: { id: lessonId }, include: { module: true } });
  if (!lesson.content_md.trim()) throw new AppError('This lesson has not been written yet.', 409);
  // Advice such as "never offer discounts" is fine; a discount amount is not (doc 13, pricing decision)
  if (mentionsDiscountAmount(`${lesson.content_md}\n${(lesson.key_points || []).join('\n')}`)) {
    throw new AppError('The lesson states a discount amount. Remove it before approving: only the public price list may be taught.', 409);
  }
  return prisma.lessons.update({
    where: { id: lesson.id },
    data: { status: 'approved', approved_by: userId, approved_at: new Date() },
  });
}

/** Publishes a module whose lessons are all approved, and publishes its source chunks. */
export async function publishModule({ moduleId, userId }) {
  const module = await prisma.modules.findUniqueOrThrow({ where: { id: moduleId }, include: { lessons: true } });
  if (module.status !== 'outline_approved') throw new AppError(`A module in status "${module.status}" cannot be published.`, 409);
  const pending = module.lessons.filter((l) => l.status !== 'approved');
  if (!module.lessons.length || pending.length) {
    throw new AppError(`Approve every lesson first. Waiting: ${pending.map((l) => l.title).join(', ') || 'no lessons'}`, 409);
  }

  const chunks = await publishModuleChunks(moduleId);
  await prisma.modules.update({
    where: { id: moduleId },
    data: { status: 'published', published_by: userId, published_at: new Date() },
  });
  return { lessons: module.lessons.length, chunksPublished: chunks };
}

/** Re-maps the module's chunks and publishes any still in draft (the Assistant searches published chunks only). */
export async function publishModuleChunks(moduleId, db = prisma) {
  await mapModuleChunks(moduleId, db);
  return db.$executeRawUnsafe(
    `UPDATE kb_chunks SET status = 'published'
      WHERE status = 'draft' AND id IN (SELECT chunk_id FROM module_chunks WHERE module_id = $1::uuid)`,
    moduleId,
  );
}

/**
 * What approving a module would do, from plain data (no database): the problems that
 * block it, each naming its lesson, and the question ids that go live.
 * Flagged, unverified and retired questions stay out; the module needs QUIZ_SIZE usable ones.
 */
export function planModuleApproval({ module, lessons, questions }) {
  const problems = [];
  if (module.status === 'published') problems.push('This module is already live.');
  else if (module.status !== 'outline_approved') problems.push(`A module in status "${module.status}" cannot be approved.`);
  if (!lessons.length) problems.push('This module has no lessons.');
  for (const l of lessons) {
    if (!l.content_md?.trim()) {
      problems.push(`Lesson "${l.title}" has not been written yet.`);
    } else if (mentionsDiscountAmount(`${l.content_md}\n${(l.key_points || []).join('\n')}`)) {
      problems.push(`Lesson "${l.title}" states a discount amount. Remove it before approving.`);
    }
  }
  const toVerify = questions.filter((q) => q.status === 'checked').map((q) => q.id);
  const usable = toVerify.length + questions.filter((q) => q.status === 'verified').length;
  if (usable < QUIZ_SIZE) {
    const waiting = questions.filter((q) => q.status === 'unverified').length;
    const more = waiting === 1 ? ' 1 more waits for a check against its lesson.' : ` ${waiting} more wait for a check against their lesson.`;
    problems.push(`The quiz needs at least ${QUIZ_SIZE} checked questions; this module has ${usable}.${waiting ? more : ''}`);
  }
  return { problems, toVerify, lessonIds: lessons.map((l) => l.id) };
}

/**
 * Approves a module in one click: every lesson, the checked questions, and publishing
 * the module with its chunks. All or nothing; the error names whatever blocks it.
 */
export async function approveModule({ moduleId, userId }) {
  return prisma.$transaction(async (tx) => {
    const module = await tx.modules.findUniqueOrThrow({ where: { id: moduleId }, include: { lessons: { orderBy: { sort_order: 'asc' } } } });
    const questions = await tx.questions.findMany({
      where: { module_id: moduleId, status: { in: ['checked', 'verified', 'unverified'] } },
      select: { id: true, status: true },
    });
    const plan = planModuleApproval({ module, lessons: module.lessons, questions });
    if (plan.problems.length) throw new AppError(plan.problems.join(' '), 409);

    const now = new Date();
    await tx.lessons.updateMany({ where: { id: { in: plan.lessonIds } }, data: { status: 'approved', approved_by: userId, approved_at: now } });
    await tx.questions.updateMany({ where: { id: { in: plan.toVerify } }, data: { status: 'verified', approved_by: userId, approved_at: now } });
    const chunksPublished = await publishModuleChunks(moduleId, tx);
    await tx.modules.update({ where: { id: moduleId }, data: { status: 'published', published_by: userId, published_at: now } });
    return { lessons: plan.lessonIds.length, questionsApproved: plan.toVerify.length, chunksPublished };
  }, { timeout: 60_000, maxWait: 10_000 }); // a large course against a remote database
}
