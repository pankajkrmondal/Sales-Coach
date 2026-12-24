/**
 * G-07 step 6 (21 Dec 2026): example data for the Super Admin's AI buyers tab in the prototype
 * (pages/product/BuyersView.jsx). That tab is a look-only copy of the real one (pages/admin2/product/BuyersView.jsx;
 * F-25, G-03, G-04): the same sections and wording, but nothing here is saved, logged or shown to learners.
 *
 * - The constants are copied from the real app; each says where from. Keep them in step if the real ones change.
 * - The five practice buyers are the prototype's BUYERS (data.js), one per role of "Practise by role"
 *   (roleplayData.js ROLES). Their hidden objections are the concerns of their role play script (SCRIPTS).
 * - REAL-TOWNS (23 Dec 2026): every buyer's company is in a real Indian town (4 cities: Pune, Indore, Coimbatore and Nagpur;
 *   RETIRED: 8 towns, with Jaipur, Kochi, Mysuru and Surat), with local detail, so the examples read like real calls. Companies stay made up.
 * - The three certification buyers are made up for this tab only: prototype certification calls still use the
 *   five practice buyers (CallRoom.jsx).
 */
import { BUYERS } from './data.js';
import { ROLES, SCRIPTS } from './roleplayData.js';

// ── Copied from pages/admin2/product/course/shared.js ─────────────────

export const BUYER_STATUS = {
  draft: ['warn', 'Needs approval'],
  approved: ['good', 'Approved'],
  retired: ['mist', 'Retired'],
};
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
export const BUYER_OBJECTIONS = { min: 3, max: 5 };
export const BUYER_MOODS = [
  ['easy', 'Easy', 'Open and friendly; raises only the main concerns.'],
  ['realistic', 'Realistic', 'Like a real busy buyer.'],
  ['tough', 'Tough', 'Rushed and sceptical; pushes back and asks for proof.'],
];
export const CERT_MOOD_NOTE = 'Certification calls are always Realistic, so every learner meets the same test.';
export const BUYER_PROMPT_MAX = 500;
export const BUYER_PROMPT_HELP =
  'The AI uses it to write the buyer, and the buyer follows it in every call. For example: sceptical about employee privacy; asks twice where the data is stored.';
export const moodHelp = (key) => BUYER_MOODS.find(([k]) => k === key)?.[2] || '';
/** "Tough mood" for a practice buyer with a mood; null otherwise (certification, or the learner picks). */
export function moodText(buyer) {
  if (buyer?.is_certification) return null;
  const mood = BUYER_MOODS.find(([k]) => k === buyer?.mood);
  return mood ? `${mood[1]} mood` : null;
}
/** The editor's lists ("What they care about"), as in BuyerEditor.jsx LIST_FIELDS. */
export const LIST_FIELDS = [
  ['pains', 'Pains', 'What troubles them today.'],
  ['goals', 'Goals', 'What they want to achieve.'],
  ['success_measures', 'How they measure success', null],
  ['company_facts', 'Facts shared only when asked', 'The buyer shares these only after a good discovery question.'],
];

// ── Copied from pages/admin2/product/buyers/setup.js and BuyerSetup.jsx ─

export const ORIGIN = {
  default: ['info', 'Default'],
  saved: ['warn', 'Changed'],
  file: ['mist', 'From the data file'],
  none: ['mist', 'Empty'],
};
export const KINDS = [
  ['role', 'Role'],
  ['industry', 'Industry'],
  ['size', 'Company size'],
  ['team', 'Team setup'],
  ['need', 'Main need'],
];
export const kindName = (key) => KINDS.find(([k]) => k === key)?.[1] || key;
/** In USD, as the server (onboarding.service.js STEP_COST_PER_ITEM). Add a buyer: about $0.12 (AddBuyer.jsx). */
export const COST = { segments: 0.1, objections: 0.3, personas: 0.09, addBuyer: 0.12 };
export const money = (n) => `$${(Math.round(n * 100) / 100).toFixed(2)}`;
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const PRESET_STATE = {
  built: ['good', 'Built'],
  todo: ['new', 'Not built'],
  waiting: ['warn', 'Waiting'],
};

// ── Copied from backend/src/services/products/productDefaults.js (G-03) ─

/** The customers every product starts with: the five roles, no page each. */
export const DEFAULT_CUSTOMERS = ['CEO', 'CFO', 'CHRO', 'CIO/CTO', 'COO'].map((name) => ({ dimension: 'role', name, url: null }));

export const DEFAULT_OBJECTION_GROUPS = {
  groups: [
    {
      key: 'trust',
      label: 'Trust: privacy, security, compliance and data',
      focus: '"Is our data safe?", "Is it allowed for us?", "Where is our data stored?", who can see what, data retention, certifications, pushback from staff.',
      target: '10 to 14',
    },
    {
      key: 'pricing',
      label: 'Price, plans, trial and return on investment',
      focus: '"Too expensive", "we only need part of it", "what does it cost for our team", trial, cancellation and refunds, support levels, ROI.',
      target: '10 to 14',
    },
    {
      key: 'adoption',
      label: 'Adoption, rollout and setup',
      focus: '"It will be hard to roll out", "our IT team has no time", setup effort, how long until the first results, user acceptance, integrations with existing tools.',
      target: '10 to 14',
    },
    {
      key: 'proof',
      label: 'Proof: does it work for companies like ours?',
      focus: 'Sceptical buyers: "does this actually improve anything?", "show me a company like us", "what results do customers get?". Answer with the case studies and customer results in the material.',
      target: '10 to 16',
    },
  ],
  competitor_groups: { max: 3 },
};

export const DEFAULT_PRESETS = [
  { key: 'practice-ceo', label: 'Practice: CEO of a ~100-employee company', role: 'CEO', employees: 100, is_certification: false },
  { key: 'practice-cfo', label: 'Practice: CFO of a ~60-employee company', role: 'CFO', employees: 60, is_certification: false },
  { key: 'practice-chro', label: 'Practice: HR head of a ~1,000-employee company', role: 'CHRO', employees: 1000, is_certification: false },
  { key: 'practice-cio-cto', label: 'Practice: IT head of a ~1,200-employee company', role: 'CIO/CTO', employees: 1200, is_certification: false },
  { key: 'practice-coo', label: 'Practice: COO of a ~300-employee company', role: 'COO', employees: 300, is_certification: false },
  { key: 'cert-ceo', label: 'Certification: CEO of a ~100-employee company', role: 'CEO', employees: 100, is_certification: true },
  { key: 'cert-chro', label: 'Certification: HR head of a ~1,000-employee company', role: 'CHRO', employees: 1000, is_certification: true },
  { key: 'cert-coo', label: 'Certification: COO of a ~300-employee company', role: 'COO', employees: 300, is_certification: true },
];

// ── The prototype's example objections ─────────────────────────────────

/** A sample of the objection library. Review part 2 shows three of them (o1, o3, o6). */
const OBJECTIONS = [
  { id: 'o1', category: 'price', objection: 'It costs too much.', response: 'Work out the hours saved and the billing it recovers for a team their size.' },
  { id: 'o2', category: 'price', objection: 'We only need part of it.', response: 'Start with time tracking for one team, and add the rest when it has proved itself.' },
  { id: 'o3', category: 'privacy_trust', objection: 'Staff will feel watched.', response: 'Explain what is recorded, who sees it, and that people see their own data.' },
  { id: 'o4', category: 'privacy_trust', objection: 'Where is our data stored?', response: 'Say where the data is kept and how it is protected, and offer the security documents.' },
  { id: 'o5', category: 'privacy_trust', objection: 'If we leave, can we take our data with us?', response: 'Say that they own the data, and can export or delete it at any time.' },
  {
    id: 'o6',
    category: 'competitor',
    competitor: 'Spreadsheets',
    objection: 'We already track time in spreadsheets.',
    response: 'Ask how long the team spends filling them in and checking them.',
  },
  {
    id: 'o7',
    category: 'competitor',
    competitor: 'HR system attendance',
    objection: 'Our HR system already records attendance.',
    response: 'Attendance says who came in; ask how they see the hours spent on each client or project.',
  },
  { id: 'o8', category: 'adoption', objection: 'We buy it and nobody uses it after a month.', response: 'Offer a short pilot with one team, and help with the setup.' },
  { id: 'o9', category: 'setup_support', objection: 'Our team has no time to roll it out.', response: 'Say that the MeraWork team sets it up with them, one team at a time.' },
  { id: 'o10', category: 'value_roi', objection: 'Does this actually improve anything?', response: 'Give a result from a customer of their size, in hours saved each month.' },
  { id: 'o11', category: 'value_roi', objection: 'We pay overtime we cannot check.', response: 'Show that recorded hours let managers check overtime before they approve it.' },
  { id: 'o12', category: 'fit_scope', objection: 'Our field teams are on phones, not laptops.', response: 'Say how field teams record their time on their phones.' },
  { id: 'o13', category: 'setup_support', objection: 'How does it fit with our HR system?', response: 'Name how it connects to their HR system: an export or the API.' },
  { id: 'o14', category: 'fit_scope', objection: 'Will the agent slow the laptops down?', response: 'Explain that the agent is light, and offer a pilot on a few laptops to prove it.' },
  { id: 'o15', category: 'other', objection: 'We cannot decide before the board meets.', response: 'Offer a one-page summary and a demo date before the meeting.' },
];
const objectionById = Object.fromEntries(OBJECTIONS.map((o) => [o.id, o]));

/** None while the product is still being built; then drafts until "Customers and objections" is approved. */
export function tabObjections(product) {
  if (product.step === 'build') return [];
  const status = product.objectionsApproved ? 'approved' : 'draft';
  return OBJECTIONS.map((o) => ({ ...o, status }));
}

// ── The prototype's example buyers ──────────────────────────────────────

/** Which library objection each role play concern comes from (roleplayData.js SCRIPTS). */
const CONCERN_LIBRARY = {
  rohan: { visibility: 'o10', price: 'o1', adoption: 'o8', board: 'o15' },
  nandita: { billing: 'o6', price: 'o1', privacy: 'o3', 'last-tool': 'o8' },
  meera: { appraisals: 'o10', privacy: 'o3', effort: 'o9', unions: 'o3' },
  farhan: { security: 'o4', performance: 'o14', integration: 'o13', exit: 'o5' },
  arjun: { overtime: 'o11', rollout: 'o9', field: 'o12', peak: 'o8' },
};
const WHEN = {
  discovery: 'Early, when asked how they work today',
  pitch: 'While the salesperson explains the product',
  objections: 'When the salesperson moves towards a next step',
  hidden: 'Only when asked what is holding them back',
};

/** The rest of each practice buyer's card: what the prototype's BUYERS do not have. */
const PRACTICE = {
  rohan: {
    mood: 'tough',
    prompt: 'Short on time; pushes back on price and wants a clear next step before he agrees to anything.',
    company: { name: 'Kestrelway Interiors', city: 'Pune', industry: 'Design and build', employees: 180, team_setup: 'Head office in Baner, Pune; site teams across Pune and Pimpri-Chinchwad', about: 'Designs and fits out offices and shops for corporate clients.' },
    personality: 'Direct and impatient. Likes numbers and short answers; dislikes long product tours.',
    situation: 'Eleven fit-outs are running in Hinjewadi and Kharadi; two ran three weeks late last quarter and he only found out at the month-end review.',
    current_tools: 'Spreadsheets and a weekly email from each project lead.',
    budget_and_process: 'Decides himself, but the board sees any new spend.',
    next_step_conditions: 'A short demo with a date, before the board meets.',
    pains: ['Late projects found too late', 'Managers chase hours by hand'],
    goals: ['See every project each week', 'Fewer late projects'],
    success_measures: ['Projects delivered on time'],
    company_facts: ['The board meets on the 15th'],
  },
  nandita: {
    mood: 'realistic',
    prompt: 'Asks for the cost and how quickly the money comes back; worried how team leads will take it.',
    company: { name: 'Quillhaven Digital', city: 'Indore', industry: 'Marketing and design agency', employees: 60, team_setup: 'Hybrid; studio in Vijay Nagar, Indore, three days a week', about: 'Runs campaigns and designs brands for mid-sized clients, billed by the hour.' },
    personality: 'Careful and polite. Thinks in numbers; wants every claim shown for a team her size.',
    situation: 'Client bills go out around the 12th of the month because the hours come in late; two retainer clients questioned their hours last month.',
    current_tools: 'A timesheet spreadsheet each team lead fills in on Friday.',
    budget_and_process: 'Owns the budget; the founders sign off on anything above it.',
    next_step_conditions: 'Her team leads are comfortable with what is recorded.',
    pains: ['Late billing', 'Finance chases timesheets every week'],
    goals: ['Bills out on time', 'No chasing'],
    success_measures: ['Days from month end to invoice'],
    company_facts: ['They tried a tool last year that nobody used'],
  },
  meera: {
    mood: 'realistic',
    prompt: 'Speaks for her staff first; asks how people will feel about time tracking and about fair appraisals.',
    company: { name: 'Tessaline Health', city: 'Coimbatore', industry: 'Hospitals and clinics', employees: 900, team_setup: 'Three hospitals and six clinics in Coimbatore; office and ward staff in three shifts', about: 'Runs hospitals and clinics in Coimbatore.' },
    personality: 'Warm but protective of her people. Listens well; wary of anything that feels like watching staff.',
    situation: 'The last appraisal round at two of the hospitals ended in arguments about the numbers, and nurses on night shifts felt their work was not seen.',
    current_tools: 'Attendance in the HR system; work done is from memory.',
    budget_and_process: 'Needs the COO and the staff representatives on board.',
    next_step_conditions: 'A clear answer on privacy she can give her staff.',
    pains: ['Appraisals nobody trusts', 'A small HR team'],
    goals: ['Fair appraisals', 'Staff who trust the numbers'],
    success_measures: ['Fewer appraisal disputes'],
    company_facts: ['The staff unions will call it surveillance'],
  },
  farhan: {
    mood: 'realistic',
    prompt: 'Technical first: what the agent does on laptops, where the data is kept, and how it connects.',
    company: { name: 'Orrinfold Technologies', city: 'Pune', industry: 'IT and software', employees: 1200, team_setup: 'Office in Hinjewadi Phase 2, Pune; most engineers work from home', about: 'Builds and runs software for banks and insurers.' },
    personality: 'Precise and sceptical. Wants exact answers and documents, not promises.',
    situation: 'Since most engineers went remote, nobody can see where the hours go on each banking client.',
    current_tools: 'Jira for work and the HR system for leave.',
    budget_and_process: 'His security team reviews every tool before a trial.',
    next_step_conditions: 'The security documents and a pilot on a few laptops.',
    pains: ['No view of hours per client', 'Tools that slow laptops down'],
    goals: ['Hours per client without extra typing'],
    success_measures: ['Billable hours recorded'],
    company_facts: ['They must be able to take all their data if they leave'],
  },
  arjun: {
    mood: 'realistic',
    prompt: 'Practical; wants to know what changes for his teams and how long the rollout takes.',
    company: { name: 'Corvane Logistics', city: 'Nagpur', industry: 'Transport and warehousing', employees: 400, team_setup: 'Office in Nagpur; depots at MIHAN and Butibori; drivers and loaders on two shifts', about: 'Moves and stores goods for manufacturers across western India.' },
    personality: 'Busy and practical. Likes plans in weeks and examples from real depots.',
    situation: 'Overtime at the MIHAN depot is up about 18% since Diwali and nobody can check it.',
    current_tools: 'Paper sheets at the depots, typed in at the office.',
    budget_and_process: 'Decides with the CFO; nothing new goes live in peak season.',
    next_step_conditions: 'A rollout plan that finishes before peak season.',
    pains: ['Overtime nobody can check', 'Field teams without laptops'],
    goals: ['Overtime approved on facts'],
    success_measures: ['Overtime paid each month'],
    company_facts: ['Peak season starts in March'],
  },
};

/** The three certification buyers of the default presets (made up; on this tab only). */
const CERTIFICATION = [
  {
    id: 'devika',
    name: 'Devika Menon',
    title: 'CEO',
    role: 'CEO',
    company: { name: 'Brightwell Studios', city: 'Coimbatore', industry: 'Architecture and interiors', employees: 100, team_setup: 'One studio in RS Puram, Coimbatore; hybrid', about: 'Designs homes and offices for private clients.' },
    personality: 'Friendly but exact. Expects the salesperson to find out what matters before pitching.',
    hidden: ['o10', 'o1', 'o8'],
  },
  {
    id: 'priya',
    name: 'Priya Nair',
    title: 'Head of HR',
    role: 'CHRO',
    company: { name: 'Halden Retail', city: 'Indore', industry: 'Retail stores', employees: 1000, team_setup: 'Head office in Indore and 40 stores across Madhya Pradesh', about: 'Runs clothing stores in South India.' },
    personality: 'Calm and thorough. Asks about staff trust before anything else.',
    hidden: ['o3', 'o7', 'o9'],
  },
  {
    id: 'imran',
    name: 'Imran Sheikh',
    title: 'COO',
    role: 'COO',
    company: { name: 'Tavira Foods', city: 'Nagpur', industry: 'Packaged foods', employees: 300, team_setup: 'Office in Nagpur and two plants at Hingna MIDC', about: 'Makes snacks and ready meals for supermarkets.' },
    personality: 'Brisk. Wants a rollout plan and a result from a company like his.',
    hidden: ['o11', 'o12', 'o9'],
  },
];

/** Example calls per buyer on a live product (the detail line says "14 calls"). */
const CALLS = { rohan: 14, nandita: 22, meera: 9, farhan: 11, arjun: 7, devika: 3, priya: 2, imran: 2 };

const hiddenFromLibrary = (ids) =>
  ids.map((id) => ({ library: objectionById[id], raise_as: `“${objectionById[id].objection}”`, when: '', satisfied_when: objectionById[id].response }));

/**
 * The AI buyers of the product, as the tab lists them: none while it is being built; then drafts ("Needs
 * approval") until the AI buyers are approved in Review part 4.
 */
export function tabBuyers(product) {
  if (product.step === 'build') return [];
  const status = product.buyersApproved ? 'approved' : 'draft';
  const calls = (id) => (product.step === 'live' ? CALLS[id] ?? 0 : 0);
  const practice = ROLES.map((r) => {
    const b = BUYERS.find((x) => x.id === r.buyer);
    const more = PRACTICE[b.id];
    const script = SCRIPTS[b.id];
    const hidden = script.concerns.map((c) => {
      const raisedAt = script.lines.find((l) => l.raises === c.id)?.stage;
      return {
        library: objectionById[CONCERN_LIBRARY[b.id][c.id]],
        raise_as: c.said,
        when: c.hidden ? WHEN.hidden : WHEN[raisedAt] || '',
        satisfied_when: c.how,
      };
    });
    return {
      id: b.id,
      name: b.name,
      title: b.title,
      role: r.label,
      is_certification: false,
      status,
      calls: calls(b.id),
      // REAL-TOWNS (23 Dec 2026): the brief says where the company is. RETIRED: `${b.name}, ${b.title} at ${more.company.name}, agreed to a short call after seeing the product online.`
      scenario_brief: `${b.name}, ${b.title} at ${more.company.name} in ${more.company.city} (${more.company.employees.toLocaleString('en-IN')} people), agreed to a short call after seeing the product online.`,
      ...more,
      hidden,
    };
  });
  const certification = CERTIFICATION.map((c) => ({
    ...c,
    is_certification: true,
    status,
    calls: calls(c.id),
    mood: '',
    prompt: '',
    // REAL-TOWNS. RETIRED: `${c.name}, ${c.title} at ${c.company.name}, asked for a call to see if the product fits.`
    scenario_brief: `${c.name}, ${c.title} at ${c.company.name} in ${c.company.city} (${c.company.employees.toLocaleString('en-IN')} people), asked for a call to see if the product fits.`,
    situation: '',
    current_tools: '',
    budget_and_process: '',
    next_step_conditions: 'A demo for the people who would use it.',
    pains: [],
    goals: [],
    success_measures: [],
    company_facts: [],
    hidden: hiddenFromLibrary(c.hidden),
  }));
  return [...practice, ...certification];
}

/** Roles learners can practise with: an approved practice buyer per role (as the real roleCoverage). */
export function roleCoverage(buyers) {
  const practice = buyers.filter((b) => b.status === 'approved' && !b.is_certification);
  const roles = DEFAULT_CUSTOMERS.map((c) => c.name);
  const covered = roles.map((role) => ({ role, buyers: practice.filter((b) => b.role === role) })).filter((r) => r.buyers.length);
  const missing = roles.filter((role) => !practice.some((b) => b.role === role));
  return { covered, missing };
}

/** The tab's line in the track strip, as the real buyersSummary: "8 buyers · 211 objections". */
export function buyersSummary(product) {
  const buyers = tabBuyers(product);
  if (product.step === 'build') return 'None yet';
  const approved = buyers.filter((b) => b.status === 'approved').length;
  const objections = product.objections ?? 0;
  return [plural(buyers.length, 'buyer'), buyers.length && approved < buyers.length ? `${approved} approved` : null, plural(objections, 'objection')]
    .filter(Boolean)
    .join(' · ');
}

/** The buyer each preset built: the practice buyer of its role, or the certification buyer of its role. */
export function presetStates(product) {
  const buyers = tabBuyers(product);
  return DEFAULT_PRESETS.map((p) => {
    const built = buyers.find((b) => b.role === p.role && b.is_certification === p.is_certification);
    return { ...p, state: built ? 'built' : 'todo', buyer: built?.name };
  });
}
