import prisma from '../config/database.js';
import config from '../config/index.js';
import logger from '../config/logger.js';
import { estimateCostUsd } from '../config/prices.js';

// Product id → owner company id. Owners do not change, so a process-wide map is enough.
const ownerOf = new Map();

/**
 * The company a call's cost belongs to (doc 15, Phase 5): the one the caller names
 * (the learner's company for learner calls), else the owner of the product being built.
 * Rows with neither show as "Unassigned" on the AI cost page.
 */
async function companyFor(organizationId, productId) {
  if (organizationId || !productId) return organizationId || null;
  if (!ownerOf.has(productId)) {
    const product = await prisma.products.findUnique({ where: { id: productId }, select: { organization_id: true } });
    if (!product) return null;
    ownerOf.set(productId, product.organization_id);
  }
  return ownerOf.get(productId);
}

/**
 * Writes one row to ai_usage_log. Logging must never break the user's request,
 * so failures are logged and swallowed.
 */
export async function logUsage({
  route,
  tier,
  model,
  userId = null,
  organizationId = null,
  productId = null,
  promptVersion = null,
  usage = {},
  latencyMs = 0,
  status,
  error = null,
}) {
  const { inputTokens = 0, outputTokens = 0, cachedTokens = 0, costUsd = null } = usage;
  const cost = costUsd ?? estimateCostUsd(model, inputTokens, outputTokens) ?? 0;
  try {
    await prisma.ai_usage_log.create({
      data: {
        route,
        tier,
        model,
        key_alias: config.ai.keyAlias,
        environment: config.env,
        user_id: userId,
        organization_id: await companyFor(organizationId, productId),
        product_id: productId,
        prompt_version: promptVersion,
        input_tokens: inputTokens,
        output_tokens: outputTokens,
        cached_tokens: cachedTokens,
        cost_usd: cost,
        latency_ms: Math.round(latencyMs),
        status,
        error: error ? String(error).slice(0, 1000) : null,
      },
    });
  } catch (err) {
    logger.error('Failed to write ai_usage_log', { route, error: err.message });
  }
  return cost;
}
