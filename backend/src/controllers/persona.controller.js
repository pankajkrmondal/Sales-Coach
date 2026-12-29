/**
 * SuperAdmin persona review (doc 09 step 5.1): build buyers from segments,
 * edit, approve or retire them, set roleplay rules, and read learners'
 * roleplay transcripts for the realism review. Nothing reaches learners until
 * approved; the approver is stored.
 */
import prisma from '../config/database.js';
import AppError from '../utils/AppError.js';
import { InvalidOutputError, ProviderError } from '../ai/errors.js';
import catchAsync from '../utils/catchAsync.js';
// G-04 (19 Dec 2026): RETIRED, import { buildPersona, checkPersonaCard, PERSONA_DIMENSIONS, storedCardSchema } from '../services/roleplay/persona.service.js';
import { buildPersona, checkPersonaCard, cleanAdminPrompt, PERSONA_DIMENSIONS, storedCardSchema } from '../services/roleplay/persona.service.js';
import { orgWhere } from '../services/users/policy.js';
import { capture } from '../services/activity-log/activity-log.service.js';
import { loadPresetStates, newObjectionCount, replacedBuyers } from '../services/roleplay/presets.js';
import { isStepBusy } from '../services/products/onboarding.service.js';
import { updateProgramSettings } from '../services/products/goLive.service.js';

async function salesProgram(productId, user) {
  const program = await prisma.programs.findFirst({
    where: { product_id: productId, ...orgWhere(user), type: 'sales' },
    select: { id: true, name: true, settings: true, counterpart: true, product_id: true },
  });
  if (!program) throw new AppError('This product has no sales program.', 404);
  return program;
}

async function personaInOrg(id, user) {
  const persona = await prisma.personas.findFirst({ where: { id, ...orgWhere(user) } });
  if (!persona) throw new AppError('Persona not found.', 404);
  return persona;
}

/**
 * The program's buyers, the approved customers to build from (options), and since G-03 (19 Dec 2026):
 *  - presets    each buyer preset with its state: built | waiting (with reason) | todo
 *  - readiness  whether "Build the AI buyers" can run, and why not
 *  - build      the last run of the personas step (busy while it runs)
 *  - per buyer: newObjections (approved after it was built) and replaces (the approved buyer a draft replaces)
 * All additive: the classic admin ignores them.
 */
export const listPersonas = catchAsync(async (req, res) => {
  const program = await salesProgram(req.params.productId, req.user);
  // G-03 (19 Dec 2026): RETIRED, replaced by the query below (adds the product and the approval times of objections)
  // const [personas, segments, sessions] = await Promise.all([
  const [personas, segments, sessions, product, approvedObjections] = await Promise.all([
    prisma.personas.findMany({ where: { program_id: program.id }, orderBy: [{ is_certification: 'desc' }, { created_at: 'asc' }] }),
    prisma.product_segments.findMany({
      where: { product_id: program.product_id, status: 'approved', dimension: { in: PERSONA_DIMENSIONS } },
      select: { dimension: true, name: true },
      orderBy: [{ dimension: 'asc' }, { name: 'asc' }],
    }),
    prisma.roleplay_sessions.groupBy({ by: ['persona_id'], where: { persona: { program_id: program.id } }, _count: true }),
    prisma.products.findUnique({ where: { id: program.product_id } }),
    prisma.objections.findMany({ where: { product_id: program.product_id, status: 'approved' }, select: { approved_at: true } }),
  ]);
  const options = {};
  for (const d of PERSONA_DIMENSIONS) options[d] = segments.filter((s) => s.dimension === d).map((s) => s.name);
  const used = new Map(sessions.map((s) => [s.persona_id, s._count]));
  const { states, readiness } = await loadPresetStates(product, program.id);
  const approvedTimes = approvedObjections.map((o) => o.approved_at);
  const replaces = replacedBuyers(personas);
  const run = product.onboarding?.personas || null;
  res.json({
    success: true,
    program,
    options,
    // G-03 (19 Dec 2026): RETIRED, personas: personas.map((p) => ({ ...p, sessions: used.get(p.id) || 0 })),
    personas: personas.map((p) => ({
      ...p,
      sessions: used.get(p.id) || 0,
      newObjections: ['draft', 'approved'].includes(p.status) ? newObjectionCount(p.created_at, approvedTimes) : 0,
      replaces: replaces.get(p.id) || null,
    })),
    presets: states,
    readiness,
    build: run ? { state: run.state, busy: isStepBusy(run), result: run.result || null, error: run.error || null, finished_at: run.finished_at || null } : null,
  });
});

export const buildPersonaNow = catchAsync(async (req, res) => {
  const program = await salesProgram(req.params.productId, req.user);
  // G-04 (19 Dec 2026): RETIRED, const { is_certification, note, ...spec } = req.body;
  // mood and prompt: how the buyer plays, set by the admin (stored in the card); note stays for /admin/classic
  // BUYER-MOODS: sentiment is the buyer's mood from real calls (it sets mood, the level)
  const { is_certification, note, mood, prompt, sentiment, ...spec } = req.body;
  try {
    const { persona, costUsd } = await buildPersona({
      // G-04 (19 Dec 2026): RETIRED, programId: program.id, spec, kind: 'admin', isCertification: !!is_certification, note: note || null, userId: req.user.id,
      programId: program.id, spec, kind: 'admin', isCertification: !!is_certification, note: note || null, mood: mood || null, prompt: prompt || null, sentiment: sentiment || null, userId: req.user.id,
    });
    res.json({ success: true, persona, costUsd });
  } catch (err) {
    if (err instanceof InvalidOutputError || err instanceof ProviderError) {
      throw new AppError(`The buyer could not be written. ${err.message}`, err.statusCode);
    }
    throw err;
  }
});

/** Edits the card or the certification flag. Any edit needs a fresh approval. */
export const updatePersona = catchAsync(async (req, res) => {
  const persona = await personaInOrg(req.params.id, req.user);
  if (persona.status === 'auto') throw new AppError('Learner practice buyers cannot be edited.', 409);
  const data = {};
  if (req.body.card) {
    const parsed = storedCardSchema.safeParse(req.body.card);
    if (!parsed.success) {
      throw new AppError(`The card is not valid: ${parsed.error.issues.slice(0, 3).map((i) => `${i.path.join('.')} ${i.message}`).join('; ')}`, 400);
    }
    // G-04 (19 Dec 2026): the admin's short prompt is kept as one trimmed line, and dropped when empty
    const prompt = cleanAdminPrompt(parsed.data.prompt);
    const { prompt: _typed, ...rest } = parsed.data;
    // G-04 (19 Dec 2026): RETIRED, const { card, errors } = checkPersonaCard(parsed.data);
    const { card, errors } = checkPersonaCard(prompt ? { ...rest, prompt } : rest);
    if (errors.length) throw new AppError(`The card is not valid: ${errors.join('; ')}.`, 400);
    data.card = card;
    data.name = card.name.slice(0, 200);
  }
  if (typeof req.body.is_certification === 'boolean') data.is_certification = req.body.is_certification;
  const updated = await prisma.personas.update({
    where: { id: persona.id },
    data: { ...data, status: 'draft', approved_by: null, approved_at: null },
  });
  res.json({ success: true, persona: updated });
});

/** approved | retired. Learner practice buyers ("auto") can be approved to list them for everyone. */
export const setPersonaStatus = catchAsync(async (req, res) => {
  const persona = await personaInOrg(req.params.id, req.user);
  const { status } = req.body;
  if (status === 'approved' && (persona.card?.hidden_objections?.length || 0) < 3) {
    throw new AppError('This persona has fewer than 3 hidden objections.', 409);
  }
  const updated = await prisma.personas.update({
    where: { id: persona.id },
    data: { status, approved_by: req.user.id, approved_at: new Date() },
  });
  await capture(persona.organization_id, req.user.id, status === 'approved' ? 'APPROVE' : 'UPDATE', 'BUYER', persona.id, `${persona.name} (${persona.role})`, { status: persona.status }, { status });
  res.json({ success: true, persona: updated });
});

/** Roleplay rules stored in the program settings: required certification buyers, practice gate. */
export const updateRoleplaySettings = catchAsync(async (req, res) => {
  // The same writer as the Go live page: it changes only the rules and writes the activity log
  const { settings } = await updateProgramSettings(req.user, req.params.productId, req.body);
  res.json({ success: true, program: { settings } });
});

/** Recent roleplays of everyone in the program, for the realism review. */
export const listSessions = catchAsync(async (req, res) => {
  const program = await salesProgram(req.params.productId, req.user);
  const sessions = await prisma.roleplay_sessions.findMany({
    // Only learners whose call the reader may open (assertCanReviewLearner): their own company's, unless Super Admin
    where: { persona: { program_id: program.id }, user: orgWhere(req.user) },
    include: {
      persona: { select: { id: true, name: true, role: true, is_certification: true } },
      user: { select: { name: true, email: true, organization: { select: { name: true } } } },
      _count: { select: { turns: true } },
      evaluation: { select: { status: true, overall: true } },
    },
    orderBy: { started_at: 'desc' },
    take: 100,
  });
  res.json({
    success: true,
    sessions: sessions.map((s) => ({
      id: s.id, mode: s.mode, status: s.status, stage: s.stage, end_reason: s.end_reason, is_preview: s.is_preview,
      started_at: s.started_at, ended_at: s.ended_at, turns: s._count.turns, persona: s.persona, user: s.user,
      scoring: s.evaluation?.status || null,
      score: s.evaluation?.status === 'done' && s.evaluation.overall !== null ? Number(s.evaluation.overall) : null,
    })),
  });
});
