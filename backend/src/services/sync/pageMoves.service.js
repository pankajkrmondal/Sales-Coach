/**
 * Renames a website page that moved (F-19 step 4), in one transaction, everywhere its
 * address is stored, so lessons, objections and plans keep pointing at it and later
 * changes to the page are still matched to its lessons.
 */
import prisma from '../../config/database.js';
import { urlGroup } from '../ingestion/sitemap.js';
import { swapRefs, swapUrl } from './pageMoves.js';

/**
 * @param {object} product - { id }
 * @param {object} source - the kb_sources row at the old address
 * @param {string} to - the new address
 * @returns {Promise<object>} the kb_sources row at the new address
 */
export async function renameWebsitePage(product, source, to) {
  const from = source.url;
  return prisma.$transaction(async (tx) => {
    const renamed = await tx.kb_sources.update({ where: { id: source.id }, data: { url: to, url_group: urlGroup(to) } });

    await tx.$executeRawUnsafe(
      `UPDATE kb_chunks SET metadata = jsonb_set(metadata, '{url}', to_jsonb($1::text)) WHERE source_id = $2::uuid`,
      to,
      source.id,
    );

    const inProduct = { module: { program: { product_id: product.id } } };
    const lessons = await tx.lessons.findMany({
      where: { ...inProduct, OR: [{ source_refs: { array_contains: [{ url: from }] } }, { plan: { path: ['source_urls'], array_contains: [from] } }] },
      select: { id: true, source_refs: true, plan: true },
    });
    for (const l of lessons) {
      const refs = swapRefs(l.source_refs, from, to);
      const urls = swapUrl(l.plan?.source_urls, from, to);
      const data = {};
      if (refs.changed) data.source_refs = refs.value;
      if (urls.changed) data.plan = { ...l.plan, source_urls: urls.value };
      if (Object.keys(data).length) await tx.lessons.update({ where: { id: l.id }, data });
    }

    const drafts = await tx.lesson_revisions.findMany({
      where: { status: 'draft', lesson: inProduct, source_refs: { array_contains: [{ url: from }] } },
      select: { id: true, source_refs: true },
    });
    for (const r of drafts) {
      await tx.lesson_revisions.update({ where: { id: r.id }, data: { source_refs: swapRefs(r.source_refs, from, to).value } });
    }

    const modules = await tx.modules.findMany({
      where: { program: { product_id: product.id }, outline: { path: ['source_urls'], array_contains: [from] } },
      select: { id: true, outline: true },
    });
    for (const m of modules) {
      await tx.modules.update({ where: { id: m.id }, data: { outline: { ...m.outline, source_urls: swapUrl(m.outline.source_urls, from, to).value } } });
    }

    const objections = await tx.objections.findMany({ where: { product_id: product.id, source_urls: { has: from } }, select: { id: true, source_urls: true } });
    for (const o of objections) {
      await tx.objections.update({ where: { id: o.id }, data: { source_urls: swapUrl(o.source_urls, from, to).value } });
    }

    await tx.product_segments.updateMany({ where: { product_id: product.id, source_url: from }, data: { source_url: to } });

    const current = await tx.products.findUniqueOrThrow({ where: { id: product.id }, select: { settings: true } });
    const segments = current.settings?.segments;
    const refs = swapRefs(segments, from, to);
    if (refs.changed) await tx.products.update({ where: { id: product.id }, data: { settings: { ...current.settings, segments: refs.value } } });

    await tx.content_updates.updateMany({ where: { source_id: source.id, status: 'pending' }, data: { url: to } });

    return renamed;
  }, { timeout: 60_000, maxWait: 10_000 }); // a large course against a remote database
}

/** The old address of a website the admin said has moved, until a check finishes. */
export function pendingMove(product) {
  return product.settings?.website?.moved_from || null;
}

/** Stores (or with null, clears) the old address in settings.website.moved_from. */
export async function setPendingMove(productId, movedFrom) {
  const product = await prisma.products.findUniqueOrThrow({ where: { id: productId }, select: { settings: true } });
  const settings = { ...(product.settings || {}) };
  const website = { ...(settings.website || {}) };
  if (movedFrom) website.moved_from = movedFrom;
  else delete website.moved_from;
  settings.website = website;
  await prisma.products.update({ where: { id: productId }, data: { settings } });
}
