/**
 * Sales training: the example categories and topics (approved images in
 * docs/sales-training-design, 17 Dec 2026). Each category has the shape of a track with
 * topics, because admins will add and configure Sales training through Tracks later; the
 * learner screens read only what is here. Customer lines and replies are examples, never
 * real calls. Product facts come from the lesson text in data.js.
 *
 * A topic has three steps: Learn it (`learn`), See it (`see`) and a quiz. Since G-07 (21 Dec
 * 2026) Try it is no longer a step: its customer line, steps and model reply (`tryIt`) are
 * the topic's drill in Practise ("Practise the basics"), with the buyer's scripted follow-ups
 * in `drill.replies`. The prototype calls no AI, so the learner's messages are checked against
 * `tryIt.steps` by the words they use: a step counts when one of its `words` is in the messages
 * and none of its `avoid` is.
 */
export const TOPIC_STEPS = [
  { key: 'learn', name: 'Learn it', minutes: 4, note: 'A short lesson.' },
  { key: 'see', name: 'See it', minutes: 2, note: 'A customer’s words, with a good and a poor reply.' },
  // Retired by G-07 (21 Dec 2026): Try it moved to Practise as a drill
  // { key: 'try', name: 'Try it', minutes: 3, note: 'You reply, then see what to improve.' },
  { key: 'quiz', name: 'Quiz', note: '5 questions. Pass at 80% to open the next topic.' },
];

const HEARD = ['understand', 'i see', 'makes sense', 'thank', 'thanks', 'fair', 'i hear', 'samajh', 'good point', 'of course'];

const TOPICS = [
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
      text: 'What does MeraWork do for a team like mine?',
      good: {
        text: 'It fills your team’s timesheets from the recorded work time, so you get accurate hours for payroll. How do you collect hours today?',
        why: 'It gives one benefit that matters to HR, in one sentence. Then it asks a question.',
      },
      poor: {
        text: 'It is a full platform with monitoring, time tracking, reports and many more features. I will send you the brochure.',
        why: 'It is a list, not a pitch. The customer still does not know what it does for their team.',
      },
      note: ['Words used here:', 'the good reply is a pitch. The poor reply only lists features.'],
    },
    tryIt: {
      title: 'Try it: pitch in one or two sentences',
      who: 'Sales head',
      text: 'Tell me quickly. Why should I look at MeraWork?',
      choices: [
        'If your team types hours from memory, MeraWork fills timesheets from the recorded time, so the hours are accurate. How do you track time now?',
        'MeraWork has many features and it is the best tool you can buy.',
        'I will send you our price list and you can decide.',
      ],
      heading: 'The four parts of a pitch in your reply',
      steps: [
        { name: 'Their team', done: 'You spoke about their team, not only about the product.', add: 'Say who it helps: “your team”.', words: ['your team', 'your people', 'your company', 'you type', 'your sales'] },
        { name: 'The problem', done: 'You named a problem they may have.', add: 'Name one problem, such as hours typed from memory.', words: ['memory', 'manual', 'typing', 'types hours', 'type hours', 'spreadsheet', 'problem', 'wrong hours', 'waste'] },
        { name: 'The benefit', done: 'You said what they get.', add: 'Say what they get, such as accurate hours for payroll.', words: ['accurate', 'payroll', 'billing', 'clear picture', 'save', 'saves'] },
        { name: 'A question', done: 'You ended with a question, so they can talk.', add: 'End with a question, so the talk goes on.', words: ['?'] },
      ],
      model: 'Many teams type their hours from memory on a Friday. MeraWork fills the timesheets from the recorded time, so your team gets accurate hours for payroll. How do you track time today?',
    },
    // G-07: the drill in Practise. The buyer opens with tryIt.text, then answers your first two
    // messages with these lines; the last one ends the drill. `goal` and `lead` are the drill
    // page's words; `role` is the practice buyer's role (CFO, CHRO), when it has one.
    drill: {
      goal: 'Pitch in one or two sentences', lead: 'Pitch MeraWork to the buyer in a short chat.', role: null,
      replies: ['We track time in a spreadsheet. Why would we change?', 'OK, that could help. Send me something short to read.'],
    },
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
        'Thank you. This is Asha from MeraWork. We help teams get accurate hours for payroll. How does your team record time today?',
        'Great! Let me tell you about all our features and our prices.',
        'Can you buy this month? We have a good offer.',
      ],
      heading: 'A good first contact in your reply',
      steps: [
        { name: 'Thank them', done: 'You respected their time.', add: 'Start with a short thank you.', words: ['thank', 'thanks', 'appreciate', 'shukriya', 'dhanyavaad'] },
        { name: 'Say who you are', done: 'You said who you are.', add: 'Give your name and company.', words: ['this is', 'i am', 'i’m', "i'm", 'my name', 'from merawork'] },
        { name: 'Say why', done: 'You gave one reason for the call.', add: 'Give one reason, such as accurate hours for payroll.', words: ['help', 'helps', 'accurate', 'payroll', 'billing', 'timesheets', 'productivity'] },
        { name: 'Ask', done: 'You moved to Discover with a question.', add: 'Ask one question about their work.', words: ['?'] },
      ],
      model: 'Thank you. This is Asha from MeraWork. We help teams get accurate hours for payroll, without typing them in. How does your team record time today?',
    },
    // G-07: the drill in Practise. The buyer opens with tryIt.text, then answers your first two
    // messages with these lines; the last one ends the drill. `goal` and `lead` are the drill
    // page's words; `role` is the practice buyer's role (CFO, CHRO), when it has one.
    drill: {
      goal: 'Open the call in four steps', lead: 'Open the call with the buyer in a short chat.', role: 'CHRO',
      replies: ['Everyone fills in a sheet on Friday. Why do you ask?', 'Fine. I have a meeting now. Call me next week.'],
    },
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
            ['Open:', '“How do you collect timesheets today?” The customer explains.'],
            ['Closed:', '“Do you use timesheets?” The customer says yes or no.'],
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
      text: 'I never know what my team is working on.',
      good: {
        text: 'That sounds hard to plan around. What would you like to see that you cannot see today?',
        why: 'It shows you listened, and asks an open question. The customer now tells you what matters.',
      },
      poor: {
        text: 'Our reports solve that. Do you want a demo?',
        why: 'It jumps to the product. You still do not know what they need to see, and the question gets only a yes or no.',
      },
      note: ['Question used in the good reply:', '4 Wish. It asks what they would like to change.'],
    },
    tryIt: {
      title: 'Try it: ask before you pitch',
      who: 'Finance head',
      text: 'Our teams are in three cities, and billing is always late.',
      choices: [
        'I see, that must be hard to manage. How do the hours from each city reach you today?',
        'Our product fixes billing. Shall I send you the price?',
        'Do you have timesheets?',
      ],
      heading: 'What makes a good question',
      steps: [
        { name: 'Show you listened', done: 'You showed that you heard them.', add: 'Start with a few words that show you heard them.', words: [...HEARD, 'sounds', 'must be', 'hard'] },
        { name: 'Ask an open question', done: 'Your question lets them explain.', add: 'Start with how, what, which or why.', words: ['how do', 'how does', 'how much', 'how many', 'how long', 'what', 'which', 'why', 'where', 'kaise', 'kya'] },
        { name: 'Stay on their problem', done: 'You stayed with what they told you.', add: 'Ask about the billing, the hours or the cities.', words: ['billing', 'bill', 'hours', 'city', 'cities', 'teams', 'team', 'late', 'invoice'] },
        { name: 'Wait with the pitch', done: 'You did not pitch too early.', add: 'Leave the product and the price for later.', avoid: ['merawork', 'our product', 'our software', 'price', 'discount', 'demo', 'feature'] },
      ],
      model: 'I see, late billing is a real problem. How do the hours from each city reach you today, and where do they get stuck?',
    },
    // G-07: the drill in Practise. The buyer opens with tryIt.text, then answers your first two
    // messages with these lines; the last one ends the drill. `goal` and `lead` are the drill
    // page's words; `role` is the practice buyer's role (CFO, CHRO), when it has one.
    drill: {
      goal: 'Ask before you pitch', lead: 'Find out more about the buyer’s problem in a short chat.', role: 'CFO',
      replies: ['Each city sends us a sheet at the end of the month. Some come in late.', 'Yes, that is where it gets stuck. What do you suggest?'],
    },
    quiz: [
      { q: 'Which of these is an open question?', options: ['Do you use timesheets?', 'How do you collect timesheets today?', 'Is your team in Pune?'], answer: 1 },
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
      text: 'We already track time in spreadsheets.',
      good: {
        text: 'That makes sense. How much time does your team spend filling them in and checking them?',
        why: 'It shows you listened, and asks a question. The customer now thinks about the time the spreadsheets take.',
      },
      poor: {
        text: 'Spreadsheets are out of date. MeraWork is much better, and I can give you a discount.',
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
        { name: 'Answer', done: 'You gave a clear benefit, not only a price.', add: 'Give one true benefit, such as accurate hours for payroll.', words: ['accurate', 'payroll', 'billing', 'timesheet', 'recorded time', 'save', 'saves'] },
        { name: 'Check', done: 'You checked what comes next.', add: 'End with a question, so the talk goes on.', words: ['shall we', 'shall i', 'does that help', 'would that', 'would you like', 'can we', 'is that fair', 'does this help'] },
      ],
      model: 'I understand, cost matters. What are you comparing it with? If your team types in hours today, MeraWork fills the timesheets from the recorded time. Shall we work out what that would save you?',
    },
    // G-07: the drill in Practise. The buyer opens with tryIt.text, then answers your first two
    // messages with these lines; the last one ends the drill. `goal` and `lead` are the drill
    // page's words; `role` is the practice buyer's role (CFO, CHRO), when it has one.
    drill: {
      goal: 'Answer the objection in four steps', lead: 'Answer the buyer’s objection in a short chat.', role: 'CFO',
      replies: ['Our spreadsheets. They cost us nothing.', 'Maybe. Let me think about it.'],
    },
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
        text: 'I will send you one page on timesheets today. Can we talk for 15 minutes on Thursday, after you have read it?',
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
    // G-07: the drill in Practise. The buyer opens with tryIt.text, then answers your first two
    // messages with these lines; the last one ends the drill. `goal` and `lead` are the drill
    // page's words; `role` is the practice buyer's role (CFO, CHRO), when it has one.
    drill: {
      goal: 'Agree a clear next step', lead: 'Agree a next step with the buyer in a short chat.', role: 'CHRO',
      replies: ['I need to check with my team first.', 'Alright. Let me see what my team says.'],
    },
    quiz: [
      { q: 'What does a good next step always have?', options: ['A discount', 'An action and a date', 'A long email'], answer: 1 },
      { q: 'Which is the best next step?', options: ['Let us stay in touch', 'Call me if you need anything', 'A 15-minute demo on Tuesday at 11'], answer: 2 },
      { q: 'Why offer two times?', options: ['It is easy to choose one', 'It sounds busy', 'It makes the price look lower'], answer: 0 },
      { q: 'The customer is interested, but not ready to buy. What do you agree?', options: ['Nothing yet', 'A demo with their team', 'The order'], answer: 1 },
      { q: 'You asked for a date. What do you do next?', options: ['Wait for their answer', 'Add three more features', 'Offer a lower price'], answer: 0 },
    ],
  },
];

export const SALES_CATEGORIES = [
  { id: 'basics', name: 'Sales basics', purpose: 'sales', required: true, passMark: 80, topics: TOPICS },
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
        ['you', 'Hello, this is Asha from MeraWork. Is this a good time for two minutes?'],
        ['buyer', 'Two minutes is fine. What is it about?'],
        ['you', 'We help teams get accurate hours for payroll and billing. How does your team record time today?'],
        ['buyer', 'Everyone fills in a sheet on Friday.'],
        ['you', 'Thank you. And who checks those sheets before payroll?'],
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
        subject: 'Friday timesheets: one question',
        lines: [
          'Hello [Customer name],',
          'When we spoke, you said your team fills in timesheets every Friday.',
          'MeraWork fills timesheets from the recorded work time, so nobody types hours from memory.',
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

/** The category learners must finish: Practise opens after it. */
export const BASICS = SALES_CATEGORIES.find((c) => c.required);
export const BETA_CATEGORIES = SALES_CATEGORIES.filter((c) => c.beta);

/** The most messages in a drill, the buyer's included (G-07). */
export const DRILL_MESSAGES = 6;

/**
 * A drill's goal steps: each step's name with its short line from the lesson when the lesson
 * names the same step, else what to add (G-07).
 */
export function drillSteps(topic) {
  const lesson = topic.learn.blocks.find((b) => b.t === 'steps')?.items ?? [];
  return topic.tryIt.steps.map((s) => ({ name: s.name, text: lesson.find(([n]) => n === s.name)?.[1] ?? s.add }));
}

/** "the price is too high": a drill's name, from its topic's Try it title (G-07). */
export const drillTitle = (topic) => topic.tryIt.title.replace(/^Try it:\s*/, '');

/**
 * Which steps a drill's messages use (G-07): the words are looked for in all of the
 * learner's messages; a step with `avoid` words ("wait with the pitch") is judged on the
 * first message only, since a later message may name the product.
 */
export function checkDrill(tryIt, messages) {
  const all = checkReply(tryIt, messages.join(' \n '));
  const first = checkReply(tryIt, messages[0] ?? '');
  return all.map((c, i) => (c.avoid ? first[i] : c));
}

/** Which steps a reply uses, by its words (the prototype's stand-in for the AI's feedback). */
export function checkReply(tryIt, reply) {
  const text = ` ${reply.toLowerCase().replace(/[^\p{L}\p{N}?'’]+/gu, ' ')} `;
  // A word counts from its start, so "compar" finds "comparing" and "save" does not match "unsaved"
  const has = (w) => (w === '?' ? text.includes('?') : text.includes(` ${w}`));
  return tryIt.steps.map((s) => ({ ...s, used: !(s.avoid ?? []).some(has) && (!s.words || s.words.some(has)) }));
}
