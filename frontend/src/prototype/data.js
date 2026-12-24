/**
 * Example data for the Phase 1 prototype. Nothing here is read from or written to the
 * real database: the prototype keeps its own copy in the browser (localStorage).
 * Names of people and companies are examples.
 */

import { BASICS } from './salesData.js';

/** The product's final name, decided 11 Dec 2026. */
export const PRODUCT_NAME = 'AAPNA AI TrainIQ';

export const ROLE_LABEL = {
  super_admin: 'Super Admin',
  company_admin: 'Company Admin',
  learner: 'User',
  sales_manager: 'Sales Manager',
  product_manager: 'Product Manager',
};

export const PHASE1_ROLES = ['super_admin', 'company_admin', 'learner'];
export const BETA_ROLES = ['sales_manager', 'product_manager'];
export const ADMIN_ROLES = ['super_admin', 'company_admin'];

// Who you are when you pick a role on the start screen
export const PERSONAS = {
  super_admin: { id: 'ritu', name: 'Ritu Malhotra', role: 'super_admin', company: 'internal' },
  company_admin: { id: 'kavita', name: 'Kavita Rao', role: 'company_admin', company: 'mera' },
  learner: { id: 'asha', name: 'Asha Kulkarni', role: 'learner', company: 'mera' },
  sales_manager: { id: 'sanjay', name: 'Sanjay Verma', role: 'sales_manager', company: 'mera' },
  product_manager: { id: 'dev', name: 'Dev Arora', role: 'product_manager', company: 'internal' },
};

export const HOME_OF = {
  super_admin: '/prototype/admin',
  company_admin: '/prototype/admin',
  learner: '/prototype/learn',
  sales_manager: '/prototype/beta',
  product_manager: '/prototype/beta',
};

const MERAWORK_MODULES = [
  'MeraWork at a glance',
  'How it works and going live',
  'Time, activity and attendance',
  'Apps, screenshots and live screen',
  'Dashboards, reports and Anomaly Analysis',
  'Projects, tasks and integrations',
  'Trust: security, privacy and compliance',
  'Pricing, plans, trial and ROI',
  'Selling by role',
  'Selling by industry',
  'Selling by need, team and size',
  'Competitive positioning',
  'Customer proof',
  'Discovery, pitching and objection handling',
  'Closing and next steps',
];

export const GENERIC_MODULES = [
  'Product at a glance',
  'How it works',
  'Key features',
  'Pricing and plans',
  'Selling by role',
  'Selling by industry',
  'Discovery, pitching and objection handling',
  'Closing and next steps',
];

const GENERIC_LESSONS = ['Overview', 'How it works', 'Common questions', 'Selling it'];
const M1_LESSONS = ['What MeraWork does', 'The company behind the product', 'The feature map', 'Who buys MeraWork'];

/** Reading time of a lesson, in minutes (example: 5 or 6). */
export function lessonMinutes(n, i) {
  return 5 + ((n + i + 1) % 2);
}

/**
 * Learning tracks (agreed 14 Dec 2026). Any product, for any company, can have any tracks;
 * a track is a set of modules with a purpose, its own stages and an order. These are the
 * purposes; the pilot builds the first two for every product, and the rest come later.
 */
export const TRACK_PURPOSES = {
  product: 'Product knowledge',
  sales: 'Sales',
  support: 'Customer support',
  onboarding: 'Customer onboarding',
  partners: 'Partners and resellers',
  internal: 'Internal training',
};

/**
 * The two tracks every product has in the pilot: Product knowledge (Learning only), then
 * Sales (Learning, Practise, Certification), which requires Product knowledge first. Both
 * are required, so Practise opens only when every quiz in both is passed. One role play,
 * the Sales track's, covers both: product knowledge is one of the six skills it scores.
 * `editable`: in the pilot the Super Admin adds and reorders modules of this track on the
 * product page; Product knowledge keeps today's Review and Keep up to date steps.
 */
export function pilotTracks() {
  return [
    { id: 'product', name: 'Product knowledge', purpose: 'product', stages: { learning: true, practise: false, cert: false }, required: true, requires: null, editable: false },
    { id: 'sales', name: 'Sales', purpose: 'sales', stages: { learning: true, practise: true, cert: true }, required: true, requires: 'product', editable: true },
  ];
}

/**
 * The track library (the TTracksList and TTrackSetup boards), Beta: example tracks only.
 * A new track starts with what its purpose usually needs; the Super Admin changes the rest
 * on the track's page. `plays` is who the AI plays in Practise.
 */
export const TRACK_STARTS = {
  product: { cert: false, practise: false, plays: '', skills: [], certTitle: '', requires: '' },
  sales: {
    plays: 'A buyer',
    skills: ['Understanding the customer', 'Pitching', 'Handling objections', 'Communication', 'Closing', 'Product knowledge'],
    certTitle: '[Product] Sales Certification',
    requires: 'Product knowledge',
  },
  support: {
    plays: 'An upset customer',
    skills: ['Understanding the problem', 'Staying calm', 'Product knowledge', 'Communication', 'Solving it'],
    certTitle: '[Product] Support Certification',
    requires: 'Product knowledge',
  },
  onboarding: { cert: false, practise: false, plays: '', skills: [], certTitle: '', requires: '' },
  partners: {
    plays: 'A reseller’s customer',
    skills: ['Product knowledge', 'Pitching', 'Communication'],
    certTitle: '[Product] Partner Certification',
    requires: 'Product knowledge',
  },
  internal: { cert: false, practise: false, plays: '', skills: [], certTitle: '', requires: '' },
};

/** The modules the AI drafts for a new track (example titles). */
export const TRACK_DRAFTS = {
  product: ['Product at a glance', 'How it works', 'Key features'],
  sales: ['Opening the call', 'Discovery questions', 'Handling objections', 'Closing and next steps'],
  support: ['Common issues and first steps', 'Handling an upset customer', 'When to pass a case on'],
  onboarding: ['Your first day', 'Setting up your team', 'Getting help'],
  partners: ['What you can offer', 'Who to offer it to', 'Working with us'],
  internal: ['Why this matters', 'What we expect', 'Who to ask'],
};

export function newTrack(purpose) {
  const s = TRACK_STARTS[purpose];
  return {
    name: `${TRACK_PURPOSES[purpose]} (new)`,
    purpose,
    products: 'None',
    teams: 'None',
    status: 'draft',
    stages: { learning: true, practise: s.practise !== false, cert: s.cert !== false },
    plays: s.plays,
    skills: [...s.skills],
    certTitle: s.certTitle,
    requires: s.requires,
    modules: [],
  };
}

function exampleTracks() {
  const track = (id, name, purpose, products, teams, status, modules) => ({ ...newTrack(purpose), id, name, products, teams, status, modules, example: true });
  return [
    track('a-essentials', 'Product A essentials', 'product', 'Product A', 'Sales, Support', 'live', [
      'Product A at a glance', 'How it works', 'Setting it up', 'Key features', 'Reports', 'Integrations', 'Security and privacy',
      'Pricing and plans', 'Selling by role', 'Selling by industry', 'Customer stories', 'Common questions', 'Competitors',
    ]),
    track('a-selling', 'Selling Product A', 'sales', 'Product A', 'Sales', 'live', ['Opening the call', 'Discovery questions', 'Handling objections', 'Closing and next steps']),
    track('b-essentials', 'Product B essentials', 'product', 'Product B', 'Support', 'live', [
      'Product B at a glance', 'How it works', 'Setting it up', 'Key features', 'Reports', 'Integrations', 'Security and privacy', 'Pricing and plans', 'Common questions',
    ]),
    track('b-support', 'Supporting Product B', 'support', 'Product B', 'Support', 'review', [
      'Common issues and first steps', 'Asking the right questions', 'Handling an upset customer', 'Fixing sign-in problems', 'When to pass a case on', 'Closing a case well',
    ]),
    track('general-sales', 'General sales skills', 'sales', '3 products', 'Sales', 'template', [
      'Opening a call', 'Discovery questions', 'Pitching to a need', 'Handling price objections', 'Dealing with “not now”', 'Writing follow-up emails', 'Closing', 'Asking for referrals',
    ]),
    track('conduct', 'Code of conduct', 'internal', 'None', 'Everyone', 'draft', ['Respect at work', 'Looking after data', 'Speaking up']),
  ];
}

/** The lessons the AI drafts for a module added to a track (example titles). */
export const NEW_MODULE_LESSONS = ['Overview', 'How it works', 'Common questions', 'Selling it'];

// The last two modules of a course outline are the sales modules; the rest teach the product
export function makeModules(titles, status, productId) {
  return titles.map((title, idx) => ({
    n: idx + 1,
    title,
    track: titles.length - idx <= 2 ? 'sales' : 'product',
    status,
    lessons: productId === 'merawork' && idx === 0 ? M1_LESSONS : GENERIC_LESSONS,
    questions: 40,
    flagged: [],
  }));
}

/**
 * The certification rules of a product, one per stage (Design v2, 14 Dec 2026):
 * Product learning is finished at the quiz pass mark, Practise at the readiness target (plus
 * minCalls scored calls if the Super Admin sets a minimum; null means none), and
 * Certification after certBuyers passed calls, each scored at the readiness target or more.
 */
export const DEFAULT_SETTINGS = {
  passMark: 80,
  readiness: 80,
  minCalls: null,
  certBuyers: 1,
  inOrder: true,
  certTitle: 'Sales Certification',
};

/** The stages a learner goes through, in order. "Product learning" was "Learning" until 17 Dec 2026. */
// G-07 (21 Dec 2026): admins see three stages, so both parts of Learning read "Learning".
// Retired: { learning: 'Product learning', sales: 'Sales training', ... }
export const STAGE_LABEL = { learning: 'Learning', sales: 'Learning', practise: 'Practise', cert: 'Certification', certified: 'Certified', none: 'Not started' };
/** The two parts of Learning, by their stage keys, where the part matters (the Prototype chip, the Activity log). */
export const PART_LABEL = { learning: 'Product learning', sales: 'Sales learning' };
/** Certificate number shown on Asha's example certificate. */
export const CERT_NO = 'TQ-MW-0241';

// ---- Lesson text ----------------------------------------------------------

const M1L1 = [
  { t: 'h2', text: 'What it is' },
  { t: 'p', text: 'MeraWork is employee monitoring and time tracking software. It is built around three needs:' },
  {
    t: 'ul',
    items: [
      'Employee monitoring: a trusted, organisation-wide view of how work gets done across teams and locations.',
      'Time tracking: accurate hours by person and project, ready for payroll, client billing and capacity planning.',
      'Employee productivity: how time is used and where focus is lost, so managers can coach with facts.',
    ],
  },
  {
    t: 'p',
    text: 'A one-line version for a buyer: "MeraWork gives you accurate hours, a clear picture of productivity and an organisation-wide view of how work gets done."',
  },
  { t: 'h2', text: 'The four outcomes' },
  { t: 'p', text: 'When a buyer asks "what do we actually get?", answer with these four outcomes.' },
  { t: 'h3', text: '1. Accurate hours for payroll and billing' },
  {
    t: 'p',
    text: 'The agent records active, idle, away and offline time on the work computer. Timesheets fill from that record, so nobody types hours from memory.',
  },
];

// Sentences the example updates change, so an approved update shows up in the lesson
const EXTRA_TEXT = {
  'merawork:5:1': 'Managers get a daily report of hours by person and project.',
  'merawork:6:0': 'MeraWork connects with the tools the team already uses.',
  'merawork:8:2': 'See the comparison page on the website for plan details.',
};

export function baseLessonBlocks(product, n, i) {
  if (product.id === 'merawork' && n === 1 && i === 0) return M1L1;
  const module = product.modules[n - 1];
  const blocks = [
    {
      t: 'p',
      text: `Example lesson text for "${module.title}". In the app, this is the lesson your team approved in the review.`,
    },
  ];
  const extra = EXTRA_TEXT[`${product.id}:${n}:${i}`];
  if (extra) blocks.push({ t: 'p', text: extra });
  return blocks;
}

// ---- Quiz questions -------------------------------------------------------

const QUIZ_M1 = [
  {
    q: 'MeraWork is built around three needs. Which one is NOT one of them?',
    options: ['Employee monitoring', 'Time tracking', 'Employee productivity', 'Payroll processing'],
    answer: 3,
  },
  {
    q: 'Where do MeraWork timesheets come from?',
    options: [
      'Hours each person types in at the end of the week',
      "The agent's record of active, idle, away and offline time",
      "The manager's estimate for the team",
    ],
    answer: 1,
  },
  {
    q: 'A buyer asks "what do we actually get?" What do you answer with?',
    options: ['The four outcomes', 'The full feature list', 'The price list'],
    answer: 0,
  },
  {
    q: 'Accurate hours by person and project are ready for…',
    options: ['Payroll, client billing and capacity planning', 'Marketing campaigns', 'Hiring decisions only'],
    answer: 0,
  },
  {
    q: 'Which is the one-line version for a buyer?',
    options: [
      'MeraWork gives you accurate hours, a clear picture of productivity and an organisation-wide view of how work gets done.',
      'MeraWork is the cheapest tool on the market.',
      'MeraWork replaces your managers.',
    ],
    answer: 0,
  },
];

const QUIZ_M3 = [
  {
    q: 'Which four states does the MeraWork agent record?',
    options: ['Active, idle, away and offline', 'Online and offline only', 'Busy and free', 'Logged in, logged out and on a break'],
    answer: 0,
  },
  {
    q: 'Where do timesheets come from?',
    options: ["The agent's record of work time", 'Hours typed in at the end of the week', "The manager's estimate"],
    answer: 0,
  },
  {
    q: 'A finance head asks why the hours can be trusted for payroll. What is the best answer?',
    options: [
      'They come from the recorded time, not from memory',
      'Staff are asked to be honest',
      'Managers check every timesheet by hand',
    ],
    answer: 0,
  },
  {
    q: 'Hours can be reported by…',
    options: ['Person and project', 'Team only', 'Month only'],
    answer: 0,
  },
  {
    q: 'What are accurate hours used for?',
    options: ['Payroll, client billing and capacity planning', 'Only payroll', 'Marketing campaigns'],
    answer: 0,
  },
];

const QUIZ_GENERIC = [
  {
    q: 'A buyer says "we already track time in spreadsheets". What is a good first reply?',
    options: [
      'Ask how much time the team spends filling in and checking them',
      'Say spreadsheets are out of date',
      'Offer a discount straight away',
    ],
    answer: 0,
  },
  {
    q: 'What should every sales call end with?',
    options: ['An agreed next step', 'A price quote', 'A product demo, always'],
    answer: 0,
  },
  {
    q: 'Before you pitch, you should…',
    options: ['Find out what the buyer needs', 'List every feature', 'Talk about competitors'],
    answer: 0,
  },
  {
    q: 'A CFO asks about return on investment. What helps most?',
    options: ['Hours saved and billing accuracy, in numbers', "The product's design", 'How many features there are'],
    answer: 0,
  },
  {
    q: "When you don't know an answer, you should…",
    options: ["Say you'll check and come back with it", 'Guess', 'Change the subject'],
    answer: 0,
  },
];

// The questions above are written with the right answer first. Rotate each question's
// choices by its position, so the right answer is not always the first choice on screen.
const placed = (list) =>
  list.map((q, k) => {
    const r = k % q.options.length;
    const options = [...q.options.slice(r), ...q.options.slice(0, r)];
    return { ...q, options, answer: (q.answer - r + q.options.length) % q.options.length };
  });
const PLACED = { m1: placed(QUIZ_M1), m3: placed(QUIZ_M3), generic: placed(QUIZ_GENERIC) };

export function quizFor(productId, n) {
  if (productId === 'merawork' && n === 1) return PLACED.m1;
  if (productId === 'merawork' && n === 3) return PLACED.m3;
  return PLACED.generic;
}

// ---- AI buyers ------------------------------------------------------------

export const BUYERS = [
  {
    id: 'rohan',
    name: 'Rohan Deshmukh',
    title: 'CEO',
    org: '',
    note: 'Pushes back on price and wants a clear next step before he agrees to anything. Good practice for closing.',
    // The skill a call with this buyer trains most, and the facts on the buyer cards (Design v2)
    trains: 'Closing',
    facts: ['Chief executive', 'Price-conscious', 'Wants a next step'],
    opening: 'I have ten minutes. Why should I look at another tool?',
    followUp: 'Fine. And what would the next step be, if I said yes?',
    workOn: 'Agree a concrete next step before the call ends, such as a short demo with a date.',
    wentWell: 'you kept your answers short and clear.',
  },
  {
    id: 'farhan',
    name: 'Farhan Mirza',
    title: 'Chief Technology Officer',
    org: 'Orrinfold Technologies · IT and software · 1,200 people, Pune, mostly remote',
    note: 'Asks how the agent runs on laptops and where the data is kept.',
    trains: 'Product knowledge',
    facts: ['Orrinfold Technologies', 'IT and software · Pune', '1,200 people · remote'],
    opening: 'Before anything else: what does the agent do on our laptops, and where is the data kept?',
    followUp: 'OK. Who on my team would need to be involved to try it?',
    workOn: 'Answer the technical question first, then suggest who should join a trial.',
    wentWell: 'you explained the product clearly.',
  },
  {
    id: 'nandita',
    name: 'Nandita Kulkarni',
    title: 'Chief Financial Officer',
    org: 'Quillhaven Digital · marketing and design agency · 60 people, Indore, hybrid',
    note: 'Wants the cost and how quickly the money comes back.',
    trains: 'Handling objections',
    facts: ['Quillhaven Digital', 'Marketing agency · Indore', '60 people · hybrid'],
    opening: 'What will this cost us, and how quickly do we get the money back?',
    followUp: 'Can you show me that in numbers for a team our size?',
    workOn: 'Use numbers: hours saved and better client billing for a team of her size.',
    wentWell: 'you asked about her team before you pitched.',
  },
  // G-07 (21 Dec 2026): two more example buyers, so each role of "Practise by role" has one
  {
    id: 'meera',
    name: 'Meera Iyer',
    title: 'Chief Human Resources Officer',
    org: 'Tessaline Health · hospitals and clinics · 900 people, Coimbatore',
    note: 'Cares about how employees will feel about time tracking, and about fair appraisals.',
    trains: 'Understanding the customer',
    facts: ['Tessaline Health', 'Healthcare · Coimbatore', '900 people · 9 sites'],
    opening: 'My people are already stretched. Why would they welcome one more tool?',
    followUp: 'And how would this help a team lead give a fair appraisal?',
    workOn: 'Ask how appraisals work today before you talk about the product.',
    wentWell: 'you spoke about her people, not only about the tool.',
  },
  {
    id: 'arjun',
    name: 'Arjun Bhatia',
    title: 'Chief Operating Officer',
    org: 'Corvane Logistics · transport and warehousing · 400 people, Nagpur, office and depots',
    note: 'Wants to know how long the rollout takes and how it fits the way his teams work today.',
    trains: 'Pitching',
    facts: ['Corvane Logistics', 'Logistics · Nagpur', '400 people · office and depots'],
    opening: 'We run on tight schedules. What exactly would change for my teams?',
    followUp: 'How long does it take to roll out to 400 people?',
    workOn: 'Link each point of your pitch to a problem he told you about.',
    wentWell: 'you kept your pitch to what matters for his teams.',
  },
];

/**
 * AI spend on each of the 13 days before today, oldest first (example figures; today's
 * spend comes from the store). The last 10 add up to this month's total before today.
 */
export const AI_DAILY_EXAMPLE = [0.62, 0.48, 0.55, 1.12, 2.35, 1.86, 0.94, 1.48, 2.71, 1.95, 2.24, 1.83, 1.83];

export const SKILLS = [
  'Product knowledge',
  'Understanding the customer',
  'Pitching',
  'Handling objections',
  'Communication',
  'Closing',
];

/** How far each skill sits from a learner's first call score (example: closing and objections lowest). */
export const FIRST_CALL_SHAPE = {
  'Product knowledge': 10,
  'Understanding the customer': 1,
  Pitching: 0,
  'Handling objections': -7,
  Communication: 0,
  Closing: -4,
};

// ---- Seed state -----------------------------------------------------------

function minutesAgo(m) {
  return new Date(Date.now() - m * 60000).toISOString();
}

function daysAgo(d) {
  return new Date(Date.now() - d * 86400000).toISOString();
}

const newestFirst = (rows) => [...rows].sort((a, b) => (a.at < b.at ? 1 : -1));

export function newRef() {
  return Math.random().toString(16).slice(2, 8);
}

const FULL_LESSONS = [0, 1, 2, 3];

/**
 * Asha's example progress at the start of each stage, for the seed (Product learning) and for the
 * Prototype chip's stage switch. Modules not live yet are left as they are: they join
 * Learning when they go live, without locking a later stage again.
 */
export function learnerAt(stage, product) {
  // The first topics of Sales basics, done with example quiz scores
  const salesProgress = (n) => {
    const done = BASICS.topics.slice(0, n).map((t, i) => [t.id, [100, 80, 80, 100, 80][i]]);
    const [lastId, lastScore] = done[done.length - 1];
    return {
      // Retired by G-07: steps: Object.fromEntries(done.map(([id]) => [id, ['learn', 'see', 'try']])),
      steps: Object.fromEntries(done.map(([id]) => [id, ['learn', 'see']])),
      quiz: Object.fromEntries(done.map(([id, best]) => [id, { best, tries: 1, passed: true, last: best }])),
      last: { id: lastId, score: lastScore },
    };
  };
  const base = {
    productId: 'merawork',
    read: { 1: FULL_LESSONS, 2: FULL_LESSONS, 3: [0] },
    quiz: {
      1: { best: 90, tries: 1, passed: true, last: 90 },
      2: { best: 85, tries: 1, passed: true, last: 85 },
    },
    // No practice calls and no skill scores until Practise opens
    calls: [],
    skills: null,
    certCalls: [],
    certificate: null,
    // When each stage was finished: kept, so a later rule change never takes a stage away
    finished: {},
    // Sales training, by topic: the steps done and the quiz result
    sales: { steps: {}, quiz: {}, last: null },
    // G-07: the drills of Practise the basics, by topic: { best, last, of, tries, at } (steps used)
    drills: {},
    // The prototype's stand-in for the team and person switch: no Product learning for this learner
    learnOff: false,
    week: { lessons: 4, quiz: { n: 2, score: 85, first: true } },
    dailyCallLimit: 10,
  };
  if (stage === 'learning') return base;

  const live = product.modules.filter((m) => m.status === 'live' && m.track !== 'sales');
  const read = {};
  const quiz = {};
  live.forEach((m) => {
    read[m.n] = m.lessons.map((_, i) => i);
    const best = 80 + ((m.n * 7) % 16);
    quiz[m.n] = { best, tries: m.n === 3 ? 2 : 1, passed: true, last: best };
  });
  // The middle of Sales training, as on the approved images: three topics done, the fourth next
  const selling = {
    ...base,
    read,
    quiz,
    sales: salesProgress(3),
    finished: { learning: daysAgo(2) },
    week: { lessons: 2, quiz: { n: live.length, score: quiz[live.length]?.best ?? 85, first: true } },
  };
  if (stage === 'sales') return selling;

  const practising = {
    ...selling,
    sales: salesProgress(5),
    // Two drills done, as on the approved image 06 (G-07)
    drills: {
      words: { best: 4, last: 4, of: 4, tries: 1, at: daysAgo(3) },
      steps: { best: 3, last: 3, of: 4, tries: 1, at: daysAgo(2) },
    },
    calls: [
      { id: 'c1', buyer: 'nandita', score: 52, at: daysAgo(2) },
      { id: 'c2', buyer: 'farhan', score: 58, at: daysAgo(1) },
      { id: 'c3', buyer: 'nandita', score: 64, at: minutesAgo(50) },
    ],
    skills: { 'Product knowledge': 72, 'Understanding the customer': 63, Pitching: 62, 'Handling objections': 55, Communication: 62, Closing: 58 },
    finished: { learning: daysAgo(9), sales: daysAgo(3) },
  };
  if (stage === 'practise') return practising;

  const ready = {
    ...practising,
    calls: [
      { id: 'c1', buyer: 'nandita', score: 52, at: daysAgo(6) },
      { id: 'c2', buyer: 'farhan', score: 58, at: daysAgo(5) },
      { id: 'c3', buyer: 'nandita', score: 64, at: daysAgo(4) },
      { id: 'c4', buyer: 'rohan', score: 71, at: daysAgo(3) },
      { id: 'c5', buyer: 'farhan', score: 79, at: daysAgo(2) },
      { id: 'c6', buyer: 'rohan', score: 84, at: daysAgo(1) },
    ],
    skills: { 'Product knowledge': 88, 'Understanding the customer': 84, Pitching: 83, 'Handling objections': 78, Communication: 83, Closing: 76 },
    finished: { learning: daysAgo(12), sales: daysAgo(7), practise: daysAgo(1) },
  };
  if (stage === 'cert') return ready;

  const now = new Date().toISOString();
  return {
    ...ready,
    certCalls: [{ id: 'k1', buyer: 'rohan', score: 86, passed: true, at: now }],
    certificate: { no: CERT_NO, at: now, score: 86 },
    finished: { ...ready.finished, cert: now },
  };
}

/** The Activity log's example entries; the first six or so are those on the ActivityLog board. */
function exampleActivity(merawork) {
  const ritu = { who: 'Ritu Malhotra', role: 'super_admin', company: 'internal' };
  const kavita = { who: 'Kavita Rao', role: 'company_admin', company: 'mera' };
  const auto = { who: 'System', role: 'system', company: 'internal' };
  const site = { ...auto, who: 'Website check' };
  const DAY = 1440;
  const add = (minutes, by, did, item, place, result, action, extra) => ({
    id: newRef(),
    at: minutesAgo(minutes),
    ...by,
    did,
    item,
    place,
    result,
    action,
    outcome: 'ok',
    ref: newRef(),
    ...extra,
  });
  const mod = (n) => merawork.modules.find((m) => m.n === n);
  const approved = (minutes, n) =>
    add(minutes, ritu, 'approved', `Module ${n}, “${mod(n).title}”`, `MeraWork · ${mod(n).track === 'sales' ? 'Sales' : 'Product knowledge'} track`, 'Now live for learners',
      `Approved module ${n} of MeraWork: 4 lessons and 40 quiz questions`, { productId: 'merawork', moduleTitle: mod(n).title });
  const written = (minutes, n) =>
    add(minutes, auto, 'proposed', `Module ${n}, “${mod(n).title}”`, 'MeraWork · Sales track', 'Waiting for your review',
      `Wrote module ${n} of MeraWork: 4 lessons and 40 quiz questions, waiting for review`, { productId: 'merawork', moduleTitle: mod(n).title });
  const update = (id) => {
    const u = merawork.updates.find((x) => x.id === id);
    return { productId: 'merawork', updateId: id, before: u.before, after: u.after };
  };
  const asha = { who: 'Asha Kulkarni', role: 'learner', company: 'mera' };
  const ravi = { who: 'Ravi Mehta', role: 'learner', company: 'mera' };
  const neha = { who: 'Neha Shah', role: 'learner', company: 'mera' };
  return newestFirst([
    add(12, asha, 'finished', 'Lesson “Overview”', 'Module 3', 'Read', 'Finished lesson "Overview" (module 3)'),
    add(40, ravi, 'finished', 'Module 3 quiz', 'Pass mark 80%', '60%, not passed', 'Took the module 3 quiz: 60%, not passed (pass mark 80%)'),
    add(75, kavita, 'invited', 'Neha Shah, User', 'Mera Work', 'Invitation email sent', 'Invited Neha Shah as User'),
    add(95, neha, 'refused', 'Sign-in', 'Mera Work', 'Wrong password', 'Sign-in failed: wrong password', { outcome: 'failed' }),
    add(200, ritu, 'changed', 'Lesson “What MeraWork does”', 'MeraWork · Product knowledge · Module 1', 'Text edited, waiting for review', 'Proposed a change to module 1, lesson 1 of MeraWork', update('u2')),
    approved(240, 13),
    add(1200, auto, 'stopped', 'Lesson writing', 'MeraWork', 'The day’s AI budget was used up', "Lesson writing paused for MeraWork: the day's AI budget was used up", { outcome: 'failed' }),
    written(DAY, 15),
    add(1498, site, 'proposed', 'Reports page changed', 'MeraWork · Module 5, lesson 2', 'Waiting for your review', 'Nightly website check of MeraWork: the Reports page changed, 1 proposed update', update('u1')),
    add(1499, site, 'proposed', 'A page was removed', 'MeraWork · Module 8, lesson 3', 'Waiting for your review', 'Nightly website check of MeraWork: a page was removed, 1 proposed update', update('u3')),
    add(1500, site, 'checked', 'Website', 'MeraWork · 143 pages', '3 changes found, 2 need an update', 'Nightly website check of MeraWork: 3 changes found, 2 proposed updates', { productId: 'merawork' }),
    add(1610, kavita, 'removed', 'Rahul Verma, User', 'MeraWork sales training', 'Progress kept for 90 days', 'Removed Rahul Verma from the MeraWork sales training', { person: true }),
    written(2 * DAY, 14),
    add(3 * DAY, ritu, 'changed', 'Certification rules', 'MeraWork', 'Readiness: 75% → 80%', 'Saved the certification rules of MeraWork: readiness 80%', {
      productId: 'merawork', before: 'Readiness: 75%', after: 'Readiness: 80%',
    }),
    add(3 * DAY + 370, ritu, 'invited', '2 learners', 'MeraWork · Sales team', 'Invitation emails sent', 'Invited 2 learners to the MeraWork sales training'),
    add(4 * DAY, kavita, 'added', 'Team “Sales team”', 'Mera Work', '2 people in the team', 'Created the team "Sales team" with 2 people (Mera Work)'),
    approved(4 * DAY + 120, 12),
    approved(4 * DAY + 180, 11),
    add(5 * DAY, ritu, 'approved', '5 AI buyers', 'MeraWork', 'Ready for practice calls', 'Approved the 5 AI buyers of MeraWork', { productId: 'merawork' }),
    approved(5 * DAY + 60, 10),
    add(5 * DAY + 200, kavita, 'changed', 'Password of Ravi Mehta', 'Mera Work', 'One-time password given', 'Reset the password of Ravi Mehta: a one-time password was shown to the admin'),
    add(8 * DAY, ritu, 'approved', 'MeraWork', 'Product', 'Now live for learners', 'MeraWork went live', { productId: 'merawork' }),
    add(12 * DAY, ritu, 'added', 'Mera Work', 'Company', 'Ready for its people', 'Added the company Mera Work'),
  ]);
}

export function seedState() {
  const merawork = {
    id: 'merawork',
    name: 'MeraWork',
    website: 'https://mera.work',
    owner: 'internal',
    companies: ['internal', 'mera'],
    step: 'live',
    stage: 'done',
    liveSince: '9 Dec',
    settings: { ...DEFAULT_SETTINGS, certTitle: 'MeraWork Sales Certification' },
    objectionsApproved: true,
    buyersApproved: true,
    tracks: pilotTracks(),
    modules: makeModules(MERAWORK_MODULES, 'live', 'merawork').map((m) => {
      if (m.n === 14) {
        return {
          ...m,
          status: 'review',
          readyAt: daysAgo(2),
          flagged: [
            {
              id: 'f1',
              text: 'Which question best opens a discovery call?',
              problem: 'Two of the answer choices could both be right.',
            },
            {
              id: 'f2',
              text: 'What should you do first when a buyer says the price is too high?',
              problem: 'The check could not find this answer in the lesson text.',
            },
          ],
        };
      }
      if (m.n === 15) return { ...m, status: 'review', readyAt: daysAgo(1) };
      return m;
    }),
    sources: { pages: 143, lastCheck: 'last night', found: 3, documents: [] },
    objections: 211,
    updates: [
      {
        id: 'u1',
        source: 'Website changed',
        title: 'Reports page',
        affects: 'Module 5, lesson 2 and 2 quiz questions',
        lessonKey: 'merawork:5:1',
        before: 'Managers get a daily report of hours by person and project.',
        after: 'Managers get daily and weekly reports of hours by person and project, and can have them emailed on a schedule.',
        status: 'pending',
        at: minutesAgo(1500),
      },
      {
        id: 'u2',
        source: 'Your edit',
        title: 'Module 1, lesson 1 · rewritten with "Simpler words"',
        affects: 'Module 1, lesson 1',
        lessonKey: 'merawork:1:0',
        before: 'The agent records active, idle, away and offline time on the work computer.',
        after: 'A small app on the work computer notes when someone is working, idle, away or offline.',
        status: 'pending',
        at: minutesAgo(200),
      },
      {
        id: 'u3',
        source: 'Website changed',
        title: 'A page was removed',
        affects: '1 sentence in module 8, lesson 3 relied on it',
        lessonKey: 'merawork:8:2',
        before: 'See the comparison page on the website for plan details.',
        after: '',
        status: 'pending',
        at: minutesAgo(1501),
      },
    ],
  };

  const example = {
    id: 'example',
    name: 'Example product',
    website: 'https://example.com',
    addedAt: minutesAgo(25),
    owner: 'internal',
    companies: ['internal'],
    step: 'build',
    stage: 'plan_ready',
    settings: { ...DEFAULT_SETTINGS, certTitle: 'Example product Sales Certification' },
    objectionsApproved: false,
    buyersApproved: false,
    tracks: pilotTracks(),
    modules: makeModules(GENERIC_MODULES, 'planned', 'example'),
    sources: { pages: 36, lastCheck: 'today', found: 0, documents: ['Price list.pdf'] },
    objections: 84,
    updates: [],
  };

  return {
    // Same as DATA_VERSION in store.jsx (8: G-07, 21 Dec 2026)
    version: 8,
    role: null,
    companies: [
      { id: 'internal', name: 'Internal', owner: true, active: true, createdAt: daysAgo(40) },
      { id: 'mera', name: 'Mera Work', owner: false, active: true, createdAt: daysAgo(12) },
    ],
    products: [merawork, example],
    library: exampleTracks(),
    people: [
      { id: 'ritu', name: 'Ritu Malhotra', email: 'ritu@example.com', company: 'internal', role: 'super_admin', team: null, status: 'Active', lastActive: 'Today' },
      { id: 'dev', name: 'Dev Arora', email: 'dev@example.com', company: 'internal', role: 'product_manager', team: null, status: 'Active', lastActive: '3 days ago' },
      { id: 'kavita', name: 'Kavita Rao', email: 'kavita@example.com', company: 'mera', role: 'company_admin', team: null, status: 'Active', lastActive: 'Today' },
      { id: 'sanjay', name: 'Sanjay Verma', email: 'sanjay@example.com', company: 'mera', role: 'sales_manager', team: 'sales', status: 'Active', lastActive: 'Yesterday' },
      { id: 'asha', name: 'Asha Kulkarni', email: 'asha@example.com', company: 'mera', role: 'learner', team: 'sales', status: 'Active', lastActive: 'Today' },
      { id: 'ravi', name: 'Ravi Mehta', email: 'ravi@example.com', company: 'mera', role: 'learner', team: 'sales', status: 'Active', lastActive: 'Today' },
      { id: 'neha', name: 'Neha Shah', email: 'neha@example.com', company: 'mera', role: 'learner', team: null, status: 'Invited', lastActive: 'Never' },
    ],
    teams: [{ id: 'sales', name: 'Sales team', company: 'mera', product: 'merawork' }],
    // Company-wide numbers the dashboards start from (most learners are not listed one by one)
    // `stages` counts the invited learners in each stage, Asha not included: her own stage
    // is added from her progress, so the admin numbers move when she does.
    stats: {
      internal: { invited: 3, active: 2, lessonsWeek: 6, quizFirstTime: 100, callsPerLearner: 1, stages: { none: 1, learning: 2, sales: 0, practise: 0, cert: 0, certified: 0 } },
      mera: { invited: 24, active: 18, lessonsWeek: 96, quizFirstTime: 71, callsPerLearner: 2.4, stages: { none: 2, learning: 7, sales: 3, practise: 6, cert: 2, certified: 3 } },
    },
    needHelp: [
      { id: 'ravi', company: 'mera', name: 'Ravi Mehta', stage: 'learning', reason: 'Module 3 quiz not passed after 2 tries' },
      { id: 'neha', company: 'mera', name: 'Neha Shah', stage: 'none', reason: 'Has not accepted the invitation' },
    ],
    ai: { today: 1.4, dailyCap: 5, month: 19.71, monthBudget: 30, activeLearners: 20 },
    learner: learnerAt('learning', merawork),
    activity: exampleActivity(merawork),
    aiCalls: newestFirst([
      { id: newRef(), at: minutesAgo(12), what: 'Answered a question about a lesson', product: 'MeraWork', who: 'Asha Kulkarni', cost: 0.004, outcome: 'ok' },
      { id: newRef(), at: minutesAgo(1500), what: 'Compared 143 web pages with the last check', product: 'MeraWork', who: 'System', cost: 0.05, outcome: 'ok' },
      { id: newRef(), at: minutesAgo(1499), what: 'Sorted 3 website changes', product: 'MeraWork', who: 'System', cost: 0.01, outcome: 'ok' },
      { id: newRef(), at: minutesAgo(1200), what: 'Write lessons for module 15', product: 'MeraWork', who: 'System', cost: 0, outcome: 'failed' },
    ]),
  };
}
