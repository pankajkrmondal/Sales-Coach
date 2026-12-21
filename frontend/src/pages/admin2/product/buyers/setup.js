/**
 * G-03: helpers shared by "What the AI builds buyers from" (BuyerSetup.jsx), Build the AI buyers
 * (BuildBuyers.jsx) and Build a fresh version (FreshVersion.jsx).
 */
import api from '../../../../services/api.js';

/** Where a list comes from (GET /admin/products/:id/setup `origin`, productData.js effectiveSettings). */
export const ORIGIN = {
  default: ['info', 'Default'],
  saved: ['warn', 'Changed'],
  file: ['mist', 'From the data file'],
  none: ['mist', 'Empty'],
};

/** The kinds of customer, in the order of the server (persona.service.js PERSONA_DIMENSIONS). */
export const KINDS = [
  ['role', 'Role'],
  ['industry', 'Industry'],
  ['size', 'Company size'],
  ['team', 'Team setup'],
  ['need', 'Main need'],
];
export const kindName = (key) => KINDS.find(([k]) => k === key)?.[1] || key;

/** Same as the server (onboarding.service.js STEP_COST_PER_ITEM), in USD. */
export const COST = { segments: 0.1, objections: 0.3, personas: 0.09 };
export const money = (n) => `$${(Math.round(n * 100) / 100).toFixed(2)}`;
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "CIO/CTO" → "cio-cto": keys as the server takes them (routes/index.js settingsBody). */
export const keyPart = (text) =>
  String(text || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** A key not yet in `taken`: base, base-2, base-3… */
export function freeKey(base, taken) {
  const b = base || 'item';
  if (!taken.has(b)) return b;
  for (let i = 2; ; i += 1) if (!taken.has(`${b}-${i}`)) return `${b}-${i}`;
}

/** A page or document reference, as the server takes it (routes/index.js sourceRef). Empty is fine. */
export const isSourceRef = (v) => !v || /^(https?|doc):\/\/\S+$/i.test(v);

/** One item per non-empty line. */
export const lines = (text) =>
  String(text || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

/** Saves one part of the setup; `null` clears it, so the default (or the data file) applies again. */
export const saveSetting = (productId, key, value) => api.put(`/admin/products/${productId}/settings`, { [key]: value });

/** Starts one onboarding step (segments | objections | personas). */
export const startStep = (productId, step) => api.post(`/admin/products/${productId}/onboarding/${step}`, {});

/** Running, done or failed, and what it did: the last run of a step as GET .../setup `onboarding` gives it. */
export function lastRun(run) {
  if (!run?.state) return null;
  if (run.state === 'queued' || run.state === 'running') return { tone: 'info', text: 'Running now. This page updates when it has finished.' };
  if (run.state === 'failed') return { tone: 'bad', text: `The last run stopped: ${run.error || 'unknown error'}` };
  const r = run.result || {};
  const failed = r.failed?.length ? ` ${plural(r.failed.length, 'item')} failed: ${r.failed.map((f) => f.name).join(', ')}.` : '';
  const parts = [];
  if (r.built !== undefined) parts.push(`${r.built} written`);
  if (r.skipped) parts.push(`${r.skipped} already had one`);
  if (r.items !== undefined) parts.push(plural(r.items, 'objection'));
  return { tone: failed ? 'warn' : 'good', text: `Last run: ${parts.join(', ') || 'done'}.${failed}` };
}
