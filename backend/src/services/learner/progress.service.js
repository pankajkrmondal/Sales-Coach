/**
 * Learner progress and module locks (doc 09 step 3.1; doc 10 B10: strict order,
 * all modules mandatory, 80% pass mark).
 *
 * A module is complete when every lesson is read and, once the module has
 * verified quiz questions (Sprint 5), its quiz is passed. With strict order, a
 * module opens only when the one before it is complete. Admins see every
 * published module unlocked, so they can preview the course.
 *
 * A module keeps its quiz while the questions wait for a new approval, for example
 * after a lesson changed (G-06): it stays incomplete for whoever has not passed yet,
 * and the quiz opens again with 5 approved questions (quizReady).
 */
import prisma from '../../config/database.js';
import { ROLES } from '../../config/roles.js';
import AppError from '../../utils/AppError.js';
import { canPreviewProgram, isOrgAdmin, programsAvailableTo, orgWhere } from '../users/policy.js';
import { programPassMark, QUIZ_SIZE } from '../quiz/rules.js';
import { salesContentFor } from './salesContent.js';

/**
 * Pure lock and completion rules.
 * @param {{ id: string, lessons: { id: string }[] }[]} modules  published, in order
 * @param {object} s
 * @param {Set<string>} s.completedLessonIds
 * @param {Set<string>} s.quizModuleIds    modules that have a quiz (verified questions, or a quiz that waits for them)
 * @param {Set<string>} s.passedModuleIds  modules whose quiz the learner passed
 * @param {boolean} s.strictOrder
 * @param {boolean} s.bypassLocks
 */
export function computeModuleStates(modules, { completedLessonIds, quizModuleIds, passedModuleIds, strictOrder = true, bypassLocks = false }) {
  let previousComplete = true;
  return modules.map((m) => {
    const lessonsDone = m.lessons.filter((l) => completedLessonIds.has(l.id)).length;
    const lessonsComplete = m.lessons.length > 0 && lessonsDone === m.lessons.length;
    const hasQuiz = quizModuleIds.has(m.id);
    const quizPassed = passedModuleIds.has(m.id);
    const complete = lessonsComplete && (!hasQuiz || quizPassed);
    const unlocked = bypassLocks || !strictOrder || previousComplete;
    previousComplete = previousComplete && complete;
    return { id: m.id, unlocked, complete, lessonsDone, lessonsTotal: m.lessons.length, hasQuiz, quizPassed };
  });
}

/**
 * Previews this program instead of learning it (G1, doc 15 Phase 3): admins of its product
 * (organisation admins of the owner, assigned product managers), and organisation admins of
 * a company the product is assigned to. They see the course unlocked and without enrolment;
 * their roleplays are previews. Only call it for a program open to the user's company.
 */
export function isProgramAdmin(user, program) {
  return canPreviewProgram(user, { product_id: program.product_id ?? program.product?.id, organization_id: program.organization_id }, true);
}

/**
 * Programs this user can learn: enrolled ones, plus every program they preview. Only
 * programs open to their company count (owned, or the product assigned to it), so taking
 * a product away from a company closes its course for that company's learners.
 */
export async function learnerPrograms(user) {
  const enrolled = { enrollments: { some: { user_id: user.id } } };
  const available = user.role === ROLES.SUPER_ADMIN ? {} : programsAvailableTo(user.organization_id);
  let where;
  if (isOrgAdmin(user)) where = available;
  else if (user.role === ROLES.PRODUCT_MANAGER) {
    where = { AND: [available, { OR: [enrolled, { ...orgWhere(user), product_id: { in: user.productIds || [] } }] }] };
  } else where = { AND: [available, enrolled] };
  return prisma.programs.findMany({
    where,
    select: { id: true, name: true, type: true, settings: true, product: { select: { id: true, name: true } } },
    orderBy: { name: 'asc' },
  });
}

export async function assertProgramAccess(user, programId) {
  const available = user.role === ROLES.SUPER_ADMIN ? {} : programsAvailableTo(user.organization_id);
  const program = await prisma.programs.findFirst({
    where: { AND: [{ id: programId }, available] },
    include: { product: { select: { id: true, name: true, slug: true } } }, // slug: Sales training (F-21 step 6)
  });
  if (!program) throw new AppError('Course not found.', 404);
  if (!isProgramAdmin(user, program)) {
    const enrolled = await prisma.enrollments.findUnique({ where: { user_id_program_id: { user_id: user.id, program_id: programId } } });
    if (!enrolled) throw new AppError('You are not enrolled in this course.', 403);
  }
  return program;
}

/**
 * Of these modules, the ones whose quiz was in use before: somebody took it, or an approved change to one of
 * their lessons sent its questions back for a check. A quiz that was never approved is not one of them: older
 * products can be live before their quiz is approved, and their learners go on without it.
 */
async function quizzesUsedBefore(moduleIds) {
  if (!moduleIds.length) return [];
  const changed = { status: 'approved', lesson: { module_id: { in: moduleIds } } };
  const [taken, changes, withoutQuiz] = await Promise.all([
    prisma.quiz_attempts.groupBy({ by: ['module_id'], where: { module_id: { in: moduleIds }, submitted_at: { not: null } } }),
    prisma.lesson_revisions.findMany({ where: changed, select: { id: true, lesson: { select: { module_id: true } } } }),
    // Noted by approveRevision when the module had no approved quiz at that moment; older changes have no note
    prisma.lesson_revisions.findMany({ where: { ...changed, previous: { path: ['had_quiz'], equals: false } }, select: { id: true } }),
  ]);
  const skip = new Set(withoutQuiz.map((r) => r.id));
  return [...taken.map((a) => a.module_id), ...changes.filter((r) => !skip.has(r.id)).map((r) => r.lesson.module_id)];
}

/**
 * The quiz of each module: how many approved questions it has, whether the module has a quiz to pass, and whether
 * learners can take it now (hasQuiz without quizReady: it is being updated).
 * @returns {Promise<Map<string, { approved: number, hasQuiz: boolean, quizReady: boolean }>>}
 */
export async function quizStates(moduleIds) {
  const rows = await prisma.questions.groupBy({ by: ['module_id', 'status'], where: { module_id: { in: moduleIds }, status: { not: 'retired' } }, _count: { _all: true } });
  const approved = new Map(rows.filter((q) => q.status === 'verified').map((q) => [q.module_id, q._count._all]));
  const withoutApproved = [...new Set(rows.map((q) => q.module_id))].filter((id) => !approved.has(id));
  const usedBefore = new Set(await quizzesUsedBefore(withoutApproved));
  return new Map(moduleIds.map((id) => {
    const n = approved.get(id) || 0;
    return [id, { approved: n, hasQuiz: n > 0 || usedBefore.has(id), quizReady: n >= QUIZ_SIZE }];
  }));
}

/**
 * The modules that learners of a program can open. With Sales training (its own stage), the course's Sales
 * modules leave Product learning. `program` needs its `id` and `product`.
 */
export const learnerModulesWhere = (program) => ({
  program_id: program.id, status: 'published', ...(salesContentFor(program.product) ? { kind: { not: 'skills' } } : {}),
});

/** Published modules with lessons, progress and lock state for one learner. */
export async function programView(user, programId) {
  const program = await assertProgramAccess(user, programId);
  // With Sales training (its own stage), the course's Sales modules leave Product learning:
  // learners and previews see product modules only; admins still manage them in the Sales track
  const salesContent = salesContentFor(program.product);
  const salesStage = !!salesContent;
  const modules = await prisma.modules.findMany({
    where: learnerModulesWhere(program),
    orderBy: { sort_order: 'asc' },
    select: {
      id: true, sort_order: true, title: true, kind: true, outline: true,
      lessons: { orderBy: { sort_order: 'asc' }, select: { id: true, sort_order: true, title: true } },
    },
  });
  const lessonIds = modules.flatMap((m) => m.lessons.map((l) => l.id));
  const moduleIds = modules.map((m) => m.id);
  const salesTopicIds = salesStage ? salesContent.BASICS.topics.map((t) => t.id) : [];
  const [done, quizzes, passedRows, quizStats, salesPassed] = await Promise.all([
    prisma.lesson_progress.findMany({ where: { user_id: user.id, lesson_id: { in: lessonIds } }, select: { lesson_id: true, completed_at: true } }),
    quizStates(moduleIds),
    prisma.quiz_attempts.findMany({ where: { user_id: user.id, module_id: { in: moduleIds }, passed: true }, select: { module_id: true }, distinct: ['module_id'] }),
    // Best score, tries and latest try per module quiz (for the learner's Home)
    prisma.quiz_attempts.groupBy({
      by: ['module_id'],
      where: { user_id: user.id, module_id: { in: moduleIds }, submitted_at: { not: null } },
      _max: { score: true, submitted_at: true },
      _count: { _all: true },
    }),
    salesStage
      ? prisma.sales_topic_progress.count({ where: { user_id: user.id, program_id: programId, topic_id: { in: salesTopicIds }, passed_at: { not: null } } })
      : 0,
  ]);
  const quizBy = new Map(quizStats.map((q) => [q.module_id, q]));
  const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
  const completedLessonIds = new Set(done.map((d) => d.lesson_id));
  const states = computeModuleStates(modules, {
    completedLessonIds,
    quizModuleIds: new Set(moduleIds.filter((id) => quizzes.get(id).hasQuiz)),
    passedModuleIds: new Set(passedRows.map((p) => p.module_id)),
    strictOrder: program.settings?.strict_order !== false,
    bypassLocks: isProgramAdmin(user, program),
  });

  return {
    program: { id: program.id, name: program.name, product: program.product, settings: program.settings, organization_id: program.organization_id, product_id: program.product_id },
    // Admin of this program's product: locks and approvals do not apply, roleplays are previews
    isAdmin: isProgramAdmin(user, program),
    // P12 (29 Dec 2026): what a module quiz needs, for the learner's screens
    quizPassMark: programPassMark(program.settings),
    modules: modules.map((m, i) => ({
      id: m.id,
      sort_order: m.sort_order,
      title: m.title,
      kind: m.kind,
      summary: m.outline?.summary || '',
      objectives: m.outline?.objectives || [],
      ...states[i],
      quizReady: quizzes.get(m.id).quizReady, // false with hasQuiz: the quiz is being updated
      lessons: m.lessons.map((l) => ({ ...l, completed: completedLessonIds.has(l.id) })),
      quiz: quizBy.has(m.id) ? {
        best: quizBy.get(m.id)._max.score === null ? null : Number(quizBy.get(m.id)._max.score),
        tries: quizBy.get(m.id)._count._all,
        last: quizBy.get(m.id)._max.submitted_at,
      } : null,
    })),
    totals: {
      modules: modules.length,
      modulesComplete: states.filter((s) => s.complete).length,
      lessons: lessonIds.length,
      lessonsComplete: completedLessonIds.size,
      lessonsThisWeek: done.filter((d) => d.completed_at && d.completed_at.getTime() >= weekAgo).length,
    },
    // Sales training (stage 2 of 4) for products that have it; null when the product has none
    sales: salesStage ? { topics: salesTopicIds.length, passed: salesPassed, complete: salesPassed >= salesTopicIds.length } : null,
  };
}

/** A lesson the learner may open: module published and unlocked. Returns lesson, module and view. */
export async function openLesson(user, lessonId) {
  const lesson = await prisma.lessons.findUnique({
    where: { id: lessonId },
    include: { module: { select: { id: true, program_id: true, status: true, title: true, sort_order: true } } },
  });
  if (!lesson || lesson.module.status !== 'published') throw new AppError('Lesson not found.', 404);
  const view = await programView(user, lesson.module.program_id);
  const mod = view.modules.find((m) => m.id === lesson.module.id);
  if (!mod?.unlocked) throw new AppError('Finish the earlier modules first to open this one.', 403);
  return { lesson, module: mod, view };
}

export async function completeLesson(user, lessonId) {
  const { lesson } = await openLesson(user, lessonId);
  await prisma.lesson_progress.upsert({
    where: { user_id_lesson_id: { user_id: user.id, lesson_id: lesson.id } },
    create: { user_id: user.id, lesson_id: lesson.id },
    update: { reviewed_at: new Date() }, // going through it again counts as relearning
  });
  return programView(user, lesson.module.program_id);
}
