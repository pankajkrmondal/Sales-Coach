/**
 * G-03 (19 Dec 2026): passages of a product's own material (website pages, documents, pasted
 * text) for a customer or an objection group that has no web page of its own. The default
 * customer roles and objection groups (productDefaults.js) have none, so the AI writes them from
 * the passages that best match what they are about.
 *
 * Draft and published passages both count: the build runs before anything is published.
 */
import { embedTexts } from '../../ai/embeddings.js';
import { hybridSearch } from '../ingestion/kbStore.js';

export const MATERIAL_STATUSES = Object.freeze(['draft', 'published']);
/** Passages per search: enough for one profile or one objection group, inside one Tier 3 call. */
export const PASSAGES_PER_SEARCH = 12;

/** What to search for when a customer has no page. */
export function segmentQuery(productName, dimension, segmentName) {
  const who = dimension === 'role' ? `a ${segmentName}` : `buyers in ${dimension} "${segmentName}"`;
  return `${productName} for ${who}: what ${who} cares about, goals, problems, results, return on investment, pricing, security, rollout, objections and questions.`;
}

/** What to search for when an objection group has no pages. */
export function groupQuery(group) {
  return `${group.label}. ${group.focus}`;
}

/**
 * Passages grouped by the page or document they come from, best match first, as the
 * objection builder takes its sources: [{ url, body }]. Passages without a URL are left out:
 * every objection must cite where its answer comes from.
 * @param {{ content: string, metadata?: { url?: string, title?: string } }[]} chunks  hybridSearch rows, best first
 */
export function passagesBySource(chunks) {
  const bySource = new Map();
  for (const c of chunks) {
    const url = c.metadata?.url;
    const text = String(c.content || '').trim();
    if (!url || !text) continue;
    if (!bySource.has(url)) bySource.set(url, { url, title: c.metadata?.title || null, parts: [] });
    bySource.get(url).parts.push(text);
  }
  return [...bySource.values()].map((s) => ({
    url: s.url,
    body: `${s.title ? `${s.title}\n\n` : ''}${s.parts.join('\n\n')}`,
  }));
}

/**
 * The passages of a product's material that best match `query`, grouped by source.
 * One embedding call (a fraction of a cent).
 * @returns {Promise<{ url: string, body: string }[]>}
 */
export async function searchMaterial(productId, query, { userId = null, limit = PASSAGES_PER_SEARCH } = {}) {
  const [vector] = await embedTexts([query], 'RETRIEVAL_QUERY', { userId, productId });
  const chunks = await hybridSearch({ productId, query, queryVector: vector, limit, statuses: [...MATERIAL_STATUSES] });
  return passagesBySource(chunks);
}
