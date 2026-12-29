/**
 * Question pool (Road-Map doc 09 steps 4.1–4.2).
 *  1. Tier 3 writes 8–10 questions per approved lesson (about 40 per module),
 *     grounded only in that lesson, so a wrong answer can point to its lesson.
 *  2. Code checks structure (four options, one exact correct answer, known
 *     concept, no "all of the above", no discount amount).
 *  3. Tier 1 checks each answer against the lesson: checked or flagged.
 *  4. Near-duplicates within a module are flagged using embeddings.
 *  5. A SuperAdmin approves the module's pool: checked → verified (live).
 *
 * When the text of a lesson changes, its checked and live questions go back to
 * step 3 (sendQuestionsBack) and are checked against the new text straight away
 * (recheckAfterChange); step 5 stays with a person.
 */
import prisma from '../../config/database.js';
import logger from '../../config/logger.js';
import { callAI } from '../../ai/gateway.js';
import { embedTexts } from '../../ai/embeddings.js';
import { errorDetail } from '../../ai/errors.js';
import { loadPrompt, renderPrompt } from '../../ai/prompts/index.js';
import { questionSuggestSchema, questionVerifySchema, questionWriteSchema } from '../../ai/schemas/questions.js';
import AppError from '../../utils/AppError.js';
import { sha256 } from '../../utils/hash.js';
import { mentionsDiscountAmount } from '../../utils/contentGuards.js';
import { loadProductData } from '../products/productData.js';
import { segmentTag } from '../segments/segmentRegistry.js';

export const TARGET_PER_MODULE = 40;
const DUPLICATE_SIMILARITY = 0.92;
const BANNED_OPTIONS = /^(all|none|both|neither) of (the )?(above|these)\.?$/i;
const EDITABLE = ['unverified', 'checked', 'flagged']; // regeneration replaces these; verified and retired stay
const RECHECK_LIMIT_MS = 40_000; // the admin's browser waits 60 s for an answer

/** Statuses of questions that go back for a check when their lesson changes. */
export const RECHECK_FROM = Object.freeze(['verified', 'checked']);

export const questionsPerLesson = (lessonCount, target = TARGET_PER_MODULE) => Math.max(6, Math.ceil(target / Math.max(1, lessonCount)));
/** Fewest usable questions a lesson's write must return; a shorter set is a failed write (3 Dec: Opus twice returned 1 of 10–14). */
export const minQuestions = (perLesson) => Math.ceil(perLesson * 0.6);

const questionHash = (q) => sha256(`${q.stem.trim().toLowerCase()}\n${q.correct_option_text.trim().toLowerCase()}`);

/**
 * Structural checks on generated questions.
 * @returns {{ kept: object[], dropped: { stem: string, reason: string }[] }}
 */
export function validateQuestions(questions, { conceptIds, allowedTags }) {
  const concepts = new Set(conceptIds);
  const tags = new Set(allowedTags);
  const kept = [];
  const dropped = [];
  const seen = new Set();
  for (const q of questions) {
    const options = q.options.map((o) => String(o).trim()).filter(Boolean);
    const correct = q.correct_option_text.trim();
    const drop = (reason) => dropped.push({ stem: q.stem, reason });
    if (q.stem.trim().length < 15) { drop('stem too short'); continue; }
    if (q.type === 'true_false') {
      if (options.length !== 2 || !options.every((o) => /^(true|false)$/i.test(o))) { drop('true/false needs exactly True and False'); continue; }
    } else if (options.length !== 4) { drop(`needs 4 options, has ${options.length}`); continue; }
    if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) { drop('duplicate options'); continue; }
    if (options.filter((o) => o === correct).length !== 1) { drop('correct answer is not exactly one of the options'); continue; }
    if (options.some((o) => BANNED_OPTIONS.test(o))) { drop('uses "all/none of the above"'); continue; }
    if (!concepts.has(q.concept_id)) { drop(`unknown concept ${q.concept_id}`); continue; }
    if (mentionsDiscountAmount(`${q.stem}\n${options.join('\n')}\n${q.explanation}`)) { drop('mentions a discount amount'); continue; }
    const clean = {
      concept_id: q.concept_id,
      type: q.type,
      difficulty: q.difficulty,
      stem: q.stem.trim(),
      options,
      correct_option_text: correct,
      explanation: q.explanation.trim(),
      segment_tags: [...new Set(q.segment_tags.filter((t) => tags.has(t)))],
    };
    const hash = questionHash(clean);
    if (seen.has(hash)) { drop('repeated question'); continue; }
    seen.add(hash);
    kept.push({ ...clean, content_hash: hash });
  }
  return { kept, dropped };
}

/** F-13: new products write and check the quiz before the module is published. */
export const isQuestionsBeforeLive = (settings) => settings?.questions_before_live === true;

export async function programAllowsEarlyQuestions(programId) {
  const program = await prisma.programs.findUnique({ where: { id: programId }, select: { settings: true } });
  return isQuestionsBeforeLive(program?.settings);
}

async function lessonContext(lessonId) {
  const lesson = await prisma.lessons.findUniqueOrThrow({
    where: { id: lessonId },
    include: { module: { include: { program: { include: { product: true } }, lessons: { select: { id: true } } } } },
  });
  const early = isQuestionsBeforeLive(lesson.module.program.settings) && lesson.module.status !== 'published';
  if (early ? !lesson.content_md?.trim() : lesson.status !== 'approved') {
    throw new AppError(early ? 'Questions are written only from lessons that have been written.' : 'Questions are written only from approved lessons.', 409);
  }
  return lesson;
}

/** Writes this lesson's questions (replacing its unapproved ones). */
export async function writeLessonQuestions({ lessonId, count = null, userId = null, regenerate = false }) {
  const lesson = await lessonContext(lessonId);
  const { module } = lesson;
  const { program } = module;
  const n = count || questionsPerLesson(module.lessons.length);
  const facts = loadProductData(program.product, 'product', {});
  const segments = await prisma.product_segments.findMany({ where: { product_id: program.product_id }, select: { dimension: true, name: true } });
  const allowedTags = segments.map((s) => segmentTag(s.dimension, s.name));
  const concepts = module.outline?.concepts || [];

  const prompt = loadPrompt('question_write', 1);
  const system = renderPrompt(prompt.text, {
    program_name: program.name,
    product_name: program.product.name,
    module_number: module.sort_order,
    module_title: module.title,
    module_concepts: concepts.map((c) => `- ${c.id} ${c.name}: ${c.description}`).join('\n'),
    question_count: n,
    scenario_share: Math.ceil(n * 0.4),
    pricing_rule: facts.pricing_rule || 'the prices stated in the lesson.',
    segment_tags: allowedTags.join(', '),
  });
  const content = `<lesson title="${lesson.title}">\n${lesson.content_md}\n\nKey points:\n${(lesson.key_points || []).map((k) => `- ${k}`).join('\n')}\n</lesson>`;

  // Opus sometimes closes the array after one well-formed question (3 Dec: 5 of ~50
  // calls; repeating the same request gave the same single question). So a short
  // answer is kept and the missing questions are asked for, listing those already
  // written, up to two more times. The first attempt keeps its original cache key,
  // so finished lessons stay free on a rerun.
  const min = minQuestions(n);
  const regeneration = regenerate ? Date.now() : null;
  const rules = { conceptIds: concepts.map((c) => c.id), allowedTags };
  let costUsd = 0;
  let result = null;
  let raw = [];
  let kept = [];
  let dropped = [];
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const missing = n - kept.length;
    const followUp = attempt === 1 ? '' : [
      '',
      `These ${kept.length} questions are already written for this lesson:`,
      ...kept.map((q) => `- ${q.stem}`),
      '',
      `Write ${missing} more questions from the same lesson, different from these, following every rule. Put all ${missing} in the \`questions\` array (your previous answer stopped after ${result.data.questions.length}).`,
    ].join('\n');
    result = await callAI({
      route: 'question_pool',
      system,
      messages: [{ role: 'user', content: content + followUp }],
      schema: questionWriteSchema,
      schemaName: 'questions',
      promptVersion: prompt.version,
      userId,
      productId: program.product_id,
      cacheKeyParts: { ...(regeneration ? { regeneration } : {}), ...(attempt > 1 ? { attempt } : {}) },
    });
    costUsd += result.costUsd;
    raw = [...raw, ...result.data.questions];
    ({ kept, dropped } = validateQuestions(raw, rules)); // also drops repeats across attempts
    if (kept.length >= min) break;
    logger.warn('Question write too short', { lessonId, attempt, returned: result.data.questions.length, kept: kept.length, asked: n });
  }
  kept = kept.slice(0, n);
  // Nothing is saved, so the lesson's existing questions stay as they were
  if (kept.length < min) throw new AppError(`Only ${kept.length} usable questions of ${n} came back for this lesson after 3 tries. Try again later.`, 502, 'QUESTIONS_SHORT');
  const { model, cached } = result;
  for (const d of dropped) logger.warn('Question dropped', { lessonId, reason: d.reason, stem: d.stem.slice(0, 120) });

  await prisma.$transaction(async (tx) => {
    await tx.questions.deleteMany({ where: { lesson_id: lessonId, status: { in: EDITABLE } } });
    await tx.questions.createMany({
      data: kept.map((q) => ({
        module_id: module.id,
        lesson_id: lessonId,
        ...q,
        status: 'unverified',
        prompt_version: prompt.version,
        model,
      })),
    });
  }, { timeout: 60_000, maxWait: 10_000 });
  return { written: kept.length, dropped, costUsd, cached };
}

/** Tier 1 check of this lesson's unverified questions against the lesson text. */
export async function verifyLessonQuestions({ lessonId, userId = null }) {
  const lesson = await lessonContext(lessonId);
  const questions = await prisma.questions.findMany({ where: { lesson_id: lessonId, status: 'unverified' }, orderBy: { created_at: 'asc' } });
  if (!questions.length) return { checked: 0, flagged: 0, costUsd: 0 };

  const prompt = loadPrompt('question_verify', 1);
  const list = questions
    .map((q, i) => `${i + 1}. ${q.stem}\n${q.options.map((o, k) => `   ${String.fromCharCode(65 + k)}) ${o}`).join('\n')}\n   Keyed answer: ${q.correct_option_text}`)
    .join('\n\n');
  const { data, costUsd } = await callAI({
    route: 'question_verify',
    system: prompt.text,
    messages: [{ role: 'user', content: `<lesson>\n${lesson.content_md}\n</lesson>\n\n<questions>\n${list}\n</questions>` }],
    schema: questionVerifySchema,
    schemaName: 'question_verdicts',
    promptVersion: prompt.version,
    userId,
    productId: lesson.module.program.product_id,
  });

  // The lesson may have changed again while the AI was reading: these answers are about the old text
  const now = await prisma.lessons.findUnique({ where: { id: lessonId }, select: { content_md: true } });
  if (now?.content_md !== lesson.content_md) throw new AppError('The lesson changed while its questions were checked. Check them again.', 409);

  const byIndex = new Map(data.verdicts.map((v) => [v.index, v]));
  let checked = 0;
  let flagged = 0;
  for (const [i, q] of questions.entries()) {
    const v = byIndex.get(i + 1);
    const ok = v && v.answer_supported && v.single_correct;
    await prisma.questions.updateMany({
      where: { id: q.id, status: 'unverified' }, // not one that an admin edited or retired meanwhile
      data: ok
        ? { status: 'checked', check_notes: null }
        : { status: 'flagged', check_notes: v ? v.issue || 'Failed the answer check.' : 'The checker returned no verdict.' },
    });
    if (ok) checked += 1;
    else flagged += 1;
  }
  return { checked, flagged, costUsd };
}

/**
 * The text of a lesson changed: its checked and live questions leave the quiz until they are checked against
 * the new text and approved again. Returns the query, so it can run in the same transaction as the change.
 */
export function sendQuestionsBack(lessonId, now = new Date()) {
  return prisma.questions.updateMany({
    where: { lesson_id: lessonId, status: { in: RECHECK_FROM } },
    data: {
      status: 'unverified',
      check_notes: `The lesson was revised on ${now.toISOString().slice(0, 10)}. Re-check this question against the new text.`,
      approved_by: null,
      approved_at: null,
    },
  });
}

/**
 * Checks the questions of a changed lesson straight away: one AI call of some seconds. It never throws, so the
 * change itself always stands. `failed` means that `waiting` questions still need a check; when only the time
 * limit was reached, the check goes on in the background.
 * @returns {Promise<{ checked: number, flagged: number, waiting: number, failed: boolean }>}
 */
export async function recheckAfterChange({ lessonId, userId = null, limitMs = RECHECK_LIMIT_MS }) {
  let waiting = 0;
  let timer;
  const check = async () => {
    waiting = await prisma.questions.count({ where: { lesson_id: lessonId, status: 'unverified' } });
    if (!waiting) return { checked: 0, flagged: 0, waiting: 0, failed: false };
    const { checked, flagged } = await verifyLessonQuestions({ lessonId, userId });
    return { checked, flagged, waiting: 0, failed: false };
  };
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`No answer after ${limitMs} ms.`)), limitMs);
  });
  try {
    return await Promise.race([check(), limit]);
  } catch (err) {
    logger.warn('Questions of a changed lesson not checked', { lessonId, waiting, error: errorDetail(err) });
    return { checked: 0, flagged: 0, waiting, failed: true };
  } finally {
    clearTimeout(timer);
  }
}

const cosine = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0); // vectors are L2-normalised

/** Flags later near-duplicates within a module (a verified question is never flagged). */
export async function flagModuleDuplicates(moduleId) {
  const questions = await prisma.questions.findMany({
    where: { module_id: moduleId, status: { in: ['checked', 'verified', 'unverified'] } },
    orderBy: [{ status: 'desc' }, { created_at: 'asc' }], // verified first, so it is the one kept
  });
  if (questions.length < 2) return { flagged: 0 };
  const owner = await prisma.modules.findUnique({ where: { id: moduleId }, select: { program: { select: { product_id: true } } } });
  const vectors = await embedTexts(
    questions.map((q) => `${q.stem}\nAnswer: ${q.correct_option_text}`),
    'SEMANTIC_SIMILARITY',
    { productId: owner?.program.product_id || null },
  );
  let flagged = 0;
  const keptIdx = [];
  for (let i = 0; i < questions.length; i += 1) {
    const twin = keptIdx.find((k) => cosine(vectors[i], vectors[k]) >= DUPLICATE_SIMILARITY);
    if (twin !== undefined && questions[i].status !== 'verified') {
      await prisma.questions.update({
        where: { id: questions[i].id },
        data: { status: 'flagged', check_notes: `Near-duplicate of: "${questions[twin].stem.slice(0, 140)}"` },
      });
      flagged += 1;
    } else {
      keptIdx.push(i);
    }
  }
  return { flagged };
}

/**
 * What a pool build does with one lesson, from the counts of its questions by status.
 *  - write: no questions yet, a short set left by a failed write, or `force`.
 *  - check: some are unverified (a run stopped between writing and checking, or a
 *    lesson revision sent them back): check those only.
 *  - skip:  already written and checked. Flagged and retired questions count as
 *    written, so a rerun never replaces a set (and a reviewer's edits) because
 *    some were flagged or retired.
 */
export function lessonPoolStep(counts = {}, { force = false, perLesson = TARGET_PER_MODULE } = {}) {
  if (force) return 'write';
  if ((counts.unverified || 0) > 0) return 'check';
  const written = (counts.checked || 0) + (counts.verified || 0) + (counts.flagged || 0) + (counts.retired || 0);
  return written >= minQuestions(perLesson) ? 'skip' : 'write';
}

/**
 * Builds a module's pool: write and check questions for each approved lesson
 * that has none yet, check any left unverified, then flag near-duplicates.
 */
export async function buildModulePool({ moduleId, userId = null, force = false, onLesson } = {}) {
  const module = await prisma.modules.findUniqueOrThrow({
    where: { id: moduleId },
    include: { program: { select: { settings: true } }, lessons: { orderBy: { sort_order: 'asc' } } },
  });
  const early = isQuestionsBeforeLive(module.program.settings) && module.status !== 'published';
  const total = module.lessons.length;
  module.lessons = module.lessons.filter((l) => (early ? Boolean(l.content_md?.trim()) : l.status === 'approved'));
  if (!module.lessons.length) throw new AppError(early ? 'This module has no written lessons.' : 'This module has no approved lessons.', 409);
  const perLesson = questionsPerLesson(early ? total : module.lessons.length);
  let costUsd = 0;
  let failedLessons = 0;
  for (const l of module.lessons) {
    const grouped = await prisma.questions.groupBy({ by: ['status'], where: { lesson_id: l.id }, _count: { _all: true } });
    const counts = Object.fromEntries(grouped.map((g) => [g.status, g._count._all]));
    const step = lessonPoolStep(counts, { force, perLesson });
    if (step === 'skip') {
      onLesson?.({ lesson: l, skipped: true });
      continue;
    }
    let w = { written: 0, dropped: [], costUsd: 0 };
    if (step === 'write') {
      try {
        w = await writeLessonQuestions({ lessonId: l.id, count: perLesson, userId, regenerate: force });
      } catch (err) {
        // A lesson that keeps coming back short does not stop the rest of the module;
        // the cap, the queue and lost connections still do
        if (err.code !== 'QUESTIONS_SHORT') throw err;
        failedLessons += 1;
        onLesson?.({ lesson: l, step, error: err.message });
        continue;
      }
    }
    const v = await verifyLessonQuestions({ lessonId: l.id, userId });
    costUsd += w.costUsd + v.costUsd;
    onLesson?.({ lesson: l, step, written: w.written, dropped: w.dropped.length, checked: v.checked, flagged: v.flagged, cost: w.costUsd + v.costUsd });
  }
  const dup = await flagModuleDuplicates(moduleId);
  return { costUsd, duplicatesFlagged: dup.flagged, failedLessons };
}

/** SuperAdmin approves a module's pool: every checked question goes live. */
export async function approvePool({ moduleId, userId }) {
  const module = await prisma.modules.findUniqueOrThrow({ where: { id: moduleId } });
  if (module.status !== 'published' && !(await programAllowsEarlyQuestions(module.program_id))) {
    throw new AppError('Publish the module before approving its quiz questions.', 409);
  }
  const r = await prisma.questions.updateMany({
    where: { module_id: moduleId, status: 'checked' },
    data: { status: 'verified', approved_by: userId, approved_at: new Date() },
  });
  return { approved: r.count };
}

/** Pool counts per status for one module. */
export async function poolCounts(moduleId) {
  const rows = await prisma.questions.groupBy({ by: ['status'], where: { module_id: moduleId }, _count: { _all: true } });
  return Object.fromEntries(rows.map((r) => [r.status, r._count._all]));
}

const LESSON_CHARS = 6000;

async function moduleForQuestions(moduleId) {
  return prisma.modules.findUniqueOrThrow({
    where: { id: moduleId },
    include: { program: { include: { product: true } }, lessons: { where: { status: 'approved' }, orderBy: { sort_order: 'asc' } } },
  });
}

/**
 * An admin wrote a question; the agent proposes the four options, the right answer, the
 * concept, difficulty and explanation from the module's lessons. Nothing is saved.
 */
export async function suggestQuestionOptions({ moduleId, stem, correctAnswer = '', lessonId = null, userId = null }) {
  const module = await moduleForQuestions(moduleId);
  const lessons = lessonId ? module.lessons.filter((l) => l.id === lessonId) : module.lessons;
  if (!lessons.length) throw new AppError('This module has no approved lesson to write the options from.', 409);
  const { program } = module;
  const facts = loadProductData(program.product, 'product', {});
  const concepts = module.outline?.concepts || [];

  const prompt = loadPrompt('question_suggest', 1);
  const system = renderPrompt(prompt.text, {
    program_name: program.name,
    product_name: program.product.name,
    module_number: module.sort_order,
    module_title: module.title,
    module_concepts: concepts.map((c) => `- ${c.id} ${c.name}: ${c.description}`).join('\n'),
    pricing_rule: facts.pricing_rule || 'the prices stated in the lessons.',
  });
  const parts = [
    `<question>\n${stem.trim()}\n</question>`,
    ...(correctAnswer.trim() ? [`<correct_answer>\n${correctAnswer.trim()}\n</correct_answer>`] : []),
    ...lessons.map((l) => `<lesson title="${l.title}">\n${l.content_md.slice(0, LESSON_CHARS)}\n</lesson>`),
  ];
  const { data, costUsd } = await callAI({
    route: 'question_suggest',
    system,
    messages: [{ role: 'user', content: parts.join('\n\n') }],
    schema: questionSuggestSchema,
    schemaName: 'question_suggest',
    promptVersion: prompt.version,
    userId,
    productId: program.product_id,
    // "Suggest again" should give a fresh set of wrong options
    cacheKeyParts: { suggest: Date.now() },
  });
  if (data.problem?.trim() && !data.correct_option_text.trim()) return { problem: data.problem.trim(), costUsd };
  const options = data.options.map((o) => o.trim()).filter(Boolean);
  const correct = data.correct_option_text.trim();
  return {
    concept_id: concepts.some((c) => c.id === data.concept_id) ? data.concept_id : concepts[0]?.id,
    difficulty: data.difficulty,
    options,
    correct_option_text: options.includes(correct) ? correct : '',
    explanation: data.explanation.trim(),
    problem: data.problem?.trim() || '',
    costUsd,
  };
}

/**
 * Saves a question an admin wrote. Written by a person, so it starts as "checked" (it still
 * needs the usual Approve to go live), and it passes the same structural rules as AI questions.
 */
export async function addManualQuestion({ moduleId, question, userId = null }) {
  const module = await moduleForQuestions(moduleId);
  const concepts = module.outline?.concepts || [];
  const { kept, dropped } = validateQuestions(
    [{ ...question, type: question.type || 'mcq', segment_tags: [] }],
    { conceptIds: concepts.map((c) => c.id), allowedTags: [] },
  );
  if (!kept.length) throw new AppError(`Please fix the question: ${dropped[0].reason}.`, 400);
  const lessonId = question.lesson_id && module.lessons.some((l) => l.id === question.lesson_id) ? question.lesson_id : null;
  const duplicate = await prisma.questions.findFirst({
    where: { module_id: moduleId, content_hash: kept[0].content_hash, status: { not: 'retired' } },
    select: { id: true },
  });
  if (duplicate) throw new AppError('This question is already in the module.', 409);
  return prisma.questions.create({
    data: { module_id: moduleId, lesson_id: lessonId, ...kept[0], status: 'checked', model: 'admin', prompt_version: userId ? `admin:${userId}` : 'admin' },
  });
}
