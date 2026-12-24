/**
 * Roleplay engine core (doc 09 step 5.2, doc 08 section 4): the AI buyer.
 *
 *  - The system prompt is the stable prefix: rules, persona card, objections and
 *    product facts. It is identical on every turn of a session, so provider prompt
 *    caching can apply (route flag promptCache).
 *  - The buyer ends each reply with a state line "[[stage=…; outcome=…]]". It is
 *    held back from the stream, so the learner never sees it, and parsed for stage
 *    tracking and for ending the call.
 *  - Practice runs on Tier 1 (roleplay_practice), certification on Tier 2
 *    (roleplay_certification).
 *
 * Used by roleplay.service.js (learners) and scripts/roleplay-sim.mjs (evals).
 */
import { streamAI } from '../../ai/gateway.js';
import { InvalidOutputError } from '../../ai/errors.js';
import { loadPrompt, renderPrompt } from '../../ai/prompts/index.js';

// v2 (2 Dec): state line first (v1 put it last and it was missing on ~1 in 3
// turns), clearer next_step rule, shorter replies
// v3 (15 Dec): website notes per turn to challenge wrong claims; probes the product
// for the buyer's own setup; a next step needs two concrete product answers
// v4 (15 Dec): the state line also carries interest (1-4) and raised/resolved objections
const PROMPT = { name: 'roleplay_buyer', version: 4 };
export const DIFFICULTIES = Object.freeze(['easy', 'realistic', 'tough']);
const DIFFICULTY_NOTE = {
  easy: 'Today you are in a good mood and open to new ideas. Answer questions fully, raise only your two most important concerns, and accept a reasonable answer the first time.',
  realistic: '',
  tough: 'Today you are rushed and sceptical. Keep answers short, push back twice on any vague answer, raise all your concerns, and ask for proof before you accept a claim.',
};

/**
 * Instructions for the buyer's mood in a practice chat. Since G-04 (19 Dec 2026) the admin's mood
 * on the buyer (card.mood) wins; the learner's pick is used only for a buyer without one
 * (roleplay.service.js sessionDifficulty).
 */
export function difficultyNote(level) {
  const text = DIFFICULTY_NOTE[level];
  return text ? `\n\n# Your mood today\n\n${text}` : '';
}

/**
 * BUYER-MOODS (23 Dec 2026): the moods the admin picks for a practice buyer, taken from real sales calls.
 * Each plays at one of the levels above (card.mood stays easy | realistic | tough, so calls and scoring
 * work as before); the key is kept in card.sentiment and its label is what admins and learners see.
 * Same list as the admin's (frontend course/shared.js BUYER_SENTIMENTS).
 */
export const BUYER_SENTIMENTS = Object.freeze({
  interested: { label: 'Interested', level: 'easy' },
  busy: { label: 'Busy', level: 'realistic' },
  needs_approval: { label: 'Needs approval', level: 'realistic' },
  has_a_tool: { label: 'Already has a tool', level: 'realistic' },
  price_focused: { label: 'Price-focused', level: 'realistic' },
  sceptical: { label: 'Sceptical', level: 'tough' },
  not_interested: { label: 'Not interested', level: 'tough' },
  annoyed: { label: 'Annoyed', level: 'tough' },
});
export const SENTIMENT_KEYS = Object.freeze(Object.keys(BUYER_SENTIMENTS));

/** G-04: the most a short prompt may hold (route personaBuild, storedCardSchema). */
export const ADMIN_PROMPT_MAX = 500;

/**
 * G-04 (19 Dec 2026): the admin's short prompt for this buyer (card.prompt), followed in every call,
 * practice and certification. Written by the Super Admin; the rules above still win. '' without one.
 */
export function adminPromptNote(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, ADMIN_PROMPT_MAX);
  if (!clean) return '';
  return `\n\n# How your admin wants you to play this buyer\n\n${clean}\n\nFollow this in every reply, as long as it fits the rules above: stay in character, never name a hidden objection before it comes up, and always write the state line.`;
}

/** "O3, O7" | "none" -> ['O3', 'O7'] */
function idList(state, key) {
  const raw = state.match(new RegExp(`${key}\\s*=\\s*([^;\\]]*)`, 'i'))?.[1] || '';
  return [...new Set(raw.split(/[,\s]+/).map((x) => x.trim().toUpperCase()).filter((x) => /^O\d+$/.test(x)))];
}
const NOTE_CHARS = 700; // per excerpt
const TAG = /<\/?\s*(website_notes|salesperson_message)\s*>/gi;

/**
 * The latest salesperson message as the model sees it: website excerpts the buyer
 * "remembers" (only on this turn, so the cached prefix is unchanged), then the
 * message itself. Tags typed by the learner are removed so they cannot fake notes.
 * @param {string} text
 * @param {string[]} [notes]
 */
export function learnerContent(text, notes = []) {
  const said = `<salesperson_message>\n${String(text).replace(TAG, '')}\n</salesperson_message>`;
  const kept = notes.map((n) => String(n || '').replace(TAG, '').replace(/\s+/g, ' ').trim().slice(0, NOTE_CHARS)).filter(Boolean);
  if (!kept.length) return said;
  return `<website_notes>\n${kept.map((n) => `- ${n}`).join('\n')}\n</website_notes>\n\n${said}`;
}
export const STAGES = Object.freeze(['discovery', 'pitch', 'objections', 'close']);
export const OUTCOMES = Object.freeze(['open', 'next_step', 'ended']);
const MARKER = '[[';

const CONDITIONAL_NEXT_STEP = 'If one of your concerns is still open, a next step that settles it counts: for example, they confirm the point in writing by a set date and you then book a demo or pilot with your team. Agreeing to such a step is OUTCOME next_step.';

const LAST_TURN_NOTE = `

# Time

The meeting time is up. In this reply, wrap up naturally. If the salesperson has proposed a concrete next step (what, who, when) that would settle your open concerns, agree to it and set OUTCOME to next_step. ${CONDITIONAL_NEXT_STEP} End without a next step (OUTCOME ended) only if they never proposed one, or handled the meeting poorly.`;

const STAGE_NUDGE = {
  pitch: 'If the salesperson has not yet explained how the product would help you, ask them directly how it solves the problems you described.',
  objections: 'If you have not yet raised your concerns, raise one of your hidden objections now.',
  close: 'Ask the salesperson what next step they propose. You still agree only if your conditions are met.',
};

/**
 * The meeting clock (all four stages should fit in the message cap). Each stage owns
 * a quarter of the messages; when the furthest stage reached is behind the one the clock
 * expects, the buyer is told to move the meeting on, one stage at a time. In the last
 * three messages before the final one the buyer moves straight to the close, asks for a
 * next step in that reply and may accept a conditional one, so a chat cannot run out
 * while a concern is still being argued. Returns '' when no note is needed (the cached
 * prompt is then unchanged).
 * @param {{ turn: number, cap: number, reached: string|null }} p  turn: this salesperson message, 1-based
 */
export function pacingNote({ turn, cap, reached }) {
  if (turn >= cap) return LAST_TURN_NOTE;
  const left = cap - turn;
  const reachedIdx = Math.max(0, STAGES.indexOf(reached));
  if (left <= 3) {
    if (reachedIdx >= 3) return `\n\n# Time\n\nThe meeting has about ${left} more exchange${left === 1 ? '' : 's'} left. ${CONDITIONAL_NEXT_STEP}`;
    return `

# Time

Only about ${left} more exchange${left === 1 ? '' : 's'} left before you must leave. In this reply, answer briefly, then ask the salesperson directly what next step they propose, and set STAGE to close. ${CONDITIONAL_NEXT_STEP} Stay in character, as a busy buyer watching the clock would.`;
  }
  const expectedIdx = left <= 4 ? 3 : Math.min(3, Math.floor(((turn - 1) * STAGES.length) / cap));
  if (reachedIdx >= expectedIdx) return '';
  // Near the end the close comes next whatever was skipped; earlier, one stage at a time
  const target = left <= 4 ? 'close' : STAGES[reachedIdx + 1];
  return `

# Time

The meeting has about ${left} more exchange${left === 1 ? '' : 's'} left, and it is running behind. ${STAGE_NUDGE[target]} Stay in character and keep it natural, as a busy buyer watching the clock would.`;
}

/**
 * Passes streamed text through to onText without the state line:
 *  - a state line at the very start ("[[…]]", prompt v2) is held back and dropped
 *  - from a later "[[" onward everything is held back (prompt v1 put it last)
 * A possible partial marker at the end of a chunk is kept until the next chunk decides it.
 */
export function createMarkerFilter(onText, marker = MARKER) {
  let pending = '';
  let stopped = false;
  let atStart = true;
  let trimLead = false; // after a leading state line, drop whitespace up to the first visible character
  return {
    push(chunk) {
      if (stopped || !chunk) return;
      pending += chunk;
      if (atStart) {
        const lead = pending.trimStart();
        if (lead.length < marker.length && marker.startsWith(lead)) return; // too early to tell
        if (lead.startsWith(marker)) {
          const close = lead.indexOf(']]');
          if (close < 0) return; // wait for the end of the state line
          pending = lead.slice(close + 2);
          trimLead = true;
        }
        atStart = false;
      }
      if (trimLead) {
        pending = pending.replace(/^\s+/, '');
        if (!pending) return;
        trimLead = false;
      }
      const at = pending.indexOf(marker);
      if (at >= 0) {
        const out = pending.slice(0, at);
        if (out) onText(out);
        pending = '';
        stopped = true;
        return;
      }
      let keep = 0;
      for (let k = Math.min(marker.length - 1, pending.length); k > 0; k -= 1) {
        if (marker.startsWith(pending.slice(-k))) {
          keep = k;
          break;
        }
      }
      const out = pending.slice(0, pending.length - keep);
      if (out) onText(out);
      pending = pending.slice(pending.length - keep);
    },
    /** End of stream without a marker: release what was held back (never an unfinished state line). */
    flush() {
      if (!stopped && pending && !(atStart && pending.trimStart().startsWith(marker))) onText(pending);
      pending = '';
    },
  };
}

/** Splits a full buyer reply into the visible text and its state line (at the start or the end). */
export function parseBuyerReply(text) {
  let body = text;
  let state = '';
  const lead = body.match(/^\s*\[\[([^\]]*)\]\]\s*/);
  if (lead) {
    state = lead[1];
    body = body.slice(lead[0].length);
  }
  const at = body.indexOf(MARKER);
  if (at >= 0) {
    if (!state) state = body.slice(at);
    body = body.slice(0, at);
  }
  const reply = body.trim();
  const stage = state.match(/stage\s*=\s*([a-z_]+)/i)?.[1]?.toLowerCase();
  const outcome = state.match(/outcome\s*=\s*([a-z_]+)/i)?.[1]?.toLowerCase();
  const interest = Number(state.match(/interest\s*=\s*(\d)/i)?.[1]);
  return {
    reply,
    stage: STAGES.includes(stage) ? stage : null,
    outcome: OUTCOMES.includes(outcome) ? outcome : 'open',
    interest: interest >= 1 && interest <= 4 ? interest : null,
    raised: idList(state, 'raised'),
    resolved: idList(state, 'resolved'),
    hasState: Boolean(state),
  };
}

const bullets = (items) => (items || []).map((x) => `- ${x}`).join('\n');

/** The persona card as prompt text. Hidden objections go in their own section. */
export function personaBlock(card) {
  const c = card.company || {};
  return [
    `You are ${card.name}, ${card.title} at ${c.name}, a ${c.industry} company with ${c.employees} employees. Team setup: ${c.team_setup}.`,
    c.about && `About the company: ${c.about}`,
    `Situation: ${card.situation}`,
    `How you work today: ${card.current_tools}`,
    `Your pains:\n${bullets(card.pains)}`,
    `Your goals:\n${bullets(card.goals)}`,
    `How you measure success:\n${bullets(card.success_measures)}`,
    `Budget and buying process: ${card.budget_and_process}`,
    `Personality: ${card.personality}`,
    `Facts you share only when a good question earns them:\n${bullets(card.company_facts)}`,
    `How the call came about (the salesperson knows this): ${card.scenario_brief}`,
  ].filter(Boolean).join('\n\n');
}

/** Each objection keeps its reference (e.g. [O11]), since the next-step conditions may cite it. */
export function objectionsBlock(card) {
  return (card.hidden_objections || [])
    .map((o, i) => [
      `${i + 1}. [${o.objection_id}] You say something like: "${o.raise_as}"`,
      `   When: ${o.when}`,
      `   Satisfied when: ${o.satisfied_when}`,
      o.library?.response && `   A complete answer would cover: ${o.library.response}`,
    ].filter(Boolean).join('\n'))
    .join('\n');
}

/**
 * Builds the stable system prompt of a session.
 * @param {object} p
 * @param {{ counterpart?: string }} p.program
 * @param {{ name: string }} p.product
 * @param {{ card: object }} p.persona
 * @param {{ pricing_rule?: string, top_competitors?: string[], buyer_summary?: string }} p.facts
 */
export function buyerSystemPrompt({ program, product, persona, facts = {} }) {
  const prompt = loadPrompt(PROMPT.name, PROMPT.version);
  const system = renderPrompt(prompt.text, {
    counterpart: program.counterpart || 'buyer',
    product_name: product.name,
    persona_block: personaBlock(persona.card),
    objections_block: objectionsBlock(persona.card),
    product_summary: facts.buyer_summary || `${product.name} is the product the salesperson sells.`,
    pricing_rule: facts.pricing_rule || 'as listed on the website.',
    competitors: (facts.top_competitors || []).join(', ') || 'other tools',
    next_step_conditions: persona.card.next_step_conditions,
  });
  // G-04 (19 Dec 2026): RETIRED, return { system, promptVersion: prompt.version };
  // The admin's short prompt goes at the end of the stable prefix: the same on every turn, so the cache holds
  return { system: system + adminPromptNote(persona.card.prompt), promptVersion: prompt.version };
}

/** Stored turns → chat messages (the learner is the "user", the buyer the "assistant"). */
export function toMessages(turns) {
  // Every salesperson message is wrapped the same way (stable text, so the prompt cache holds)
  const messages = turns.map((t) => (t.speaker === 'learner'
    ? { role: 'user', content: learnerContent(t.content) }
    : { role: 'assistant', content: t.content }));
  // The buyer may speak first (opening question); the conversation must still start with a user message
  if (messages[0]?.role === 'assistant') messages.unshift({ role: 'user', content: '(The salesperson joins the meeting.)' });
  return messages;
}

/**
 * One buyer reply, streamed through onDelta without the state line.
 * @returns {Promise<{ reply, stage, outcome, hasState, model, costUsd }>}
 */
export async function buyerTurn({
  mode, system, promptVersion, history, learnerText, notes = [], isLast = false, note = null,
  userId = null, organizationId = null, productId = null, onDelta, signal,
}) {
  // An explicit pacing note (roleplay.service) wins; isLast alone keeps the old behaviour (evals)
  const timeNote = note ?? (isLast ? LAST_TURN_NOTE : '');
  const route = mode === 'certification' ? 'roleplay_certification' : 'roleplay_practice';
  const filter = createMarkerFilter((t) => onDelta?.(t));
  const result = await streamAI({
    route,
    // A time note goes after the cached prefix's text, so only calls that carry one miss the cache
    system: timeNote ? system + timeNote : system,
    messages: [...history, { role: 'user', content: learnerContent(learnerText, notes) }],
    promptVersion,
    userId,
    organizationId,
    productId,
    onDelta: (t) => filter.push(t),
    signal,
  });
  filter.flush();
  const parsed = parseBuyerReply(result.text);
  if (!parsed.reply) throw new InvalidOutputError('empty buyer reply');
  return { ...parsed, raw: result.text, model: result.model, costUsd: result.costUsd };
}
