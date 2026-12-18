/**
 * Keep it up to date (F-16). One place for the Super Admin to handle every proposed change to a
 * product's content, whether it came from the daily website read or from a replaced document.
 *
 *  - draftRevisionsForUpdate: an AI revision of each affected lesson, started only by an admin action.
 *    The four presets are notes added to today's AI rewrite; nothing new is sent to the AI.
 *  - approveUpdateWithRevisions: approves the change and the chosen revisions together, then rechecks the
 *    questions of the revised lessons.
 *  - rejectUpdate: rejects the change and its draft revisions.
 *  - listProductUpdates: one list, newest first.
 *
 * Nothing reaches learners before approval: a revision is a draft copy until approved.
 */
import prisma from '../../config/database.js';
import logger from '../../config/logger.js';
import AppError from '../../utils/AppError.js';
import { approvalBlocker, approveRevision, recheckLessonQuestions, startRevision } from '../course/lessonRevision.service.js';
import { reviewContentUpdate } from './syncChanges.service.js';

/** Preset name → note for the AI rewrite. */
export const PRESETS = Object.freeze({
  shorter: 'Make the lesson shorter: keep every fact, cut repetition and filler.',
  simpler: 'Use simpler words: short sentences, no jargon, as for someone new to the product.',
  sales_example: 'Add one short example of how a salesperson would use this fact in a real conversation with a buyer.',
  match_website: 'Match the website: use the same names, wording and numbers the website uses now.',
});

export const MAX_NOTE = 2000;

/** The note for the AI: the preset first, then the admin's own words. Pure. */
export function revisionNote(preset, note) {
  if (preset && !PRESETS[preset]) throw new AppError('Unknown preset.', 400);
  return [preset ? PRESETS[preset] : '', String(note || '').trim()].filter(Boolean).join('\n').slice(0, MAX_NOTE);
}

/** Which of a change's flagged lessons can be revised now, and why the others cannot. Pure. */
export function planDrafts(affectedLessons = [], onlyIds = null) {
  const wanted = onlyIds ? new Set(onlyIds) : null;
  const targets = [];
  const skipped = [];
  for (const l of affectedLessons) {
    if (wanted && !wanted.has(l.id)) continue;
    if (l.module?.status !== 'published') skipped.push({ id: l.id, title: l.title, reason: 'Its module is not live yet: edit the lesson in Review.' });
    else if (l.status !== 'approved') skipped.push({ id: l.id, title: l.title, reason: 'The lesson is not approved yet.' });
    else targets.push(l);
  }
  return { targets, skipped };
}

async function loadPending(id, organizationId) {
  const update = await prisma.content_updates.findFirst({ where: { id, product: organizationId ? { organization_id: organizationId } : {} } }); // null: Super Admin
  if (!update) throw new AppError('Update not found.', 404);
  if (update.status !== 'pending') throw new AppError('This update has already been decided.', 409);
  return update;
}

/**
 * Starts an AI revision for each affected lesson of a pending change.
 * @param {object} p  enqueueRewrite({ revisionId, userId }) queues the worker job
 */
export async function draftRevisionsForUpdate({ id, organizationId, userId, preset = null, note = '', lessonIds = null, enqueueRewrite }) {
  const update = await loadPending(id, organizationId);
  const text = revisionNote(preset, note);
  const base = `Website change: ${update.summary || update.url || 'a source changed'}`;
  const { targets, skipped } = planDrafts(update.proposal?.affected?.lessons, lessonIds);
  if (!targets.length) throw new AppError(skipped[0]?.reason || 'No lesson is flagged for this change.', 409);

  const revisions = [];
  for (const lesson of targets) {
    try {
      const { revision } = await startRevision({ lessonId: lesson.id, userId, origin: 'ai', note: [base, text].filter(Boolean).join('\n'), contentUpdateId: update.id });
      try {
        await enqueueRewrite({ revisionId: revision.id, userId });
      } catch (err) {
        await prisma.lesson_revisions.update({ where: { id: revision.id }, data: { ai_status: 'failed', error: String(err.message).slice(0, 500) } });
        throw err;
      }
      revisions.push(revision);
    } catch (err) {
      if (!(err instanceof AppError)) throw err;
      skipped.push({ id: lesson.id, title: lesson.title, reason: err.message });
    }
  }
  return { revisions, skipped };
}

/**
 * Approves the change and the revisions picked. All revisions are checked first, so a blocked one
 * stops the whole approval and nothing is half done. The questions of every revised lesson are
 * rechecked afterwards; if that fails, the approval stands and the lessons are named.
 */
export async function approveUpdateWithRevisions({ id, organizationId, userId, revisionIds = [] }) {
  const update = await loadPending(id, organizationId);
  const revisions = revisionIds.length
    ? await prisma.lesson_revisions.findMany({ where: { id: { in: revisionIds } }, include: { lesson: true } })
    : [];
  if (revisions.length !== new Set(revisionIds).size) throw new AppError('A revision was not found.', 404);
  for (const r of revisions) {
    if (r.content_update_id !== update.id) throw new AppError('A revision does not belong to this update.', 400);
    const blocker = approvalBlocker(r, r.lesson);
    if (blocker) throw new AppError(`${r.lesson.title}: ${blocker}`, 409);
  }

  const lessonIds = [];
  let questionsToRecheck = 0;
  for (const r of revisions) {
    const out = await approveRevision({ revisionId: r.id, userId });
    questionsToRecheck += out.questionsToRecheck;
    lessonIds.push(r.lesson_id);
  }
  const decided = await reviewContentUpdate({ id: update.id, decision: 'approved', userId, organizationId });

  let rechecked = 0;
  const recheckFailed = [];
  for (const lessonId of lessonIds) {
    try {
      const out = await recheckLessonQuestions({ lessonId, userId });
      rechecked += out.checked || 0;
    } catch (err) {
      if (err instanceof AppError && err.statusCode === 409) continue; // no questions waiting
      logger.warn('Recheck after update failed', { lessonId, error: err.message });
      recheckFailed.push(lessonId);
    }
  }
  return { update: decided.update, result: decided.result, approvedRevisions: revisions.length, questionsToRecheck, rechecked, recheckFailed };
}

/** Rejects the change and any draft revisions made for it. */
export async function rejectUpdate({ id, organizationId, userId }) {
  const update = await loadPending(id, organizationId);
  const drafts = await prisma.lesson_revisions.updateMany({
    where: { content_update_id: update.id, status: 'draft', NOT: { ai_status: 'running' } },
    data: { status: 'rejected', reviewed_by: userId, reviewed_at: new Date() },
  });
  const decided = await reviewContentUpdate({ id: update.id, decision: 'rejected', userId, organizationId });
  return { update: decided.update, rejectedRevisions: drafts.count };
}

/** How a change reads in the list: what changed, where, and what it touches. Pure. */
export function updateView(u, revisions = []) {
  const affected = u.proposal?.affected;
  const isDoc = typeof u.url === 'string' && u.url.startsWith('doc://');
  return {
    id: u.id,
    state: u.status === 'pending' ? 'proposed' : 'decided',
    status: u.status,
    kind: isDoc ? 'document' : 'website',
    change_type: u.change_type,
    summary: u.summary,
    url: isDoc ? null : u.url,
    diff: u.proposal?.diff || { added: [], removed: [] },
    chapter: u.proposal?.chapter || null,
    error: u.proposal?.error || null,
    lessons: affected?.lessons || [],
    questions: affected?.questions?.length || 0,
    revisions: revisions.map((r) => ({
      id: r.id, lesson_id: r.lesson_id, lesson_title: r.lesson?.title, status: r.status, ai_status: r.ai_status,
      error: r.error, warnings: r.warnings, note: r.note, content_md: r.content_md, key_points: r.key_points,
      live_content_md: r.lesson?.content_md,
    })),
    created_at: u.created_at,
    reviewed_at: u.reviewed_at,
  };
}

/** One list for the product page: your sources, then every change, newest first. */
export async function listProductUpdates(productId) {
  const [updates, sources, documents, lastRun] = await Promise.all([
    prisma.content_updates.findMany({ where: { product_id: productId, status: { not: 'superseded' } }, orderBy: { created_at: 'desc' }, take: 200 }),
    prisma.kb_sources.count({ where: { product_id: productId, source_type: 'website', status: 'active' } }),
    prisma.kb_sources.findMany({ where: { product_id: productId, source_type: 'document', status: 'active' }, select: { id: true, title: true, fetched_at: true }, orderBy: { created_at: 'desc' } }),
    prisma.sync_runs.findFirst({ where: { product_id: productId }, orderBy: { started_at: 'desc' } }),
  ]);
  const revisions = updates.length
    ? await prisma.lesson_revisions.findMany({
        where: { content_update_id: { in: updates.map((u) => u.id) } },
        include: { lesson: { select: { title: true, content_md: true } } },
        orderBy: { created_at: 'asc' },
      })
    : [];
  const byUpdate = new Map();
  for (const r of revisions) byUpdate.set(r.content_update_id, [...(byUpdate.get(r.content_update_id) || []), r]);
  return {
    sources: { websitePages: sources, documents, lastRun: lastRun ? { started_at: lastRun.started_at, finished_at: lastRun.finished_at, pages_checked: lastRun.pages_checked, pages_changed: lastRun.pages_changed, status: lastRun.status, error: lastRun.error } : null },
    updates: updates.map((u) => updateView(u, byUpdate.get(u.id))),
  };
}
