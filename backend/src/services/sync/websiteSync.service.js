/**
 * Website ingestion and daily sync (Road-Map doc 09 step 6.5, doc 11 section 5).
 *
 * The same function does the first ingest and every nightly check:
 *   1. read the sitemap; skip excluded paths (blog, wp-admin, …)
 *   2. fetch only pages that are new or whose <lastmod> changed
 *   3. compare the cleaned text hash; unchanged text costs nothing
 *   4. store the new text and (on nightly runs) queue one approval item per new
 *      or changed page, classified, with affected lessons and questions and, for
 *      a new feature, a draft lesson (syncChanges.service.js); pages that left
 *      the sitemap are queued as removed
 *   5. email the SuperAdmins a summary when there is something to review
 * Nothing is ever auto-published: chunks change only when an item is approved.
 */
import prisma from '../../config/database.js';
import config from '../../config/index.js';
import logger from '../../config/logger.js';
import { sha256 } from '../../utils/hash.js';
import { fetchSitemapUrls, isExcluded, urlGroup } from '../ingestion/sitemap.js';
import { readPage } from '../ingestion/pageReader.js';
import { crawlSite } from '../ingestion/crawler.js';
import { closeBrowser } from '../ingestion/browserFetch.js';
import { queuePageChange, queueRemovedPages, sendSyncSummary } from './syncChanges.service.js';
import { pairByPath, pairByText, readThenRename } from './pageMoves.js';
import { pendingMove, renameWebsitePage, setPendingMove } from './pageMoves.service.js';

const PAGE_DELAY_MS = 300; // be polite to the website
// A sitemap that suddenly lists far fewer pages is more likely broken than pruned
const MIN_SITEMAP_SHARE_FOR_REMOVALS = 0.8;

/**
 * @param {string} productId
 * @param {{ initial?: boolean, email?: boolean }} [options]
 *   initial=true for the first ingest: no approval items are created
 *   email=false skips the summary email (manual runs and tests)
 */
export async function syncWebsiteSources(productId, { initial = false, email = true } = {}) {
  const product = await prisma.products.findUniqueOrThrow({ where: { id: productId } });
  const program = await prisma.programs.findFirst({ where: { product_id: productId, type: 'sales' } });
  // G2: no fallback to the MeraWork sitemap, or a new product would ingest MeraWork's pages.
  // G2c: without a usable sitemap the website is crawled from its home page.
  if (!product.sitemap_url && !product.website_url) throw new Error(`${product.name} has no website or sitemap. Add one in Admin → Products.`);
  const site = websiteSettings(product);
  const exclude = [...config.content.defaultExcludePaths, ...(Array.isArray(product.exclude_paths) ? product.exclude_paths : [])];

  const run = await prisma.sync_runs.create({ data: { product_id: productId } });
  const stats = { checked: 0, changed: 0, added: 0, unchangedText: 0, failed: 0, queued: 0, removed: 0, moved: 0, browser: 0, discovery: null, truncated: false };
  const updates = [];
  let costUsd = 0;

  try {
    const listed = await discoverPages(product, { exclude, site, stats });
    const pages = listed.filter((p) => !isExcluded(p.url, exclude));
    const existing = new Map(
      (await prisma.kb_sources.findMany({ where: { product_id: productId, source_type: 'website' } })).map((s) => [s.url, s]),
    );

    // F-19 step 4: pages of a website that moved are renamed, not added again
    const movedFrom = initial ? null : pendingMove(product);
    const active = [...existing.values()].filter((s) => s.status === 'active');
    const byPath = movedFrom ? pairByPath(active, pages.map((p) => p.url), movedFrom, newBaseOf(product)) : new Map();
    const renamed = new Set(); // ids of old pages now at their new address
    const held = new Set(); // old addresses whose new page could not be read: not proposed as removed
    const fresh = []; // new pages read on a nightly run, saved after the loop unless paired by text
    const unchanged = async (source, page) => {
      stats.unchangedText += 1;
      await prisma.kb_sources.update({ where: { id: source.id }, data: { last_modified: page.lastModified, fetched_at: new Date() } });
    };
    const rename = async (source, url) => {
      const moved = await renameWebsitePage(product, source, url);
      renamed.add(source.id);
      stats.moved += 1;
      return moved;
    };

    const save = async ({ known, page, text, title, hash }) => {
      const data = {
        organization_id: product.organization_id,
        product_id: productId,
        source_type: 'website',
        url: page.url,
        title,
        url_group: urlGroup(page.url),
        last_modified: page.lastModified,
        content_hash: hash,
        text,
        status: 'active',
        fetched_at: new Date(),
      };
      const source = known
        ? await prisma.kb_sources.update({ where: { id: known.id }, data })
        : await prisma.kb_sources.create({ data });

      if (known) stats.changed += 1;
      else stats.added += 1;

      if (!initial) {
        try {
          const update = await queuePageChange({ product, program, source, oldText: known?.text || '', isNew: !known });
          updates.push(update);
          costUsd += Number(update.proposal?.cost_usd || 0);
          stats.queued += 1;
        } catch (err) {
          logger.error('Sync: could not queue the change', { url: page.url, error: err.message });
        }
      }
    };

    for (const page of pages) {
      stats.checked += 1;
      let known = existing.get(page.url);
      const pair = known ? null : byPath.get(page.url);
      const dateUnchanged =
        known?.last_modified && page.lastModified && known.last_modified.getTime() === page.lastModified.getTime();
      if (known && dateUnchanged) continue;

      let text;
      let title;
      try {
        // The new page is read first; a paired old page is renamed only once that worked
        const read = await readThenRename(
          () => readListed(page, site),
          async () => {
            if (pair) known = await rename(pair, page.url);
          },
        );
        text = read.text;
        title = read.title;
        if (read.via === 'browser') stats.browser += 1;
      } catch (err) {
        stats.failed += 1;
        if (pair) held.add(pair.url);
        logger.warn('Sync: page fetch failed', { url: page.url, movedFrom: pair?.url, error: err.message });
        continue;
      }
      const hash = sha256(text);

      if (known && known.content_hash === hash) {
        await unchanged(known, page);
        continue;
      }
      if (!known && !initial) {
        fresh.push({ page, text, title, hash });
        continue;
      }
      await save({ known, page, text, title, hash });
      await new Promise((r) => setTimeout(r, PAGE_DELAY_MS));
    }

    // New pages with the same text as exactly one old page the website no longer lists: renamed
    if (fresh.length) {
      const listedUrls = new Set(pages.map((p) => p.url));
      const gone = active.filter((s) => !listedUrls.has(s.url) && !renamed.has(s.id) && !held.has(s.url));
      const paired = new Set();
      for (const { old, fresh: f } of pairByText(gone, fresh)) {
        try {
          await unchanged(await rename(old, f.page.url), f.page);
          paired.add(f);
        } catch (err) {
          logger.error('Sync: could not move the page to its new address', { from: old.url, to: f.page.url, error: err.message });
        }
      }
      for (const f of fresh) {
        if (paired.has(f)) continue;
        await save({ known: null, ...f });
        await new Promise((r) => setTimeout(r, PAGE_DELAY_MS));
      }
    }

    if (!initial) {
      const known = active.length;
      if (stats.truncated) {
        logger.warn('Sync: crawl stopped at the page limit; removals not queued', { maxPages: site.max_pages });
      } else if (known && pages.length >= known * MIN_SITEMAP_SHARE_FOR_REMOVALS) {
        const removed = await queueRemovedPages(product, [...listed.map((p) => p.url), ...held]);
        stats.removed = removed.length;
        updates.push(...removed);
      } else if (known) {
        logger.warn('Sync: sitemap lists far fewer pages than before; removals not queued', { sitemap: pages.length, known });
      }
    }

    // The move is done once every paired page was read; otherwise the next check tries again
    if (movedFrom && !held.size) await setPendingMove(productId, null);

    await prisma.sync_runs.update({
      where: { id: run.id },
      data: {
        finished_at: new Date(),
        pages_checked: stats.checked,
        pages_changed: stats.changed,
        pages_new: stats.added,
        cost_usd: costUsd,
        status: 'done',
      },
    });
    if (!initial && email) {
      try {
        stats.email = await sendSyncSummary({ product, stats, updates });
      } catch (err) {
        logger.error('Sync: summary email failed', { error: err.message });
      }
    }
    logger.info('Website sync finished', { productId, initial, ...stats, costUsd });
    return { ...stats, costUsd, updateIds: updates.map((u) => u.id) };
  } catch (err) {
    await prisma.sync_runs.update({
      where: { id: run.id },
      data: { finished_at: new Date(), status: 'failed', error: err.message.slice(0, 1000) },
    });
    throw err;
  } finally {
    await closeBrowser();
  }
}

/** Reads a listed page: crawled pages arrive already read, sitemap pages are read now. */
async function readListed(page, site) {
  const read = page.text !== undefined ? page : await readPage(page.url, { mode: site.fetch_mode });
  if (read.finalUrl && siteHost(read.finalUrl) !== siteHost(page.url)) throw new Error(`redirects to another site (${read.finalUrl})`);
  return read;
}

/** The website address old paths are put under when the website moved. */
function newBaseOf(product) {
  if (product.website_url) return product.website_url;
  return product.sitemap_url ? new URL(product.sitemap_url).origin : null;
}

/** Host name without "www.", to tell whether two addresses are the same site. */
export function siteHost(url) {
  return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
}

/**
 * Website reading settings (Admin → Products → Website and documents), with defaults.
 * Without a saved mode a product reads page source only, as before G2c, so MeraWork
 * stays exactly as it was (its /interactive-demo/ page renders invented sample data in
 * a browser). New products are created with "auto" (productAdmin.service.js).
 */
export function websiteSettings(product) {
  const saved = product.settings?.website || {};
  return {
    fetch_mode: ['auto', 'http', 'browser'].includes(saved.fetch_mode) ? saved.fetch_mode : 'http',
    max_pages: Number.isInteger(saved.max_pages) ? Math.min(Math.max(saved.max_pages, 1), 2000) : 300,
  };
}

/**
 * Page list for a sync: the sitemap when it lists pages, else a crawl from the
 * website address (a missing or broken sitemap falls back to the crawl).
 */
async function discoverPages(product, { exclude, site, stats }) {
  if (product.sitemap_url) {
    try {
      const listed = await fetchSitemapUrls(product.sitemap_url);
      if (listed.length || !product.website_url) {
        stats.discovery = 'sitemap';
        return listed;
      }
      logger.warn('Sync: the sitemap lists no pages; crawling the website instead', { sitemap: product.sitemap_url });
    } catch (err) {
      if (!product.website_url) throw err;
      logger.warn('Sync: sitemap not readable; crawling the website instead', { sitemap: product.sitemap_url, error: err.message });
    }
  }
  const crawl = await crawlSite(product.website_url, { maxPages: site.max_pages, exclude, mode: site.fetch_mode });
  stats.discovery = 'crawl';
  stats.truncated = crawl.truncated;
  stats.failed += crawl.failed.length;
  if (!crawl.pages.length) {
    const reason = crawl.failed[0] ? ` (${crawl.failed[0].error})` : '';
    throw new Error(`No readable pages found on ${product.website_url}${reason}.`);
  }
  return crawl.pages;
}
