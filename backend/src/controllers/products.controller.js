/**
 * Admin → Products (G2): product setup, onboarding steps and documents.
 * Routes are product-scoped (scopeTo), so product managers reach only their products.
 */
import multer from 'multer';
import AppError from '../utils/AppError.js';
import catchAsync from '../utils/catchAsync.js';
import prisma from '../config/database.js';
import { QUEUES } from '../queues/index.js';
import { enqueue } from '../queues/enqueue.js';
import * as admin from '../services/products/productAdmin.service.js';
import * as goLiveSvc from '../services/products/goLive.service.js';
import * as productDelete from '../services/products/deleteProduct.service.js';
import * as docs from '../services/products/documents.service.js';
import { accessibleProductIds } from '../services/users/access.service.js';
import { capture } from '../services/activity-log/activity-log.service.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: docs.MAX_UPLOAD_BYTES, files: 1 } });

/** One file in field "file"; multer errors become clear 4xx messages. */
export function receiveFile(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return next(new AppError(`The file is larger than ${docs.MAX_UPLOAD_BYTES / 1024 / 1024} MB.`, 413));
    return next(new AppError(`Upload failed: ${err.message}`, 400));
  });
}

/** Product list (doc 15, Phase 3): with assigned companies, dates and course state. */
export const listProducts = catchAsync(async (req, res) => {
  res.json({ success: true, products: await admin.listProducts(req.user, await accessibleProductIds(req.user)) });
});

/** G-06: one product, in the shape of an item of GET /admin/products (the product page). */
export const getProduct = catchAsync(async (req, res) => {
  const [product] = await admin.listProducts(req.user, await accessibleProductIds(req.user), { id: req.params.productId });
  if (!product) throw new AppError('Product not found.', 404);
  res.json({ success: true, product });
});

/** Super admin: the companies the product is assigned to (the owner always stays). */
export const setCompanies = catchAsync(async (req, res) => {
  const { organizationIds, enrolOrganizationIds } = req.body;
  res.json({ success: true, ...(await admin.setProductCompanies(req.user, req.params.productId, organizationIds, enrolOrganizationIds)) });
});

/** Pasted text or JSON as a knowledge source; indexed on the ingest queue like an upload. */
export const addTextSource = catchAsync(async (req, res) => {
  const product = await prisma.products.findUniqueOrThrow({ where: { id: req.params.productId } });
  const { title, format, content, deferIndex } = req.body;
  const document = await docs.saveTextSource({ product, title, format, content });
  await capture(product.organization_id, req.user.id, 'CREATE', 'DOCUMENT', document.id, document.title, null, { event: 'text added', product: product.name });
  // deferIndex: the "Read website and documents" step follows and indexes every source
  // (the add-product form), so indexing it here too would only race with it
  const jobId = deferIndex ? null : await enqueue(QUEUES.INGEST, 'index-document', { sourceId: document.id }, { attempts: 2 });
  res.status(201).json({ success: true, document, jobId });
});

/** "Create learning module": the missing onboarding steps, then Build academy (doc 15, Phase 4). */
export const createLearning = catchAsync(async (req, res) => {
  res.status(202).json({ success: true, ...(await admin.createLearning(req.user, req.params.productId)) });
});

export const createProduct = catchAsync(async (req, res) => {
  const { product, program } = await admin.createProduct(req.user, req.body);
  res.status(201).json({ success: true, product, program });
});

export const getSetup = catchAsync(async (req, res) => {
  res.json({ success: true, ...(await admin.productSetup(req.params.productId)) });
});

/** F-24: delete a draft product (Super Admin; the name is typed to confirm). */
export const deleteProduct = catchAsync(async (req, res) => {
  res.json({ success: true, deleted: await productDelete.deleteProduct(req.user, req.params.productId, req.body) });
});

export const updateProduct = catchAsync(async (req, res) => {
  await admin.updateProduct(req.params.productId, req.body, req.user);
  res.json({ success: true, ...(await admin.productSetup(req.params.productId)) });
});

export const saveSettings = catchAsync(async (req, res) => {
  await admin.saveSettings(req.params.productId, req.body, req.user);
  res.json({ success: true, ...(await admin.productSetup(req.params.productId)) });
});

export const startStep = catchAsync(async (req, res) => {
  const { jobId } = await admin.startStep(req.user, req.params.productId, req.params.step, { force: Boolean(req.body?.force) });
  res.status(202).json({ success: true, jobId });
});

export const listDocuments = catchAsync(async (req, res) => {
  res.json({ success: true, documents: await docs.listDocuments(req.params.productId) });
});

/** Upload (or replace with ?replaceId=) a document; indexing is queued on the ingest queue. */
export const uploadDocument = catchAsync(async (req, res) => {
  if (!req.file) throw new AppError('Choose a file to upload.', 400);
  const product = await prisma.products.findUniqueOrThrow({ where: { id: req.params.productId } });
  const { document, unchanged, oldText } = await docs.saveDocument({
    product,
    file: req.file,
    title: typeof req.body?.title === 'string' ? req.body.title.slice(0, 200) : null,
    replaceId: req.body?.replaceId || null,
  });
  const replaced = Boolean(req.body?.replaceId);
  if (!unchanged) {
    await capture(product.organization_id, req.user.id, replaced ? 'UPDATE' : 'CREATE', 'DOCUMENT', document.id, document.title, null, { event: replaced ? 'document replaced' : 'document uploaded', product: product.name });
  }
  let jobId = null;
  // deferIndex=1: the add-product form runs "Read website and documents" next, which indexes it
  // A replaced document goes to review as a proposed change; chunks and lessons change only on approval (F-16)
  if (!unchanged && oldText !== undefined) jobId = await enqueue(QUEUES.INGEST, 'document-change', { sourceId: document.id, oldText }, { attempts: 2 });
  else if (!unchanged && req.body?.deferIndex !== '1') jobId = await enqueue(QUEUES.INGEST, 'index-document', { sourceId: document.id }, { attempts: 2 });
  res.status(unchanged ? 200 : 201).json({ success: true, document, unchanged, jobId });
});

export const removeDocument = catchAsync(async (req, res) => {
  const out = await docs.removeDocument(req.params.sourceId);
  const source = await prisma.kb_sources.findUnique({ where: { id: out.removed }, select: { title: true, product_id: true } });
  const product = await prisma.products.findUnique({ where: { id: source.product_id }, select: { name: true, organization_id: true } });
  await capture(product.organization_id, req.user.id, 'DELETE', 'DOCUMENT', out.removed, source.title, { product: product.name }, null);
  res.json({ success: true, ...out });
});

/** F-15: certification rules. Super Admin, or a Company Admin of an assigned company (read only). */
export const getProgramSettings = catchAsync(async (req, res) => {
  res.json({ success: true, ...(await goLiveSvc.getProgramSettings(req.user, req.params.productId)) });
});

export const updateProgramSettings = catchAsync(async (req, res) => {
  res.json({ success: true, ...(await goLiveSvc.updateProgramSettings(req.user, req.params.productId, req.body)) });
});

/** F-15: publish, assign companies, enrol their learners, tell the chosen team. Safe to repeat. */
export const goLiveNow = catchAsync(async (req, res) => {
  res.json({ success: true, ...(await goLiveSvc.goLive(req.user, req.params.productId, req.body)) });
});
