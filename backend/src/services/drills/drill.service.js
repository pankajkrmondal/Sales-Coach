/**
 * Practise the basics (P9): one short chat per Sales basics topic with a customer played by the AI,
 * then feedback on the topic's steps.
 *
 *  - 6 messages in all: the customer opens with the topic's line, and the learner's third reply ends
 *    the drill. The learner can also end it earlier, once they said something.
 *  - Drills are open when Practise is open, in any order, with a limit per learner and day. A drill
 *    counts from its first message; one that was started can always be finished.
 *  - A warm-up: only sales_drills is written, so readiness, the skills and the stages never change.
 *  - A message is saved together with the customer's answer, so a failed AI call costs the learner nothing.
 *  - An admin's preview is not saved: the page sends the chat so far with every message.
 */
import prisma from '../../config/database.js';
import config from '../../config/index.js';
import logger from '../../config/logger.js';
import AppError from '../../utils/AppError.js';
import { istPeriodStart } from '../../utils/time.js';
import { callAI } from '../../ai/gateway.js';
import { InvalidOutputError } from '../../ai/errors.js';
import { loadPrompt, renderPrompt } from '../../ai/prompts/index.js';
import { salesTryFeedbackSchema } from '../../ai/schemas/salesTry.js';
import { programView } from '../learner/progress.service.js';
import { salesContentFor } from '../learner/salesContent.js';
import { roleplayGates } from '../roleplay/roleplay.service.js';
import { toMessages } from '../roleplay/buyer.js';

/** Messages in a drill, the customer's included. */
export const DRILL_MESSAGES = 6;
const LEARNER_MESSAGES = DRILL_MESSAGES / 2;

const learnerTexts = (turns) => turns.filter((t) => t.from === 'learner').map((t) => t.text);
/** "the price is too high": a drill's name, from its topic's Try it title. */
const drillName = (topic) => topic.tryIt.title.replace(/^Try it:\s*/, '');

/** The steps to use, each with its short line from the lesson, else what to add. */
function drillSteps(topic) {
  const lesson = topic.learn.blocks.find((b) => b.t === 'steps')?.items ?? [];
  return topic.tryIt.steps.map((s) => ({ name: s.name, text: lesson.find(([n]) => n === s.name)?.[1] ?? s.add }));
}

async function access(user, programId) {
  const view = await programView(user, programId); // course and enrolment check
  const content = salesContentFor(view.program.product);
  const gates = roleplayGates({ totals: view.totals, settings: view.program.settings, admin: view.isAdmin, sales: view.sales });
  return { product: view.program.product, content, preview: view.isAdmin, gates, topics: content?.BASICS.topics ?? [] };
}

/** Drills of today: a row exists only once the learner said something. */
const drillsToday = (userId) => prisma.sales_drills.count({ where: { user_id: userId, started_at: { gte: istPeriodStart('day') } } });

/** What the page needs of one drill. `row` is a saved row, or a preview in the same shape without an id. */
const drillView = (row, preview = false) => ({
  id: row.id ?? null,
  topic_id: row.topic_id,
  status: row.status,
  end_reason: row.end_reason ?? null,
  turns: row.turns,
  feedback: row.feedback ?? null,
  preview,
});

/** The Practise the basics list: every topic, with the learner's best and last result. */
export async function listDrills(user, programId) {
  const { topics, gates, preview } = await access(user, programId);
  const [used, rows] = await Promise.all([
    drillsToday(user.id),
    prisma.sales_drills.findMany({
      where: { user_id: user.id, program_id: programId, status: 'done' },
      orderBy: { ended_at: 'asc' },
      select: { topic_id: true, steps_used: true, steps_total: true, ended_at: true },
    }),
  ]);
  return {
    open: gates.practiceOpen,
    preview,
    messages: DRILL_MESSAGES,
    usage: { used, limit: config.limits.drillsPerDay },
    topics: topics.map((t) => {
      const mine = rows.filter((r) => r.topic_id === t.id);
      const last = mine.at(-1);
      return {
        id: t.id,
        title: t.title,
        name: drillName(t),
        goal: t.drill.goal,
        lead: t.drill.lead,
        who: t.tryIt.who,
        opener: t.tryIt.text,
        steps: drillSteps(t),
        result: last
          ? { best: Math.max(...mine.map((r) => r.steps_used)), last: last.steps_used, of: last.steps_total, tries: mine.length, at: last.ended_at }
          : null,
      };
    }),
  };
}

/** The customer's answer to the chat so far. */
async function customerReply({ user, product, topic, turns }) {
  const prompt = loadPrompt('drill_customer', 1);
  const { text } = await callAI({
    route: 'drill_customer',
    system: renderPrompt(prompt.text, {
      product: product.name, customer: topic.tryIt.who, topic: topic.title, goal: topic.drill.goal, opener: topic.tryIt.text,
    }),
    // The learner's words are wrapped as text, as in a role play
    messages: toMessages(turns.map((t) => ({ speaker: t.from === 'learner' ? 'learner' : 'counterpart', content: t.text }))),
    promptVersion: prompt.version,
    userId: user.id,
    organizationId: user.organization_id,
    productId: product.id,
  });
  const reply = String(text || '').trim();
  if (!reply) throw new InvalidOutputError('empty answer');
  return reply;
}

/** The word check, when the AI gives no feedback. A step such as "Wait with the pitch" looks at the first message only. */
function wordCheck(content, tryIt, texts) {
  const all = content.checkReply(tryIt, texts.join(' \n '));
  const first = content.checkReply(tryIt, texts[0]);
  return all.map((c, i) => (c.avoid ? first[i] : c)).map((s) => ({ name: s.name, used: s.used, note: s.used ? s.done : s.add }));
}

const CHAT_TAG = /<\/?\s*chat\s*>/gi;

async function aiCheck({ user, product, topic, turns }) {
  const { tryIt } = topic;
  const prompt = loadPrompt('sales_try_feedback', 2);
  const chat = turns.map((t) => `${t.from === 'learner' ? 'Learner' : 'Customer'}: ${t.text.replace(CHAT_TAG, '').replace(/\s+/g, ' ')}`).join('\n');
  const { data } = await callAI({
    route: 'drill_feedback',
    system: renderPrompt(prompt.text, {
      product: product.name,
      topic: topic.title,
      customer: tryIt.who,
      checks: tryIt.steps.map((s) => `- ${s.name}: ${s.add}${s.avoid ? ' (Judge only the learner’s first message.)' : ''}`).join('\n'),
      model_reply: tryIt.model,
    }),
    messages: [{ role: 'user', content: `<chat>\n${chat}\n</chat>` }],
    schema: salesTryFeedbackSchema,
    schemaName: 'drill_feedback',
    promptVersion: prompt.version,
    userId: user.id,
    organizationId: user.organization_id,
    productId: product.id,
  });
  return tryIt.steps.map((s) => {
    const check = data.checks.find((c) => c.name.trim().toLowerCase() === s.name.toLowerCase());
    if (!check) throw new InvalidOutputError(`no verdict for "${s.name}"`);
    return { name: s.name, used: check.used, note: check.note.trim() || (check.used ? s.done : s.add) };
  });
}

/** Feedback on the learner's messages. Never fails: without the AI, the words are checked. */
async function feedbackOn(p) {
  const { tryIt } = p.topic;
  let steps;
  let source = 'ai';
  try {
    steps = await aiCheck(p);
  } catch (err) {
    logger.warn('Drill: no AI feedback, the words were checked', { topic: p.topic.id, error: err.message });
    steps = wordCheck(p.content, tryIt, learnerTexts(p.turns));
    source = 'words';
  }
  return { heading: tryIt.heading, steps, model: tryIt.model, source };
}

async function finished(p, turns, reason) {
  const feedback = await feedbackOn({ ...p, turns });
  return {
    turns,
    learner_turns: learnerTexts(turns).length,
    status: 'done',
    end_reason: reason,
    feedback,
    steps_used: feedback.steps.filter((s) => s.used).length,
    steps_total: feedback.steps.length,
    ended_at: new Date(),
  };
}

/**
 * The topic, and the drill so far: a saved one (`drillId`), an admin's preview (`turns`, from the page),
 * or a new one that holds only the customer's first line.
 */
async function openDrill(user, programId, topicId, { drillId, turns }) {
  const ctx = await access(user, programId);
  const topic = ctx.topics.find((t) => t.id === topicId);
  if (!topic) throw new AppError('Drill not found.', 404);
  const fresh = { topic_id: topicId, status: 'active', turns: [{ from: 'customer', text: topic.tryIt.text }] };
  const base = { ...ctx, user, topic };

  if (ctx.preview) return { ...base, drill: { ...fresh, turns: [...fresh.turns, ...(turns || []).slice(1)] } };
  if (drillId) {
    const drill = await prisma.sales_drills.findFirst({ where: { id: drillId, user_id: user.id, program_id: programId, topic_id: topicId } });
    if (!drill) throw new AppError('Drill not found.', 404);
    return { ...base, drill };
  }
  if (!ctx.gates.practiceOpen) {
    throw new AppError(ctx.gates.courseComplete ? 'Practice opens when Sales training is finished.' : 'Practice opens when every module is complete.', 403);
  }
  return { ...base, drill: fresh };
}

/** Saves the change if the drill still is as it was read: of two messages sent at once, one is kept. */
async function save({ user, preview, drill }, programId, change) {
  if (preview) return drillView({ ...drill, ...change }, true);
  if (!drill.id) {
    const data = { user_id: user.id, program_id: programId, topic_id: drill.topic_id, status: 'active', ...change };
    return drillView(await prisma.sales_drills.create({ data }));
  }
  const { count } = await prisma.sales_drills.updateMany({
    where: { id: drill.id, status: 'active', learner_turns: drill.learner_turns },
    data: change,
  });
  if (!count) throw new AppError('This drill has moved on in another window. Open it again.', 409);
  return drillView({ ...drill, ...change });
}

/** One message of the learner: the customer answers, or the drill ends with its feedback. */
export async function sendMessage(user, programId, topicId, { text, drillId, turns }) {
  const p = await openDrill(user, programId, topicId, { drillId, turns });
  const { drill } = p;
  if (drill.status !== 'active' || learnerTexts(drill.turns).length >= LEARNER_MESSAGES) {
    throw new AppError('This drill has ended. Start it again to practise more.', 409);
  }
  const limit = config.limits.drillsPerDay;
  if (!p.preview && !drill.id && (await drillsToday(user.id)) >= limit) {
    throw new AppError(`You have reached today's limit of ${limit} drills. It resets at midnight IST.`, 429);
  }

  const next = [...drill.turns, { from: 'learner', text }];
  const said = learnerTexts(next).length;
  if (said >= LEARNER_MESSAGES) return save(p, programId, await finished(p, next, 'complete'));
  const reply = await customerReply({ ...p, turns: next });
  return save(p, programId, { turns: [...next, { from: 'customer', text: reply }], learner_turns: said });
}

/** The learner ends the drill. One that has ended gives its saved feedback again (the first answer may have been lost). */
export async function endDrill(user, programId, topicId, { drillId, turns }) {
  const p = await openDrill(user, programId, topicId, { drillId, turns });
  if (p.drill.status === 'done') return drillView(p.drill);
  if (!learnerTexts(p.drill.turns).length) throw new AppError('Say something first, then you get feedback.', 400);
  return save(p, programId, await finished(p, p.drill.turns, 'learner_ended'));
}
