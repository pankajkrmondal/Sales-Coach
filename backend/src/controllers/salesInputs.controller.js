import multer from 'multer';
import prisma from '../config/database.js';
import AppError from '../utils/AppError.js';
import catchAsync from '../utils/catchAsync.js';
import { QUEUES } from '../queues/index.js';
import { enqueue } from '../queues/enqueue.js';
import * as inputs from '../services/salesInputs/salesInputs.service.js';

/** Recordings can be large; text files are read in memory like documents. */
const MAX_BYTES = 50 * 1024 * 1024;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES, files: 1 } });

/** One optional file in field "file"; multer errors become clear 4xx messages. */
export function receiveFile(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return next(new AppError(`The file is larger than ${MAX_BYTES / 1024 / 1024} MB.`, 413));
    return next(new AppError(`Upload failed: ${err.message}`, 400));
  });
}

const enqueueExtract = (data) => enqueue(QUEUES.GENERATE, 'sales-input', data, { attempts: 1 });

/** Multipart forms send everything as text: questions and answers come as a JSON string. */
function parseQa(qa) {
  if (!qa) return undefined;
  if (Array.isArray(qa)) return qa;
  try {
    const list = JSON.parse(qa);
    return Array.isArray(list) ? list : undefined;
  } catch {
    throw new AppError('qa must be a list of { question, answer }.', 400);
  }
}

async function productOf(productId) {
  const product = await prisma.products.findUnique({ where: { id: productId } });
  if (!product) throw new AppError('Product not found.', 404);
  return product;
}

export const list = catchAsync(async (req, res) => {
  res.json({ success: true, inputs: await inputs.listInputs(req.params.productId) });
});

export const get = catchAsync(async (req, res) => {
  res.json({ success: true, input: await inputs.getInput(req.params.id) });
});

/** Typed in the Admin Panel, or a file (text or recording) from it. */
export const create = catchAsync(async (req, res) => {
  const product = await productOf(req.params.productId);
  const { input } = await inputs.createInput({
    product,
    origin: req.file ? 'file' : 'typed',
    kind: req.body.kind,
    title: req.body.title,
    text: req.body.text,
    qa: parseQa(req.body.qa),
    file: req.file,
    userId: req.user.id,
    enqueueExtract,
  });
  res.status(201).json({ success: true, input });
});

export const transcript = catchAsync(async (req, res) => {
  res.json({ success: true, input: await inputs.setTranscript(req.params.id, req.body.text, { userId: req.user.id, enqueueExtract }) });
});

export const retry = catchAsync(async (req, res) => {
  res.json({ success: true, input: await inputs.retryInput(req.params.id, { userId: req.user.id, enqueueExtract }) });
});

export const remove = catchAsync(async (req, res) => {
  res.json({ success: true, ...(await inputs.deleteInput(req.params.id)) });
});

export const listKeys = catchAsync(async (req, res) => {
  res.json({ success: true, keys: await inputs.listKeys(req.params.productId) });
});

export const createKey = catchAsync(async (req, res) => {
  const product = await productOf(req.params.productId);
  res.status(201).json({ success: true, key: await inputs.createKey({ product, name: req.body.name, userId: req.user.id }) });
});

export const revokeKey = catchAsync(async (req, res) => {
  res.json({ success: true, ...(await inputs.revokeKey(req.params.id)) });
});

/** Another system's key, from "Authorization: Bearer <key>" or "X-API-Key". */
export const apiKeyAuth = catchAsync(async (req, res, next) => {
  const header = req.get('authorization') || '';
  const key = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : (req.get('x-api-key') || '').trim();
  const found = await inputs.productForKey(key);
  if (!found) throw new AppError('Send a valid API key in the Authorization header: Bearer <key>.', 401);
  req.apiProduct = found.product;
  req.apiKeyId = found.keyId;
  next();
});

/** POST /api/integrations/v1/sales-inputs: JSON, or multipart with a file (recording or document). */
export const receiveFromApi = catchAsync(async (req, res) => {
  const { input, duplicate } = await inputs.createInput({
    product: req.apiProduct,
    origin: 'api',
    kind: req.body.kind,
    title: req.body.title,
    text: req.body.text,
    qa: parseQa(req.body.qa),
    file: req.file,
    externalId: req.body.externalId ? String(req.body.externalId).slice(0, 200) : null,
    apiKeyId: req.apiKeyId,
    enqueueExtract,
  });
  res.status(duplicate ? 200 : 202).json({ success: true, duplicate, input: { id: input.id, status: input.status, kind: input.kind } });
});
