import { test, expect } from './fixtures.js';
import { PROG, stubAdmin } from './adminStub.js';

/**
 * Package 7E (P10): the role play page after the approved picture 09.
 * The API is stubbed: no data is written and no AI is called.
 */
const SID = 'call-1';
const URL = `/learn/roleplay/${SID}`;
const API = `/learn/roleplay/sessions/${SID}`;
const turn = (n, speaker, content) => ({ id: `t${n}`, turn_index: n, speaker, content, stage: null });
const TURNS = [turn(0, 'counterpart', 'What do you want to show me?'), turn(1, 'learner', 'How do you bill today?'), turn(2, 'counterpart', 'With spreadsheets, and always late.')];
const concern = (id, text, resolved) => ({ id, text, resolved });
const MOOD = { interest: 3, label: 'Warm', total: 5, concerns: [concern('O1', 'Billing is always late.', true), concern('O2', 'Is this spying on employees?', false)] };
const call = ({ session, persona, mood = MOOD, turns = TURNS } = {}) => ({
  success: true,
  session: { id: SID, mode: 'practice', status: 'active', stage: 'objections', reached: 'objections', difficulty: 'realistic', end_reason: null, is_preview: false, learnerTurns: 9, turnCap: 16, user: { id: 'u1', name: 'Test Admin' }, programId: PROG, ...session },
  persona: { id: 'b1', name: 'Kavita Rao', title: 'CFO', role: 'CFO', company: { name: 'Northwind', employees: 60 }, mood_label: null, ...persona },
  mood,
  turns,
});
const CERT = { session: { mode: 'certification' }, persona: { is_certification: true }, mood: null };
const EVAL = { success: true, scorable: false, reason: 'You sent too few messages.', evaluation: null };

async function open(page, data = call(), { routes = {}, reply } = {}) {
  const { calls } = await stubAdmin(page, {
    role: 'learner',
    routes: {
      'GET /learn/programs': { programs: [{ id: PROG, name: 'Acme course', type: 'sales', settings: {}, product: { id: 'a', name: 'Acme' } }] },
      'GET /learn/assistant/status': { used: 0, limit: 60 },
      [`GET ${API}`]: typeof data === 'function' ? data : () => data,
      [`GET ${API}/evaluation`]: EVAL,
      ...routes,
    },
  });
  if (reply) await page.route(`**/api${API}/turns`, reply);
  await page.goto(URL);
  return calls;
}
const sse = (...events) => ({ status: 200, contentType: 'text/event-stream', body: events.map(([e, d]) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`).join('') });
const box = (page) => page.getByLabel('Your reply');
const stage = (page, name) => page.getByRole('list', { name: 'Stages of the conversation' }).getByRole('listitem').filter({ hasText: name });

test('the buyer, the four stages, the sentiment, and the concerns beside the chat', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Kavita Rao' })).toBeVisible();
  await expect(page.getByText('CFO · Northwind · 60 people')).toBeVisible();
  await expect(page.getByText('9 of 16 messages used')).toBeVisible();
  await expect(page.getByText('Realistic buyer')).toBeVisible();
  await expect(page).toHaveTitle(/Kavita Rao/);
  await expect(stage(page, 'Pitch')).toHaveClass('done');
  await expect(stage(page, 'Objections')).toHaveAttribute('aria-current', 'step');
  await expect(stage(page, 'Close')).not.toHaveClass(/done|now/);
  await expect(page.getByRole('img', { name: 'Buyer sentiment: Interested, 3 of 4' })).toBeVisible();
  const side = page.getByRole('complementary', { name: 'Concerns and tips' });
  await expect(side).toContainText('2 raised · 1 settled');
  await expect(side).toContainText('Is this spying on employees?');
  await expect(side).toContainText('Stage tip: Objections');
  // Beside the chat, not below it
  const chat = await page.getByRole('region', { name: 'Conversation with Kavita Rao' }).boundingBox();
  const aside = await side.boundingBox();
  expect(aside.x).toBeGreaterThan(chat.x + chat.width);
  expect(Math.abs(aside.y - chat.y)).toBeLessThan(5);
  // Only the latest reply can be rated
  await expect(page.getByRole('button', { name: 'Realistic reply', exact: true })).toHaveCount(1);
  await page.screenshot({ path: 'test-results/7e-role-play.png', fullPage: true });
  // The dark theme keeps its own colours
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await page.screenshot({ path: 'test-results/7e-role-play-dark.png', fullPage: true });
});

test('a message streams in, and moves the stage, the sentiment and the concerns', async ({ page }) => {
  let sent;
  await open(page, call(), {
    reply: (route) => {
      sent = route.request().postDataJSON();
      return route.fulfill(sse(['delta', { text: 'That sounds fair. ' }], ['done', {
        turn: turn(4, 'counterpart', 'That sounds fair. What happens next?'),
        session: { status: 'active', stage: 'close', reached: 'close', end_reason: null, learnerTurns: 10, turnCap: 16 },
        mood: { ...MOOD, interest: 4, concerns: MOOD.concerns.map((c) => ({ ...c, resolved: true })) },
      }]));
    },
  });
  await box(page).fill('You decide who sees what.');
  await box(page).press('Enter');
  await expect(page.getByText('You decide who sees what.')).toBeVisible();
  await expect(page.getByText('That sounds fair. What happens next?')).toBeVisible();
  expect(sent).toEqual({ text: 'You decide who sees what.' });
  await expect(box(page)).toHaveValue('');
  await expect(page.getByText('10 of 16 messages used')).toBeVisible();
  await expect(page.getByText('That landed well')).toBeVisible();
  await expect(page.getByText('2 raised · 2 settled')).toBeVisible();
  await expect(stage(page, 'Close')).toHaveAttribute('aria-current', 'step');
  // The long tip is folded away
  const more = page.getByText('written confirmation by Thursday');
  await expect(more).toBeHidden();
  await page.getByText('What if a concern is still open?').click();
  await expect(more).toBeVisible();
});

test('a reply that breaks off gives the text back', async ({ page }) => {
  await open(page, call(), { reply: (route) => route.fulfill(sse(['delta', { text: 'Well' }])) });
  await box(page).fill('A long answer.');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'The reply was interrupted' })).toBeVisible();
  await expect(box(page)).toHaveValue('A long answer.');
  await expect(page.getByRole('log').getByText('A long answer.')).toHaveCount(0);
  await expect(page.getByText('9 of 16 messages used')).toBeVisible();
});

test('few messages left: one line, with the advice folded away', async ({ page }) => {
  await open(page, call({ session: { learnerTurns: 13 } }));
  await expect(page.getByText('3 messages left: move to close.')).toBeVisible();
  const advice = page.locator('.tq-pace').getByText('Propose a concrete next step now');
  await expect(advice).toBeHidden();
  await page.getByText('How do I do that?').click();
  await expect(advice).toBeVisible();
});

test('ending asks first; then the review of the concerns and the scorecard show', async ({ page }) => {
  let ended = false;
  const over = call({
    session: { status: 'finished', end_reason: 'learner_ended' },
    mood: { ...MOOD, review: [{ id: 'O1', text: 'Billing is always late.', status: 'settled', settle: 'x' }, { id: 'O3', text: 'Who else uses it?', status: 'missed', settle: 'A reference customer.' }] },
  });
  const calls = await open(page, () => (ended ? over : call()), { routes: { [`POST ${API}/finish`]: () => { ended = true; return over; } } });
  await page.getByRole('button', { name: 'End conversation' }).click();
  await page.getByRole('button', { name: 'Keep talking' }).click();
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  expect(calls.filter((c) => c.key.endsWith('/finish'))).toHaveLength(0);
  await page.getByRole('button', { name: 'End conversation' }).click();
  await page.getByRole('tooltip').getByRole('button', { name: 'End conversation' }).click();
  await expect(page.getByText('Conversation ended: you ended the conversation.')).toBeVisible();
  await expect(box(page)).toHaveCount(0);
  await expect(page.getByText('1 settled · 0 left open · 1 not uncovered')).toBeVisible();
  await expect(page.getByText('What would settle it: A reference customer.')).toBeVisible();
  await expect(page.getByText('You sent too few messages.')).toBeVisible();
  await expect(stage(page, 'Objections')).toContainText('ended here');
  await expect(page.getByRole('link', { name: 'Back to Practise' })).toHaveAttribute('href', `/learn/programs/${PROG}/roleplay`);
  await page.screenshot({ path: 'test-results/7e-role-play-ended.png', fullPage: true });
});

test('a certification call: the same layout, without mood, sentiment and concerns', async ({ page }) => {
  await open(page, call(CERT));
  await expect(stage(page, 'Objections')).toHaveAttribute('aria-current', 'step');
  await expect(page.getByText('Certification call')).toBeVisible();
  await expect(page.getByText('Realistic buyer')).toHaveCount(0);
  await expect(page.getByRole('img', { name: /Buyer sentiment/ })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Concerns', exact: true })).toHaveCount(0);
  await expect(page.locator('.tq-crumb').getByRole('link', { name: 'Certification' })).toHaveAttribute('href', `/learn/programs/${PROG}/readiness`);
});

test('a failed load says so, and "Try again" loads it', async ({ page }) => {
  let ok = false;
  await open(page, () => (ok ? call() : { status: 500, json: { success: false, message: 'The server is busy.' } }));
  await expect(page.getByRole('alert').filter({ hasText: 'could not be loaded' })).toContainText('The server is busy.');
  ok = true;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Kavita Rao' })).toBeVisible();
});

test.describe('the microphone', () => {
  test('what is said lands in the box, after what was typed', async ({ page }) => {
    await page.addInitScript(() => {
      window.SpeechRecognition = class {
        start() { setTimeout(() => this.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: 'who can see it' }], { isFinal: true })] }), 50); }
        stop() { this.onend(); }
        abort() {}
      };
    });
    await open(page);
    await box(page).fill('Tell me');
    await page.getByRole('button', { name: 'Use the mic' }).click();
    await expect(box(page)).toHaveValue(/^Tell me who can see it/);
    await page.getByRole('button', { name: 'Stop the mic' }).click();
    await expect(page.getByRole('button', { name: 'Use the mic' })).toBeVisible();
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test('nothing scrolls sideways', async ({ page }) => {
    await open(page);
    await expect(box(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: 'test-results/7e-role-play-phone.png', fullPage: true });
  });
});
