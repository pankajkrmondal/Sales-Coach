import cron from 'node-cron';
import config from '../config/index.js';
import logger from '../config/logger.js';
import prisma from '../config/database.js';
import { QUEUES } from '../queues/index.js';
import { enqueue } from '../queues/enqueue.js';

let task = null;

/**
 * Queues tonight's check: products whose website is in use (at least one page read and active) and whose
 * company is on. Checking anything else would only cost AI money. Returns how many were queued.
 */
export async function queueDailySync({ now = new Date(), add = enqueue } = {}) {
  // G2c: a website without a sitemap is crawled, so it is synced too
  const products = await prisma.products.findMany({
    where: {
      OR: [{ sitemap_url: { not: null } }, { website_url: { not: null } }],
      kb_sources: { some: { source_type: 'website', status: 'active' } },
      organization: { status: { not: 'disabled' } },
    },
    select: { id: true },
  });
  const day = now.toISOString().slice(0, 10);
  for (const p of products) {
    // jobId per product per day: a double trigger never runs the sync twice
    await add(QUEUES.WEBSITE_SYNC, 'website-sync', { productId: p.id, initial: false }, { jobId: `sync-${p.id}-${day}` });
  }
  return products.length;
}

/**
 * Daily website sync (doc 10 E2): at 02:00 IST, queue a sync for every product
 * in use (queueDailySync). The worker does the work; changes land in the SuperAdmin
 * approval queue and are never auto-published. Off unless SC_SYNC_ENABLED=true.
 */
export function startDailySyncJob() {
  if (!config.sync.enabled) {
    logger.info('Daily website sync is off (SC_SYNC_ENABLED=false)');
    return;
  }
  task = cron.schedule(
    config.sync.cron,
    async () => {
      try {
        const count = await queueDailySync();
        logger.info(`Daily sync queued for ${count} product(s)`);
      } catch (err) {
        logger.error('Daily sync scheduling failed', { error: err.message });
      }
    },
    { timezone: config.sync.timezone },
  );
  logger.info(`Daily website sync scheduled: "${config.sync.cron}" ${config.sync.timezone}`);
}

export function stopDailySyncJob() {
  task?.stop();
  task = null;
}
