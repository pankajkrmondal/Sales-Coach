/**
 * Roleplay sessions (doc 09 steps 5.2–5.3, doc 08 section 2).
 *
 * Gates (decided in the plan's learner journey, doc 09 section 10):
 *  - practice opens when every module is complete (program setting
 *    practice_requires_course, default true); limit per learner per day
 *  - certification opens when Practise is finished too (P11); only approved
 *    certification personas; Tier 2; limit per learner per day
 *  - admins can try any persona that is not retired, in either mode; their
 *    sessions are marked is_preview and never count towards a certificate
 *
 * A turn = one salesperson message and the buyer's streamed reply. Both are
 * stored only after the reply succeeded, so a failed call costs the learner
 * nothing. The buyer's reply to the last allowed message closes the call;
 * the buyer can also close it (next step agreed, or call ended).
 * A finished call is scored in the background (services/scoring); a passed
 * certification call can issue the certificate.
 */
import prisma from '../../config/database.js';
import config from '../../config/index.js';
import logger from '../../config/logger.js';
import { REVIEW_ROLES } from '../../config/roles.js';
import { canAccessProduct } from '../users/policy.js';
import { assertCanReviewLearner } from '../users/access.service.js';
import { isScorable, startScoring } from '../scoring/evaluation.service.js';
import { issueCertificateIfEligible, learnerReadiness } from '../scoring/certificate.service.js';
import { InvalidOutputError, ProviderError } from '../../ai/errors.js';
import AppError from '../../utils/AppError.js';
import { istPeriodStart } from '../../utils/time.js';
import { publicPersona } from '../../ai/schemas/persona.js';
import { programView } from '../learner/progress.service.js';
import { loadProductData } from '../products/productData.js';
import { buildPersona, PERSONA_DIMENSIONS } from './persona.service.js';
import { DIFFICULTIES, STAGES, buyerSystemPrompt, buyerTurn, difficultyNote, pacingNote, toMessages } from './buyer.js';
import { openingMessage, roleQuestions, roleQuestionsNote } from './opening.js';
import { embedTexts } from '../../ai/embeddings.js';
import { hybridSearch } from '../ingestion/kbStore.js';

const WEBSITE_NOTES = 3; // excerpts per turn

const isReviewer = (user) => REVIEW_ROLES.includes(user.role);
/** Admin of the session's product (G1: product managers only for their assigned products). */
const isSessionAdmin = (user, session) => canAccessProduct(user, session.persona.program.product);
const sessionMaxMs = () => config.limits.roleplaySessionHours * 3600 * 1000;

/** After scoring: a learner's certification call may complete the certificate. */
async function afterScored({ session }) {
  if (session.mode === 'certification' && !session.is_preview) {
    await issueCertificateIfEligible(session.user_id, session.persona.program_id);
  }
}

/** Starts scoring a finished call in the background, if it is long enough. Never throws. */
export async function scoreInBackground(sessionId, { force = false } = {}) {
  try {
    const session = await prisma.roleplay_sessions.findUnique({ where: { id: sessionId }, include: { turns: { select: { speaker: true } } } });
    if (!session || !isScorable(session).ok) return null;
    return await startScoring(sessionId, { force, onScored: afterScored });
  } catch (err) {
    logger.error('Could not start scoring', { sessionId, error: err.message });
    return null;
  }
}

/**
 * P11 (29 Dec 2026): what a learner still needs before Practise is finished: the product's minimum number of
 * scored practice calls, and its readiness target from practice calls.
 */
function practiceMissing({ overall, calls, passMark, reached }, minCalls) {
  if (reached) return []; // finished once, finished for good
  const missing = [];
  const more = minCalls - calls;
  if (more > 0) missing.push({ key: 'calls', text: `${more} more practice call${more === 1 ? '' : 's'}` });
  if (overall === null) {
    if (more <= 0) missing.push({ key: 'readiness', text: 'A first scored practice call' });
  } else if (overall < passMark) missing.push({ key: 'readiness', text: `Readiness ${overall}%, target ${passMark}%` });
  return missing;
}

/**
 * Pure gate rules, unit-tested. `practice` (certificationAccess): { overall, calls, reached, passMark, hasBuyer, started }.
 * Without it certification stays closed for learners, because Practise is not known to be finished.
 */
export function roleplayGates({ totals, settings: saved, admin: isAdmin = false, sales = null, practice = null }) {
  const settings = saved || {};
  const admin = isAdmin;
  const courseComplete = totals.modules > 0 && totals.modulesComplete === totals.modules;
  // Sales training, where the product has it, comes between Product learning and Practise
  const salesComplete = !sales || !!sales.complete;
  const practiceNeedsCourse = settings.practice_requires_course !== false;
  const minPracticeCalls = Number(settings.min_practice_calls) > 0 ? Number(settings.min_practice_calls) : 0;
  // A course without a practice buyer cannot ask for practice calls: certification would never open
  const noPracticeBuyer = practice?.hasBuyer === false;
  const practiceLeft = practice && !noPracticeBuyer ? practiceMissing(practice, minPracticeCalls) : [];
  const practiceComplete = !!practice && !practiceLeft.length;
  // Whoever wrote in a certification call keeps certification, whatever changes later
  const certificationStarted = !!practice?.started;
  const certificationOpen = admin || certificationStarted || (courseComplete && salesComplete && practiceComplete);
  return {
    courseComplete,
    salesComplete,
    // Practice opens once every module and Sales training are complete (admins always; a product can switch the rule off)
    practiceOpen: admin || !practiceNeedsCourse || (courseComplete && salesComplete),
    // P11: RETIRED, finished learning alone opened it: certificationOpen: admin || (courseComplete && salesComplete),
    certificationOpen,
    certificationStarted,
    practiceComplete,
    noPracticeBuyer,
    minPracticeCalls,
    // What is still missing, in words for the learner
    certificationMissing: certificationOpen ? [] : [
      ...(courseComplete ? [] : [{ key: 'learning', text: `Product learning: ${totals.modulesComplete} of ${totals.modules} modules finished` }]),
      ...(salesComplete ? [] : [{ key: 'sales', text: `Sales learning: ${sales.passed} of ${sales.topics} topics finished` }]),
      ...practiceLeft,
    ],
    certRequired: Number(settings.cert_required_personas) || 1,
  };
}

/**
 * P11: the gates of one learner, with what opens certification: readiness from practice calls, how many were
 * scored, whether there is a buyer to practise with, and whether they already started certification
 * (a certification call in which they wrote something).
 */
export async function certificationAccess(user, programId, { view, readiness }) {
  const [buyers, startedCalls] = await Promise.all([
    prisma.personas.count({ where: { program_id: programId, is_certification: false, status: { in: ['approved', 'draft'] } } }),
    prisma.roleplay_sessions.count({
      where: {
        user_id: user.id, mode: 'certification', is_preview: false, persona: { program_id: programId }, turns: { some: { speaker: 'learner' } },
      },
    }),
  ]);
  return roleplayGates({
    totals: view.totals,
    settings: view.program.settings,
    admin: view.isAdmin,
    sales: view.sales,
    practice: { ...readiness.practice, passMark: readiness.passMark, hasBuyer: buyers > 0, started: startedCalls > 0 },
  });
}

/** Calls of this mode started today in which the learner spoke. The buyer's first line is saved at once, so it does not count. */
async function sessionsToday(userId, mode) {
  return prisma.roleplay_sessions.count({
    where: { user_id: userId, mode, started_at: { gte: istPeriodStart('day') }, turns: { some: { speaker: 'learner' } } },
  });
}

/** Stops a new call when today's calls are used up. */
async function assertCallsLeft(userId, mode) {
  const limit = mode === 'certification' ? config.limits.certificationRoleplaysPerDay : config.limits.practiceRoleplaysPerDay;
  if ((await sessionsToday(userId, mode)) >= limit) {
    throw new AppError(`You have reached today's limit of ${limit} ${mode} roleplays. It resets at midnight IST.`, 429);
  }
}

/** Unfinished sessions past the time limit are closed as expired. */
async function expireOldSessions(userId) {
  await prisma.roleplay_sessions.updateMany({
    where: { user_id: userId, status: 'active', started_at: { lt: new Date(Date.now() - sessionMaxMs()) } },
    data: { status: 'finished', end_reason: 'expired', ended_at: new Date() },
  });
}

function sessionSummary(s) {
  return {
    id: s.id,
    mode: s.mode,
    status: s.status,
    stage: s.stage,
    end_reason: s.end_reason,
    is_preview: s.is_preview,
    started_at: s.started_at,
    ended_at: s.ended_at,
    persona: publicPersona(s.persona),
    turns: s._count?.turns ?? 0,
    scoring: s.evaluation?.status || null,
    score: s.evaluation?.status === 'done' && s.evaluation.overall !== null ? Number(s.evaluation.overall) : null,
  };
}

/** Everything the learner's Roleplay page needs. */
export async function roleplayHub(user, programId) {
  const view = await programView(user, programId);
  const admin = view.isAdmin;
  await expireOldSessions(user.id);

  const [listed, mine, segments, practiceUsed, certUsed, sessions] = await Promise.all([
    prisma.personas.findMany({
      // NO-APPROVAL-PRACTICE (22 Dec 2026): learners see draft practice buyers too; certification buyers
      // still need approval (filtered below). RETIRED: status: admin ? { in: ['approved', 'draft'] } : 'approved',
      where: { program_id: programId, status: { in: ['approved', 'draft'] } },
      orderBy: { created_at: 'asc' },
    }).then((rows) => rows.filter((p) => admin || !p.is_certification || p.status === 'approved')),
    // F-21 step 7: learners no longer build buyers, so only admins (previews) still have their own ones.
    // RETIRED: every learner's own buyers were listed:
    // prisma.personas.findMany({ where: { program_id: programId, status: 'auto', created_by: user.id }, orderBy: { created_at: 'desc' }, take: 10 }),
    admin
      ? prisma.personas.findMany({
        where: { program_id: programId, status: 'auto', created_by: user.id },
        orderBy: { created_at: 'desc' },
        take: 10,
      })
      : [],
    prisma.product_segments.findMany({
      where: { product_id: view.program.product.id, status: 'approved', dimension: { in: PERSONA_DIMENSIONS } },
      select: { dimension: true, name: true, profile: true },
      orderBy: [{ dimension: 'asc' }, { name: 'asc' }],
    }),
    sessionsToday(user.id, 'practice'),
    sessionsToday(user.id, 'certification'),
    prisma.roleplay_sessions.findMany({
      where: { user_id: user.id, persona: { program_id: programId } },
      include: { persona: true, _count: { select: { turns: true } }, evaluation: { select: { status: true, overall: true } } },
      orderBy: { started_at: 'desc' },
      take: 20,
    }),
  ]);

  const options = {};
  for (const d of PERSONA_DIMENSIONS) options[d] = segments.filter((s) => s.dimension === d).map((s) => s.name);
  const { readiness } = await learnerReadiness(user, programId);
  const gates = await certificationAccess(user, programId, { view, readiness });
  const practiceList = [...listed.filter((p) => !p.is_certification), ...mine.filter((p) => !listed.some((x) => x.id === p.id))];

  return {
    program: { id: view.program.id, name: view.program.name, product: view.program.product },
    ...gates,
    // Admins: locks and approvals do not apply, sessions are previews
    preview: admin,
    totals: view.totals,
    // P11: from practice calls alone; `readiness` below follows the certification calls once there are any
    practice: readiness.practice,
    turnCap: config.limits.roleplayTurnCap,
    usage: {
      practice: { used: practiceUsed, limit: config.limits.practiceRoleplaysPerDay },
      certification: { used: certUsed, limit: config.limits.certificationRoleplaysPerDay },
    },
    certificationPersonas: listed.filter((p) => p.is_certification).map(publicPersona),
    practicePersonas: listed.filter((p) => !p.is_certification).map(publicPersona),
    myPracticePersonas: mine.map(publicPersona),
    options,
    // Buyer roles to pick from, with what each one cares about (from the role segments).
    // F-21 step 7: only roles with a practice buyer the admin set up (approved; drafts too in an admin's preview).
    // RETIRED: every approved role was listed, and a role without a buyer had one built for the learner:
    // roles: segments.filter((s) => s.dimension === 'role').map((s) => roleBrief(s)),
    roles: practiseRoles(segments, listed).map((s) => roleBrief(s)),
    readiness: readiness.overall === null ? { overall: null, passMark: readiness.passMark, dimensions: [] } : {
      overall: readiness.overall,
      passMark: readiness.passMark,
      band: readiness.band,
      source: readiness.source,
      dimensions: readiness.dimensions,
    },
    recommended: recommendBuyer({ buyers: practiceList, sessions, readiness }),
    sessions: withScoreChange(sessions.map(sessionSummary)),
  };
}

/**
 * F-21 step 7: the role segments a learner can practise with: those with a practice buyer among `buyers`
 * (the listed ones: approved for learners). Pure, unit-tested.
 */
export function practiseRoles(segments, buyers) {
  const withBuyer = new Set(buyers.filter((p) => !p.is_certification).map((p) => p.role));
  return segments.filter((s) => s.dimension === 'role' && withBuyer.has(s.name));
}

/** F-21 step 7: what a learner is told when they try to build a buyer. */
export const BUYERS_FROM_ADMIN = 'Buyers are set up by your admin.';

/** A short line on what a role cares about, from its segment profile. */
/** A role for the learner's role picker: the card line plus the brief shown before a chat. Objections stay hidden. */
export function roleBrief(segment) {
  const profile = segment.profile || {};
  const text = (v) => String(typeof v === 'object' && v ? v.text || v.name || '' : v ?? '').trim();
  const list = (v, n) => (Array.isArray(v) ? v : []).map(text).filter(Boolean).slice(0, n);
  return {
    name: segment.name,
    summary: roleSummary(profile),
    about: text(profile.summary),
    goals: list(profile.goals, 3),
    pains: list(profile.pains, 3),
    measures: list(profile.measures, 4),
  };
}

function roleSummary(profile = {}) {
  const pick = (v) => (Array.isArray(v) ? v[0] : v);
  const text = profile.summary || pick(profile.goals) || pick(profile.pains) || '';
  const t = String(typeof text === 'object' ? text.text || text.name || '' : text).trim();
  return t.length > 90 ? `${t.slice(0, 87).replace(/\s+\S*$/, '')}…` : t;
}

/** Each scored call's change against the scored call before it (sessions are newest first). */
export function withScoreChange(list) {
  return list.map((s, i) => {
    if (s.score === null) return { ...s, change: null };
    const prev = list.slice(i + 1).find((x) => x.score !== null);
    return { ...s, change: prev ? Math.round((s.score - prev.score) * 10) / 10 : null, first: !prev };
  });
}

/**
 * The buyer to practise with next: one the learner has met least (fresh concerns), and
 * the reason in terms of the learner's two weakest skills. Pure, unit-tested.
 */
export function recommendBuyer({ buyers, sessions, readiness }) {
  if (!buyers.length) return null;
  const met = new Map();
  for (const s of sessions) if (s.mode === 'practice') met.set(s.persona_id, (met.get(s.persona_id) || 0) + 1);
  const buyer = [...buyers].sort((a, b) => (met.get(a.id) || 0) - (met.get(b.id) || 0))[0];
  const weak = [...(readiness?.dimensions || [])].sort((a, b) => a.score - b.score).slice(0, 2);
  const name = (buyer.card?.name || buyer.name).split(' ')[0];
  const fresh = !met.get(buyer.id);
  let reason;
  if (!weak.length) reason = `Start here to get your first scores on the six skills. ${fresh ? `You have not chatted with ${name} yet.` : ''}`.trim();
  else {
    const list = weak.map((d) => `${d.name.toLowerCase()} (${d.score})`).join(' and ');
    reason = `Your weakest ${weak.length === 1 ? 'skill is' : 'skills are'} ${list}. ${fresh ? `You have not chatted with ${name} yet, so you will meet new concerns.` : `${name} is the buyer you have practised with least.`}`;
  }
  return { persona: publicPersona(buyer), reason, weak: weak.map((d) => d.key) };
}

/**
 * A practice buyer built from a segment combination. F-21 step 7 (Harish, 18 Dec): buyers belong to the
 * Super Admin, so learners are refused; an admin previewing the learner pages still can.
 */
export async function createPracticePersona(user, programId, spec) {
  const view = await programView(user, programId);
  if (!view.isAdmin) throw new AppError(BUYERS_FROM_ADMIN, 403);
  const gates = roleplayGates({ totals: view.totals, settings: view.program.settings, admin: view.isAdmin, sales: view.sales });
  if (!gates.practiceOpen) throw new AppError(gates.courseComplete ? 'Practice opens when Sales training is finished.' : 'Practice opens when every module is complete.', 403);
  try {
    const { persona, reused } = await buildPersona({ programId, spec, kind: 'practice', userId: user.id, organizationId: user.organization_id });
    return { persona: publicPersona(persona), reused };
  } catch (err) {
    if (err instanceof InvalidOutputError || err instanceof ProviderError) {
      logger.error('Practice persona build failed', { error: err.message });
      throw new AppError('We could not create this buyer just now. Please try again in a minute.', 502);
    }
    throw err;
  }
}

/**
 * G-04 (19 Dec 2026): the buyer's mood in a call. Certification is always Realistic, so every learner
 * meets the same test. In practice, the mood the admin set on the buyer (card.mood) wins; a buyer
 * without one (built before G-04, or from a preset) is Realistic: the pages stopped sending `asked` with 7A.
 * @param {{ mode: string, card?: object, asked?: string }} p
 */
export function sessionDifficulty({ mode, card = {}, asked }) {
  if (mode === 'certification') return 'realistic';
  if (DIFFICULTIES.includes(card?.mood)) return card.mood;
  return DIFFICULTIES.includes(asked) ? asked : 'realistic';
}

export async function startSession(user, { personaId, mode, difficulty = 'realistic' }) {
  // A buyer belongs to the product's owner company; learners of companies the product is
  // assigned to use it too (doc 15, Phase 3). programView checks the course is open to them.
  const persona = await prisma.personas.findUnique({ where: { id: personaId } });
  if (!persona || persona.status === 'retired') throw new AppError('Buyer not found.', 404);
  const view = await programView(user, persona.program_id).catch((err) => {
    throw err.statusCode === 404 ? new AppError('Buyer not found.', 404) : err;
  }); // course and enrolment check
  const admin = view.isAdmin;

  if (!admin) {
    // P11: certification also waits for Practise, so it needs the learner's readiness
    const gates = mode === 'certification'
      ? await certificationAccess(user, persona.program_id, await learnerReadiness(user, persona.program_id))
      : roleplayGates({ totals: view.totals, settings: view.program.settings, admin, sales: view.sales });
    if (mode === 'certification') {
      if (!gates.certificationOpen) throw new AppError(`Certification is not open yet. Still needed: ${gates.certificationMissing.map((m) => m.text).join('; ')}.`, 403);
      if (!persona.is_certification || persona.status !== 'approved') throw new AppError('This buyer is not used for certification.', 400);
    } else {
      if (!gates.practiceOpen) throw new AppError(gates.courseComplete ? 'Practice opens when Sales training is finished.' : 'Practice opens when every module is complete.', 403);
      if (persona.is_certification) throw new AppError('Certification buyers are met only in certification.', 400);
      // F-21 step 7: only buyers the admin approved. RETIRED: a learner's own built buyer ('auto') was allowed too:
      // if (!['approved', 'auto'].includes(persona.status)) throw new AppError('This buyer is not available yet.', 400);
      // NO-APPROVAL-PRACTICE (22 Dec 2026): draft practice buyers are open too, without the admin's approval.
      // RETIRED: if (persona.status !== 'approved') throw new AppError(…)
      if (!['approved', 'draft'].includes(persona.status)) throw new AppError('This buyer is not available. Choose one of the buyers your admin set up.', 400);
    }
  }
  await assertCallsLeft(user.id, mode);

  await expireOldSessions(user.id);
  const session = await prisma.roleplay_sessions.create({
    data: { user_id: user.id, persona_id: persona.id, mode, is_preview: admin },
  });

  // The buyer opens with a question their role cares about (from the role's approved profile)
  const roleSegment = await prisma.product_segments.findFirst({
    where: { product_id: view.program.product.id, dimension: 'role', name: persona.role, status: 'approved' },
    select: { profile: true },
  });
  const questions = roleQuestions({ role: persona.role, title: persona.card?.title, faqs: roleSegment?.profile?.faqs });
  await prisma.roleplay_turns.create({
    data: {
      session_id: session.id,
      turn_index: 0,
      speaker: 'counterpart',
      content: openingMessage({ card: persona.card, questions }),
      meta: {
        stage: 'discovery', outcome: 'open', interest: 2, opener: true, questions,
        // Certification is always the realistic buyer, so every learner meets the same test
        // G-04 (19 Dec 2026): RETIRED, difficulty: mode === 'certification' || !DIFFICULTIES.includes(difficulty) ? 'realistic' : difficulty,
        // The admin's mood on the buyer wins over the learner's pick (sessionDifficulty)
        difficulty: sessionDifficulty({ mode, card: persona.card, asked: difficulty }),
      },
    },
  });
  return { sessionId: session.id };
}

async function loadSession(user, sessionId, { forWrite = false } = {}) {
  const session = await prisma.roleplay_sessions.findFirst({
    where: { id: sessionId },
    include: {
      persona: { include: { program: { include: { product: true } } } },
      turns: { orderBy: { turn_index: 'asc' } },
      user: { select: { id: true, name: true, organization_id: true } },
    },
  });
  // Reviewers may read sessions in their scope (G1: sales managers their teams, product
  // managers their products, organisation admins everyone); only the owner may talk
  if (!session || (session.user_id !== user.id && (forWrite || !isReviewer(user)))) throw new AppError('Roleplay not found.', 404);
  if (session.user_id !== user.id) {
    // Reviewers stay within the learner's company, even when the product belongs to another
    await assertCanReviewLearner(user, { learnerId: session.user_id, learnerOrgId: session.user.organization_id, productId: session.persona.program.product_id })
      .catch(() => { throw new AppError('Roleplay not found.', 404); });
  }
  return session;
}

/**
 * Published website excerpts about what is being discussed (the buyer's question and the
 * salesperson's answer), so the buyer can catch wrong product claims. Short messages
 * ("ok", "thanks") skip the search. Never throws: without notes the chat simply goes on.
 */
async function websiteNotes(productId, query, who) {
  if (query.replace(/\s+/g, ' ').trim().length < 40) return [];
  try {
    const [vector] = await embedTexts([query.slice(-2000)], 'RETRIEVAL_QUERY', { ...who, productId });
    const chunks = await hybridSearch({ productId, query: query.slice(-2000), queryVector: vector, limit: WEBSITE_NOTES });
    return chunks.map((c) => c.content);
  } catch (err) {
    logger.warn('Roleplay: website notes unavailable for this turn', { error: err.message });
    return [];
  }
}

const INTEREST_LABEL = { 1: 'Cold', 2: 'Neutral', 3: 'Warm', 4: 'Ready' };

/**
 * What the learner sees of the buyer's mood in a PRACTICE chat: interest now, and the
 * concerns the buyer has raised so far (said out loud, so nothing hidden is revealed).
 * Certification shows nothing: it is a test. Concern IDs the card does not hold are ignored.
 */
export function chatMood({ mode, card = {}, turns, ended = false }) {
  if (mode === 'certification') return null;
  const objections = card.hidden_objections || [];
  const byId = new Map(objections.map((o) => [String(o.objection_id).toUpperCase(), o]));
  const buyerMeta = turns.filter((t) => t.speaker === 'counterpart').map((t) => t.meta || {});
  const interest = [...buyerMeta].reverse().find((m) => m.interest)?.interest || 2;
  const raised = new Set(buyerMeta.flatMap((m) => m.raised || []).filter((id) => byId.has(id)));
  const resolved = new Set(buyerMeta.flatMap((m) => m.resolved || []).filter((id) => raised.has(id)));
  const short = (t) => (t.length > 80 ? `${t.slice(0, 77).replace(/\s+\S*$/, '')}…` : t);
  return {
    interest,
    label: INTEREST_LABEL[interest],
    total: objections.length,
    concerns: [...raised].map((id) => ({ id, text: short(String(byId.get(id).raise_as || 'A concern')), resolved: resolved.has(id) })),
    // After a practice conversation, every concern the buyer had, with what would have settled it
    ...(ended ? {
      review: objections.map((o) => {
        const id = String(o.objection_id).toUpperCase();
        return {
          id,
          text: String(o.raise_as || 'A concern'),
          status: resolved.has(id) ? 'settled' : raised.has(id) ? 'open' : 'missed',
          settle: String(o.satisfied_when || ''),
        };
      }),
    } : {}),
  };
}

/** The furthest of the four stages a conversation has reached (it may step back, the clock does not). */
export function furthestStage(stages) {
  const idx = Math.max(-1, ...stages.map((s) => STAGES.indexOf(s)));
  return idx < 0 ? null : STAGES[idx];
}

function sessionView(session) {
  const learnerTurns = session.turns.filter((t) => t.speaker === 'learner').length;
  return {
    session: {
      id: session.id,
      mode: session.mode,
      status: session.status,
      stage: session.stage,
      reached: furthestStage([session.stage, ...session.turns.map((t) => t.meta?.stage)]),
      difficulty: session.turns.find((t) => t.meta?.opener)?.meta.difficulty || 'realistic',
      end_reason: session.end_reason,
      is_preview: session.is_preview,
      started_at: session.started_at,
      ended_at: session.ended_at,
      learnerTurns,
      turnCap: config.limits.roleplayTurnCap,
      user: { id: session.user.id, name: session.user.name },
      programId: session.persona.program_id,
    },
    persona: publicPersona(session.persona),
    mood: chatMood({ mode: session.mode, card: session.persona.card, turns: session.turns, ended: session.status !== 'active' }),
    turns: session.turns.map((t) => ({ id: t.id, turn_index: t.turn_index, speaker: t.speaker, content: t.content, stage: t.meta?.stage || null })),
  };
}

export async function getSession(user, sessionId) {
  return sessionView(await loadSession(user, sessionId));
}

/**
 * Sends one salesperson message and streams the buyer's reply through onDelta.
 * @returns {Promise<{ turn, session }>}
 */
export async function sendTurn({ user, sessionId, text, onDelta, signal }) {
  const session = await loadSession(user, sessionId, { forWrite: true });
  if (session.status !== 'active') throw new AppError('This conversation has ended. Start a new one to continue practising.', 409);
  if (Date.now() - session.started_at.getTime() > sessionMaxMs()) {
    await prisma.roleplay_sessions.update({ where: { id: session.id }, data: { status: 'finished', end_reason: 'expired', ended_at: new Date() } });
    throw new AppError('This conversation has timed out (conversations close 2 hours after they start). Start a new one.', 409);
  }
  const cap = config.limits.roleplayTurnCap;
  const learnerTurns = session.turns.filter((t) => t.speaker === 'learner').length;
  if (learnerTurns >= cap) throw new AppError('This roleplay has reached its message limit.', 409);
  // A call counts from the first message, so calls that were opened in advance meet the limit here
  if (learnerTurns === 0) await assertCallsLeft(user.id, session.mode);
  const isLast = learnerTurns + 1 >= cap;
  const reached = furthestStage([session.stage, ...session.turns.map((t) => t.meta?.stage)]);
  const note = pacingNote({ turn: learnerTurns + 1, cap, reached });

  const { persona } = session;
  const facts = loadProductData(persona.program.product, 'product', {});
  const base = buyerSystemPrompt({ program: persona.program, product: persona.program.product, persona, facts });
  // Stable for the whole session, so the prompt cache still applies
  const opener = session.turns.find((t) => t.meta?.opener)?.meta || {};
  const system = base.system + roleQuestionsNote(opener.questions) + difficultyNote(opener.difficulty);
  const { promptVersion } = base;

  const lastBuyer = [...session.turns].reverse().find((t) => t.speaker === 'counterpart')?.content || '';
  const notes = await websiteNotes(persona.program.product_id, `${lastBuyer}\n${text}`, { userId: user.id, organizationId: user.organization_id });

  const result = await buyerTurn({
    mode: session.mode,
    system,
    promptVersion,
    history: toMessages(session.turns),
    learnerText: text,
    notes,
    isLast,
    note,
    userId: user.id,
    organizationId: user.organization_id,
    productId: persona.program.product_id,
    onDelta,
    signal,
  });

  const stage = result.stage || session.stage;
  let end = null;
  if (result.outcome === 'next_step') end = 'next_step';
  else if (result.outcome === 'ended') end = 'buyer_ended';
  else if (isLast) end = 'turn_cap';

  const next = session.turns.length;
  const [, buyer, updated] = await prisma.$transaction([
    prisma.roleplay_turns.create({ data: { session_id: session.id, turn_index: next, speaker: 'learner', content: text } }),
    prisma.roleplay_turns.create({
      data: {
        session_id: session.id,
        turn_index: next + 1,
        speaker: 'counterpart',
        content: result.reply,
        meta: {
          stage: result.stage, outcome: result.outcome, interest: result.interest, raised: result.raised, resolved: result.resolved,
          model: result.model, state_line: result.hasState,
        },
      },
    }),
    prisma.roleplay_sessions.update({
      where: { id: session.id },
      data: { stage, ...(end ? { status: 'finished', end_reason: end, ended_at: new Date() } : {}) },
    }),
  ]);
  if (end) void scoreInBackground(session.id);

  return {
    turn: { id: buyer.id, turn_index: buyer.turn_index, speaker: 'counterpart', content: buyer.content, stage: result.stage },
    mood: chatMood({ mode: session.mode, card: persona.card, turns: [...session.turns, { speaker: 'counterpart', meta: buyer.meta }], ended: !!end }),
    session: { status: updated.status, stage: updated.stage, reached: furthestStage([reached, updated.stage]), end_reason: updated.end_reason, learnerTurns: learnerTurns + 1, turnCap: cap },
  };
}

/** The learner ends the call. A call with no messages is recorded as abandoned. */
export async function finishSession(user, sessionId) {
  const session = await loadSession(user, sessionId, { forWrite: true });
  if (session.status === 'active') {
    // The buyer's opening line alone does not make a conversation
    const talked = session.turns.some((t) => t.speaker === 'learner');
    await prisma.roleplay_sessions.update({
      where: { id: session.id },
      data: talked
        ? { status: 'finished', end_reason: 'learner_ended', ended_at: new Date() }
        : { status: 'abandoned', end_reason: 'learner_ended', ended_at: new Date() },
    });
    if (talked) void scoreInBackground(session.id);
  }
  return getSession(user, sessionId);
}

/**
 * The scorecard of a call (doc 08: GET /evaluations/{id}). Opening a finished,
 * unscored call of one's own starts scoring (covers expired calls and restarts).
 * Learners do not see the hidden-objection list of a certification buyer, so the
 * certification call stays unseen for retries.
 */
export async function getEvaluation(user, sessionId) {
  const session = await loadSession(user, sessionId);
  const own = session.user_id === user.id;
  const scorable = isScorable(session);
  let evaluation = await prisma.evaluations.findUnique({ where: { session_id: session.id } });
  const stale = evaluation?.status === 'pending' && Date.now() - evaluation.updated_at.getTime() > 10 * 60 * 1000;
  if (scorable.ok && own && (!evaluation || stale)) {
    evaluation = (await scoreInBackground(session.id)) || evaluation;
  }
  return { scorable: scorable.ok, reason: scorable.ok ? null : scorable.reason, evaluation: evaluationView(evaluation, { session, user }) };
}

/** Scores again: the owner after a failure; reviewers (admins) also to re-check a done scorecard (calibration). */
export async function rescore(user, sessionId) {
  const session = await loadSession(user, sessionId);
  const scorable = isScorable(session);
  if (!scorable.ok) throw new AppError(scorable.reason, 409);
  const existing = await prisma.evaluations.findUnique({ where: { session_id: session.id } });
  const force = isSessionAdmin(user, session);
  if (session.user_id !== user.id && !force) throw new AppError('Roleplay not found.', 404);
  if (existing?.status === 'done' && !force) throw new AppError('This chat is already scored.', 409);
  const evaluation = await scoreInBackground(session.id, { force });
  return { evaluation: evaluationView(evaluation, { session, user }) };
}

export function evaluationView(e, { session, user }) {
  if (!e) return null;
  const reviewer = isReviewer(user) && session.user_id !== user.id;
  // A learner's own certification call never shows the hidden objections, even when the
  // learner is a sales manager; admin previews and other people's calls (reviewers) do
  const hideObjections = session.mode === 'certification' && session.user_id === user.id && !session.is_preview;
  const feedback = { ...(e.feedback || {}) };
  if (hideObjections) delete feedback.objections;
  const passMark = Number(session.persona?.program?.settings?.overall_pass_mark) || 80;
  return {
    id: e.id,
    status: e.status,
    error: e.status === 'failed' ? 'Scoring did not finish. Please try again in a minute.' : null,
    overall: e.overall === null ? null : Number(e.overall),
    passMark,
    band: e.overall === null ? null : Number(e.overall) >= passMark ? 'ready' : 'training_required',
    dimensions: e.dimension_scores || [],
    feedback,
    mode: session.mode,
    // Run-to-run spread, for reviewers checking scoring consistency
    runs: isReviewer(user) ? (e.runs || []).map((r) => ({ overall: r.overall, scores: r.scores, model: r.model })) : undefined,
    model: isReviewer(user) ? e.model : undefined,
    reviewer,
    updated_at: e.updated_at,
  };
}

/** Thumbs up/down on a buyer reply (doc 08: feedback on a roleplay turn). */
export async function rateTurn({ user, turnId, rating, comment = null }) {
  const turn = await prisma.roleplay_turns.findFirst({
    where: { id: turnId, speaker: 'counterpart', session: { user_id: user.id } },
  });
  if (!turn) throw new AppError('Reply not found.', 404);
  await prisma.feedback.create({ data: { user_id: user.id, target_type: 'roleplay_turn', target_id: turn.id, rating, comment } });
  return { ok: true };
}
