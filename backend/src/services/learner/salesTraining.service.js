/**
 * Sales training (stage 2 of 4): Sales basics (five topics, each Learn it, See it, Try it
 * and a quiz) and the optional Beta categories (Calling, Emails).
 *
 * Content: prisma/data/sales-training/<product>.js, the same data as the prototype, else the
 * default for every product (default.js, G-02), until it comes from an API or from Tracks. Progress: sales_topic_progress, one row per learner
 * and topic. Try it feedback checks the reply's words, like the prototype; it calls no AI.
 *
 * Rules (as the prototype): Sales training opens when Product learning is finished; topics
 * open in order; a topic's steps open in order (Learn it, See it, Try it, Quiz); passing the
 * quiz finishes the topic for good; a failed quiz (never passed) starts the topic again from
 * Learn it. Admins preview everything, with no locks.
 */
import prisma from '../../config/database.js';
import AppError from '../../utils/AppError.js';
import { assertProgramAccess, isProgramAdmin, programView } from './progress.service.js';
import { salesContentFor, salesOrigin } from './salesContent.js';

async function contentFor(user, programId) {
  const program = await assertProgramAccess(user, programId);
  return { program, content: salesContentFor(program.product) };
}

const iso = (d) => (d ? d.toISOString() : null);

/** One topic's saved progress, in the shape the learner's pages use. */
function progressOf(row) {
  if (!row) return {};
  const passed = !!row.passed_at;
  return {
    learn: iso(row.learned_at),
    see: iso(row.seen_at),
    try: row.tried_at && row.try_feedback ? { ...row.try_feedback, at: iso(row.tried_at) } : null,
    quiz: row.quiz_tries > 0 || passed
      ? { best: row.quiz_score, tries: row.quiz_tries, last: iso(row.quiz_at), passed, passedAt: iso(row.passed_at) }
      : null,
  };
}

async function progressRows(userId, programId) {
  const rows = await prisma.sales_topic_progress.findMany({ where: { user_id: userId, program_id: programId } });
  return new Map(rows.map((r) => [r.topic_id, r]));
}

/**
 * Checks the learner may do `step` of the topic now, and returns its saved row.
 * Admins skip the locks. Throws 403 with the reason otherwise.
 */
async function assertStepOpen(user, programId, topicId, step) {
  const view = await programView(user, programId);
  const content = salesContentFor(view.program.product);
  if (!content) throw new AppError('This course has no Sales training.', 404);
  const topics = content.BASICS.topics;
  const idx = topics.findIndex((t) => t.id === topicId);
  if (idx < 0) throw new AppError('Topic not found.', 404);
  const rows = await progressRows(user.id, programId);
  const row = rows.get(topicId) || null;
  if (!view.isAdmin) {
    const courseDone = view.totals.modules > 0 && view.totals.modulesComplete === view.totals.modules;
    if (!courseDone) throw new AppError('Sales learning opens when Product learning is finished.', 403);
    const prevOpen = topics.slice(0, idx).every((t) => rows.get(t.id)?.passed_at);
    if (!prevOpen) throw new AppError('Pass the earlier topics first.', 403);
    const passed = !!row?.passed_at;
    // G-07 (23 Dec 2026): Try it left the topic, so the quiz opens after See it.
    // RETIRED: const need = { learn: true, see: passed || !!row?.learned_at, try: passed || !!row?.seen_at, quiz: passed || !!row?.tried_at };
    const need = { learn: true, see: passed || !!row?.learned_at, try: passed || !!row?.seen_at, quiz: passed || !!row?.seen_at };
    if (!need[step]) throw new AppError('Do the earlier steps of this topic first.', 403);
  }
  return { content, topic: topics[idx], row };
}

const key = (user, programId, topicId) => ({ user_id_program_id_topic_id: { user_id: user.id, program_id: programId, topic_id: topicId } });

/** Learn it or See it read: saves the time once and returns the topic's progress. */
export async function markStep(user, programId, topicId, step) {
  if (!['learn', 'see'].includes(step)) throw new AppError('Unknown step.', 400);
  const { row } = await assertStepOpen(user, programId, topicId, step);
  const field = step === 'learn' ? 'learned_at' : 'seen_at';
  if (row?.[field]) return progressOf(row);
  const saved = await prisma.sales_topic_progress.upsert({
    where: key(user, programId, topicId),
    create: { user_id: user.id, program_id: programId, topic_id: topicId, [field]: new Date() },
    update: { [field]: new Date() },
  });
  return progressOf(saved);
}

/** What the learner's pages need: no quiz answers, no reply word lists, no model replies. */
export async function salesView(user, programId) {
  const { program, content } = await contentFor(user, programId);
  const admin = isProgramAdmin(user, program);
  if (!content) return { available: false, isAdmin: admin };
  const { BASICS, BETA_CATEGORIES, TOPIC_STEPS } = content;
  return {
    available: true,
    isAdmin: admin,
    // G-02: 'file' (the product's own Sales training) or 'default' (every other product's)
    origin: salesOrigin(content),
    // G-07 (23 Dec 2026): a topic is Learn it, See it and the quiz. RETIRED: steps: TOPIC_STEPS,
    steps: TOPIC_STEPS.filter((s) => s.key !== 'try'),
    basics: {
      id: BASICS.id,
      name: BASICS.name,
      passMark: BASICS.passMark,
      topics: BASICS.topics.map((t) => ({
        id: t.id,
        title: t.title,
        note: t.note,
        learned: t.learned,
        learn: t.learn,
        see: t.see,
        tryIt: {
          title: t.tryIt.title,
          who: t.tryIt.who,
          text: t.tryIt.text,
          choices: t.tryIt.choices,
          heading: t.tryIt.heading,
          steps: t.tryIt.steps.map((s) => s.name),
        },
        quiz: t.quiz.map((q) => ({ q: q.q, options: q.options })),
      })),
    },
    beta: BETA_CATEGORIES,
    // The learner's saved progress, by topic id
    progress: Object.fromEntries([...(await progressRows(user.id, programId))].map(([id, r]) => [id, progressOf(r)])),
  };
}

/** Feedback on a Try it reply (a picked choice or the learner's own words): which steps it uses. */
export async function tryFeedback(user, programId, topicId, { choice, reply }) {
  const { content, topic } = await assertStepOpen(user, programId, topicId, 'try');
  const { tryIt } = topic;
  let text;
  if (choice !== undefined && choice !== null) {
    text = tryIt.choices[choice];
    if (!text) throw new AppError('Pick one of the replies.', 400);
  } else {
    text = String(reply || '').trim();
    if (text.length < 3) throw new AppError('Write your reply first.', 400);
  }
  const steps = content.checkReply(tryIt, text).map((s) => ({ name: s.name, used: s.used, note: s.used ? s.done : s.add }));
  const feedback = { who: tryIt.who, says: tryIt.text, reply: text, heading: tryIt.heading, steps, model: tryIt.model };
  const saved = await prisma.sales_topic_progress.upsert({
    where: key(user, programId, topicId),
    create: { user_id: user.id, program_id: programId, topic_id: topicId, tried_at: new Date(), try_feedback: { reply: text, feedback } },
    update: { tried_at: new Date(), try_feedback: { reply: text, feedback } },
  });
  return { feedback, progress: progressOf(saved) };
}

/** Marks a topic quiz. `answers` holds the picked option per question (null when skipped). */
export async function gradeQuiz(user, programId, topicId, answers) {
  const { content, topic, row } = await assertStepOpen(user, programId, topicId, 'quiz');
  if (!Array.isArray(answers) || answers.length !== topic.quiz.length) throw new AppError('Answer every question.', 400);
  const results = topic.quiz.map((q, i) => ({ picked: answers[i], answer: q.answer, correct: answers[i] === q.answer }));
  const right = results.filter((r) => r.correct).length;
  const score = Math.round((right / topic.quiz.length) * 100);
  const { passMark } = content.BASICS;
  const passed = score >= passMark;
  const now = new Date();
  const passedBefore = !!row?.passed_at;
  const quiz = {
    quiz_tries: (row?.quiz_tries || 0) + 1,
    quiz_score: Math.max(row?.quiz_score ?? 0, score),
    quiz_at: now,
    passed_at: row?.passed_at || (passed ? now : null),
  };
  // Not passed, and never passed before: the topic starts again from Learn it
  const restart = !passed && !passedBefore ? { learned_at: null, seen_at: null, tried_at: null, try_feedback: null } : {};
  const saved = await prisma.sales_topic_progress.upsert({
    where: key(user, programId, topicId),
    create: { user_id: user.id, program_id: programId, topic_id: topicId, ...quiz },
    update: { ...quiz, ...restart },
  });
  return { result: { score, right, total: topic.quiz.length, passMark, passed, results }, progress: progressOf(saved) };
}
