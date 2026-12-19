// G-04 (19 Dec 2026): the admin's mood and short prompt on an AI buyer.
// Pure helpers only (no database, no AI).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adminPromptNote, buyerSystemPrompt, difficultyNote } from '../../services/roleplay/buyer.js';
import { cleanAdminPrompt, specText, storedCardSchema } from '../../services/roleplay/persona.service.js';
import { sessionDifficulty } from '../../services/roleplay/roleplay.service.js';
import { replacedBuyers } from '../../services/roleplay/presets.js';
import { publicPersona } from '../../ai/schemas/persona.js';

const card = {
  name: 'Ravi Menon',
  title: 'CFO',
  company: { name: 'Acme Widgets', industry: 'Retail', employees: 300, team_setup: 'Office', about: 'Sells widgets.' },
  scenario_brief: 'A short brief.',
  situation: 'Growing.',
  current_tools: 'Sheets',
  pains: ['Lost hours'],
  goals: ['Save time'],
  success_measures: ['Hours saved'],
  budget_and_process: 'Tight',
  personality: 'Direct',
  company_facts: ['300 staff'],
  hidden_objections: [1, 2, 3].map((n) => ({ objection_id: `O${n}`, raise_as: `Concern ${n}`, when: 'Early', satisfied_when: `Proof ${n}` })),
  next_step_conditions: 'Sees a demo.',
};

test('the buyer\'s mood wins in practice; without one, the learner\'s pick; certification is always Realistic', () => {
  assert.equal(sessionDifficulty({ mode: 'practice', card: { mood: 'tough' }, asked: 'easy' }), 'tough');
  assert.equal(sessionDifficulty({ mode: 'practice', card: { mood: 'easy' }, asked: 'realistic' }), 'easy');
  assert.equal(sessionDifficulty({ mode: 'practice', card: {}, asked: 'easy' }), 'easy');
  assert.equal(sessionDifficulty({ mode: 'practice', card: {}, asked: 'nonsense' }), 'realistic');
  assert.equal(sessionDifficulty({ mode: 'practice', card: { mood: 'angry' }, asked: 'tough' }), 'tough'); // not a mood: the pick
  assert.equal(sessionDifficulty({ mode: 'practice', card: null, asked: undefined }), 'realistic');
  assert.equal(sessionDifficulty({ mode: 'certification', card: { mood: 'tough' }, asked: 'easy' }), 'realistic');
  // The chosen mood still reaches the buyer through the existing note
  assert.match(difficultyNote(sessionDifficulty({ mode: 'practice', card: { mood: 'tough' } })), /sceptical/);
});

test('the short prompt goes at the end of the buyer\'s system prompt; none adds nothing', () => {
  assert.equal(adminPromptNote(''), '');
  assert.equal(adminPromptNote('   '), '');
  assert.equal(adminPromptNote(undefined), '');
  const note = adminPromptNote('  Asks twice\nwhere the data is stored. ');
  assert.match(note, /# How your admin wants you to play this buyer/);
  assert.match(note, /Asks twice where the data is stored\./);
  assert.match(note, /always write the state line/);
  assert.equal(adminPromptNote('x'.repeat(800)).includes('x'.repeat(501)), false); // at most 500 characters

  const plain = buyerSystemPrompt({ program: {}, product: { name: 'P' }, persona: { card } });
  const withPrompt = buyerSystemPrompt({ program: {}, product: { name: 'P' }, persona: { card: { ...card, prompt: 'Sceptical about privacy.' } } });
  assert.equal(plain.system.includes('How your admin wants you'), false);
  assert.ok(withPrompt.system.startsWith(plain.system));
  assert.ok(withPrompt.system.endsWith(adminPromptNote('Sceptical about privacy.')));
  assert.equal(withPrompt.promptVersion, plain.promptVersion);
});

test('the build is told the mood (practice only) and the short prompt', () => {
  const spec = { role: 'CFO', industry: null, size: null, team: null, need: null, employees: 300 };
  const base = specText(spec, { isCertification: false });
  assert.equal(base.includes('Mood in practice calls'), false);
  assert.equal(base.includes("admin's prompt"), false);

  const practice = specText(spec, { isCertification: false, mood: 'tough', prompt: 'Burnt by a failed rollout last year.' });
  assert.match(practice, /Mood in practice calls: tough: rushed and sceptical/);
  assert.match(practice, /The admin's prompt for this buyer .*: Burnt by a failed rollout last year\./);

  const cert = specText(spec, { isCertification: true, mood: 'tough', prompt: 'Asks for references.' });
  assert.equal(cert.includes('Mood in practice calls'), false); // certification calls are always Realistic
  assert.match(cert, /Asks for references\./);
  assert.equal(specText(spec, { isCertification: false, mood: 'angry' }).includes('Mood'), false);
});

test('the stored card keeps the mood and the prompt, and refuses a bad mood or a long prompt', () => {
  const ok = storedCardSchema.safeParse({ ...card, mood: 'easy', prompt: '  Friendly but busy.  ' });
  assert.equal(ok.success, true);
  assert.equal(ok.data.mood, 'easy');
  assert.equal(ok.data.prompt, 'Friendly but busy.');
  assert.equal(storedCardSchema.safeParse(card).success, true); // both are optional
  assert.equal(storedCardSchema.safeParse({ ...card, mood: 'angry' }).success, false);
  assert.equal(storedCardSchema.safeParse({ ...card, prompt: 'x'.repeat(501) }).success, false);

  assert.equal(cleanAdminPrompt('  a\n\n b  '), 'a b');
  assert.equal(cleanAdminPrompt(null), '');
  assert.equal(cleanAdminPrompt('x'.repeat(600)).length, 500);
});

test('a draft replaces an approved buyer only when it plays the same way', () => {
  const at = (d) => `2026-12-${String(d).padStart(2, '0')}T10:00:00Z`;
  const old = { id: 'a', name: 'Asha', status: 'approved', is_certification: false, combination_hash: 'h1', created_at: at(10), card: { mood: 'realistic', prompt: 'Busy.' } };
  const same = { id: 'b', name: 'Bela', status: 'draft', is_certification: false, combination_hash: 'h1', created_at: at(15), card: { mood: 'realistic', prompt: ' Busy. ' } };
  const tougher = { id: 'c', name: 'Chen', status: 'draft', is_certification: false, combination_hash: 'h1', created_at: at(15), card: { mood: 'tough', prompt: 'Busy.' } };
  const otherPrompt = { id: 'd', name: 'Dev', status: 'draft', is_certification: false, combination_hash: 'h1', created_at: at(15), card: { mood: 'realistic', prompt: 'Asks for proof.' } };
  const map = replacedBuyers([old, same, tougher, otherPrompt]);
  assert.deepEqual(map.get('b'), { id: 'a', name: 'Asha' });
  assert.equal(map.has('c'), false);
  assert.equal(map.has('d'), false);

  // Buyers from before G-04 (no card mood or prompt) behave as before
  const before = { id: 'e', name: 'Esha', status: 'approved', is_certification: false, combination_hash: 'h2', created_at: at(1) };
  const fresh = { id: 'f', name: 'Farah', status: 'draft', is_certification: false, combination_hash: 'h2', created_at: at(2), card: {} };
  assert.deepEqual(replacedBuyers([before, fresh]).get('f'), { id: 'e', name: 'Esha' });

  // Certification buyers have no mood: one left in the card does not count
  const certOld = { id: 'g', name: 'Gita', status: 'approved', is_certification: true, combination_hash: 'h3', created_at: at(1), card: { mood: 'tough' } };
  const certNew = { id: 'h', name: 'Hari', status: 'draft', is_certification: true, combination_hash: 'h3', created_at: at(2), card: {} };
  assert.deepEqual(replacedBuyers([certOld, certNew]).get('h'), { id: 'g', name: 'Gita' });
});

test('learners see the mood of a practice buyer, never the short prompt', () => {
  const pub = publicPersona({ id: 'x', role: 'CFO', is_certification: false, card: { ...card, mood: 'tough', prompt: 'Secret instructions.' } });
  assert.equal(pub.mood, 'tough');
  assert.equal(JSON.stringify(pub).includes('Secret instructions.'), false);
  assert.equal(publicPersona({ id: 'x', role: 'CFO', card }).mood, null);
  assert.equal(publicPersona({ id: 'x', role: 'CFO', is_certification: true, card: { ...card, mood: 'tough' } }).mood, null);
});
