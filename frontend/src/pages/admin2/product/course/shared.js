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

/** Approved questions a module needs before learners can take its quiz. Same as the server (services/quiz/rules.js). */
export const QUIZ_SIZE = 5;

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Seconds a message stays on screen: 3, or longer when there is more to read. */
export const readTime = (text) => Math.max(3, Math.ceil(String(text).length / 15));

/**
 * G-06: learners cannot take the quiz of this live module, because fewer than 5 of its questions are approved (after a
 * lesson changed, for example). counts: questions by status. Never a Sales module: learners do not see those (G-02).
 */
export function quizClosed(module, counts = module.question_counts) {
  const { checked = 0, unverified = 0, flagged = 0, verified = 0 } = counts || {};
  return module.status === 'published' && module.kind !== 'skills' && verified < QUIZ_SIZE && checked + unverified + flagged + verified > 0;
}

/** What waits for the admin in a module's quiz: "5 questions to approve, 1 to check. Learners cannot…"; '' when nothing does. */
export function quizTodo(module) {
  const { checked = 0, unverified = 0, flagged = 0 } = module.question_counts || {};
  const closed = quizClosed(module);
  const todo = [
    [checked, 'to approve'],
    [unverified, 'to check'],
    [closed ? flagged : 0, 'to fix'], // the others may wait: the quiz goes on without them
  ]
    .filter(([n]) => n > 0)
    .map(([n, what], i) => `${i ? n : plural(n, 'question')} ${what}`)
    .join(', ');
  return [todo && `${todo}.`, closed && `Learners cannot take this quiz until ${QUIZ_SIZE} are approved.`].filter(Boolean).join(' ');
}

/**
 * The sentence to add to a message after a lesson's text changed: what became of its quiz questions ('' when it has
 * none). recheck: the server's answer (questionPool.service.js recheckAfterChange).
 */
export function recheckNote(recheck, { live = true } = {}) {
  const { checked = 0, flagged = 0, waiting = 0, failed = false } = recheck || {};
  if (failed) return ` ${waiting ? plural(waiting, 'quiz question') : 'The quiz questions'} could not be checked just now. Start the check again in the module's quiz.`;
  const parts = live
    ? [checked && `${checked} to approve`, flagged && `${flagged} to fix`]
    : [checked && `${checked} passed`, flagged && `${flagged} to fix`];
  const done = parts.filter(Boolean).join(' and ');
  return done ? ` The quiz questions were checked again: ${done}.` : '';
}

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

/**
 * G-04 (19 Dec 2026): how a buyer plays in practice calls, set by the Super Admin (card.mood). Same three
 * as the server (buyer.js DIFFICULTIES) and the learner's chat label. Certification calls are always Realistic.
 */
export const BUYER_MOODS = [
  ['easy', 'Easy', 'Open and friendly; raises only the main concerns.'],
  ['realistic', 'Realistic', 'Like a real busy buyer.'],
  ['tough', 'Tough', 'Rushed and sceptical; pushes back and asks for proof.'],
];
export const DEFAULT_BUYER_MOOD = 'realistic';
export const CERT_MOOD_NOTE = 'Certification calls are always Realistic, so every learner meets the same test.';
/** G-04: same limit as the server (buyer.js ADMIN_PROMPT_MAX). */
export const BUYER_PROMPT_MAX = 500;
export const BUYER_PROMPT_HELP =
  'The AI uses it to write the buyer, and the buyer follows it in every call. For example: sceptical about employee privacy; asks twice where the data is stored.';
export const moodHelp = (key) => BUYER_MOODS.find(([k]) => k === key)?.[2] || '';

/**
 * BUYER-MOODS (23 Dec 2026): the buyer moods the admin picks, as in real sales calls, instead of Easy,
 * Realistic and Tough. [key, label, what the buyer feels and does, level]. The level (easy | realistic |
 * tough) is still sent as `mood`, so calls work as before; the key is sent as `sentiment`. The text
 * fills "How the buyer feels and acts" (the short prompt). Same keys as the server (buyer.js BUYER_SENTIMENTS).
 */
export const BUYER_SENTIMENTS = [
  ['interested', 'Interested', 'Curious and open. Asks how it works, what it costs and how to start a trial, and is happy to agree a next step if the answers are clear.', 'easy'],
  ['busy', 'Busy', 'Short on time and in the middle of something. Wants the point in a minute and may ask for a call back later unless the salesperson is quick and relevant.', 'realistic'],
  ['needs_approval', 'Needs approval', 'Likes the idea but must check with the boss or finance before deciding, and avoids giving a date for that.', 'realistic'],
  ['has_a_tool', 'Already has a tool', 'Already uses another tool or timesheets and says the need is covered. Needs a clear reason to compare or switch.', 'realistic'],
  ['price_focused', 'Price-focused', 'Keeps coming back to the cost, asks for a discount and wants to know what they get for the money.', 'realistic'],
  ['sceptical', 'Sceptical', 'Doubts the claims. Pushes back on vague answers and asks for proof, examples and numbers before accepting anything.', 'tough'],
  ['not_interested', 'Not interested', 'Says no early and wants to end the call. Keeps talking only if the salesperson gives a reason that fits their business.', 'tough'],
  ['annoyed', 'Annoyed', 'Irritated by too many calls from salespeople. Ready to hang up unless the salesperson is respectful, quick and relevant.', 'tough'],
];
export const DEFAULT_BUYER_SENTIMENT = 'busy';
export const sentimentOf = (key) => BUYER_SENTIMENTS.find(([k]) => k === key) || null;
/** The text that fills "How the buyer feels and acts" for a mood. */
export const sentimentText = (key) => sentimentOf(key)?.[2] || '';
/** The level a mood plays at (sent as `mood`). */
export const sentimentLevel = (key) => sentimentOf(key)?.[3] || DEFAULT_BUYER_MOOD;
/** A buyer built before BUYER-MOODS has only a level: the mood shown for it. */
export const sentimentFromLevel = (level) => ({ easy: 'interested', realistic: 'busy', tough: 'sceptical' })[level] || '';
/**
 * The text after a mood change: the new mood's text when the box still holds the old mood's text (or
 * nothing); what the admin wrote otherwise, so their own words are never lost.
 */
export const syncedPrompt = (prompt, fromKey, toKey) => {
  const now = String(prompt || '').trim();
  return !now || now === sentimentText(fromKey) ? sentimentText(toKey) : prompt;
};
export const BUYER_FEEL_HELP =
  'Filled in from the mood; change it or add what you heard in real calls, for example: uses Excel timesheets today; asks twice where the data is stored. The AI writes the buyer from it, and the buyer follows it in every call.';

/** RETIRED (BUYER-MOODS): "Tough mood" for a practice buyer with a mood. Now "Busy buyer" from its mood (card.sentiment), else the level. */
export function moodText(persona) {
  if (persona?.is_certification) return null;
  const s = sentimentOf(persona?.card?.sentiment);
  if (s) return `${s[1]} buyer`;
  const mood = BUYER_MOODS.find(([k]) => k === persona?.card?.mood);
  return mood ? `${mood[1]} mood` : null;
}

/** Product knowledge first, then Sales, as on the tracks strip. */
export const TRACKS = [
  { id: 'product', name: 'Product knowledge', kind: 'product' },
  { id: 'sales', name: 'Sales', kind: 'skills' },
];
export const trackOf = (kind) => (kind === 'skills' ? 'sales' : 'product');

/** Same value, compared as JSON: tells an editor whether anything was changed. */
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
