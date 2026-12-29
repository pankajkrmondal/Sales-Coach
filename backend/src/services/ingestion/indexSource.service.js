import prisma from '../../config/database.js';
import config from '../../config/index.js';
import logger from '../../config/logger.js';
import { embedTexts } from '../../ai/embeddings.js';
import { sha256 } from '../../utils/hash.js';
import { chunkText } from './chunker.js';
import { insertChunk, supersedeSourceChunks, takeOverChunk } from './kbStore.js';
import { tagChunksWithSegments } from '../segments/segmentRegistry.js';

/**
 * Chunks and embeds one source's text into kb_chunks (Road-Map doc 09, step 1.4).
 *
 * - Only chunks whose content is new to the product are embedded, so re-indexing
 *   an unchanged or slightly changed page costs little or nothing.
 * - Chunks whose text is no longer on the page are marked superseded, never
 *   deleted; chunks still on the page keep their status (published stays
 *   published). Earlier superseded chunks with this text return as draft, also from
 *   another source: a document that was removed and is uploaded again is a new source.
 * - New chunks start as "draft" and become "published" when content is approved.
 */

/** The chunk texts and hashes indexSource would store for a page (page title on every chunk). */
export function pageChunks(text, title) {
  // The page title goes on every chunk, so a chunk such as "Choose Mera Work if…"
  // still says which page (and which competitor or segment) it came from
  const chunks = chunkText(text).map((c) => (title ? `${title}\n\n${c}` : c));
  return { chunks, hashes: chunks.map((c) => sha256(c)) };
}

export async function indexSource(sourceId) {
  const source = await prisma.kb_sources.findUnique({ where: { id: sourceId } });
  if (!source?.text) {
    logger.warn('indexSource: source has no text', { sourceId });
    return { chunks: 0, embedded: 0, supersededIds: [] };
  }

  const { chunks, hashes } = pageChunks(source.text, source.title);

  const model = config.ai.gemini.embeddingModel;
  const existing = await prisma.$queryRawUnsafe(
    `SELECT id, content_hash, status, embedding_model, (embedding IS NOT NULL) AS has_embedding
       FROM kb_chunks WHERE product_id = $1::uuid AND content_hash = ANY($2::text[])`,
    source.product_id,
    hashes,
  );
  const known = new Map(existing.map((r) => [r.content_hash.trim(), r]));
  const unique = chunks.map((content, i) => ({ content, i, old: known.get(hashes[i]) })).filter((c) => hashes.indexOf(hashes[c.i]) === c.i);
  const returning = unique.filter((c) => c.old?.status === 'superseded');
  const toEmbed = unique.filter((c) => !c.old || (c.old.status === 'superseded' && !(c.old.has_embedding && c.old.embedding_model === model)));

  const supersededIds = await supersedeSourceChunks(source.id, hashes);

  const vectors = await embedTexts(toEmbed.map((c) => c.content), 'RETRIEVAL_DOCUMENT', { productId: source.product_id });
  const vectorOf = new Map(toEmbed.map((c, k) => [c.i, vectors[k]]));
  const metadata = (c) => ({ url: source.url, title: source.title, url_group: source.url_group, chunk_index: c.i });
  for (const c of unique.filter((u) => !u.old)) {
    await insertChunk({
      organizationId: source.organization_id,
      productId: source.product_id,
      sourceId: source.id,
      sourceType: source.source_type,
      content: c.content,
      metadata: metadata(c),
      embedding: vectorOf.get(c.i),
      embeddingModel: model,
    });
  }
  for (const c of returning) {
    const embedding = vectorOf.get(c.i) ?? null;
    await takeOverChunk({
      id: c.old.id, sourceId: source.id, sourceType: source.source_type, metadata: metadata(c),
      embedding, embeddingModel: embedding ? model : null,
    });
  }

  await tagChunksWithSegments({ productId: source.product_id, sourceId: source.id });

  logger.info('Indexed source', { url: source.url, chunks: chunks.length, embedded: toEmbed.length, returned: returning.length, superseded: supersededIds.length });
  return { chunks: chunks.length, embedded: toEmbed.length, supersededIds };
}
