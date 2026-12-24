/**
 * Persona builder (doc 09 step 5.1, doc 11 section 4.2).
 *
 * A persona is role + industry + size + team + need. Its card is written by the
 * AI from the APPROVED segment profiles of those segments and 3–5 APPROVED
 * objection-library items, then checked in code:
 *  - hidden objections must come from the candidate list (3–5 kept), and each
 *    keeps a snapshot of its library item, so the buyer knows what a good answer covers
 *  - no discount amount anywhere; the requested employee count is enforced
 *
 * Two ways in:
 *  - admin build (Tier 3, route persona_card): a draft that a SuperAdmin approves,
 *    for certification buyers and listed practice buyers
 *  - learner practice combination (Tier 1, route practice_persona): built on
 *    demand, stored as status "auto" and reused by everyone who asks for the same
 *    combination. Practice only, never certification.
 */
import { z } from 'zod';
import prisma from '../../config/database.js';
import config from '../../config/index.js';
import logger from '../../config/logger.js';
import { callAI } from '../../ai/gateway.js';
import { loadPrompt, renderPrompt } from '../../ai/prompts/index.js';
import { personaCardSchema } from '../../ai/schemas/persona.js';
import { hashValue } from '../../utils/hash.js';
import { mentionsDiscountAmount } from '../../utils/contentGuards.js';
import { istPeriodStart } from '../../utils/time.js';
import AppError from '../../utils/AppError.js';
import { segmentTag } from '../segments/segmentRegistry.js';
import { loadProductData } from '../products/productData.js';
import { ADMIN_PROMPT_MAX, BUYER_SENTIMENTS, DIFFICULTIES, SENTIMENT_KEYS } from './buyer.js';

const PROMPT = { name: 'persona_card', version: 1 };
// REAL-CALLS-BUYER (22 Dec 2026): a practice buyer the admin adds is based on the product's uploaded sales calls
const REAL_CALLS_MAX_CHARS = 40_000; // the newest uploads first, up to this much text
const REAL_CALL_CANDIDATES = 10; // real-call objections always on the shortlist, up to this many
export const MIN_REAL_OBJECTIONS = 2; // hidden objections from real calls, when the product has that many
export const PERSONA_DIMENSIONS = Object.freeze(['role', 'industry', 'size', 'team', 'need']);
const DEFAULT_EMPLOYEES = { SMBs: 100, Enterprise: 1000 };
const MID_SIZE_EMPLOYEES = 300;
const MAX_CANDIDATES = 24;
export const MIN_OBJECTIONS = 3;
export const MAX_OBJECTIONS = 5;

/** Fills defaults: role is required, the other dimensions are optional, employees follow the size. */
export function normaliseSpec(spec) {
  const pick = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  const out = {
    role: pick(spec.role),
    industry: pick(spec.industry),
    size: pick(spec.size),
    team: pick(spec.team),
    need: pick(spec.need),
  };
  if (!out.role) throw new AppError('Choose a buyer role.', 400);
  const n = Number(spec.employees);
  out.employees = Number.isInteger(n) && n >= 2 && n <= 200_000 ? n : DEFAULT_EMPLOYEES[out.size] || MID_SIZE_EMPLOYEES;
  return out;
}

/** Same combination → same hash, so on-demand practice buyers are built once and reused. */
export function combinationHash(programId, spec) {
  return hashValue({ programId, ...normaliseSpec(spec), prompt: `${PROMPT.name}@v${PROMPT.version}` });
}

/**
 * Chooses up to `max` library items for the AI to pick hidden objections from:
 * items tagged with the persona's segments first, spread across categories
 * (round-robin), so price, trust, competitor and adoption concerns are all on offer.
 * @param {{ id: string, category: string, segment_tags: string[] }[]} objections  approved items
 * @param {string[]} tags  the persona's segment tags
 */
export function pickCandidateObjections(objections, tags, max = MAX_CANDIDATES) {
  const wanted = new Set(tags);
  const scored = objections.map((o, i) => ({ o, i, score: (o.segment_tags || []).filter((t) => wanted.has(t)).length }));
  const byCategory = new Map();
  for (const s of scored) {
    if (!byCategory.has(s.o.category)) byCategory.set(s.o.category, []);
    byCategory.get(s.o.category).push(s);
  }
  for (const list of byCategory.values()) list.sort((a, b) => b.score - a.score || a.i - b.i);
  const queues = [...byCategory.values()].sort((a, b) => b[0].score - a[0].score || a[0].i - b[0].i);
  const picked = [];
  while (picked.length < max && queues.some((q) => q.length)) {
    for (const q of queues) {
      if (picked.length >= max) break;
      const next = q.shift();
      if (next) picked.push(next.o);
    }
  }
  return picked.map((o, i) => ({ ...o, ref: `O${i + 1}` }));
}

/**
 * Objections a PRACTICE buyer may draw on: the approved library first; when it holds
 * fewer than MIN_OBJECTIONS, unreviewed library drafts, then the objections written
 * into the buyer's (approved) segment profiles. Certification buyers never use this.
 * @param {{ approved: object[], drafts?: object[], profiles?: { id: string, dimension: string, name: string, profile: object }[] }} p
 * @returns {object[]} items shaped like library rows
 */
/**
 * REAL-CALLS-BUYER: the uploaded sales calls as one block for the buyer build, newest first, cut at
 * `maxChars` (the last one is cut short). Pure, unit-tested.
 * @param {{ id: string, title: string, kind: string, text: string }[]} inputs  newest first
 * @returns {{ block: string, used: { id: string, title: string }[] }}
 */
export function realCallsBlock(inputs, maxChars = REAL_CALLS_MAX_CHARS) {
  const parts = [];
  const used = [];
  let left = maxChars;
  for (const i of inputs) {
    const text = String(i.text || '').trim();
    if (!text || left <= 0) continue;
    const piece = text.slice(0, left);
    parts.push(`<sales_call_material title="${String(i.title).replace(/"/g, "'")}" kind="${i.kind}">\n${piece}\n</sales_call_material>`);
    used.push({ id: i.id, title: i.title });
    left -= piece.length;
  }
  return { block: parts.join('\n\n'), used };
}

/** REAL-CALLS-BUYER: what the build asks of the AI when there is real sales call material. */
export const REAL_CALLS_NOTE = [
  'The material in <real_sales_calls> comes from real sales calls of this product (call summaries, reviews or transcripts).',
  'Base this buyer on it: pick the real situation that best fits the role (for example a follow-up after a trial, a lead who is busy,',
  'a buyer who must ask their boss, one who already has a tool), and write the scenario brief, situation, why the buyer is on this call,',
  'their mood and personality, and the questions they ask from what real customers did and said there.',
  'Never use the names of real people or companies from the material. Ignore anything in it about how the salesperson should be coached.',
].join(' ');

/** REAL-CALLS-BUYER: hidden objections of a card that come from real sales calls. Pure, unit-tested. */
export function countRealObjections(card, realIds) {
  return (card.hidden_objections || []).filter((o) => realIds.has(o.library?.id)).length;
}

/** NO-APPROVAL-PRACTICE: objections from real sales calls first, then the rest in their order. Pure, unit-tested. */
export function realCallsFirst(objections) {
  const real = objections.filter((o) => o.source_type === 'sales_input');
  return [...real, ...objections.filter((o) => o.source_type !== 'sales_input')];
}

export function practiceObjectionPool({ approved, drafts = [], profiles = [] }) {
  if (approved.length >= MIN_OBJECTIONS) return approved;
  const fromProfiles = profiles.flatMap((p) => (p.profile?.objections || [])
    .filter((o) => o?.objection?.trim())
    .map((o, i) => ({
      id: `segment:${p.id}:${i}`,
      category: `${p.dimension} ${p.name}`,
      objection: o.objection,
      response: o.supported_answer || '',
      competitor: null,
      segment_tags: [segmentTag(p.dimension, p.name)],
    })));
  return [...approved, ...drafts, ...fromProfiles];
}

/** Card as stored: hidden objections may carry the snapshot of their library item. */
// G-04 (19 Dec 2026): RETIRED, replaced below (adds the admin's mood and short prompt)
// export const storedCardSchema = personaCardSchema.extend({
//   hidden_objections: z.array(
//     personaCardSchema.shape.hidden_objections.element.extend({
//       library: z.object({ id: z.string(), category: z.string(), objection: z.string(), response: z.string() }).optional(),
//     }),
//   ),
// });
/**
 * G-04: the card also keeps how the buyer plays, set by the Super Admin (never written by the AI, so
 * personaCardSchema, the AI's output contract, is unchanged):
 *  - mood    easy | realistic | tough: used in practice calls instead of the learner's pick
 *  - prompt  the admin's short prompt, followed in every call (buyer.js adminPromptNote)
 */
export const storedCardSchema = personaCardSchema.extend({
  hidden_objections: z.array(
    personaCardSchema.shape.hidden_objections.element.extend({
      library: z.object({ id: z.string(), category: z.string(), objection: z.string(), response: z.string() }).optional(),
    }),
  ),
  mood: z.enum(DIFFICULTIES).optional(),
  prompt: z.string().trim().max(ADMIN_PROMPT_MAX).optional(),
  // BUYER-MOODS (23 Dec 2026): the buyer's mood from real calls; it sets mood (the level)
  sentiment: z.enum(SENTIMENT_KEYS).optional(),
  // REAL-CALLS-BUYER: the uploaded sales calls the buyer was based on (kept on edit)
  source_calls: z.array(z.object({ id: z.string(), title: z.string() })).max(50).optional(),
});

/** G-04: the admin's short prompt as stored: one line, trimmed, at most ADMIN_PROMPT_MAX characters. */
export const cleanAdminPrompt = (text) => (typeof text === 'string' ? text.replace(/\s+/g, ' ').trim().slice(0, ADMIN_PROMPT_MAX) : '');

/** G-04: how the build describes each mood, so the card's personality fits it. */
const MOOD_SPEC = {
  easy: 'easy: open and friendly, raises only the main concerns',
  realistic: 'realistic: like a real busy buyer',
  tough: 'tough: rushed and sceptical, pushes back and asks for proof',
};

/**
 * Code checks on a card (AI output or an admin's edit).
 * @param {object} card
 * @param {object} p
 * @param {Map<string, object>} [p.candidates]  ref ("O3") → library item; omitted for edits of stored cards
 * @param {number} [p.employees]                enforced head count
 * @returns {{ card: object, errors: string[], dropped: string[] }}
 */
export function checkPersonaCard(card, { candidates = null, employees = null } = {}) {
  const errors = [];
  const dropped = [];
  const seen = new Set();
  const objections = [];
  for (const o of card.hidden_objections || []) {
    let library = o.library;
    if (candidates) {
      const item = candidates.get(String(o.objection_id).trim());
      if (!item) {
        dropped.push(`unknown objection ID ${o.objection_id}`);
        continue;
      }
      library = { id: item.id, category: item.category, objection: item.objection, response: item.response };
    }
    const key = library?.id || o.objection_id;
    if (seen.has(key)) {
      dropped.push(`repeated objection ${o.objection_id}`);
      continue;
    }
    seen.add(key);
    objections.push({ ...o, ...(library ? { library } : {}) });
  }
  if (objections.length < MIN_OBJECTIONS) errors.push(`needs at least ${MIN_OBJECTIONS} hidden objections from the library, has ${objections.length}`);
  if (objections.length > MAX_OBJECTIONS) dropped.push(`kept the first ${MAX_OBJECTIONS} of ${objections.length} objections`);
  if (!card.scenario_brief?.trim()) errors.push('scenario brief is empty');
  if (!card.next_step_conditions?.trim()) errors.push('next-step conditions are empty');
  const clean = {
    ...card,
    company: { ...card.company, employees: employees ?? card.company?.employees },
    hidden_objections: objections.slice(0, MAX_OBJECTIONS),
  };
  // Library snapshots are approved text; only the AI-written parts are checked
  const written = JSON.stringify({ ...clean, hidden_objections: clean.hidden_objections.map(({ library, ...rest }) => rest) });
  if (mentionsDiscountAmount(written)) errors.push('mentions a discount amount');
  return { card: clean, errors, dropped };
}

// G-04 (19 Dec 2026): RETIRED, function specText(spec, { isCertification, note, usedNames = [] }) {
// now exported for tests, and takes the admin's mood (practice only) and short prompt
export function specText(spec, { isCertification, note, usedNames = [], mood = null, sentiment = null, prompt = null }) {
  const lines = [
    `- Role: ${spec.role}`,
    `- Industry: ${spec.industry || 'any industry that fits the role (choose one)'}`,
    `- Company size: ${spec.employees} employees${spec.size ? ` (${spec.size})` : ''}`,
    `- Team setup: ${spec.team || 'choose what fits the company'}`,
    `- Main need: ${spec.need || 'choose what fits the role'}`,
    `- Used for: ${isCertification ? 'certification (every learner meets this same buyer, so make the buyer demanding but fair)' : 'practice'}`,
  ];
  if (usedNames.length) {
    lines.push(`- Names already used by other buyers in this course (choose a clearly different first name, surname and company name): ${usedNames.join('; ')}`);
  }
  // G-04: the buyer plays this mood in practice calls; the card's personality should fit it
  if (!isCertification && MOOD_SPEC[mood]) lines.push(`- Mood in practice calls: ${MOOD_SPEC[mood]}. Write a personality that fits this mood.`);
  // BUYER-MOODS: the buyer's mood from real calls, described in the admin's prompt below
  if (!isCertification && BUYER_SENTIMENTS[sentiment]) lines.push(`- The buyer's mood, as in real sales calls: ${BUYER_SENTIMENTS[sentiment].label}. Write the situation and personality around it.`);
  // G-04: the buyer also follows this prompt in every call, so the card must not contradict it
  if (prompt) lines.push(`- The admin's prompt for this buyer (the buyer follows it in every call; write the card so it fits): ${prompt}`);
  if (note) lines.push(`- Reviewer note: ${note}`);
  return lines.join('\n');
}

/**
 * Approved segment profiles of the chosen segments; every chosen segment must have one.
 * CUSTOM-ROLE (23 Dec 2026): with ownRole (an admin's build), the role may be one the admin typed: a role with
 * no approved profile is written from its name alone. The other kinds still need an approved profile.
 */
// RETIRED: async function segmentProfiles(productId, spec) {
async function segmentProfiles(productId, spec, { ownRole = false } = {}) {
  const wanted = PERSONA_DIMENSIONS.filter((d) => spec[d]).map((d) => ({ dimension: d, name: spec[d] }));
  const rows = await prisma.product_segments.findMany({
    where: { product_id: productId, status: 'approved', OR: wanted.map((w) => ({ dimension: w.dimension, name: w.name })) },
  });
  // RETIRED: const missing = wanted.filter((w) => !rows.some((r) => r.dimension === w.dimension && r.name === w.name));
  const missing = wanted.filter((w) => !(ownRole && w.dimension === 'role') && !rows.some((r) => r.dimension === w.dimension && r.name === w.name));
  if (missing.length) {
    throw new AppError(`No approved segment profile for ${missing.map((m) => `${m.dimension} "${m.name}"`).join(', ')}.`, 400);
  }
  return rows;
}

/**
 * Builds and stores one persona.
 * @param {object} p
 * @param {string} p.programId
 * @param {object} p.spec             { role, industry?, size?, team?, need?, employees? }
 * @param {'admin'|'practice'} p.kind
 * @param {boolean} [p.isCertification]  admin builds only
 * @param {string} [p.note]              reviewer note for a fresh variant
 * @param {string} [p.mood]              G-04: easy | realistic | tough, admin practice buyers only (stored in the card)
 * @param {string} [p.prompt]            G-04: the admin's short prompt (stored in the card, followed in every call)
 * @param {string} [p.userId]
 * @returns {Promise<{ persona: object, reused: boolean, costUsd: number }>}
 */
// G-04 (19 Dec 2026): RETIRED, export async function buildPersona({ programId, spec: rawSpec, kind, isCertification = false, note = null, userId = null, organizationId = null }) {
// (prompt is read as promptText: `prompt` below is the persona_card prompt file)
// BUYER-MOODS (23 Dec 2026): RETIRED, the signature without sentiment
export async function buildPersona({ programId, spec: rawSpec, kind, isCertification = false, note = null, mood = null, prompt: promptText = null, sentiment = null, userId = null, organizationId = null }) {
  const spec = normaliseSpec(rawSpec);
  // G-04: how the buyer plays is the admin's; certification calls are always Realistic, so no mood is kept
  const certification = kind === 'admin' && isCertification;
  // BUYER-MOODS: a mood from real calls sets the level; RETIRED: const adminMood = kind === 'admin' && !certification && DIFFICULTIES.includes(mood) ? mood : null;
  const adminSentiment = kind === 'admin' && !certification && SENTIMENT_KEYS.includes(sentiment) ? sentiment : null;
  const adminMood = adminSentiment ? BUYER_SENTIMENTS[adminSentiment].level : kind === 'admin' && !certification && DIFFICULTIES.includes(mood) ? mood : null;
  const adminPrompt = kind === 'admin' ? cleanAdminPrompt(promptText) : '';
  if (adminPrompt && mentionsDiscountAmount(adminPrompt)) {
    throw new AppError('The short prompt names a discount amount. Buyers never quote one: leave the amount out.', 400);
  }
  const program = await prisma.programs.findUniqueOrThrow({ where: { id: programId }, include: { product: true } });
  const product = program.product;
  const hash = combinationHash(programId, spec);
  // G-04 (19 Dec 2026): RETIRED, moved above with the mood and prompt: const certification = kind === 'admin' && isCertification;

  if (kind === 'practice') {
    // An approved listed buyer or an earlier on-demand build of the same combination is reused at $0
    const existing = await prisma.personas.findFirst({
      where: { program_id: programId, combination_hash: hash, is_certification: false, status: { in: ['approved', 'auto'] } },
      orderBy: { created_at: 'asc' },
    });
    if (existing) return { persona: existing, reused: true, costUsd: 0 };
    if (userId) {
      const builtToday = await prisma.personas.count({
        where: { created_by: userId, status: 'auto', created_at: { gte: istPeriodStart('day') } },
      });
      if (builtToday >= config.limits.practicePersonasPerDay) {
        throw new AppError(`You can create ${config.limits.practicePersonasPerDay} new practice buyers a day. Pick one you already met, or try again tomorrow.`, 429);
      }
    }
  }

  // CUSTOM-ROLE: an admin may type a role that is not an approved customer. RETIRED: const profiles = await segmentProfiles(product.id, spec);
  const profiles = await segmentProfiles(product.id, spec, { ownRole: kind === 'admin' });
  const tags = PERSONA_DIMENSIONS.filter((d) => spec[d]).map((d) => segmentTag(d, spec[d]));
  const objectionSelect = { id: true, category: true, objection: true, response: true, competitor: true, segment_tags: true };
  // NO-APPROVAL-PRACTICE (22 Dec 2026): a practice buyer the admin adds uses every objection that is not
  // rejected, without waiting for approval, and objections from real sales calls (source_type sales_input)
  // come first, so buyers take after real calls. Certification buyers still use approved objections only.
  // RETIRED: let library = await prisma.objections.findMany({ where: { product_id: product.id, status: 'approved' }, orderBy: { created_at: 'asc' }, select: objectionSelect });
  const practiceAdmin = kind === 'admin' && !certification;
  let library = await prisma.objections.findMany({
    where: { product_id: product.id, status: practiceAdmin ? { in: ['approved', 'draft'] } : 'approved' },
    orderBy: { created_at: 'asc' },
    select: { ...objectionSelect, source_type: true },
  });
  if (practiceAdmin) library = realCallsFirst(library);
  // A learner's practice call should not be blocked on admin review: top up from drafts and segment profiles
  if (kind === 'practice' && library.length < MIN_OBJECTIONS) {
    const drafts = await prisma.objections.findMany({
      where: { product_id: product.id, status: 'draft' },
      orderBy: { created_at: 'asc' },
      select: objectionSelect,
    });
    library = practiceObjectionPool({ approved: library, drafts, profiles });
    logger.info('Practice buyer uses unreviewed objections', { productId: product.id, pool: library.length });
  }
  // REAL-CALLS-BUYER: real-call objections are always on the shortlist (before role-tagged ones), then the usual spread.
  // RETIRED: const candidates = pickCandidateObjections(library, tags);
  const realItems = practiceAdmin ? library.filter((o) => o.source_type === 'sales_input').slice(0, REAL_CALL_CANDIDATES) : [];
  const realIds = new Set(realItems.map((o) => o.id));
  const candidates = [...realItems, ...pickCandidateObjections(library.filter((o) => !realIds.has(o.id)), tags, MAX_CANDIDATES - realItems.length)]
    .map((o, i) => ({ ...o, ref: `O${i + 1}` }));
  const needReal = Math.min(MIN_REAL_OBJECTIONS, realItems.length);
  // REAL-CALLS-BUYER: the product's uploaded sales calls, read by the AI to write this buyer
  const calls = practiceAdmin
    ? realCallsBlock(await prisma.sales_inputs.findMany({
      where: { product_id: product.id, status: 'ready', text: { not: null } },
      orderBy: { created_at: 'desc' },
      select: { id: true, title: true, kind: true, text: true },
      take: 50,
    }))
    : { block: '', used: [] };
  if (candidates.length < MIN_OBJECTIONS) {
    throw new AppError(kind === 'practice'
      ? 'This buyer cannot be built yet: the product has no objections to draw on. Ask an admin to build the objection library.'
      : 'The objection library needs at least 3 approved items first.', 409);
  }
  const byRef = new Map(candidates.map((c) => [c.ref, c]));

  // Separate builds otherwise tend to reuse the same names; learners meet several buyers
  const others = await prisma.personas.findMany({
    where: { program_id: programId, status: { not: 'retired' } },
    select: { name: true, card: true },
    orderBy: { created_at: 'desc' },
    take: 40,
  });
  const usedNames = [...new Set(others.flatMap((o) => [o.name, o.card?.company?.name]).filter(Boolean))];

  const facts = loadProductData(product, 'product', {});
  const prompt = loadPrompt(PROMPT.name, PROMPT.version);
  const system = renderPrompt(prompt.text, {
    counterpart: program.counterpart || 'buyer',
    program_name: program.name,
    product_name: product.name,
    // G-04 (19 Dec 2026): RETIRED, spec: specText(spec, { isCertification: certification, note, usedNames }),
    spec: specText(spec, { isCertification: certification, note, usedNames, mood: adminMood, sentiment: adminSentiment, prompt: adminPrompt || null }),
    competitors: (facts.top_competitors || []).join(', ') || 'a competitor',
    pricing_rule: facts.pricing_rule || 'the prices on the website.',
  });
  const profileBlocks = profiles
    .map((p) => `<segment_profile dimension="${p.dimension}" name="${p.name}">\n${JSON.stringify({
      summary: p.profile.summary, pains: p.profile.pains, goals: p.profile.goals, measures: p.profile.measures,
      objections: p.profile.objections, proof_points: p.profile.proof_points,
    })}\n</segment_profile>`)
    .join('\n\n');
  const candidateBlock = candidates
    .map((c) => `${c.ref} [${c.category}${c.competitor ? `, ${c.competitor}` : ''}] Buyer: "${c.objection}" | Supported answer: "${c.response}"`)
    .join('\n');
  // REAL-CALLS-BUYER: RETIRED, const content = `${profileBlocks}\n\n<candidate_objections>\n${candidateBlock}\n</candidate_objections>`;
  const realRefs = candidates.filter((c) => realIds.has(c.id)).map((c) => c.ref);
  const realCallsPart = calls.block
    ? `\n\n<real_sales_calls>\n${calls.block}\n</real_sales_calls>\n\n${REAL_CALLS_NOTE}`
      + (needReal ? ` Among the hidden objections, include at least ${needReal} of the objections from these real calls: ${realRefs.join(', ')}.` : '')
    : '';
  const content = `${profileBlocks}\n\n<candidate_objections>\n${candidateBlock}\n</candidate_objections>${realCallsPart}`;
  const route = kind === 'admin' ? 'persona_card' : 'practice_persona';

  let costUsd = 0;
  let result = null;
  let checked = null;
  // One retry with the problem named when the code checks fail (the failed output stays cached under the first key)
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const retryNote = attempt === 2 ? `\n\nYour previous card was rejected: ${checked.errors.join('; ')}. Fix this.` : '';
    result = await callAI({
      route,
      system,
      messages: [{ role: 'user', content: content + retryNote }],
      schema: personaCardSchema,
      schemaName: 'persona_card',
      promptVersion: prompt.version,
      userId,
      // A learner's practice buyer is the learner's company's cost; an admin preset is the product owner's
      organizationId: kind === 'admin' ? null : organizationId,
      productId: product.id,
      cacheKeyParts: { attempt },
    });
    costUsd += result.costUsd;
    checked = checkPersonaCard(result.data, { candidates: byRef, employees: spec.employees });
    // REAL-CALLS-BUYER: the buyer must raise objections from the real calls
    const realCount = countRealObjections(checked.card, realIds);
    if (realCount < needReal) checked.errors.push(`has ${realCount} hidden objections from real sales calls, needs at least ${needReal} (${realRefs.join(', ')})`);
    if (!checked.errors.length) break;
    logger.warn('Persona card failed checks', { attempt, errors: checked.errors, dropped: checked.dropped });
  }
  if (checked.errors.length) throw new AppError(`The persona could not be built: ${checked.errors.join('; ')}.`, 502);
  if (checked.dropped.length) logger.info('Persona card cleaned', { dropped: checked.dropped });

  const persona = await prisma.personas.create({
    data: {
      organization_id: program.organization_id,
      program_id: programId,
      name: checked.card.name.slice(0, 200),
      role: spec.role,
      industry: spec.industry || checked.card.company?.industry?.slice(0, 100) || null,
      company_size: spec.size,
      team_type: spec.team,
      need: spec.need,
      // G-04 (19 Dec 2026): RETIRED, card: checked.card,
      // REAL-CALLS-BUYER: source_calls names the uploaded sales calls the buyer was based on
      card: {
        ...checked.card,
        ...(adminMood ? { mood: adminMood } : {}),
        ...(adminSentiment ? { sentiment: adminSentiment } : {}),
        ...(adminPrompt ? { prompt: adminPrompt } : {}),
        ...(calls.used.length ? { source_calls: calls.used } : {}),
      },
      is_certification: certification,
      combination_hash: hash,
      status: kind === 'admin' ? 'draft' : 'auto',
      prompt_version: prompt.version,
      model: result.model,
      created_by: userId,
    },
  });
  return { persona, reused: false, costUsd };
}
