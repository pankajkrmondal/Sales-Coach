/**
 * Learning tracks pilot (F-17). A product has two tracks, told apart by module kind:
 * Product knowledge = kinds product and segment (read only), Sales = kind skills.
 * Add appends a draft module to a track; Move swaps it with its neighbour in the same track.
 * Option A (learner locks, agreed in principle 15 Dec): append only, and a module that
 * learners may already have started (published) is never moved.
 * F-19 (17 Dec 2026): Product knowledge can be added to and reordered too, by hand only
 * (the module_draft prompt is written for Sales). Nothing changes while the AI is building.
 */
import prisma from '../../config/database.js';
import AppError from '../../utils/AppError.js';
import { callAI } from '../../ai/gateway.js';
import { loadPrompt, renderPrompt } from '../../ai/prompts/index.js';
import { moduleDraftSchema } from '../../ai/schemas/moduleDraft.js';
import { sha256 } from '../../utils/hash.js';
import { mentionsDiscountAmount } from '../../utils/contentGuards.js';
import { capture } from '../activity-log/activity-log.service.js';
import { assertNotBuilding, swapOrder } from './structure.service.js';

const PROMPT = { name: 'module_draft', version: 1 };
export const SALES_KIND = 'skills';
export const PRODUCT_KIND = 'product';
export const TRACKS = [
  { id: 'product', name: 'Product knowledge', kinds: [PRODUCT_KIND, 'segment'], editable: true },
  { id: 'sales', name: 'Sales', kinds: [SALES_KIND], editable: true },
];

/** The track a module belongs to, from its kind. */
export function trackOfKind(kind) {
  return kind === SALES_KIND ? 'sales' : 'product';
}

/** Position of a new module: after every module of the program, so no learner lock changes. */
export function nextSortOrder(modules) {
  return modules.reduce((max, m) => Math.max(max, m.sort_order), 0) + 1;
}

/**
 * The module to swap with, among the modules of the same track sorted by sort_order.
 * Returns null at the top or bottom of the track, or when the module is not in the list.
 */
export function swapTarget(modules, moduleId, direction) {
  const self = modules.find((m) => m.id === moduleId);
  if (!self) return null;
  const track = modules.filter((m) => trackOfKind(m.kind) === trackOfKind(self.kind)).sort((a, b) => a.sort_order - b.sort_order);
  const idx = track.findIndex((m) => m.id === moduleId);
  return track[direction === 'up' ? idx - 1 : idx + 1] ?? null;
}

/** The tracks of a program with their modules in order. */
export async function listTracks(programId) {
  const modules = await prisma.modules.findMany({
    where: { program_id: programId },
    orderBy: { sort_order: 'asc' },
    select: { id: true, title: true, kind: true, status: true, sort_order: true, _count: { select: { lessons: true, questions: { where: { status: 'verified' } } } } },
  });
  return TRACKS.map((t) => ({
    id: t.id,
    name: t.name,
    editable: t.editable,
    modules: modules
      .filter((m) => trackOfKind(m.kind) === t.id)
      .map((m) => ({ id: m.id, title: m.title, kind: m.kind, status: m.status, sort_order: m.sort_order, lessons: m._count.lessons, questions: m._count.questions })),
  }));
}

/**
 * Adds a draft module at the end of the program, in the track of `kind`.
 * how "ai" queues a draft job (Sales only); "hand" makes one planned lesson.
 */
export async function addModule({ program, user, title, how, brief = '', kind = SALES_KIND, enqueueDraft }) {
  if (![SALES_KIND, PRODUCT_KIND].includes(kind)) throw new AppError('A module is added to Product knowledge or Sales.', 400);
  if (how === 'ai' && kind !== SALES_KIND) throw new AppError('The AI drafts Sales modules only. Write a Product knowledge module by hand.', 409);
  if (mentionsDiscountAmount(`${title}\n${brief}`)) throw new AppError('The brief states a discount amount. Only the public price list may be taught.', 409);
  await assertNotBuilding(program.id);
  const module = await prisma.$transaction(async (tx) => {
    const all = await tx.modules.findMany({ where: { program_id: program.id }, select: { sort_order: true } });
    const sort_order = nextSortOrder(all);
    const created = await tx.modules.create({
      data: {
        organization_id: program.organization_id,
        program_id: program.id,
        sort_order,
        title,
        kind,
        status: 'draft',
        outline: { summary: brief, objectives: [], concepts: [], source_urls: [], segment_tags: [], added_by_hand: how === 'hand' },
      },
    });
    if (how === 'hand') {
      await tx.lessons.create({ data: { module_id: created.id, sort_order: 1, title, focus: brief || null, status: 'planned' } });
    }
    return created;
  });
  let jobId = null;
  if (how === 'ai') jobId = await enqueueDraft(module.id);
  await capture(program.organization_id, user.id, 'CREATE', 'MODULE', module.id, module.title, null, { track: trackOfKind(kind), how, sort_order: module.sort_order });
  return { module, jobId };
}

/** Swaps a module with its neighbour in the same track, in one transaction (sort_order is unique per program). */
export async function moveModule({ moduleId, direction, user }) {
  return prisma.$transaction(async (tx) => {
    const module = await tx.modules.findUniqueOrThrow({ where: { id: moduleId } });
    await assertNotBuilding(module.program_id, tx);
    const all = await tx.modules.findMany({ where: { program_id: module.program_id }, select: { id: true, kind: true, sort_order: true, status: true, title: true } });
    const other = swapTarget(all, module.id, direction);
    const trackName = TRACKS.find((t) => t.id === trackOfKind(module.kind)).name;
    if (!other) throw new AppError(`This module is already ${direction === 'up' ? 'first' : 'last'} in the ${trackName} track.`, 409);
    if (module.status === 'published' || other.status === 'published') {
      throw new AppError('A live module cannot be moved, because learners may have started it. Move modules before they go live.', 409);
    }
    const a = module.sort_order;
    const b = other.sort_order;
    // Three steps through a free negative value keep @@unique([program_id, sort_order]) intact
    await swapOrder(tx.modules, module, other);
    await capture(module.organization_id, user.id, 'UPDATE', 'MODULE', module.id, module.title, { sort_order: a }, { sort_order: b, swappedWith: other.title });
    return { moduleId: module.id, sort_order: b, swappedWith: { id: other.id, sort_order: a } };
  }, { timeout: 60_000, maxWait: 10_000 }); // a large course against a remote database
}

/** The queued job: the AI plans the module's outline and lessons. Stores them on the draft module. */
export async function draftModule({ moduleId, userId = null }) {
  const module = await prisma.modules.findUniqueOrThrow({ where: { id: moduleId }, include: { program: { include: { product: true } }, lessons: true } });
  if (module.status !== 'draft') throw new AppError('Only a draft module can be drafted.', 409);
  const { product, ...program } = module.program;
  const pages = await prisma.kb_sources.findMany({
    where: { product_id: product.id, status: 'active', url: { not: null } },
    select: { url: true, title: true },
    orderBy: { url: 'asc' },
    take: 60,
  });
  const known = new Set(pages.map((p) => p.url));
  const prompt = loadPrompt(PROMPT.name, PROMPT.version);
  const system = renderPrompt(prompt.text, { program_name: program.name, product_name: product.name });
  const brief = module.outline?.summary || '';
  const content = [
    `Module title: ${module.title}`,
    `<brief>\n${brief}\n</brief>`,
    `<available_pages>\n${pages.map((p) => `${p.url}${p.title ? ` | ${p.title}` : ''}`).join('\n')}\n</available_pages>`,
  ].join('\n\n');
  const { data, model, costUsd } = await callAI({
    route: 'module_draft',
    system,
    messages: [{ role: 'user', content }],
    schema: moduleDraftSchema,
    schemaName: 'module_draft',
    promptVersion: prompt.version,
    userId,
    productId: product.id,
  });
  const text = JSON.stringify(data);
  if (mentionsDiscountAmount(text)) throw new AppError('The draft states a discount amount, so it was not saved. Try again with a clearer brief.', 409);

  const lessons = data.lessons.slice(0, 6);
  if (!lessons.length) throw new AppError('The AI returned no lessons. Try again.', 409);
  const urls = new Set();
  await prisma.$transaction(async (tx) => {
    await tx.lessons.deleteMany({ where: { module_id: module.id } });
    for (const [i, l] of lessons.entries()) {
      const source_urls = [...new Set(l.source_urls.filter((u) => known.has(u)))];
      source_urls.forEach((u) => urls.add(u));
      await tx.lessons.create({ data: { module_id: module.id, sort_order: i + 1, title: l.title.trim().slice(0, 200), focus: l.focus.trim(), plan: { source_urls }, status: 'planned' } });
    }
    const prefix = `M${String(module.sort_order).padStart(2, '0')}-C`;
    await tx.modules.update({
      where: { id: module.id },
      data: {
        outline: {
          summary: data.summary.trim(),
          objectives: data.objectives.map((o) => o.trim()).filter(Boolean).slice(0, 10),
          concepts: data.concepts.filter((c) => c.name?.trim()).slice(0, 12).map((c, i) => ({ id: `${prefix}${i + 1}`, name: c.name.trim(), description: c.description.trim() })),
          source_urls: [...urls],
          segment_tags: [],
        },
        content_hash: sha256(text),
        prompt_version: prompt.version,
        model,
      },
    });
  }, { timeout: 60_000, maxWait: 10_000 }); // a large course against a remote database
  return { moduleId: module.id, lessons: lessons.length, costUsd };
}
