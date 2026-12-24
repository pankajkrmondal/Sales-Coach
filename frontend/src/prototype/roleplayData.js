/**
 * Practise by role (G-07, 21 Dec 2026; approved images 06 and 09): the five roles, and a
 * scripted conversation for the example buyer of each role.
 *
 * In the app the AI plays the buyer: it moves through the stages, raises concerns, keeps
 * one in mind until it is asked about, and its interest goes up and down. The prototype
 * calls no AI, so each buyer has a script:
 * - `first` opens the conversation; `lines` follow, one for each learner message, each with
 *   its stage. A line can raise a concern (`raises`).
 * - `concerns`: what the buyer worries about. A concern is settled when a later learner message
 *   uses one of its `settle` words. The `hidden` one comes out only when the learner asks what
 *   is holding the buyer back (`HOLD_BACK`).
 * - After the script, the buyer presses on a concern still open; once none is open, a next
 *   step (`NEXT_STEP` words) gets the `closing` line, which ends the conversation.
 * Buyer interest (as the app's tooltip puts it: good questions and relevant answers raise it;
 * generic pitches and ignored concerns lower it): settling a concern raises it one step, and so
 * does a real question (6 words or more) up to Interested. A very short message with no
 * question, or one that passes over a concern the buyer has just raised, lowers it. Ready to
 * commit is reached only at Close.
 * All names, companies and lines are examples.
 */

export const STAGES = ['discovery', 'pitch', 'objections', 'close'];
// The real app's wording (RoleplaySession.jsx STAGE_HELP and STAGE_TIP)
export const STAGE_NAME = { discovery: 'Discovery', pitch: 'Pitch', objections: 'Objections', close: 'Close' };
export const STAGE_HELP = {
  discovery: 'Learn about the buyer',
  pitch: 'Link the product to their problems',
  objections: 'Handle their concerns',
  close: 'Agree a next step',
};
export const STAGE_TIP = {
  // The app has no tip for Discovery (its tips point to the next stage); the prototype shows one for each stage
  discovery: 'Ask about their work and what is hard about it, before you pitch.',
  pitch: 'Time to show how the product solves the problems they told you about.',
  objections: 'Ask what is holding them back, and answer their concerns.',
  close:
    'Propose a concrete next step now (what, who, when). If a concern is still open, make settling it part of the step: for example, written confirmation by Thursday, then a demo with their team.',
};
// The real app's buyer sentiment levels (interest 1 to 4)
export const SENTIMENT = ['Sceptical', 'Neutral', 'Interested', 'Ready to commit'];
// The real app's cap on the learner's messages in one conversation
export const TURN_CAP = 16;

const HOLD_BACK = ['holding you back', 'holding back', 'what else', 'any concern', 'other concern', 'worr', 'hesitat', 'stopping you', 'what would stop', 'anything else', 'reservation'];
const NEXT_STEP = ['demo', 'meeting', 'call', 'pilot', 'trial', 'session', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'next week', 'tomorrow', 'calendar', 'book', 'schedule'];

/** The roles of Practise by role, each with its example buyer (BUYERS in data.js). */
export const ROLES = [
  { id: 'ceo', label: 'CEO', mark: 'CEO', buyer: 'rohan' },
  { id: 'cfo', label: 'CFO', mark: 'CFO', buyer: 'nandita' },
  { id: 'chro', label: 'CHRO', mark: 'CHRO', buyer: 'meera' },
  { id: 'cio', label: 'CIO/CTO', mark: 'CIO', buyer: 'farhan' },
  { id: 'coo', label: 'COO', mark: 'COO', buyer: 'arjun' },
];
export const roleOfBuyer = (buyerId) => ROLES.find((r) => r.buyer === buyerId);

const d = (text, raises) => ({ stage: 'discovery', text, raises });
const p = (text, raises) => ({ stage: 'pitch', text, raises });
const o = (text, raises) => ({ stage: 'objections', text, raises });
const c = (text) => ({ stage: 'close', text });

export const SCRIPTS = {
  rohan: {
    // REAL-TOWNS (23 Dec 2026). RETIRED: org: 'Kestrelway Interiors · design and build · 180 people in two offices',
    org: 'Kestrelway Interiors · design and build · 180 people, Pune (Baner office and site teams)',
    first: 'I have ten minutes. Why should I look at another tool?',
    lines: [
      d('We are 180 people in two offices. Projects run late, and I only hear about it at the month-end review.', 'visibility'),
      d('My managers say everyone is busy, but I cannot see where the hours go.'),
      p('And what would this cost me? Every vendor says it pays for itself.', 'price'),
      p('Fine. Who in my team would have to run it?'),
      o('My worry is that we buy it and nobody uses it after a month.', 'adoption'),
      o('We have been burnt before. Why would this be different?'),
      c('If it is as simple as you say, what do you want from me?'),
    ],
    closing: 'Alright. Put the demo in my calendar, and send me one page before it.',
    concerns: [
      {
        id: 'visibility',
        said: 'I only hear about late projects at the month-end review.',
        settle: ['dashboard', 'report', 'every week', 'weekly', 'real time', 'live', 'see where', 'project view'],
        how: 'Show the weekly project view, so he sees a late project before the month-end review.',
      },
      {
        id: 'price',
        said: 'What would this cost me?',
        settle: ['per person', 'per user', 'per month', '₹', 'rupees', 'hours back', 'save', 'saves', 'pays for itself'],
        how: 'Give a price for 180 people, next to the hours his managers get back.',
      },
      {
        id: 'adoption',
        said: 'We buy it and nobody uses it after a month.',
        settle: ['pilot', 'trial', 'one team', 'training', 'onboard', 'set up', 'setup', 'support', 'we help'],
        how: 'Offer a short pilot with one team, and help with the setup.',
      },
      {
        id: 'board',
        hidden: true,
        line: 'Honestly, the board meets on the 15th. Anything I buy has to be clear before then.',
        said: 'Anything I buy has to be clear before the board meets on the 15th.',
        settle: ['before the 15th', 'by the 15th', 'this week', 'next week', 'summary', 'one page', 'one-page'],
        how: 'Offer a one-page summary and a demo date before the board meeting.',
      },
    ],
  },
  nandita: {
    first: 'Thanks for your time. Tell me why a 60-person agency should care about another tool.',
    lines: [
      d('We bill our clients by the hour. Billing is always late with our spreadsheets.', 'billing'),
      d('Each team lead fills in a sheet on Friday, and half of them forget. Then finance chases them.'),
      p('So it fills in the hours by itself? What does that cost us, for 60 people?', 'price'),
      p('Hmm. And how quickly would we see that money back?'),
      o('Late billing does cost us. But my team leads will ask one thing first: is this spying on employees?', 'privacy'),
      o('Who can see it. They do not want managers watching their screens all day.'),
      c('If my team leads are comfortable, I could look at it properly. What do you suggest?'),
    ],
    closing: 'Alright. Send me the details, and put the date in my calendar.',
    concerns: [
      {
        id: 'billing',
        said: 'Billing is always late with our spreadsheets.',
        settle: ['recorded time', 'fills', 'automatic', 'by itself', 'timesheet', 'on time'],
        how: 'Show how the recorded time fills in the timesheets, so bills go out on time.',
      },
      {
        id: 'price',
        said: 'What does that cost us, for 60 people?',
        settle: ['per person', 'per user', 'per month', '₹', 'rupees', 'hours back', 'save', 'saves', 'pays for itself'],
        how: 'Give the price for her team size, next to the billable hours it saves each month.',
      },
      {
        id: 'privacy',
        said: 'Is this spying on employees?',
        settle: ['privacy', 'you decide', 'your control', 'only work', 'not screens', 'no screenshots', 'consent'],
        how: 'Say what is recorded, and that the company decides who can see it. Offer the privacy page for the team leads.',
      },
      {
        id: 'last-tool',
        hidden: true,
        line: 'Honestly? We tried a tool last year, and nobody used it after a month. What makes this different?',
        said: 'We tried a tool last year, and nobody used it after a month.',
        settle: ['onboard', 'training', 'set up', 'setup', 'support', 'we help', 'pilot', 'trial', 'one team'],
        how: 'Offer a short pilot with one team and help with the setup, so it does not go the way of the last tool.',
      },
    ],
  },
  meera: {
    first: 'My people are already stretched. Why would they welcome one more tool?',
    lines: [
      d('We have 900 people across our hospitals and clinics in Coimbatore. Appraisals are a fight every year, because nobody trusts the numbers.', 'appraisals'),
      d('Team leads rate people from memory. The loudest people do best.'),
      p('If it records their work, will my nurses and staff feel watched?', 'privacy'),
      p('Hmm. And who sets it up in each city? My HR team is small.', 'effort'),
      o('I have seen tools like this upset people before.'),
      o('What would you need from my side?'),
      c('If the people side is clear, I can take it to the leadership team. What would you suggest?'),
    ],
    closing: 'Good. Send me the privacy notes, and let us fix the session with my HR heads.',
    concerns: [
      {
        id: 'appraisals',
        said: 'Appraisals are a fight every year, because nobody trusts the numbers.',
        settle: ['fair', 'data', 'recorded', 'facts', 'numbers', 'evidence', 'objective'],
        how: 'Show that appraisals can use recorded work data, not memory.',
      },
      {
        id: 'privacy',
        said: 'Will my staff feel watched?',
        settle: ['privacy', 'you decide', 'consent', 'only work', 'not screens', 'no screenshots', 'transparent', 'their own data'],
        how: 'Explain what is recorded, that employees see their own data, and that HR decides who sees what.',
      },
      {
        id: 'effort',
        said: 'Who sets it up in each city? My HR team is small.',
        settle: ['we set up', 'we help', 'set it up', 'support', 'onboard', 'training', 'our team'],
        how: 'Say that the MeraWork team sets it up city by city, with her HR team.',
      },
      {
        id: 'unions',
        hidden: true,
        line: 'To be honest, what worries me most is the staff unions. They will call this surveillance.',
        said: 'The staff unions will call this surveillance.',
        settle: ['policy', 'privacy notes', 'privacy page', 'explain', 'session', 'meet with', 'consent'],
        how: 'Offer the privacy notes, and a session to explain it to the union representatives.',
      },
    ],
  },
  farhan: {
    first: 'Before anything else: what does the agent do on our laptops, and where is the data kept?',
    lines: [
      d('We are 1,200 people, fully remote, on Windows and Mac laptops.'),
      d('Our security team reviews every tool. Last year they turned down three.', 'security'),
      p('Will the agent slow the laptops down? My developers will complain on day one.', 'performance'),
      p('How does it fit with the tools we already use, like our HR system?', 'integration'),
      o('My team will also want to know who supports us if something breaks.'),
      o('Fine. What else should I know before I take it to security?'),
      c('OK. Who on my team would need to be involved to try it?'),
    ],
    closing: 'Good. Send the security documents first, then book the pilot with my IT lead.',
    concerns: [
      {
        id: 'security',
        said: 'Our security team reviews every tool.',
        settle: ['security', 'encrypt', 'iso', 'soc', 'data is kept', 'data stays', 'india', 'documents', 'compliance'],
        how: 'Say where the data is kept and how it is protected, and offer the security documents.',
      },
      {
        id: 'performance',
        said: 'Will the agent slow the laptops down?',
        settle: ['light', 'lightweight', 'small', 'background', 'does not slow', 'pilot', 'test'],
        how: 'Explain that the agent is light, and offer a pilot on a few laptops to prove it.',
      },
      {
        id: 'integration',
        said: 'How does it fit with our HR system?',
        settle: ['integrat', 'connect', 'api', 'export', 'sync'],
        how: 'Name how it connects to their HR system: an export or the API.',
      },
      {
        id: 'exit',
        hidden: true,
        line: 'One more thing: if we leave, can we take all our data with us?',
        said: 'If we leave, can we take all our data with us?',
        settle: ['export', 'download', 'your data', 'delete', 'take it with', 'own the data'],
        how: 'Say that they own the data, and can export or delete it at any time.',
      },
    ],
  },
  arjun: {
    first: 'We run on tight schedules. What exactly would change for my teams?',
    lines: [
      d('We have 400 people. Office teams plan the routes, and field teams write their hours on paper.'),
      d('The paper hours come in late, so we pay overtime we cannot check.', 'overtime'),
      p('How long does it take to roll out to 400 people?', 'rollout'),
      p('My field teams are on phones, not laptops. Does it work for them?', 'field'),
      o('My managers do not like extra screens. Keep it simple.'),
      o('What do you need from my managers?'),
      c('If it can be live soon, I am interested. What is the next step?'),
    ],
    closing: 'Good. Book the pilot with one depot, and we review it in four weeks.',
    concerns: [
      {
        id: 'overtime',
        said: 'We pay overtime we cannot check.',
        settle: ['recorded', 'record', 'accurate', 'check', 'approve', 'real hours', 'actual hours'],
        how: 'Show that recorded hours let managers check overtime before they approve it.',
      },
      {
        id: 'rollout',
        said: 'How long does it take to roll out to 400 people?',
        settle: ['weeks', 'days', 'phase', 'step by step', 'in stages', 'one team', 'pilot', 'we set up', 'we help'],
        how: 'Give a clear plan in weeks, starting with one team.',
      },
      {
        id: 'field',
        said: 'My field teams are on phones, not laptops.',
        settle: ['phone', 'mobile', 'app', 'android', 'iphone'],
        how: 'Say how the field teams record their time on their phones.',
      },
      {
        id: 'peak',
        hidden: true,
        line: 'Honestly, my real worry is peak season in March. If this goes wrong then, it costs us.',
        said: 'If this goes wrong in peak season, it costs us.',
        settle: ['before march', 'pilot', 'one depot', 'phase', 'step by step', 'in stages', 'after peak', 'january', 'february'],
        how: 'Plan the rollout in stages, finished before peak season, starting with one depot.',
      },
    ],
  },
};

/** A new conversation: Discovery, the buyer neutral, nothing raised. */
export const startConvo = () => ({ at: 0, raised: [], settled: [], interest: 2, mine: 0, stage: 'discovery', justRaised: null });

/** The words of a message, so a word counts from its start ("integrat" finds "integration"). */
function wordsOf(message) {
  const text = ` ${message.toLowerCase().replace(/[^\p{L}\p{N}₹?]+/gu, ' ')} `;
  return (w) => text.includes(` ${w}`);
}

/**
 * The buyer's answer to one learner message: the next line, what it settles and raises, the
 * buyer's interest, and whether the conversation ends ('buyer': the buyer agreed a next step;
 * 'cap': the learner's last allowed message).
 */
export function respond(script, convo, message) {
  const has = wordsOf(message);
  const count = message.trim().split(/\s+/).filter(Boolean).length;
  const asked = message.includes('?');
  const nowSettled = script.concerns.filter((x) => convo.raised.includes(x.id) && !convo.settled.includes(x.id) && x.settle.some(has)).map((x) => x.id);
  const settled = [...convo.settled, ...nowSettled];
  // A concern the buyer raised in the last reply, passed over without a word on it or a question
  const ignored = convo.justRaised && !nowSettled.includes(convo.justRaised) && !asked;
  let delta = 0;
  if (nowSettled.length) delta = 1;
  else if ((count < 5 && !asked) || ignored) delta = -1;
  else if (asked && count >= 6 && convo.interest < 3) delta = 1;
  const mine = convo.mine + 1;
  const hidden = script.concerns.find((x) => x.hidden);
  const open = script.concerns.filter((x) => convo.raised.includes(x.id) && !settled.includes(x.id));
  let { at, raised } = convo;
  let reply;
  let ended = null;
  const before = raised.length;
  if (hidden && !raised.includes(hidden.id) && HOLD_BACK.some(has)) {
    reply = { stage: 'objections', text: hidden.line };
    raised = [...raised, hidden.id];
  } else if (at < script.lines.length) {
    const line = script.lines[at];
    at += 1;
    reply = { stage: line.stage, text: line.text };
    if (line.raises) raised = [...raised, line.raises];
  } else if (open.length) {
    reply = { stage: 'close', text: `Before we agree anything, I still need an answer on this: “${open[0].said}”` };
  } else if (NEXT_STEP.some(has)) {
    reply = { stage: 'close', text: script.closing };
    ended = 'buyer';
  } else {
    reply = { stage: 'close', text: 'So what exactly is the next step, and when?' };
  }
  if (!ended && mine >= TURN_CAP) ended = 'cap';
  // The stage never goes back: a concern raised late is answered in the stage the talk is in
  const stage = STAGES.indexOf(reply.stage) > STAGES.indexOf(convo.stage) ? reply.stage : convo.stage;
  // Ready to commit only once the talk is at Close
  const interest = Math.min(stage === 'close' ? 4 : 3, Math.max(1, convo.interest + delta));
  const change = interest > convo.interest ? 'up' : interest < convo.interest ? 'down' : null;
  const justRaised = raised.length > before ? raised[raised.length - 1] : null;
  return { convo: { at, raised, settled, interest, mine, stage, justRaised }, reply, ended, change };
}

/** Every concern of the buyer, at the end: settled, left open, or not uncovered (never raised). */
export function concernReview(script, convo) {
  return script.concerns.map((x) => ({
    ...x,
    status: convo.settled.includes(x.id) ? 'settled' : convo.raised.includes(x.id) ? 'open' : 'missed',
  }));
}
