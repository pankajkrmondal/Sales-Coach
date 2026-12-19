// G-03 (19 Dec 2026): default customer roles, objection groups and buyer presets for every product.
// Pure helpers only (no database, no AI).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { effectiveSettings, loadProductData } from '../../services/products/productData.js';
import { DEFAULT_OBJECTION_GROUPS, DEFAULT_PERSONAS, DEFAULT_SEGMENTS, productDefault } from '../../services/products/productDefaults.js';
import { competitorGroupsFor, objectionGroupsFor, stepsBeforeCourse } from '../../services/products/onboarding.service.js';
import { groupQuery, passagesBySource, segmentQuery } from '../../services/products/material.service.js';
import { materialText } from '../../services/segments/segmentProfile.service.js';
import { hasPages } from '../../services/objections/objectionLibrary.service.js';
import { newObjectionCount, presetReadiness, presetStates, replacedBuyers } from '../../services/roleplay/presets.js';
import { combinationHash } from '../../services/roleplay/persona.service.js';

const fresh = { slug: 'no-such-product', settings: {} };

test('a product with no saved list and no data file gets the defaults (origin default)', () => {
  assert.deepEqual(loadProductData(fresh, 'segments', []).map((s) => s.name), ['CEO', 'CFO', 'CHRO', 'CIO/CTO', 'COO']);
  assert.equal(loadProductData(fresh, 'personas', []).length, 8);
  assert.deepEqual(loadProductData(fresh, 'objection-groups', null).groups.map((g) => g.key), ['trust', 'pricing', 'adoption', 'proof']);
  const { settings, origin } = effectiveSettings(fresh);
  assert.equal(origin.segments, 'default');
  assert.equal(origin.objection_groups, 'default');
  assert.equal(origin.personas, 'default');
  assert.equal(origin.facts, 'none'); // parts without a default stay as they were
  assert.equal(settings.facts, null);
  assert.equal(settings.personas.filter((p) => p.is_certification).length, 3);
});

test('MeraWork keeps its data files and a saved list wins; scripts that pass a slug get the file only', () => {
  const merawork = { slug: 'merawork', settings: {} };
  const { origin, settings } = effectiveSettings(merawork);
  assert.equal(origin.segments, 'file');
  assert.equal(origin.personas, 'file');
  assert.equal(settings.segments.length, 19);
  const saved = { slug: 'no-such-product', settings: { personas: [{ key: 'x', role: 'CEO' }] } };
  assert.deepEqual(loadProductData(saved, 'personas', []), [{ key: 'x', role: 'CEO' }]);
  assert.equal(effectiveSettings(saved).origin.personas, 'saved');
  assert.deepEqual(loadProductData('no-such-product', 'personas', []), []);
});

test('the defaults are copies: changing one product\'s list does not change the next', () => {
  const a = productDefault('personas');
  a[0].role = 'Changed';
  a.push({ key: 'extra' });
  assert.equal(productDefault('personas')[0].role, 'CEO');
  assert.equal(productDefault('personas').length, DEFAULT_PERSONAS.length);
  assert.equal(productDefault('course'), null);
  assert.ok(Object.isFrozen(DEFAULT_SEGMENTS) && Object.isFrozen(DEFAULT_OBJECTION_GROUPS));
});

test('default customers and groups have no pages; every preset role is a default customer role', () => {
  assert.ok(DEFAULT_SEGMENTS.every((s) => s.dimension === 'role' && !s.url));
  assert.ok(DEFAULT_OBJECTION_GROUPS.groups.every((g) => !hasPages(g)));
  const roles = new Set(DEFAULT_SEGMENTS.map((s) => s.name));
  assert.ok(DEFAULT_PERSONAS.every((p) => roles.has(p.role)));
  // One practice buyer per role, so learners see all five roles
  assert.deepEqual([...new Set(DEFAULT_PERSONAS.filter((p) => !p.is_certification).map((p) => p.role))].sort(), [...roles].sort());
  assert.equal(hasPages({ urls: ['https://x.com/a'] }), true);
  assert.equal(hasPages({ url_prefix: 'https://x.com/case-studies/' }), true);
});

test('competitor groups: one per top competitor, up to the maximum, not twice', () => {
  const template = DEFAULT_OBJECTION_GROUPS.competitor_groups;
  const groups = competitorGroupsFor(template, ['Time Doctor', ' Hubstaff ', '', 'time doctor', 'ActivTrak', 'Fourth']);
  assert.deepEqual(groups.map((g) => g.key), ['competitor:time-doctor', 'competitor:hubstaff', 'competitor:activtrak']);
  assert.equal(groups[0].label, 'Competitor: Time Doctor');
  assert.match(groups[0].focus, /"we already use Time Doctor"/);
  assert.doesNotMatch(groups[0].focus, /\{\{competitor\}\}/);
  assert.equal(groups[1].competitor, 'Hubstaff');
  // A competitor with its own group (MeraWork's file) is not added again
  assert.deepEqual(competitorGroupsFor(template, ['Hubstaff', 'X'], [{ key: 'competitor:hubstaff' }]).map((g) => g.key), ['competitor:x']);
  assert.deepEqual(competitorGroupsFor({ ...template, max: 1 }, ['A', 'B']).length, 1);
  assert.deepEqual(competitorGroupsFor(null, ['A']), []);
});

test('objection groups: competitor groups first, then the own groups, then segment groups for dimensions with pages', () => {
  const groups = objectionGroupsFor(productDefault('objection-groups'), [], { competitors: ['Acme'] });
  assert.deepEqual(groups.map((g) => g.key), ['competitor:acme', 'trust', 'pricing', 'adoption', 'proof']);
  const withPages = objectionGroupsFor(productDefault('objection-groups'), ['industry'], { competitors: [] });
  assert.deepEqual(withPages.map((g) => g.key), ['trust', 'pricing', 'adoption', 'proof', 'segments:industry']);
  // MeraWork's groups have no template: unchanged
  const merawork = loadProductData({ slug: 'merawork', settings: {} }, 'objection-groups', null);
  assert.equal(objectionGroupsFor(merawork, [], { competitors: ['Anyone'] }).length, merawork.groups.length);
});

test('a new product\'s build writes the customer profiles and the objections', () => {
  // courseReadiness for a product on the defaults: 5 listed customers, no profile, 4+ groups, no objection
  assert.deepEqual(stepsBeforeCourse({ passages: 0, segmentPages: 5, profiles: 0, objectionGroups: 4, objections: 0 }), ['ingest', 'segments', 'objections']);
});

test('material passages are grouped by their page or document, best first; passages without a URL are left out', () => {
  const sources = passagesBySource([
    { content: 'Pricing starts at $5.', metadata: { url: 'https://x.com/pricing', title: 'Pricing' } },
    { content: 'Data stays in India.', metadata: { url: 'doc://1/security.pdf' } },
    { content: 'Annual plans save 20%.', metadata: { url: 'https://x.com/pricing', title: 'Pricing' } },
    { content: 'No URL here.', metadata: {} },
    { content: '   ', metadata: { url: 'https://x.com/empty' } },
  ]);
  assert.deepEqual(sources.map((s) => s.url), ['https://x.com/pricing', 'doc://1/security.pdf']);
  assert.equal(sources[0].body, 'Pricing\n\nPricing starts at $5.\n\nAnnual plans save 20%.');
  assert.equal(sources[1].body, 'Data stays in India.');
  assert.equal(materialText(sources), '<passage url="https://x.com/pricing">\nPricing\n\nPricing starts at $5.\n\nAnnual plans save 20%.\n</passage>\n\n<passage url="doc://1/security.pdf">\nData stays in India.\n</passage>');
});

test('search texts name the customer or the group', () => {
  assert.match(segmentQuery('Acme', 'role', 'CFO'), /^Acme for a CFO: /);
  assert.match(segmentQuery('Acme', 'industry', 'Finance'), /buyers in industry "Finance"/);
  assert.equal(groupQuery({ label: 'Trust', focus: 'Is our data safe?' }), 'Trust. Is our data safe?');
});

const PROGRAM = '00000000-0000-0000-0000-000000000001';

test('preset states: built, waiting for a profile, or to do', () => {
  const presets = [
    { key: 'practice-ceo', role: 'CEO', employees: 100 },
    { key: 'cert-ceo', role: 'CEO', employees: 100, is_certification: true },
    { key: 'practice-cfo', role: 'CFO', employees: 60 },
    { key: 'practice-coo-fin', role: 'COO', industry: 'Finance', employees: 300 },
  ];
  const approvedSegments = [{ dimension: 'role', name: 'CEO' }, { dimension: 'role', name: 'COO' }];
  const built = { id: 'p1', name: 'Asha Rao', status: 'draft', is_certification: false, combination_hash: combinationHash(PROGRAM, presets[0]) };
  // The certification buyer with the same combination is a different buyer; a retired one does not count
  const retired = { id: 'p2', name: 'Old', status: 'retired', is_certification: true, combination_hash: combinationHash(PROGRAM, presets[1]) };
  const states = presetStates({ programId: PROGRAM, presets, approvedSegments, personas: [built, retired] });
  assert.deepEqual(states.map((s) => s.state), ['built', 'todo', 'waiting', 'waiting']);
  assert.deepEqual(states[0].persona, { id: 'p1', name: 'Asha Rao', status: 'draft' });
  assert.equal(states[1].is_certification, true);
  assert.equal(states[2].reason, 'Approve the CFO profile first (Review, part 2).');
  assert.equal(states[3].reason, 'Approve the industry "Finance" profile first (Review, part 2).');
  const both = presetStates({ programId: PROGRAM, presets: [{ key: 'x', role: 'CTO', industry: 'Finance' }], approvedSegments: [], personas: [] });
  assert.equal(both[0].reason, 'Approve the CTO and industry "Finance" profiles first (Review, part 2).');
  const noRole = presetStates({ programId: PROGRAM, presets: [{ key: 'y', role: ' ' }], approvedSegments: [], personas: [] });
  assert.equal(noRole[0].state, 'waiting');
});

test('Build the AI buyers is ready only with 3 approved objections and a preset it can build', () => {
  const s = (state) => ({ state });
  assert.deepEqual(presetReadiness({ approvedObjections: 2, states: [s('todo')] }), { todo: 1, waiting: 0, built: 0, ready: false, reason: 'Approve at least 3 objections first (Review, part 2).' });
  assert.equal(presetReadiness({ approvedObjections: 5, states: [s('waiting'), s('built')] }).reason, 'Approve the customer roles first (Review, part 2).');
  assert.equal(presetReadiness({ approvedObjections: 5, states: [s('built')] }).reason, 'Every buyer preset is built.');
  assert.match(presetReadiness({ approvedObjections: 5, states: [] }).reason, /no buyer presets/);
  const ready = presetReadiness({ approvedObjections: 3, states: [s('todo'), s('waiting'), s('built')] });
  assert.deepEqual(ready, { todo: 1, waiting: 1, built: 1, ready: true, reason: null });
});

test('new objections since a buyer was built, and the buyer a fresh version replaces', () => {
  const builtAt = '2026-12-10T10:00:00Z';
  assert.equal(newObjectionCount(builtAt, ['2026-12-09T00:00:00Z', '2026-12-11T00:00:00Z', '2026-12-12T00:00:00Z', null]), 2);
  assert.equal(newObjectionCount(builtAt, []), 0);

  const old = { id: 'a', name: 'Asha', status: 'approved', is_certification: false, combination_hash: 'h1', created_at: '2026-12-01' };
  const fresher = { id: 'b', name: 'Bela', status: 'draft', is_certification: false, combination_hash: 'h1', created_at: '2026-12-15' };
  const certDraft = { id: 'c', name: 'Chen', status: 'draft', is_certification: true, combination_hash: 'h1', created_at: '2026-12-15' };
  const otherDraft = { id: 'd', name: 'Dev', status: 'draft', is_certification: false, combination_hash: 'h2', created_at: '2026-12-15' };
  const map = replacedBuyers([old, fresher, certDraft, otherDraft]);
  assert.deepEqual(map.get('b'), { id: 'a', name: 'Asha' });
  assert.equal(map.has('c'), false); // a certification draft does not replace a practice buyer
  assert.equal(map.has('d'), false);
  assert.equal(map.has('a'), false);
});
