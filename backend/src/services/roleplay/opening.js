/**
 * How a roleplay starts: the buyer speaks first, with a question that fits their role.
 *
 * The questions come from the role's approved segment profile (its FAQs: what people
 * in that role ask), and fall back to a built-in question per common role. The first
 * one opens the chat; all of them go into the buyer's instructions so the buyer keeps
 * asking what their role cares about. No AI call: the opener costs nothing and is
 * the same every time for a given buyer.
 */

const ROLE_QUESTIONS = [
  { match: /\bcfo\b|financ/i, questions: ['What would this cost us, and how soon does it pay for itself?', 'Are there costs beyond the licence, such as setup, training or support?'] },
  { match: /\bchro\b|\bhr\b|people|human/i, questions: ['How would this help our people: attendance, engagement and keeping good staff?', 'How will employees feel about using it every day?'] },
  { match: /\bcoo\b|operat/i, questions: ['How would this help our day-to-day operations and team productivity?', 'How long would it take to roll out without disrupting work?'] },
  { match: /\bcio\b|\bcto\b|technolog|\bit\b/i, questions: ['How does it fit with the systems we already use?', 'How is our data kept secure, and where is it stored?'] },
  { match: /\bceo\b|founder|executive|managing director|\bmd\b/i, questions: ['What difference would this make to how the business grows and runs?', 'Why should this be a priority for us this year?'] },
];
const GENERIC = ['What problem do you think you can solve for us?'];
const MAX_QUESTIONS = 4;

/**
 * The questions this buyer brings to the chat.
 * @param {{ role: string, title?: string, faqs?: { question: string }[] }} p
 * @returns {string[]}
 */
export function roleQuestions({ role, title = '', faqs = [] }) {
  const fromProfile = (faqs || []).map((f) => String(f?.question || '').trim()).filter(Boolean);
  if (fromProfile.length) return fromProfile.slice(0, MAX_QUESTIONS);
  const who = `${role || ''} ${title || ''}`;
  return (ROLE_QUESTIONS.find((r) => r.match.test(who))?.questions || GENERIC).slice(0, MAX_QUESTIONS);
}

/**
 * The buyer's first message.
 * @param {{ card: object, questions: string[] }} p
 */
export function openingMessage({ card = {}, questions }) {
  const first = String(card.name || '').split(' ')[0];
  const job = [card.title, card.company?.name && `at ${card.company.name}`].filter(Boolean).join(' ');
  const intro = [first && `Hi, I'm ${first}`, job].filter(Boolean).join(', ');
  return `${intro ? `${intro}. ` : ''}Thanks for making the time. Before you start, tell me: ${questions[0]}`;
}

/** Instructions added to the buyer's system prompt: keep asking what this role cares about. */
export function roleQuestionsNote(questions = []) {
  if (!questions.length) return '';
  return `

# Questions your role cares about

You opened the meeting with the first of these. Over the meeting, make sure the salesperson answers each of them; ask the ones still open when it fits the conversation, one at a time:
${questions.map((q) => `- ${q}`).join('\n')}`;
}
