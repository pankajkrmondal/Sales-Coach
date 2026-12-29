/**
 * Admin → Course (doc 09 steps 2.1–2.4): generate the outline, approve it, write
 * lessons, edit, regenerate one lesson, approve lessons, publish modules.
 * AI work runs in the worker (queue "generate"); the screen polls the job.
 */
import prisma from '../config/database.js';
import AppError from '../utils/AppError.js';
import catchAsync from '../utils/catchAsync.js';
import { QUEUES } from '../queues/index.js';
import { enqueue, jobStatus } from '../queues/enqueue.js';
import { sha256 } from '../utils/hash.js';
import * as pool from '../services/quiz/questionPool.service.js';
import * as revisions from '../services/course/lessonRevision.service.js';
import * as academy from '../services/course/academy.service.js';
import { reviewModuleOutline } from '../services/course/outline.service.js';
import { approveLesson as approveLessonService, approveOutline as approveOutlineService, publishModule as publishModuleService, approveModule as approveModuleService } from '../services/course/courseState.service.js';
import * as tracks from '../services/course/tracks.service.js';
import * as structure from '../services/course/structure.service.js';
import { orgWhere, productOrgWhere } from '../services/users/policy.js';
import { capture } from '../services/activity-log/activity-log.service.js';

const GENERATE_JOB = { attempts: 1 }; // the gateway already retries provider errors

async function programInOrg(programId, user) {
  const program = await prisma.programs.findFirst({ where: { id: programId, ...orgWhere(user) } });
  if (!program) throw new AppError('Program not found.', 404);
  return program;
}
async function moduleInOrg(moduleId, user) {
  const module = await prisma.modules.findFirst({ where: { id: moduleId, ...orgWhere(user) } });
  if (!module) throw new AppError('Module not found.', 404);
  return module;
}
async function lessonInOrg(lessonId, user) {
  const lesson = await prisma.lessons.findFirst({ where: { id: lessonId, module: { ...orgWhere(user) } }, include: { module: true } });
  if (!lesson) throw new AppError('Lesson not found.', 404);
  return lesson;
}

/** The product's sales program with every module and lesson. */
export const getCourse = catchAsync(async (req, res) => {
  const program = await prisma.programs.findFirst({
    where: { product_id: req.params.productId, ...orgWhere(req.user), type: 'sales' },
    include: {
      modules: {
        orderBy: { sort_order: 'asc' },
        include: {
          lessons: {
            orderBy: { sort_order: 'asc' },
            include: { revisions: { where: { status: 'draft' }, orderBy: { created_at: 'desc' }, take: 1 } },
          },
          _count: { select: { module_chunks: true } },
        },
      },
    },
  });
  if (!program) throw new AppError('This product has no sales program.', 404);
  // Quiz questions per module by status, so the screens can say where some wait for a check or an approval
  const grouped = await prisma.questions.groupBy({
    by: ['module_id', 'status'],
    where: { module_id: { in: program.modules.map((m) => m.id) } },
    _count: { _all: true },
  });
  const modules = program.modules.map((m) => ({
    ...m,
    question_counts: Object.fromEntries(grouped.filter((g) => g.module_id === m.id).map((g) => [g.status, g._count._all])),
  }));
  res.json({ success: true, program: { ...program, modules } });
});

export const generateOutline = catchAsync(async (req, res) => {
  const program = await programInOrg(req.params.programId, req.user);
  const advanced = await prisma.modules.count({ where: { program_id: program.id, status: { not: 'draft' } } });
  if (advanced) throw new AppError('Some modules are already approved, so the outline cannot be regenerated.', 409);
  const jobId = await enqueue(QUEUES.GENERATE, 'course-outline', { programId: program.id, userId: req.user.id }, GENERATE_JOB);
  res.status(202).json({ success: true, jobId });
});

export const approveOutline = catchAsync(async (req, res) => {
  const program = await programInOrg(req.params.programId, req.user);
  const result = await approveOutlineService({ programId: program.id, userId: req.user.id });
  // F-13: approving the plan is the one pause; the academy carries on by itself.
  // A failed start (budget, credit, queue) does not undo the approval: the build button still works.
  // Only for products on the new flow: MeraWork and other older products keep pressing "Build academy" themselves.
  let started = { started: false };
  if (pool.isQuestionsBeforeLive(program.settings)) {
    try {
      const run = await academy.startAcademy({ program, user: req.user });
      started = { started: true, jobId: run.jobId, estimate: run.estimate };
    } catch (err) {
      started = { started: false, reason: err.message };
    }
  }
  res.json({ success: true, ...result, academy: started });
});

/** The agent re-checks the outline text against the module's lessons; returns a proposal, saves nothing. */
export const reviewOutline = catchAsync(async (req, res) => {
  const module = await moduleInOrg(req.params.id, req.user);
  const proposal = await reviewModuleOutline({ moduleId: module.id, note: req.body?.note || '', userId: req.user.id });
  res.json({ success: true, proposal });
});

/**
 * Edits a module's title and outline text. Allowed at every stage; once published,
 * a concept that has questions cannot be removed (its questions would lose their topic).
 */
export const updateModule = catchAsync(async (req, res) => {
  const module = await moduleInOrg(req.params.id, req.user);
  const { title, summary, objectives, concepts } = req.body;
  if (concepts !== undefined && module.status === 'published') {
    const kept = new Set(concepts.map((c) => c.id).filter(Boolean));
    const dropped = (module.outline?.concepts || []).filter((c) => !kept.has(c.id));
    if (dropped.length) {
      const used = await prisma.questions.count({ where: { module_id: module.id, concept_id: { in: dropped.map((c) => c.id) }, status: { not: 'retired' } } });
      if (used) throw new AppError('A concept that already has quiz questions cannot be removed. Rename it instead, or retire its questions first.', 409);
    }
  }
  const outline = { ...(module.outline || {}) };
  if (summary !== undefined) outline.summary = summary;
  if (objectives !== undefined) outline.objectives = objectives;
  if (concepts !== undefined) {
    // Keep existing concept IDs; new concepts get the next free number
    const prefix = `M${String(module.sort_order).padStart(2, '0')}-C`;
    let next = Math.max(0, ...(outline.concepts || []).map((c) => Number(c.id?.split('-C')[1]) || 0)) + 1;
    outline.concepts = concepts.map((c) => ({ id: c.id || `${prefix}${next++}`, name: c.name, description: c.description }));
  }
  const updated = await prisma.modules.update({
    where: { id: module.id },
    data: { ...(title !== undefined ? { title } : {}), outline },
  });
  res.json({ success: true, module: updated });
});

/** F-19: any module that is not live, while the AI is not building; a course keeps one module. */
export const deleteModule = catchAsync(async (req, res) => {
  const module = await moduleInOrg(req.params.id, req.user);
  await structure.deleteModule({ moduleId: module.id, user: req.user });
  res.json({ success: true });
});

// ── Lesson structure (F-19) ───────────────────────────────────────────

/** Adds a lesson at the end of a module that is not live. After plan approval it needs its text. */
export const addLesson = catchAsync(async (req, res) => {
  const module = await moduleInOrg(req.params.id, req.user);
  const lesson = await structure.addLesson({ moduleId: module.id, user: req.user, ...req.body });
  res.status(201).json({ success: true, lesson });
});

export const deleteLesson = catchAsync(async (req, res) => {
  const lesson = await lessonInOrg(req.params.id, req.user);
  res.json({ success: true, ...(await structure.deleteLesson({ lessonId: lesson.id, user: req.user })) });
});

export const moveLesson = catchAsync(async (req, res) => {
  const lesson = await lessonInOrg(req.params.id, req.user);
  res.json({ success: true, ...(await structure.moveLesson({ lessonId: lesson.id, direction: req.body.direction, user: req.user })) });
});

export const writeModuleLessons = catchAsync(async (req, res) => {
  const module = await moduleInOrg(req.params.id, req.user);
  if (module.status !== 'outline_approved') throw new AppError('Approve the outline first. Lessons of a published module cannot be rewritten.', 409);
  const jobId = await enqueue(QUEUES.GENERATE, 'module-lessons', { moduleId: module.id, userId: req.user.id }, GENERATE_JOB);
  res.status(202).json({ success: true, jobId });
});

/** Regenerates one lesson, optionally with a reviewer note ("shorter", "add the Linux facts"). */
export const regenerateLesson = catchAsync(async (req, res) => {
  const lesson = await lessonInOrg(req.params.id, req.user);
  if (lesson.module.status !== 'outline_approved') throw new AppError('Lessons can be written only while the module outline is approved and not yet published.', 409);
  const jobId = await enqueue(
    QUEUES.GENERATE,
    'lesson',
    { lessonId: lesson.id, note: req.body.note || '', force: true, userId: req.user.id },
    GENERATE_JOB,
  );
  res.status(202).json({ success: true, jobId });
});

/**
 * 6F, "Ask for changes": the admin's note and the chosen lessons of a module in Review. The AI writes them again as
 * drafts in one job; their quiz questions are checked again.
 */
export const askForChanges = catchAsync(async (req, res) => {
  const module = await moduleInOrg(req.params.id, req.user);
  if (module.status !== 'outline_approved') throw new AppError('You can ask for changes while the module is in Review. In an approved module, edit a lesson instead.', 409);
  await structure.assertNotBuilding(module.program_id);
  const { note } = req.body;
  const ids = [...new Set(req.body.lessonIds)];
  const lessons = await prisma.lessons.findMany({ where: { module_id: module.id, id: { in: ids } }, orderBy: { sort_order: 'asc' } });
  if (lessons.length !== ids.length) throw new AppError('One of the lessons is not in this module any more. Reload the page.', 404);
  const empty = lessons.find((l) => !l.content_md?.trim());
  if (empty) throw new AppError(`Lesson "${empty.title}" has not been written yet.`, 409);
  const jobId = await enqueue(QUEUES.GENERATE, 'module-changes', { moduleId: module.id, lessonIds: ids, note, userId: req.user.id }, GENERATE_JOB);
  await capture(module.organization_id, req.user.id, 'UPDATE', 'MODULE', module.id, module.title, null, { event: 'Asked the AI for changes', note, lessons: lessons.map((l) => l.title) });
  res.status(202).json({ success: true, jobId });
});

/**
 * Edits a lesson. Content edits send it back to draft for a fresh approval, and its
 * quiz questions are checked again against the new text (`recheck` in the answer).
 * The plan (title, focus, pages) can change only before the lesson is approved.
 */
export const updateLesson = catchAsync(async (req, res) => {
  const lesson = await lessonInOrg(req.params.id, req.user);
  if (lesson.module.status === 'published') throw new AppError('This module is published: use "Revise" to change the lesson. Learners keep the live text until the revision is approved.', 409);
  const { title, focus, source_urls, content_md, key_points } = req.body;
  const data = {};
  if (title !== undefined) data.title = title;
  if (focus !== undefined) data.focus = focus;
  if (source_urls !== undefined) data.plan = { ...(lesson.plan || {}), source_urls };
  if (content_md !== undefined) {
    data.content_md = content_md;
    data.content_hash = sha256(content_md);
  }
  if (key_points !== undefined) data.key_points = key_points;
  // Any edit to written content, or to an approved lesson, needs a fresh approval.
  // Editing the plan of an unwritten lesson keeps it "planned".
  if (content_md !== undefined || lesson.status === 'approved') {
    Object.assign(data, { status: 'draft', approved_by: null, approved_at: null });
  }
  // F-13: questions written before the module was live were checked (and maybe approved) against the old text
  const textChanged = content_md !== undefined && content_md.trim() !== lesson.content_md.trim();
  const [updated] = await prisma.$transaction([
    prisma.lessons.update({ where: { id: lesson.id }, data }),
    ...(textChanged ? [pool.sendQuestionsBack(lesson.id)] : []),
  ]);
  const recheck = textChanged ? await pool.recheckAfterChange({ lessonId: lesson.id, userId: req.user.id }) : null;
  res.json({ success: true, lesson: updated, recheck });
});

export const approveLesson = catchAsync(async (req, res) => {
  const lesson = await lessonInOrg(req.params.id, req.user);
  const updated = await approveLessonService({ lessonId: lesson.id, userId: req.user.id });
  res.json({ success: true, lesson: updated });
});

export const publishModule = catchAsync(async (req, res) => {
  const module = await moduleInOrg(req.params.id, req.user);
  const result = await publishModuleService({ moduleId: module.id, userId: req.user.id });
  await capture(module.organization_id, req.user.id, 'APPROVE', 'MODULE', module.id, module.title, { status: module.status }, { status: 'published' });
  res.json({ success: true, ...result });
});

export const approveModule = catchAsync(async (req, res) => {
  const module = await moduleInOrg(req.params.id, req.user);
  const result = await approveModuleService({ moduleId: module.id, userId: req.user.id });
  await capture(module.organization_id, req.user.id, 'APPROVE', 'MODULE', module.id, module.title, { status: module.status }, { status: 'published' });
  res.json({ success: true, ...result });
});

// ── Lesson revisions (lessons of published modules) ───────────────────

// orgWhere: a Super Admin works on every company's courses (before F-19 this used the admin's own company)
async function revisionInOrg(id, user) {
  const r = await prisma.lesson_revisions.findFirst({ where: { id, lesson: { module: { ...orgWhere(user) } } } });
  if (!r) throw new AppError('Revision not found.', 404);
  return r;
}

/** Starts a draft revision; origin "ai" also queues a rewrite from the current website text. */
export const startRevision = catchAsync(async (req, res) => {
  const lesson = await lessonInOrg(req.params.id, req.user);
  const { origin, note, contentUpdateId } = req.body;
  if (contentUpdateId) {
    const update = await prisma.content_updates.findFirst({ where: { id: contentUpdateId, product: productOrgWhere(req.user) } });
    if (!update) throw new AppError('Website update not found.', 404);
  }
  const { revision, created } = await revisions.startRevision({ lessonId: lesson.id, userId: req.user.id, origin, note, contentUpdateId });
  let jobId = null;
  if (origin === 'ai') {
    try {
      jobId = await enqueue(QUEUES.GENERATE, 'lesson-revision', { revisionId: revision.id, userId: req.user.id }, GENERATE_JOB);
    } catch (err) {
      // The draft copy stays usable for a hand edit
      await revisions.markRewriteFailed(revision.id, err.message);
      throw err;
    }
  }
  res.status(created ? 201 : 200).json({ success: true, revision, jobId });
});

export const editRevision = catchAsync(async (req, res) => {
  const r = await revisionInOrg(req.params.id, req.user);
  const revision = await revisions.editRevision({ revisionId: r.id, contentMd: req.body.content_md, keyPoints: req.body.key_points });
  res.json({ success: true, revision });
});

/** Puts a revision live and checks the lesson's questions against the new text; approving them stays with a person. */
export const approveRevision = catchAsync(async (req, res) => {
  const r = await revisionInOrg(req.params.id, req.user);
  const result = await revisions.approveRevision({ revisionId: r.id, userId: req.user.id });
  const recheck = await pool.recheckAfterChange({ lessonId: r.lesson_id, userId: req.user.id });
  res.json({ success: true, ...result, recheck });
});

export const rejectRevision = catchAsync(async (req, res) => {
  const r = await revisionInOrg(req.params.id, req.user);
  res.json({ success: true, revision: await revisions.rejectRevision({ revisionId: r.id, userId: req.user.id }) });
});

/** Tier 1 re-check of a revised lesson's questions (one call, about $0.001); runs inline. */
export const recheckLessonQuestions = catchAsync(async (req, res) => {
  const lesson = await lessonInOrg(req.params.id, req.user);
  const result = await revisions.recheckLessonQuestions({ lessonId: lesson.id, userId: req.user.id });
  res.json({ success: true, checked: result.checked, flagged: result.flagged });
});

// ── Question pool (doc 09 steps 4.1–4.2) ─────────────────────────────

export const listQuestions = catchAsync(async (req, res) => {
  const module = await moduleInOrg(req.params.id, req.user);
  const status = req.validated?.status;
  const questions = await prisma.questions.findMany({
    where: { module_id: module.id, ...(status ? { status } : {}) },
    orderBy: [{ status: 'asc' }, { concept_id: 'asc' }, { created_at: 'asc' }],
  });
  res.json({ success: true, counts: await pool.poolCounts(module.id), questions });
});

/** The agent proposes answer options for a question the admin wrote; saves nothing. */
export const suggestQuestion = catchAsync(async (req, res) => {
  const module = await moduleInOrg(req.params.id, req.user);
  const { stem, correct_answer: correctAnswer, lesson_id: lessonId } = req.body;
  const suggestion = await pool.suggestQuestionOptions({ moduleId: module.id, stem, correctAnswer, lessonId, userId: req.user.id });
  res.json({ success: true, suggestion });
});

/** An admin adds a question by hand. It starts as "checked" and goes live with Approve. */
export const addQuestion = catchAsync(async (req, res) => {
  const module = await moduleInOrg(req.params.id, req.user);
  const question = await pool.addManualQuestion({ moduleId: module.id, question: req.body, userId: req.user.id });
  res.status(201).json({ success: true, question });
});

export const buildQuestions = catchAsync(async (req, res) => {
  const module = await moduleInOrg(req.params.id, req.user);
  if (module.status !== 'published' && !(await pool.programAllowsEarlyQuestions(module.program_id))) {
    throw new AppError('Publish the module before writing its quiz questions.', 409);
  }
  const jobId = await enqueue(QUEUES.GENERATE, 'question-pool', { moduleId: module.id, userId: req.user.id }, GENERATE_JOB);
  res.status(202).json({ success: true, jobId });
});

export const approveQuestions = catchAsync(async (req, res) => {
  const module = await moduleInOrg(req.params.id, req.user);
  res.json({ success: true, ...(await pool.approvePool({ moduleId: module.id, userId: req.user.id })) });
});

async function questionInOrg(id, user) {
  const q = await prisma.questions.findFirst({ where: { id, module: { ...orgWhere(user) } }, include: { module: true } });
  if (!q) throw new AppError('Question not found.', 404);
  return q;
}

/** A reviewer's edit is a human check: the question becomes "checked" and can then be approved. */
export const updateQuestion = catchAsync(async (req, res) => {
  const q = await questionInOrg(req.params.id, req.user);
  if (q.status === 'retired') throw new AppError('A retired question cannot be edited.', 409);
  const next = { ...q, ...req.body };
  const { kept, dropped } = pool.validateQuestions([next], {
    conceptIds: (q.module.outline?.concepts || []).map((c) => c.id),
    allowedTags: q.segment_tags,
  });
  if (!kept.length) throw new AppError(`Please fix the question: ${dropped[0].reason}.`, 400);
  const updated = await prisma.questions.update({
    where: { id: q.id },
    data: { ...kept[0], segment_tags: q.segment_tags, status: 'checked', check_notes: null, approved_by: null, approved_at: null },
  });
  res.json({ success: true, question: updated });
});

/** Approve one checked question (verified) or retire any question. */
export const setQuestionStatus = catchAsync(async (req, res) => {
  const q = await questionInOrg(req.params.id, req.user);
  const { status } = req.body;
  if (status === 'verified' && q.status !== 'checked') throw new AppError('Only a checked question can be approved. Edit a flagged one first.', 409);
  if (status === 'verified' && q.module.status !== 'published' && !(await pool.programAllowsEarlyQuestions(q.module.program_id))) {
    throw new AppError('Publish the module first.', 409);
  }
  const updated = await prisma.questions.update({
    where: { id: q.id },
    data: status === 'verified' ? { status, approved_by: req.user.id, approved_at: new Date() } : { status },
  });
  res.json({ success: true, question: updated });
});

// ── Build academy (G3a) ───────────────────────────────────────────────

/** What Build academy would do now, what waits for a person, the last run and today's budget. */
export const getAcademy = catchAsync(async (req, res) => {
  const program = await programInOrg(req.params.programId, req.user);
  res.json({ success: true, ...(await academy.academyStatus(program)) });
});

export const startAcademy = catchAsync(async (req, res) => {
  const program = await programInOrg(req.params.programId, req.user);
  res.status(202).json({ success: true, ...(await academy.startAcademy({ program, user: req.user })) });
});

export const stopAcademy = catchAsync(async (req, res) => {
  const program = await programInOrg(req.params.programId, req.user);
  res.json({ success: true, ...(await academy.stopAcademy({ program })) });
});

export const getJob = catchAsync(async (req, res) => {
  res.json({ success: true, job: await jobStatus(QUEUES.GENERATE, req.params.jobId) });
});

// ── Learning tracks (F-17) ────────────────────────────────────────────

export const listTracks = catchAsync(async (req, res) => {
  const program = await programInOrg(req.params.programId, req.user);
  res.json({ success: true, tracks: await tracks.listTracks(program.id) });
});

/** Adds a draft module at the end of a track; how "ai" (Sales only) also queues the draft job (202 with jobId). */
export const addTrackModule = catchAsync(async (req, res) => {
  const program = await programInOrg(req.params.programId, req.user);
  const { title, how, brief, kind } = req.body;
  const { module, jobId } = await tracks.addModule({
    program,
    user: req.user,
    title,
    how,
    brief,
    kind,
    enqueueDraft: (moduleId) => enqueue(QUEUES.GENERATE, 'module-draft', { moduleId, userId: req.user.id }, GENERATE_JOB),
  });
  res.status(jobId ? 202 : 201).json({ success: true, module, jobId });
});

export const moveTrackModule = catchAsync(async (req, res) => {
  const module = await moduleInOrg(req.params.id, req.user);
  const result = await tracks.moveModule({ moduleId: module.id, direction: req.body.direction, user: req.user });
  res.json({ success: true, ...result });
});
