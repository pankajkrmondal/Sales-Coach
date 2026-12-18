/** Small helpers shared by the course view and its editors (F-19). */

export const apiMessage = (err, fallback) => err?.response?.data?.message || err?.message || fallback;

/** One item per non-empty line. */
export const toLines = (text) =>
  String(text || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

/** Lines only in the live text (removed) and only in the draft (added). */
export function lineChanges(live, next) {
  const a = toLines(live);
  const b = toLines(next);
  const inA = new Set(a);
  const inB = new Set(b);
  return { removed: a.filter((l) => !inB.has(l)), added: b.filter((l) => !inA.has(l)) };
}

export const MODULE_STATUS = {
  draft: ['new', 'Plan not approved'],
  outline_approved: ['info', 'Plan approved'],
  published: ['good', 'Live'],
};

export const LESSON_STATUS = {
  planned: ['new', 'Not written yet'],
  draft: ['warn', 'Needs approval'],
  approved: ['good', 'Approved'],
};

/** Quiz question statuses, in the order the quiz lists them. Retired ones are listed only on request. */
export const QUESTION_STATUS = {
  flagged: ['bad', 'Needs a look'],
  checked: ['info', 'Ready to approve'],
  unverified: ['new', 'Waiting for a check'],
  verified: ['good', 'In the quiz'],
  retired: ['mist', 'Retired'],
};
export const QUESTION_ORDER = ['flagged', 'checked', 'unverified', 'verified'];

/** Same rule as the server (questionPool.service.js): no "all/none of the above". */
export const BANNED_OPTION = /^(all|none|both|neither) of (the )?(above|these)\.?$/i;

/** Questions are approved once the module is live, or earlier on products that write the quiz first (F-13). */
export const canApproveQuestions = (module, course) => module.status === 'published' || course?.settings?.questions_before_live === true;

/** Objection library (step 3c). Same categories as the server (ai/schemas/objectionLibrary.js). */
export const OBJECTION_STATUS = {
  draft: ['warn', 'Needs approval'],
  approved: ['good', 'Approved'],
  rejected: ['mist', 'Rejected'],
};
export const OBJECTION_CATEGORIES = [
  ['price', 'Price'],
  ['privacy_trust', 'Privacy and trust'],
  ['competitor', 'Competitor'],
  ['adoption', 'Getting people to use it'],
  ['value_roi', 'Value and return'],
  ['fit_scope', 'Fit and scope'],
  ['setup_support', 'Setup and support'],
  ['other', 'Other'],
];
export const categoryName = (key) => OBJECTION_CATEGORIES.find(([k]) => k === key)?.[1] || key;

/** AI buyers (step 3c). "auto" buyers were made by learners for practice and are not listed here. */
export const BUYER_STATUS = {
  draft: ['warn', 'Needs approval'],
  approved: ['good', 'Approved'],
  retired: ['mist', 'Retired'],
};
/** Same as the server (persona.service.js MIN_OBJECTIONS, MAX_OBJECTIONS). */
export const BUYER_OBJECTIONS = { min: 3, max: 5 };

/** Product knowledge first, then Sales, as on the tracks strip. */
export const TRACKS = [
  { id: 'product', name: 'Product knowledge', kind: 'product' },
  { id: 'sales', name: 'Sales', kind: 'skills' },
];
export const trackOf = (kind) => (kind === 'skills' ? 'sales' : 'product');

/** Same value, compared as JSON: tells an editor whether anything was changed. */
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
