/**
 * Sales training input: real sales material that trains the AI buyers.
 *
 * Material comes three ways: typed in the Admin Panel, uploaded as a file, or sent by
 * another system through the API (with a product's API key). It can be a call transcript,
 * a call recording, questions and answers, or notes.
 *
 * Each item is read by the AI (sales_input_extract): personal details out, the buyers'
 * objections and questions with a good answer in, stored as draft objections with
 * group_key "input:<id>" and source_type "sales_input". An admin approves them; approved
 * objections are what AI buyers are built from (persona.service), so they reach Practise.
 *
 * Recordings are kept until a speech-to-text service is chosen: until then an admin adds
 * the transcript by hand (status needs_transcript).
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import prisma from '../../config/database.js';
import logger from '../../config/logger.js';
import { callAI } from '../../ai/gateway.js';
import { loadPrompt, renderPrompt } from '../../ai/prompts/index.js';
import { OBJECTION_CATEGORIES } from '../../ai/schemas/objectionLibrary.js';
import { salesInputSchema } from '../../ai/schemas/salesInput.js';
import AppError from '../../utils/AppError.js';
import { sha256 } from '../../utils/hash.js';
import { mentionsDiscount } from '../../utils/contentGuards.js';
import { objectionHash } from '../objections/objectionLibrary.service.js';
import { extractText } from '../products/documents.service.js';
import { loadProductData } from '../products/productData.js';

const PROMPT = { name: 'sales_input_extract', version: 1 };
export const INPUT_KINDS = Object.freeze(['transcript', 'recording', 'qa', 'notes']);
const KIND_LABEL = {
  transcript: 'a sales call transcript between a salesperson and a buyer',
  recording: 'a transcript of a recorded sales call',
  qa: 'questions buyers asked, with the answers given',
  notes: 'sales notes or a playbook written by the sales team',
};
const AUDIO = new Set(['.mp3', '.wav', '.m4a', '.ogg', '.oga', '.webm', '.aac', '.flac', '.mp4']);
const MAX_TEXT = 200_000;
const MIN_TEXT = 40;
const UPLOAD_DIR = path.resolve(process.env.SC_UPLOAD_DIR || 'uploads', 'sales-inputs');
const groupKey = (inputId) => `input:${inputId}`;

/** Emails and phone numbers out before anything is stored or sent to the AI (names are the AI's job). */
export function scrubPersonal(text) {
  return String(text || '')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email removed]')
    .replace(/(?:\+?\d[\d\s().-]{8,}\d)/g, '[phone removed]');
}

/** Questions and answers as one text: "Q: … / A: …". */
export function qaToText(qa) {
  return (qa || [])
    .filter((p) => String(p.question || '').trim())
    .map((p) => `Q: ${String(p.question).trim()}\nA: ${String(p.answer || '').trim() || '(no answer given)'}`)
    .join('\n\n');
}

function view(row, counts) {
  return {
    id: row.id,
    kind: row.kind,
    origin: row.origin,
    title: row.title,
    status: row.status,
    error: row.error,
    file_name: row.file_name,
    characters: row.text?.length ?? 0,
    items_found: row.items_found,
    items: counts || { draft: 0, approved: 0, rejected: 0 },
    created_at: row.created_at,
    processed_at: row.processed_at,
  };
}

async function itemCounts(inputIds) {
  if (!inputIds.length) return new Map();
  const rows = await prisma.objections.groupBy({
    by: ['group_key', 'status'],
    where: { group_key: { in: inputIds.map(groupKey) } },
    _count: { _all: true },
  });
  const map = new Map();
  for (const r of rows) {
    const id = r.group_key.slice('input:'.length);
    const c = map.get(id) || { draft: 0, approved: 0, rejected: 0 };
    c[r.status] = r._count._all;
    map.set(id, c);
  }
  return map;
}

/** The product's inputs, newest first, with how many of their items are waiting, approved or rejected. */
export async function listInputs(productId) {
  const rows = await prisma.sales_inputs.findMany({ where: { product_id: productId }, orderBy: { created_at: 'desc' }, take: 200 });
  const counts = await itemCounts(rows.map((r) => r.id));
  return rows.map((r) => view(r, counts.get(r.id)));
}

/** One input with its text and the objections taken from it. */
export async function getInput(inputId) {
  const row = await prisma.sales_inputs.findUnique({ where: { id: inputId } });
  if (!row) throw new AppError('Not found.', 404);
  const items = await prisma.objections.findMany({
    where: { group_key: groupKey(inputId) },
    orderBy: { created_at: 'asc' },
    select: { id: true, category: true, objection: true, response: true, proof_point: true, competitor: true, status: true },
  });
  const counts = await itemCounts([inputId]);
  return { ...view(row, counts.get(inputId)), text: row.text, items };
}

/**
 * Stores one piece of material and queues it for the AI.
 * @param {object} p
 * @param {object} p.product            products row
 * @param {'typed'|'file'|'api'} p.origin
 * @param {{ originalname: string, buffer: Buffer }} [p.file]
 * @param {(data: object) => Promise<string>} p.enqueueExtract
 */
export async function createInput({ product, origin, kind, title, text, qa, file, externalId = null, userId = null, apiKeyId = null, enqueueExtract }) {
  if (!INPUT_KINDS.includes(kind)) throw new AppError(`kind must be one of: ${INPUT_KINDS.join(', ')}.`, 400);
  if (externalId) {
    const seen = await prisma.sales_inputs.findUnique({ where: { product_id_external_id: { product_id: product.id, external_id: externalId } } });
    if (seen) return { input: view(seen), duplicate: true };
  }

  let body = kind === 'qa' && qa?.length ? qaToText(qa) : String(text || '');
  let filePath = null;
  let status = 'received';
  if (file) {
    const ext = path.extname(file.originalname).toLowerCase();
    if (AUDIO.has(ext)) {
      // Kept until a speech-to-text service is chosen; an admin can add the transcript meanwhile
      await fs.mkdir(UPLOAD_DIR, { recursive: true });
      filePath = path.join(UPLOAD_DIR, `${crypto.randomUUID()}${ext}`);
      await fs.writeFile(filePath, file.buffer);
      kind = 'recording';
      status = body.trim() ? 'received' : 'needs_transcript';
    } else {
      body = (await extractText(file.buffer, file.originalname)).text;
    }
  }
  body = scrubPersonal(body).trim();
  if (status === 'received' && body.length < MIN_TEXT) throw new AppError('Add the text: a transcript, questions and answers, or notes.', 400);
  if (body.length > MAX_TEXT) throw new AppError(`The text is too long (${Math.round(body.length / 1000)}k characters; the limit is ${MAX_TEXT / 1000}k). Split it into parts.`, 422);

  const input = await prisma.sales_inputs.create({
    data: {
      organization_id: product.organization_id,
      product_id: product.id,
      kind,
      origin,
      title: String(title || file?.originalname || 'Sales material').trim().slice(0, 200),
      text: body || null,
      file_name: file?.originalname?.slice(0, 255) || null,
      file_path: filePath,
      external_id: externalId,
      status,
      created_by: userId,
      api_key_id: apiKeyId,
    },
  });
  if (status === 'received') await queue(input, enqueueExtract, userId);
  return { input: view(await prisma.sales_inputs.findUnique({ where: { id: input.id } })), duplicate: false };
}

async function queue(input, enqueueExtract, userId) {
  try {
    await enqueueExtract({ inputId: input.id, userId });
  } catch (err) {
    await prisma.sales_inputs.update({ where: { id: input.id }, data: { status: 'failed', error: `Could not queue it: ${err.message}` } });
  }
}

/** A recording's transcript, added by hand (or text corrected): read it again. */
export async function setTranscript(inputId, text, { userId = null, enqueueExtract }) {
  const body = scrubPersonal(text).trim();
  if (body.length < MIN_TEXT) throw new AppError('Add the transcript text.', 400);
  if (body.length > MAX_TEXT) throw new AppError('The text is too long. Split it into parts.', 422);
  const input = await prisma.sales_inputs.update({ where: { id: inputId }, data: { text: body, status: 'received', error: null } });
  await queue(input, enqueueExtract, userId);
  return getInput(inputId);
}

/** Reads it again (after a failure). */
export async function retryInput(inputId, { userId = null, enqueueExtract }) {
  const input = await prisma.sales_inputs.findUniqueOrThrow({ where: { id: inputId } });
  if (!input.text) throw new AppError('Add the transcript first.', 409);
  if (input.status === 'extracting') throw new AppError('It is being read now.', 409);
  const next = await prisma.sales_inputs.update({ where: { id: inputId }, data: { status: 'received', error: null } });
  await queue(next, enqueueExtract, userId);
  return getInput(inputId);
}

/** Removes the input and the items still waiting for review; approved items stay with the AI buyers. */
export async function deleteInput(inputId) {
  const input = await prisma.sales_inputs.findUniqueOrThrow({ where: { id: inputId } });
  await prisma.$transaction([
    prisma.objections.deleteMany({ where: { group_key: groupKey(inputId), status: { not: 'approved' } } }),
    prisma.sales_inputs.delete({ where: { id: inputId } }),
  ]);
  if (input.file_path) await fs.unlink(input.file_path).catch(() => {});
  return { deleted: true };
}

/** Keeps the items that are usable: real text, no discounts, no duplicates. */
export function cleanItems(items) {
  const kept = [];
  const seen = new Set();
  for (const item of items || []) {
    const objection = scrubPersonal(item.objection).trim();
    const response = scrubPersonal(item.response).trim();
    if (objection.length < 3 || response.length < 3) continue;
    if (mentionsDiscount(`${objection} ${response} ${item.proof_point || ''}`)) continue;
    const clean = {
      category: OBJECTION_CATEGORIES.includes(item.category) ? item.category : 'other',
      objection: objection.slice(0, 1000),
      response: response.slice(0, 3000),
      proof_point: scrubPersonal(item.proof_point).trim() || null,
      competitor: String(item.competitor || '').trim().slice(0, 100) || null,
    };
    const hash = objectionHash(clean);
    if (seen.has(hash)) continue;
    seen.add(hash);
    kept.push({ ...clean, content_hash: hash });
  }
  return kept;
}

/** Worker job: the AI reads the material and stores its objections as drafts. */
export async function extractInput({ inputId, userId = null }) {
  const input = await prisma.sales_inputs.findUnique({ where: { id: inputId } });
  if (!input || !input.text) return { skipped: true };
  await prisma.sales_inputs.update({ where: { id: inputId }, data: { status: 'extracting', error: null } });
  try {
    const product = await prisma.products.findUniqueOrThrow({ where: { id: input.product_id } });
    const facts = loadProductData(product, 'product', {}) || {};
    const prompt = loadPrompt(PROMPT.name, PROMPT.version);
    const system = renderPrompt(prompt.text, {
      product_name: product.name,
      material_kind: KIND_LABEL[input.kind] || KIND_LABEL.notes,
      product_facts: facts.buyer_summary || `${product.name}: see the material.`,
      pricing_rule: facts.pricing_rule || 'the prices on the website.',
      allowed_categories: OBJECTION_CATEGORIES.join(', '),
    });
    const { data, model, costUsd } = await callAI({
      route: 'sales_input_extract',
      system,
      messages: [{ role: 'user', content: `<material title="${input.title.replace(/"/g, "'")}">\n${input.text}\n</material>` }],
      schema: salesInputSchema,
      schemaName: 'sales_input_extract',
      promptVersion: prompt.version,
      userId,
      productId: product.id,
    });
    const kept = cleanItems(data.items);
    let added = 0;
    await prisma.$transaction(async (tx) => {
      // Read again: replace this input's drafts, keep what was already approved or rejected
      await tx.objections.deleteMany({ where: { group_key: groupKey(inputId), status: 'draft' } });
      for (const item of kept) {
        const existing = await tx.objections.findUnique({ where: { product_id_content_hash: { product_id: product.id, content_hash: item.content_hash } } });
        if (existing) continue;
        await tx.objections.create({
          data: {
            organization_id: product.organization_id,
            product_id: product.id,
            ...item,
            segment_tags: [],
            source_urls: [],
            group_key: groupKey(inputId),
            source_type: 'sales_input',
            prompt_version: prompt.version,
            model,
          },
        });
        added += 1;
      }
    }, { timeout: 60_000, maxWait: 10_000 });
    await prisma.sales_inputs.update({
      where: { id: inputId },
      data: { status: 'ready', items_found: added, cost_usd: costUsd ?? null, processed_at: new Date() },
    });
    return { inputId, found: data.items.length, added };
  } catch (err) {
    logger.error('Sales input could not be read', { inputId, error: err.message });
    await prisma.sales_inputs.update({ where: { id: inputId }, data: { status: 'failed', error: err.message.slice(0, 500), processed_at: new Date() } });
    throw err;
  }
}

// ── API keys ───────────────────────────────────────────────────────

export const hashKey = (key) => sha256(key);

export async function listKeys(productId) {
  return prisma.api_keys.findMany({
    where: { product_id: productId, revoked_at: null },
    orderBy: { created_at: 'desc' },
    select: { id: true, name: true, prefix: true, created_at: true, last_used_at: true },
  });
}

/** A new key: returned in full only now. */
export async function createKey({ product, name, userId }) {
  const key = `sc_live_${crypto.randomBytes(24).toString('base64url')}`;
  const row = await prisma.api_keys.create({
    data: { organization_id: product.organization_id, product_id: product.id, name: name.trim().slice(0, 100), prefix: key.slice(0, 12), key_hash: hashKey(key), created_by: userId },
    select: { id: true, name: true, prefix: true, created_at: true, last_used_at: true },
  });
  return { ...row, key };
}

export async function revokeKey(keyId) {
  await prisma.api_keys.update({ where: { id: keyId }, data: { revoked_at: new Date() } });
  return { revoked: true };
}

/** The key's product, for the integration route; null when the key is unknown or revoked. */
export async function productForKey(key) {
  if (!key || !key.startsWith('sc_')) return null;
  const row = await prisma.api_keys.findUnique({ where: { key_hash: hashKey(key) } });
  if (!row || row.revoked_at) return null;
  await prisma.api_keys.update({ where: { id: row.id }, data: { last_used_at: new Date() } }).catch(() => {});
  const product = await prisma.products.findUnique({ where: { id: row.product_id } });
  return product ? { product, keyId: row.id } : null;
}
