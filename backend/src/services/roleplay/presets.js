/**
 * G-03 (19 Dec 2026): the state of each buyer preset, and how new a buyer is.
 *
 *  - built    a draft or approved buyer with the preset's combination exists
 *  - waiting  a customer profile the preset needs (its role, and any industry, size, team or
 *             need it names) is not approved yet; the build skips it
 *  - todo     can be built now
 *
 * Shared by GET .../personas (presets), the personas onboarding step (what it builds) and the
 * refusal when there is nothing it can build. The pure parts take plain rows.
 */
import prisma from '../../config/database.js';
import { loadProductData } from '../products/productData.js';
import { combinationHash, MIN_OBJECTIONS, PERSONA_DIMENSIONS } from './persona.service.js';

const LIVE = ['draft', 'approved'];

/** "the CEO profile", "the CEO and industry \"Finance\" profiles" */
function waitingReason(missing) {
  const names = missing.map(({ dimension, name }) => (dimension === 'role' ? name : `${dimension} "${name}"`));
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
  return `Approve the ${list} ${names.length > 1 ? 'profiles' : 'profile'} first (Review, part 2).`;
}

/**
 * @param {object} p
 * @param {string} p.programId
 * @param {object[]} p.presets           as saved (settings.personas), from the data file or the default
 * @param {{ dimension: string, name: string }[]} p.approvedSegments
 * @param {{ id: string, name: string, status: string, is_certification: boolean, combination_hash: string | null }[]} p.personas
 * @returns {object[]} each preset with state, reason (waiting) and persona (built)
 */
export function presetStates({ programId, presets, approvedSegments, personas }) {
  const approved = new Set(approvedSegments.map((s) => `${s.dimension}|${s.name}`));
  return presets.map((preset) => {
    const base = {
      key: preset.key,
      label: preset.label || '',
      role: preset.role,
      industry: preset.industry || null,
      size: preset.size || null,
      team: preset.team || null,
      need: preset.need || null,
      employees: preset.employees ?? null,
      is_certification: !!preset.is_certification,
    };
    let hash;
    try {
      hash = combinationHash(programId, preset);
    } catch (err) {
      return { ...base, state: 'waiting', reason: err.message };
    }
    const persona = personas.find((p) => p.combination_hash === hash && !!p.is_certification === base.is_certification && LIVE.includes(p.status));
    if (persona) return { ...base, state: 'built', persona: { id: persona.id, name: persona.name, status: persona.status } };
    const missing = PERSONA_DIMENSIONS
      .filter((d) => typeof preset[d] === 'string' && preset[d].trim())
      .map((d) => ({ dimension: d, name: preset[d].trim() }))
      .filter((m) => !approved.has(`${m.dimension}|${m.name}`));
    if (missing.length) return { ...base, state: 'waiting', reason: waitingReason(missing) };
    return { ...base, state: 'todo' };
  });
}

/**
 * Whether "Build the AI buyers" can run, and why not.
 * @returns {{ ready: boolean, reason: string | null, todo: number, waiting: number, built: number }}
 */
export function presetReadiness({ approvedObjections, states }) {
  const count = (state) => states.filter((s) => s.state === state).length;
  const out = { todo: count('todo'), waiting: count('waiting'), built: count('built') };
  if (!states.length) return { ...out, ready: false, reason: 'There are no buyer presets. Add them under Buyer presets on the AI buyers tab.' };
  if (approvedObjections < MIN_OBJECTIONS) return { ...out, ready: false, reason: `Approve at least ${MIN_OBJECTIONS} objections first (Review, part 2).` };
  if (!out.todo && out.waiting) return { ...out, ready: false, reason: 'Approve the customer roles first (Review, part 2).' };
  if (!out.todo) return { ...out, ready: false, reason: 'Every buyer preset is built.' };
  return { ...out, ready: true, reason: null };
}

/** Approved objections approved after the buyer was built: what a fresh version would add. */
export function newObjectionCount(builtAt, approvedTimes) {
  const since = new Date(builtAt).getTime();
  return approvedTimes.filter((t) => t && new Date(t).getTime() > since).length;
}

/** G-04 (19 Dec 2026): how a buyer plays, set by the admin: the mood (practice only) and the short prompt. */
const playsAs = (p) => `${p.is_certification ? '' : p.card?.mood || ''}|${(p.card?.prompt || '').trim()}`;

/**
 * The approved buyer an unapproved draft would replace: the same combination and use, built earlier
 * (a fresh version, or a preset built again). Map of draft id → { id, name }.
 * G-04: also the same mood and short prompt, so a Tough buyer added next to a Realistic one replaces nothing.
 */
export function replacedBuyers(personas) {
  const out = new Map();
  for (const draft of personas) {
    if (draft.status !== 'draft' || !draft.combination_hash) continue;
    // G-04 (19 Dec 2026): RETIRED, replaced by the same test plus playsAs
    // const older = personas.find((p) => p.id !== draft.id
    //   && p.status === 'approved'
    //   && p.combination_hash === draft.combination_hash
    //   && !!p.is_certification === !!draft.is_certification
    //   && new Date(p.created_at) < new Date(draft.created_at));
    const older = personas.find((p) => p.id !== draft.id
      && p.status === 'approved'
      && p.combination_hash === draft.combination_hash
      && !!p.is_certification === !!draft.is_certification
      && playsAs(p) === playsAs(draft)
      && new Date(p.created_at) < new Date(draft.created_at));
    if (older) out.set(draft.id, { id: older.id, name: older.name });
  }
  return out;
}

/** The presets of a product's sales program with their state, and whether the build can run. */
export async function loadPresetStates(product, programId) {
  const presets = loadProductData(product, 'personas', []) || [];
  const [approvedSegments, personas, approvedObjections] = await Promise.all([
    prisma.product_segments.findMany({ where: { product_id: product.id, status: 'approved' }, select: { dimension: true, name: true } }),
    prisma.personas.findMany({
      where: { program_id: programId, status: { in: LIVE } },
      select: { id: true, name: true, status: true, is_certification: true, combination_hash: true },
    }),
    prisma.objections.count({ where: { product_id: product.id, status: 'approved' } }),
  ]);
  const states = presetStates({ programId, presets, approvedSegments, personas });
  return { presets, states, readiness: presetReadiness({ approvedObjections, states }) };
}
