/**
 * SuperAdmin content review (doc 13, "Nothing AI-generated reaches learners
 * without SuperAdmin approval"): segment profiles and the objection library.
 * One approval per item is enough; the approver and time are stored.
 */
import prisma from '../config/database.js';
import AppError from '../utils/AppError.js';
import catchAsync from '../utils/catchAsync.js';
import { objectionHash } from '../services/objections/objectionLibrary.service.js';
import { orgWhere } from '../services/users/policy.js';
import { sha256 } from '../utils/hash.js';
import { QUEUES } from '../queues/index.js';
import { enqueue } from '../queues/enqueue.js';
import { capture } from '../services/activity-log/activity-log.service.js';

async function productInOrg(productId, user) {
  const product = await prisma.products.findFirst({ where: { id: productId, ...orgWhere(user) } });
  if (!product) throw new AppError('Product not found.', 404);
  return product;
}

// ── Segment profiles ──────────────────────────────────────────────────

export const listSegments = catchAsync(async (req, res) => {
  await productInOrg(req.params.productId, req.user);
  const segments = await prisma.product_segments.findMany({
    where: { product_id: req.params.productId },
    orderBy: [{ dimension: 'asc' }, { name: 'asc' }],
  });
  res.json({ success: true, segments });
});

export const approveSegment = catchAsync(async (req, res) => {
  const segment = await prisma.product_segments.findFirst({
    where: { id: req.params.id, ...orgWhere(req.user) },
  });
  if (!segment) throw new AppError('Segment not found.', 404);
  if (!segment.profile?.summary) throw new AppError('This segment has no generated profile yet.', 409);
  const updated = await prisma.product_segments.update({
    where: { id: segment.id },
    data: { status: 'approved', approved_by: req.user.id, approved_at: new Date() },
  });
  await capture(segment.organization_id, req.user.id, 'APPROVE', 'CUSTOMER', segment.id, segment.name, { status: segment.status }, { status: 'approved' });
  res.json({ success: true, segment: updated });
});

/** 6F: edits a customer profile. It waits for approval again; "Write the profiles" then leaves it alone. */
export const updateSegment = catchAsync(async (req, res) => {
  const segment = await prisma.product_segments.findFirst({ where: { id: req.params.id, ...orgWhere(req.user) } });
  if (!segment) throw new AppError('Customer not found.', 404);
  const { _meta, ...before } = segment.profile || {};
  const after = { ...before, ...req.body };
  const updated = await prisma.product_segments.update({
    where: { id: segment.id },
    data: {
      profile: { ...after, _meta: { ..._meta, edited_at: new Date().toISOString(), edited_by: req.user.id } },
      content_hash: segment.content_hash ?? sha256(JSON.stringify(after)), // a row without a hash counts as not written
      status: 'draft',
      approved_by: null,
      approved_at: null,
    },
  });
  await capture(segment.organization_id, req.user.id, 'UPDATE', 'CUSTOMER', segment.id, segment.name, { status: segment.status, ...before }, { status: 'draft', ...after });
  res.json({ success: true, segment: updated });
});

/** 6F: the AI writes a customer profile again, in the worker. The screen follows the job. */
export const regenerateSegment = catchAsync(async (req, res) => {
  const segment = await prisma.product_segments.findFirst({ where: { id: req.params.id, ...orgWhere(req.user) } });
  if (!segment) throw new AppError('Customer not found.', 404);
  const jobId = await enqueue(QUEUES.GENERATE, 'segment-profile', { segmentId: segment.id, userId: req.user.id }, { attempts: 1 });
  await capture(segment.organization_id, req.user.id, 'UPDATE', 'CUSTOMER', segment.id, segment.name, null, { event: 'Asked the AI to write the profile again' });
  res.status(202).json({ success: true, jobId });
});

// ── Objection library ─────────────────────────────────────────────────

export const listObjections = catchAsync(async (req, res) => {
  await productInOrg(req.params.productId, req.user);
  const { status, category, group } = req.validated || {};
  const objections = await prisma.objections.findMany({
    where: {
      product_id: req.params.productId,
      ...(status ? { status } : {}),
      ...(category ? { category } : {}),
      ...(group ? { group_key: group } : {}),
    },
    orderBy: [{ group_key: 'asc' }, { category: 'asc' }, { created_at: 'asc' }],
  });
  res.json({ success: true, objections });
});

/** Edits the text or tags of an item. An edited approved item goes back to draft for a fresh approval. */
export const updateObjection = catchAsync(async (req, res) => {
  const item = await prisma.objections.findFirst({
    where: { id: req.params.id, ...orgWhere(req.user) },
  });
  if (!item) throw new AppError('Item not found.', 404);
  const next = { ...item, ...req.body };
  const content_hash = objectionHash(next);
  const clash = await prisma.objections.findFirst({
    where: { product_id: item.product_id, content_hash, NOT: { id: item.id } },
  });
  if (clash) throw new AppError('Another item already has this objection and response.', 409);
  const updated = await prisma.objections.update({
    where: { id: item.id },
    data: {
      ...req.body,
      content_hash,
      status: 'draft',
      approved_by: null,
      approved_at: null,
    },
  });
  res.json({ success: true, objection: updated });
});

/**
 * Approves or rejects one or more items. approved_by / approved_at record the
 * reviewer for either decision, so every decision is logged.
 */
export const reviewObjections = catchAsync(async (req, res) => {
  const { ids, decision } = req.body;
  const result = await prisma.objections.updateMany({
    where: { id: { in: ids }, ...orgWhere(req.user) },
    data: { status: decision, approved_by: req.user.id, approved_at: new Date() },
  });
  // One entry for the whole batch: a review page sends the objections of one product
  const first = result.count ? await prisma.objections.findFirst({ where: { id: { in: ids }, ...orgWhere(req.user) }, select: { organization_id: true, product_id: true } }) : null;
  if (first) {
    const product = await prisma.products.findUnique({ where: { id: first.product_id }, select: { name: true } });
    const what = `${result.count} ${result.count === 1 ? 'objection' : 'objections'} · ${product?.name || ''}`;
    await capture(first.organization_id, req.user.id, decision === 'approved' ? 'APPROVE' : 'REJECT', 'OBJECTION', first.product_id, what, null, { decision, count: result.count });
  }
  res.json({ success: true, updated: result.count });
});
