/**
 * G-02 (19 Dec 2026): the default Sales training (stage 2 of 4) for every product without a
 * file of its own. It is MeraWork's Sales basics (merawork.js), which teaches general sales
 * skills, with the examples made product-neutral and the product's name put in. Same shape,
 * topic ids, steps, pass mark and order rules as merawork.js, so the learner pages and the
 * saved progress (sales_topic_progress, by topic id) work unchanged.
 *
 * We do not know what each product does, so the examples speak of a general benefit: time
 * back from routine work, fewer mistakes. AI-written Sales training per product comes later
 * (Harish, 19 Dec); editing comes with Tracks.
 *
 * The quiz answers, the reply word lists and the model replies stay on the server.
 */

export const ORIGIN = 'default';

export const TOPIC_STEPS = [
  { key: 'learn', name: 'Learn it', minutes: 4, note: 'A short lesson.' },
  { key: 'see', name: 'See it', minutes: 2, note: 'A customer’s words, with a good and a poor reply.' },
  { key: 'try', name: 'Try it', minutes: 3, note: 'You reply, then see what to improve.' },
  { key: 'quiz', name: 'Quiz', note: '5 questions. Pass at 80% to open the next topic.' },
];

const HEARD = ['understand', 'i see', 'makes sense', 'thank', 'thanks', 'fair', 'i hear', 'samajh', 'good point', 'of course'];

/** A reply, lower case, with only letters, numbers, "?" and apostrophes, padded with spaces. */
const normal = (s) => ` ${String(s).toLowerCase().replace(/[^\p{L}\p{N}?'’]+/gu, ' ')} `;

/** Which steps a reply uses, by its words (the same check as merawork.js). */
export function checkReply(tryIt, reply) {
  const text = normal(reply);
  // A word counts from its start, so "compar" finds "comparing" and "save" does not match "unsaved"
  const has = (w) => (w === '?' ? text.includes('?') : text.includes(` ${w}`));
  return tryIt.steps.map((s) => ({ ...s, used: !(s.avoid ?? []).some(has) && (!s.words || s.words.some(has)) }));
}

const BENEFIT = ['save', 'saves', 'time back', 'hours back', 'faster', 'fewer', 'less time', 'clear picture', 'easier'];

/** The five topics for one product. `P` is its name as shown, `p` the same name as the reply check sees it. */
function topics(P, p) {
  return [
    {
      id: 'words',
      title: 'The words salespeople use',
      note: 'Lead, pitch, objection, close: what each one means.',
      learned: 'The main sales words',
      learn: {
        blocks: [
          { t: 'h2', text: 'Why these words matter' },
          { t: 'p', text: 'Your team uses a few sales words every day. When you know them, you can follow a meeting and ask for the right help.' },
          { t: 'h2', text: 'People and interest' },
          {
            t: 'ul',
            items: [
              ['Lead:', 'a person or company that may want to buy.'],
              ['Prospect:', 'a lead you have checked. They have a need you can help with.'],
              ['Decision maker:', 'the person who can say yes.'],
            ],
          },
          { t: 'h2', text: 'Four words for the talk itself' },
          {
            t: 'steps',
            items: [
              ['Pitch', 'A short reason why your product helps this customer.'],
              ['Objection', 'A reason the customer gives for not going ahead.'],
              ['Close', 'The customer agrees to buy, or to the next step.'],
              ['Follow-up', 'Getting back to the customer when you said you would.'],
            ],
          },
        ],
        remember: 'a pitch is about the customer’s need, not a list of features.',
      },
      see: {
        title: 'See it: a short pitch',
        who: 'HR head',
        text: `What does ${P} do for a team like mine?`,
        good: {
          text: `${P} takes routine work off your team, so they get hours back every week. What takes your team the most time today?`,
          why: 'It gives one benefit that matters to the customer, in one sentence. Then it asks a question.',
        },
        poor: {
          text: 'It is a full platform with dashboards, reports, integrations and many more features. I will send you the brochure.',
          why: 'It is a list, not a pitch. The customer still does not know what it does for their team.',
        },
        note: ['Words used here:', 'the good reply is a pitch. The poor reply only lists features.'],
      },
      tryIt: {
        title: 'Try it: pitch in one or two sentences',
        who: 'Sales head',
        text: `Tell me quickly. Why should I look at ${P}?`,
        choices: [
          `If your team spends hours on work they do by hand, ${P} takes much of it off them, so they save time every week. How do you handle that work today?`,
          `${P} has many features and it is the best tool you can buy.`,
          'I will send you our price list and you can decide.',
        ],
        heading: 'The four parts of a pitch in your reply',
        steps: [
          { name: 'Their team', done: 'You spoke about their team, not only about the product.', add: 'Say who it helps: “your team”.', words: ['your team', 'your people', 'your company', 'your sales', 'your staff'] },
          { name: 'The problem', done: 'You named a problem they may have.', add: 'Name one problem, such as work done by hand.', words: ['by hand', 'manual', 'spreadsheet', 'problem', 'hours on', 'waste', 'mistake', 'slow', 'takes too long'] },
          { name: 'The benefit', done: 'You said what they get.', add: 'Say what they get, such as time back every week.', words: BENEFIT },
          { name: 'A question', done: 'You ended with a question, so they can talk.', add: 'End with a question, so the talk goes on.', words: ['?'] },
        ],
        model: `Many teams spend hours every week on work they do by hand. ${P} takes much of it off them, so your team saves time for the work that matters. How does your team handle this today?`,
      },
      // Practise the basics: the drill's goal and first line (its chat starts from tryIt)
      drill: { goal: 'Pitch in one or two sentences', lead: `Pitch ${P} to the customer in a short chat.` },
      quiz: [
        { q: 'What is a lead?', options: ['A person or company that may want to buy', 'A signed order', 'The head of the sales team'], answer: 0 },
        { q: 'What is a pitch?', options: ['The price list', 'A short reason why the product helps this customer', 'A list of every feature'], answer: 1 },
        { q: 'A customer says “We have no budget this year.” What is this called?', options: ['A close', 'A lead', 'An objection'], answer: 2 },
        { q: 'Who is the decision maker?', options: ['The person who can say yes', 'The person who answers the phone', 'The person who uses the product most'], answer: 0 },
        { q: 'You call back on Tuesday, as you promised. What is this called?', options: ['A pitch', 'A follow-up', 'An objection'], answer: 1 },
      ],
    },
    {
      id: 'steps',
      title: 'The steps of a sale',
      note: 'From the first contact to the agreed next step.',
      learned: 'The steps of a sale',
      learn: {
        blocks: [
          { t: 'h2', text: 'A sale is a path' },
          { t: 'p', text: 'Customers rarely buy in the first talk. They move one step at a time. Your job is to know which step you are on, and to help the customer to the next one.' },
          { t: 'h2', text: 'The four steps' },
          {
            t: 'steps',
            items: [
              ['Contact', 'Say who you are and why you are calling.'],
              ['Discover', 'Ask about their work, and listen.'],
              ['Show', 'Show the one or two things that help them.'],
              ['Agree', 'Agree what happens next, and when.'],
            ],
          },
          { t: 'h2', text: 'Common mistakes' },
          {
            t: 'ul',
            items: [
              ['Showing too early:', 'you do not know yet what they need.'],
              ['Skipping the last step:', 'the talk was good, but nothing was agreed.'],
            ],
          },
        ],
        remember: 'if you are not sure what to show, go back to Discover and ask.',
      },
      see: {
        title: 'See it: the customer wants to skip ahead',
        who: 'Operations head',
        text: 'Just show me the product.',
        good: {
          text: 'Happy to. So that I show you the right part, what takes your team the most time today?',
          why: 'It says yes, then goes back to Discover with one question. The demo will be about their need.',
        },
        poor: {
          text: 'Sure, let me take you through all the screens. It will take about an hour.',
          why: 'It shows everything without knowing what matters. Most of the hour will not be useful to the customer.',
        },
        note: ['Step used in the good reply:', '2 Discover. Show comes after the customer answers.'],
      },
      tryIt: {
        title: 'Try it: the first two minutes',
        who: 'HR head',
        text: 'OK, you have two minutes. Go ahead.',
        choices: [
          `Thank you. This is Asha from ${P}. We help teams like yours save time on routine work. How does your team handle it today?`,
          'Great! Let me tell you about all our features and our prices.',
          'Can you buy this month? We have a good offer.',
        ],
        heading: 'A good first contact in your reply',
        steps: [
          { name: 'Thank them', done: 'You respected their time.', add: 'Start with a short thank you.', words: ['thank', 'thanks', 'appreciate', 'shukriya', 'dhanyavaad'] },
          { name: 'Say who you are', done: 'You said who you are.', add: 'Give your name and company.', words: ['this is', 'i am', 'i’m', "i'm", 'my name', `from ${p}`] },
          { name: 'Say why', done: 'You gave one reason for the call.', add: 'Give one reason, such as saving time on routine work.', words: ['help', 'helps', ...BENEFIT] },
          { name: 'Ask', done: 'You moved to Discover with a question.', add: 'Ask one question about their work.', words: ['?'] },
        ],
        model: `Thank you. This is Asha from ${P}. We help teams like yours save time on routine work, so they can focus on what matters. How does your team handle that work today?`,
      },
      drill: { goal: 'Open the call in four steps', lead: 'Open the call with the customer in a short chat.' },
      quiz: [
        { q: 'Which step comes first?', options: ['Show', 'Contact', 'Agree'], answer: 1 },
        { q: 'What do you do in Discover?', options: ['Ask about their work, and listen', 'Show every screen', 'Send the price'], answer: 0 },
        { q: 'When do you show the product?', options: ['In the first minute', 'Only after the order', 'When you know what the customer needs'], answer: 2 },
        { q: 'The talk went well, but nobody said what happens next. Which step was missed?', options: ['Agree', 'Contact', 'Discover'], answer: 0 },
        { q: 'You do not know what to show. What should you do?', options: ['Show everything', 'Go back to Discover and ask', 'End the call'], answer: 1 },
      ],
    },
    {
      id: 'questions',
      title: 'Asking good questions',
      note: 'Find out what the customer needs before you pitch.',
      learned: 'Ask before you pitch',
      learn: {
        blocks: [
          { t: 'h2', text: 'Why you ask first' },
          { t: 'p', text: 'You cannot help before you know the problem. A good question gets the customer talking about their own work.' },
          { t: 'h2', text: 'Open and closed questions' },
          {
            t: 'ul',
            items: [
              ['Open:', '“How does your team handle this today?” The customer explains.'],
              ['Closed:', '“Do you use a tool for this?” The customer says yes or no.'],
            ],
          },
          { t: 'p', text: 'Use open questions to learn. Use closed questions to check a fact.' },
          { t: 'h2', text: 'Four questions that work' },
          {
            t: 'steps',
            items: [
              ['Today', 'How do you do this today?'],
              ['Problem', 'What is hard about it?'],
              ['Effect', 'What does that cost you, in time or money?'],
              ['Wish', 'What would you like to change first?'],
            ],
          },
        ],
        remember: 'ask one question at a time, then wait for the answer.',
      },
      see: {
        title: 'See it: the customer gives you a hint',
        who: 'Operations head',
        text: 'My team spends too much time on reports.',
        good: {
          text: 'That sounds frustrating. What would you like to change first?',
          why: 'It shows you listened, and asks an open question. The customer now tells you what matters.',
        },
        poor: {
          text: `${P} solves that. Do you want a demo?`,
          why: 'It jumps to the product. You still do not know what they need, and the question gets only a yes or no.',
        },
        note: ['Question used in the good reply:', '4 Wish. It asks what they would like to change.'],
      },
      tryIt: {
        title: 'Try it: ask before you pitch',
        who: 'Finance head',
        text: 'Our teams are in three cities, and billing is always late.',
        choices: [
          'I see, that must be hard to manage. How does the work from each city reach you today?',
          'Our product fixes billing. Shall I send you the price?',
          'Do you have a tool for billing?',
        ],
        heading: 'What makes a good question',
        steps: [
          { name: 'Show you listened', done: 'You showed that you heard them.', add: 'Start with a few words that show you heard them.', words: [...HEARD, 'sounds', 'must be', 'hard'] },
          { name: 'Ask an open question', done: 'Your question lets them explain.', add: 'Start with how, what, which or why.', words: ['how do', 'how does', 'how much', 'how many', 'how long', 'what', 'which', 'why', 'where', 'kaise', 'kya'] },
          { name: 'Stay on their problem', done: 'You stayed with what they told you.', add: 'Ask about the billing, the work or the cities.', words: ['billing', 'bill', 'city', 'cities', 'teams', 'team', 'late', 'invoice', 'work from'] },
          { name: 'Wait with the pitch', done: 'You did not pitch too early.', add: 'Leave the product and the price for later.', avoid: [p, 'our product', 'our software', 'our tool', 'price', 'discount', 'demo', 'feature'] },
        ],
        model: 'I see, late billing is a real problem. How does the work from each city reach you today, and where does it get stuck?',
      },
      drill: { goal: 'Ask before you pitch', lead: 'Find out more about the customer’s problem in a short chat.' },
      quiz: [
        { q: 'Which of these is an open question?', options: ['Do you use a tool for this?', 'How does your team handle this today?', 'Is your team in one office?'], answer: 1 },
        { q: 'When is a closed question useful?', options: ['To check a fact', 'To learn about a problem', 'Never'], answer: 0 },
        { q: 'What should you do after you ask a question?', options: ['Ask two more', 'Answer it yourself', 'Wait for the answer'], answer: 2 },
        { q: 'Why ask before you pitch?', options: ['To learn what the customer needs', 'To make the call longer', 'To show that you know more'], answer: 0 },
        { q: 'A customer says “Reports take us two days.” What is the best next question?', options: ['Do you want to buy?', 'What do those two days cost you?', 'Do you like reports?'], answer: 1 },
      ],
    },
    {
      id: 'objection',
      title: 'Answering an objection',
      note: 'What to say when a customer pushes back.',
      learned: 'Answer an objection in four steps',
      learn: {
        blocks: [
          { t: 'h2', text: 'What an objection is' },
          { t: 'p', text: 'An objection is a reason a customer gives for not going ahead. It is not always a “no”. Often it means the customer needs to know something more.' },
          { t: 'h2', text: 'Four kinds you will hear' },
          {
            t: 'ul',
            items: [
              ['Price:', '“It is too expensive.”'],
              ['Need:', '“We already have something for this.”'],
              ['Time:', '“Call me next quarter.”'],
              ['Trust:', '“I have not heard of you.”'],
            ],
          },
          { t: 'h2', text: 'Answer in four steps' },
          {
            t: 'steps',
            items: [
              ['Listen', 'Let them finish. Show that you heard them.'],
              ['Ask', 'Find out what is behind it.'],
              ['Answer', 'Reply to that one point, with a fact.'],
              ['Check', 'Ask if that helps, and agree what is next.'],
            ],
          },
        ],
        remember: 'ask before you answer. If you don’t know the answer, say you will check and come back with it.',
      },
      see: {
        title: 'See it: the customer already has something',
        who: 'Operations head',
        text: 'We already do this in spreadsheets.',
        good: {
          text: 'That makes sense. How much time does your team spend keeping them up to date and checking them?',
          why: 'It shows you listened, and asks a question. The customer now thinks about the time the spreadsheets take.',
        },
        poor: {
          text: `Spreadsheets are out of date. ${P} is much better, and I can give you a discount.`,
          why: 'It criticises the customer’s choice, asks nothing, and offers a discount nobody asked for.',
        },
        note: ['Steps used in the good reply:', '1 Listen and 2 Ask. Answer and Check come after the customer replies.'],
      },
      tryIt: {
        title: 'Try it: the price is too high',
        who: 'Finance head',
        text: 'It is too expensive for us.',
        choices: [
          'I understand. What are you comparing the price with?',
          'I can give you a discount if you sign today.',
          'It is not expensive. Look at everything it does.',
        ],
        heading: 'The four steps in your reply',
        steps: [
          { name: 'Listen', done: 'You showed that you heard them.', add: 'Start with “I understand”, or your own words for it.', words: HEARD },
          { name: 'Ask', done: 'You asked what is behind the price.', add: 'Ask what they compare the price with.', words: ['compar', 'what is the budget', 'what budget', 'which part', 'what makes', 'what would', 'how much do you', 'how much does', 'how much time'] },
          { name: 'Answer', done: 'You gave a clear benefit, not only a price.', add: 'Give one true benefit, such as the time it saves your team.', words: [...BENEFIT, 'return'] },
          { name: 'Check', done: 'You checked what comes next.', add: 'End with a question, so the talk goes on.', words: ['shall we', 'shall i', 'does that help', 'would that', 'would you like', 'can we', 'is that fair', 'does this help'] },
        ],
        model: `I understand, cost matters. What are you comparing it with? Many teams find that ${P} saves them hours every week. Shall we work out what that would save you?`,
      },
      drill: { goal: 'Answer the objection in four steps', lead: 'Answer the customer’s objection in a short chat.' },
      quiz: [
        { q: 'What does an objection often mean?', options: ['The customer needs to know something more', 'The call is over', 'The customer wants a discount'], answer: 0 },
        { q: '“Call me next quarter.” Which kind of objection is this?', options: ['Price', 'Trust', 'Time'], answer: 2 },
        { q: 'What is the right order?', options: ['Answer, Ask, Listen, Check', 'Listen, Ask, Answer, Check', 'Ask, Check, Listen, Answer'], answer: 1 },
        { q: 'A customer says “It is too expensive.” What do you do first?', options: ['Offer a discount', 'Show that you heard them, then ask what they compare it with', 'Send the feature list'], answer: 1 },
        { q: 'You do not know the answer to a customer’s question. What do you say?', options: ['That you will check and come back with it', 'Your best guess', 'That it is not important'], answer: 0 },
      ],
    },
    {
      id: 'next-step',
      title: 'Agreeing the next step',
      note: 'End every conversation with something decided.',
      learned: 'End with an agreed next step',
      learn: {
        blocks: [
          { t: 'h2', text: 'Why the end matters' },
          { t: 'p', text: 'Many good talks end with “let us stay in touch”. Then nothing happens. A next step keeps the sale moving.' },
          { t: 'h2', text: 'What makes a good next step' },
          {
            t: 'steps',
            items: [
              ['Reason', 'Say why it is useful to them.'],
              ['Action', 'One clear thing, such as a short demo.'],
              ['Date', 'A day and a time.'],
              ['Yes', 'Ask, and wait for their answer.'],
            ],
          },
          { t: 'h2', text: 'Small steps are fine' },
          {
            t: 'ul',
            items: [
              ['If they are ready:', 'agree the order, and who signs.'],
              ['If they are interested:', 'agree a demo with their team.'],
              ['If they are not sure:', 'agree a short call after they have read your email.'],
            ],
          },
        ],
        remember: 'offer two times to choose from. It is easier than “when are you free?”',
      },
      see: {
        title: 'See it: the talk is ending',
        who: 'Operations head',
        text: 'This was useful. Send me something.',
        good: {
          text: `I will send you one page on how ${P} helps teams like yours today. Can we talk for 15 minutes on Thursday, after you have read it?`,
          why: 'It gives the customer what they asked for, and agrees an action with a day.',
        },
        poor: {
          text: 'Sure, I will send everything we have. Call me if you need anything.',
          why: 'It leaves the next step to the customer. There is no date, so the talk probably ends here.',
        },
        note: ['Parts used in the good reply:', '2 Action, 3 Date and 4 Yes, with one page as the reason to talk again.'],
      },
      tryIt: {
        title: 'Try it: the customer wants to think',
        who: 'HR head',
        text: 'This looks useful. Let me think about it.',
        choices: [
          'Of course. To help you decide, shall we show it to your team in a 15-minute demo on Tuesday or Wednesday?',
          'OK, call me when you are ready.',
          'What is there to think about? The offer ends today.',
        ],
        heading: 'The four parts of a next step in your reply',
        steps: [
          { name: 'Reason', done: 'You said why it is useful to them.', add: 'Say why it helps: “to help you decide”.', words: ['help you', 'so that you', 'so you', 'decide', 'useful', 'to see', 'your team'] },
          { name: 'Action', done: 'You named one clear action.', add: 'Name one action, such as a short demo.', words: ['demo', 'meeting', 'meet', 'a call', 'short call', 'minutes', 'minute', 'send you', 'email'] },
          { name: 'Date', done: 'You gave a day.', add: 'Give a day, or two to choose from.', words: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'tomorrow', 'next week', 'kal'] },
          { name: 'Yes', done: 'You asked for their answer.', add: 'End with a question they can say yes to.', words: ['?'] },
        ],
        model: 'Of course, take your time. To help you decide, shall we show it to your team in a 15-minute demo? Would Tuesday or Wednesday suit you?',
      },
      drill: { goal: 'Agree a clear next step', lead: 'Agree a next step with the customer in a short chat.' },
      quiz: [
        { q: 'What does a good next step always have?', options: ['A discount', 'An action and a date', 'A long email'], answer: 1 },
        { q: 'Which is the best next step?', options: ['Let us stay in touch', 'Call me if you need anything', 'A 15-minute demo on Tuesday at 11'], answer: 2 },
        { q: 'Why offer two times?', options: ['It is easy to choose one', 'It sounds busy', 'It makes the price look lower'], answer: 0 },
        { q: 'The customer is interested, but not ready to buy. What do you agree?', options: ['Nothing yet', 'A demo with their team', 'The order'], answer: 1 },
        { q: 'You asked for a date. What do you do next?', options: ['Wait for their answer', 'Add three more features', 'Offer a lower price'], answer: 0 },
      ],
    },
  ];
}

/** Calling and Emails (Beta): optional previews, never needed for Practise. */
function betaCategories(P) {
  return [
    {
      id: 'calling',
      name: 'Calling',
      purpose: 'sales',
      required: false,
      beta: true,
      icon: 'phone',
      text: 'What to say on a sales call, from hello to the next step.',
      short: ['Opening', 'Discovery', 'Objections', 'Closing'],
      topics: [
        { title: 'Opening the call', note: 'Say who you are and why you are calling.' },
        { title: 'Discovery', note: 'Ask about the customer’s team and needs.' },
        { title: 'Handling objections', note: 'Use the four steps out loud.' },
        { title: 'Closing the call', note: 'Agree one next step, with a date.' },
      ],
      example: {
        title: 'Opening the call',
        icon: 'calls',
        sub: 'See it · an example call',
        call: [
          ['you', `Hello, this is Asha from ${P}. Is this a good time for two minutes?`],
          ['buyer', 'Two minutes is fine. What is it about?'],
          ['you', 'We help teams like yours save time on routine work. How does your team handle that work today?'],
          ['buyer', 'Mostly by hand, in spreadsheets.'],
          ['you', 'Thank you. And who checks that work before it goes out?'],
        ],
        why: [
          ['Asks for time first', 'The customer agrees to talk.'],
          ['One line on the benefit', 'No long list of features.'],
          ['Moves to a question quickly', 'The customer gets to talk early.'],
        ],
      },
    },
    {
      id: 'emails',
      name: 'Emails',
      purpose: 'sales',
      required: false,
      beta: true,
      icon: 'mail',
      text: 'Short emails that get an answer.',
      short: ['First email', 'Follow-up', 'Price question'],
      topics: [
        { title: 'The first email', note: 'One reason to reply, in a few lines.' },
        { title: 'The follow-up', note: 'Be useful, not pushy, after no answer.' },
        { title: 'Replying to a price question', note: 'Answer, then suggest a short call.' },
      ],
      example: {
        title: 'The follow-up',
        icon: 'mail',
        sub: 'See it · an example email',
        email: {
          to: '[Customer name]',
          subject: 'Our talk last week: one question',
          lines: [
            'Hello [Customer name],',
            'When we spoke, you said [the problem they named].',
            `${P} helps teams like yours with exactly that, so they get time back every week.`,
            'Would a 15-minute demo on Tuesday or Wednesday suit you?',
            'Regards,\nAsha',
          ],
        },
        why: [
          ['Starts with what the customer said', 'It is clearly not a mass email.'],
          ['Makes one point', 'One benefit, in one sentence.'],
          ['Ends with an easy question', 'Two days to choose from.'],
        ],
      },
    },
  ];
}

const cache = new Map();

/**
 * The default Sales training for one product, in the shape of a content file (merawork.js):
 * PRODUCT, SLUG (null: it belongs to no product), ORIGIN, TOPIC_STEPS, SALES_CATEGORIES,
 * BASICS, BETA_CATEGORIES and checkReply. product: { name, slug }.
 */
export function defaultSalesTraining(product) {
  const P = String(product?.name || '').trim() || 'our product';
  if (cache.has(P)) return cache.get(P);
  // A name of only signs gives no word to look for; "our product" is checked instead
  const p = normal(P).trim().replace(/^\?$/, '') || 'our product';
  const SALES_CATEGORIES = [
    { id: 'basics', name: 'Sales basics', purpose: 'sales', required: true, passMark: 80, topics: topics(P, p) },
    ...betaCategories(P),
  ];
  const content = Object.freeze({
    PRODUCT: P,
    SLUG: null,
    ORIGIN,
    TOPIC_STEPS,
    SALES_CATEGORIES,
    BASICS: SALES_CATEGORIES.find((c) => c.required),
    BETA_CATEGORIES: SALES_CATEGORIES.filter((c) => c.beta),
    checkReply,
  });
  if (cache.size > 500) cache.clear(); // one entry per product name; never grows far
  cache.set(P, content);
  return content;
}
