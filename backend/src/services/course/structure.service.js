/**
 * F-19: the course structure from the product page. Lessons are added, deleted and moved here;
 * module delete and the "not while the AI is building" rule are shared with tracks.service.js.
 *
 * Rules (agreed 17 Dec 2026):
 * - A live (published) module refuses lesson add, delete and move: learners may have started it.
 * - Nothing in the structure changes while the AI is building (isStepBusy on the product).
 * - A module keeps at least one lesson, a course at least one module.
 * - Once a module's plan is approved, a new lesson must come with its text, else the product
 *   would show "Build, stopped" (a planned lesson the AI will not write).
 * - Deleting a lesson retires its quiz questions (questions.lesson_id has no foreign key).
 */
import prisma from '../../config/database.js';
import AppError from '../../utils/AppError.js';
import { sha256 } from '../../utils/hash.js';
import { mentionsDiscountAmount } from '../../utils/contentGuards.js';
import { capture } from '../activity-log/activity-log.service.js';
import { isStepBusy } from '../products/onboarding.service.js';

/** The onboarding steps that mean the AI is working on this product. */
const BUILD_STEPS = ['ingest', 'segments', 'objections', 'academy_prep', 'academy'];

/** True while any build step of the product runs. */
export function isBuilding(onboarding, now = Date.now()) {
  return BUILD_STEPS.some((s) => isStepBusy(onboarding?.[s], now));
}

/** Throws 409 while the AI is building the product the program belongs to. */
export async function assertNotBuilding(programId, db = prisma) {
  const program = await db.programs.findUnique({ where: { id: programId }, select: { product: { select: { onboarding: true } } } });
  if (isBuilding(program?.product?.onboarding)) {
    throw new AppError('The AI is building this course. Change its structure when it has finished, or stop the build.', 409);
  }
}

/** The neighbour to swap with in a list sorted by sort_order, or null at the top or bottom. */
export function neighbour(items, id, direction) {
  const sorted = [...items].sort((a, b) => a.sort_order - b.sort_order);
  const idx = sorted.findIndex((x) => x.id === id);
  if (idx < 0) return null;
  return sorted[direction === 'up' ? idx - 1 : idx + 1] ?? null;
}

/** Why a lesson cannot be added, deleted or moved in this module, or null when it can. */
export function lessonRefusal(action, { moduleStatus, lessonCount = 0, hasText = false }) {
  if (moduleStatus === 'published') {
    return {
      add: 'This module is live, so lessons cannot be added to it. Learners may have started it. Add a new module at the end instead.',
      delete: 'This module is live, so its lessons cannot be deleted. Learners may have started it. Change the text with a draft instead.',
      move: 'This module is live, so its lessons cannot be moved. Learners may have started it.',
    }[action];
  }
  if (action === 'delete' && lessonCount <= 1) return 'A module needs at least one lesson. Add another lesson first, or delete the module.';
  if (action === 'add' && moduleStatus === 'outline_approved' && !hasText) {
    return 'The plan of this module is approved, so the AI will not write a new lesson. Write the lesson text before adding it.';
  }
  return null;
}

/** Why a module cannot be deleted, or null when it can. */
export function moduleDeleteRefusal({ status, moduleCount }) {
  if (status === 'published') return 'A live module cannot be deleted, because learners may have started it.';
  if (moduleCount <= 1) return 'A course needs at least one module. Add another module first.';
  return null;
}

/** Swaps two rows' sort_order in three steps through a free negative value (keeps a unique key intact). */
export async function swapOrder(table, a, b) {
  await table.update({ where: { id: a.id }, data: { sort_order: -a.sort_order } });
  await table.update({ where: { id: b.id }, data: { sort_order: a.sort_order } });
  await table.update({ where: { id: a.id }, data: { sort_order: b.sort_order } });
}

/** Adds a lesson at the end of a module. Before the plan is approved it is planned; after, it is a draft with text. */
export async function addLesson({ moduleId, user, title, focus = '', content_md, key_points = [] }) {
  const hasText = Boolean(content_md?.trim());
  if (mentionsDiscountAmount(`${title}\n${focus}\n${content_md || ''}\n${key_points.join('\n')}`)) {
    throw new AppError('The lesson states a discount amount. Only the public price list may be taught.', 409);
  }
  return prisma.$transaction(async (tx) => {
    const module = await tx.modules.findUniqueOrThrow({ where: { id: moduleId }, include: { lessons: { select: { sort_order: true } } } });
    await assertNotBuilding(module.program_id, tx);
    const refusal = lessonRefusal('add', { moduleStatus: module.status, hasText });
    if (refusal) throw new AppError(refusal, 409);
    const sort_order = module.lessons.reduce((max, l) => Math.max(max, l.sort_order), 0) + 1;
    const lesson = await tx.lessons.create({
      data: {
        module_id: module.id,
        sort_order,
        title,
        focus: focus || null,
        ...(hasText ? { content_md, content_hash: sha256(content_md), key_points, status: 'draft' } : { status: 'planned' }),
      },
    });
    await capture(module.organization_id, user.id, 'CREATE', 'LESSON', lesson.id, lesson.title, null, { module: module.title, sort_order, status: lesson.status }, tx);
    return lesson;
  }, { timeout: 60_000, maxWait: 10_000 }); // a large course against a remote database
}

/** Deletes a lesson of a module that is not live, and retires its quiz questions. */
export async function deleteLesson({ lessonId, user }) {
  return prisma.$transaction(async (tx) => {
    const lesson = await tx.lessons.findUniqueOrThrow({ where: { id: lessonId }, include: { module: { include: { _count: { select: { lessons: true } } } } } });
    await assertNotBuilding(lesson.module.program_id, tx);
    const refusal = lessonRefusal('delete', { moduleStatus: lesson.module.status, lessonCount: lesson.module._count.lessons });
    if (refusal) throw new AppError(refusal, 409);
    const { count: retired } = await tx.questions.updateMany({ where: { lesson_id: lesson.id, status: { not: 'retired' } }, data: { status: 'retired' } });
    await tx.lessons.delete({ where: { id: lesson.id } });
    await capture(lesson.module.organization_id, user.id, 'DELETE', 'LESSON', lesson.id, lesson.title, { module: lesson.module.title, sort_order: lesson.sort_order }, null, tx);
    return { lessonId: lesson.id, retiredQuestions: retired };
  }, { timeout: 60_000, maxWait: 10_000 }); // a large course against a remote database
}

/** Swaps a lesson with its neighbour in the same module. */
export async function moveLesson({ lessonId, direction, user }) {
  return prisma.$transaction(async (tx) => {
    const lesson = await tx.lessons.findUniqueOrThrow({ where: { id: lessonId }, include: { module: { include: { lessons: { select: { id: true, sort_order: true, title: true } } } } } });
    await assertNotBuilding(lesson.module.program_id, tx);
    const refusal = lessonRefusal('move', { moduleStatus: lesson.module.status });
    if (refusal) throw new AppError(refusal, 409);
    const other = neighbour(lesson.module.lessons, lesson.id, direction);
    if (!other) throw new AppError(`This lesson is already ${direction === 'up' ? 'first' : 'last'} in its module.`, 409);
    await swapOrder(tx.lessons, lesson, other);
    await capture(lesson.module.organization_id, user.id, 'UPDATE', 'LESSON', lesson.id, lesson.title, { sort_order: lesson.sort_order }, { sort_order: other.sort_order, swappedWith: other.title }, tx);
    return { lessonId: lesson.id, sort_order: other.sort_order, swappedWith: { id: other.id, sort_order: lesson.sort_order } };
  }, { timeout: 60_000, maxWait: 10_000 }); // a large course against a remote database
}

/** Deletes a module that is not live (its plan may be approved). Lessons and questions go with it. */
export async function deleteModule({ moduleId, user }) {
  return prisma.$transaction(async (tx) => {
    const module = await tx.modules.findUniqueOrThrow({ where: { id: moduleId } });
    await assertNotBuilding(module.program_id, tx);
    const moduleCount = await tx.modules.count({ where: { program_id: module.program_id } });
    const refusal = moduleDeleteRefusal({ status: module.status, moduleCount });
    if (refusal) throw new AppError(refusal, 409);
    await tx.modules.delete({ where: { id: module.id } });
    await capture(module.organization_id, user.id, 'DELETE', 'MODULE', module.id, module.title, { status: module.status, sort_order: module.sort_order }, null, tx);
    return { moduleId: module.id };
  }, { timeout: 60_000, maxWait: 10_000 }); // a large course against a remote database
}

