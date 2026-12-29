/**
 * Builds a segment profile from one solution page (Road-Map doc 09 step 1.10,
 * doc 11 section 4). This is also the reference example of how a service calls
 * the AI: load a versioned prompt, call the gateway with a route and a zod
 * schema, store the output as a draft with its prompt version.
 */
import prisma from '../../config/database.js';
import AppError from '../../utils/AppError.js';
import { callAI } from '../../ai/gateway.js';
import { loadPrompt, renderPrompt } from '../../ai/prompts/index.js';
import { segmentProfileSchema } from '../../ai/schemas/segmentProfile.js';
import { sha256 } from '../../utils/hash.js';
import { searchMaterial, segmentQuery } from '../products/material.service.js';

/**
 * @param {object} p
 * @param {string} p.sourceId   kb_sources row of the solution page
 * @param {'need'|'team'|'industry'|'role'|'size'|'custom'} p.dimension
 * @param {string} p.segmentName e.g. "IT and Software"
 * @param {string} [p.userId]    who triggered it (for the usage log)
 * @param {boolean} [p.force]    regenerate even an approved profile whose page has not changed
 * @param {boolean} [p.fresh]    a new version even if the input is unchanged (no cached answer)
 * @returns {Promise<{ segment: object, skipped: boolean, costUsd: number, cached: boolean }>}
 */
export async function buildSegmentProfile({ sourceId, dimension, segmentName, userId = null, force = false, fresh = false }) {
  const source = await prisma.kb_sources.findUniqueOrThrow({ where: { id: sourceId } });
  const product = await prisma.products.findUniqueOrThrow({ where: { id: source.product_id } });

  // An approved profile of an unchanged page stays as it is: regenerating would reset its approval
  const current = await prisma.product_segments.findUnique({
    where: { product_id_dimension_name: { product_id: product.id, dimension, name: segmentName } },
  });
  if (!force && current?.status === 'approved' && current.content_hash === sha256(source.text)) {
    return { segment: current, skipped: true, costUsd: 0, cached: false };
  }
  // 6F: what a person wrote is replaced only when somebody asks for exactly that (rewriteSegment)
  if (!force && current?.profile?._meta?.edited_at) return { segment: current, skipped: true, costUsd: 0, cached: false };

  const prompt = loadPrompt('segment_profile', 1);
  const system = renderPrompt(prompt.text, {
    product_name: product.name,
    dimension,
    segment_name: segmentName,
    url: source.url ?? '',
  });

  const { data, model, costUsd, cached } = await callAI({
    route: 'segment_profile',
    system,
    messages: [{ role: 'user', content: `<page_text>\n${source.text}\n</page_text>` }],
    schema: segmentProfileSchema,
    schemaName: 'segment_profile',
    promptVersion: prompt.version,
    userId,
    productId: product.id,
    cacheKeyParts: fresh ? { regeneration: Date.now() } : {},
  });

  const segment = await prisma.product_segments.upsert({
    where: { product_id_dimension_name: { product_id: product.id, dimension, name: segmentName } },
    create: {
      organization_id: product.organization_id,
      product_id: product.id,
      dimension,
      name: segmentName,
      source_url: source.url,
      profile: { ...data, _meta: { model, prompt_version: prompt.version } },
      status: 'draft',
      content_hash: sha256(source.text),
    },
    update: {
      profile: { ...data, _meta: { model, prompt_version: prompt.version } },
      status: 'draft', // any regeneration needs approval again
      content_hash: sha256(source.text),
      approved_by: null,
      approved_at: null,
    },
  });
  return { segment, skipped: false, costUsd, cached };
}

const MATERIAL_PROMPT = { name: 'segment_profile_material', version: 1 };

/** The passages as the prompt takes them (pure). */
export function materialText(passages) {
  return passages.map((p) => `<passage url="${p.url}">\n${p.body}\n</passage>`).join('\n\n');
}

/**
 * G-03 (19 Dec 2026): the profile of a customer with no page (the default customer roles), written
 * from the passages of the product's material that best match the customer. A row that already
 * has a profile (draft or approved) is left alone unless `force`: "Write the profiles" writes only
 * the missing ones, and regenerating would reset an approval.
 * @param {object} p
 * @param {string} p.productId
 * @param {'need'|'team'|'industry'|'role'|'size'|'custom'} p.dimension
 * @param {string} p.segmentName  e.g. "CFO"
 * @param {string} [p.userId]
 * @param {boolean} [p.force]
 * @returns {Promise<{ segment: object, skipped: boolean, costUsd: number, cached: boolean }>}
 */
export async function buildSegmentProfileFromMaterial({ productId, dimension, segmentName, userId = null, force = false, fresh = false }) {
  const product = await prisma.products.findUniqueOrThrow({ where: { id: productId } });
  const where = { product_id_dimension_name: { product_id: product.id, dimension, name: segmentName } };
  const current = await prisma.product_segments.findUnique({ where });
  // A written profile carries the hash of what it was written from; a registered row has none
  if (!force && current?.content_hash) return { segment: current, skipped: true, costUsd: 0, cached: false };

  const passages = await searchMaterial(product.id, segmentQuery(product.name, dimension, segmentName), { userId });
  if (!passages.length) throw new Error(`Nothing in the product's material to write "${segmentName}" from. Read the website and documents first.`);
  const text = materialText(passages);

  const prompt = loadPrompt(MATERIAL_PROMPT.name, MATERIAL_PROMPT.version);
  const system = renderPrompt(prompt.text, { product_name: product.name, dimension, segment_name: segmentName });
  const { data, model, costUsd, cached } = await callAI({
    route: 'segment_profile',
    system,
    messages: [{ role: 'user', content: text }],
    schema: segmentProfileSchema,
    schemaName: 'segment_profile',
    promptVersion: prompt.version,
    userId,
    productId: product.id,
    cacheKeyParts: fresh ? { regeneration: Date.now() } : {},
  });

  const profile = { ...data, _meta: { model, prompt_version: prompt.version, source_urls: passages.map((p) => p.url) } };
  const segment = await prisma.product_segments.upsert({
    where,
    create: {
      organization_id: product.organization_id,
      product_id: product.id,
      dimension,
      name: segmentName,
      source_url: null,
      profile,
      status: 'draft',
      content_hash: sha256(text),
    },
    update: { profile, status: 'draft', content_hash: sha256(text), approved_by: null, approved_at: null },
  });
  return { segment, skipped: false, costUsd, cached };
}

/**
 * 6F: one customer profile written again by the AI (Review, part 2), from its page or from the product's material.
 * It replaces the profile, also one that was approved or edited by hand, and waits for approval.
 */
export async function rewriteSegment({ segmentId, userId = null }) {
  const segment = await prisma.product_segments.findUnique({ where: { id: segmentId } });
  if (!segment) throw new AppError('Customer not found.', 404);
  const what = { dimension: segment.dimension, segmentName: segment.name, userId, force: true, fresh: true };
  if (!segment.source_url) return buildSegmentProfileFromMaterial({ productId: segment.product_id, ...what });
  const source = await prisma.kb_sources.findFirst({ where: { product_id: segment.product_id, url: segment.source_url } });
  if (!source?.text) throw new AppError(`The page of this customer has not been read yet: ${segment.source_url}`, 409);
  return buildSegmentProfile({ sourceId: source.id, ...what });
}
