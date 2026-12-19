// F-21 step 6: Sales training content is found by the product's slug, so renaming the product keeps it.
// G-02: every other product gets the default, with its name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { salesContentFor, salesOrigin } from '../../services/learner/salesContent.js';

test('sales training (F-21): found by slug, from a product or the slug itself', () => {
  assert.equal(salesContentFor({ slug: 'merawork', name: 'MeraWork' })?.SLUG, 'merawork');
  assert.equal(salesContentFor('merawork')?.SLUG, 'merawork');
});

test('sales training (F-21): a renamed product keeps it; the name alone no longer matches', () => {
  assert.ok(salesContentFor({ slug: 'merawork', name: 'MeraWork Pro' }));
  // RETIRED (G-02, 19 Dec 2026): another slug now gets the default, not null. Replaced below.
  // assert.equal(salesContentFor({ slug: 'acme', name: 'MeraWork' }), null);
  const other = salesContentFor({ slug: 'acme', name: 'MeraWork' });
  assert.equal(other.SLUG, null);
  assert.equal(other.ORIGIN, 'default');
});

test('sales training (F-21): no product, no slug or another slug gives none', () => {
  // RETIRED (G-02, 19 Dec 2026): `{ name: 'MeraWork' }` is a product, so it now gets the default. Replaced below.
  // for (const p of [null, undefined, {}, { name: 'MeraWork' }, '', 'Merawork', 'merawork-2']) assert.equal(salesContentFor(p), null);
  // No product, or a bare slug with no file of its own (the default needs the product's name)
  for (const p of [null, undefined, {}, '', 'Merawork', 'merawork-2']) assert.equal(salesContentFor(p), null);
  assert.equal(salesContentFor({ name: 'MeraWork' })?.ORIGIN, 'default');
});

test('sales training (G-02): every product without its own file gets the default, with its name', () => {
  const acme = salesContentFor({ slug: 'acme', name: 'Acme' });
  assert.equal(acme.ORIGIN, 'default');
  assert.equal(acme.PRODUCT, 'Acme');
  assert.equal(acme.BASICS.topics.length, 5);
  assert.equal(salesContentFor({ slug: 'acme', name: 'Acme' }), acme, 'built once per name');
  assert.equal(salesContentFor({ slug: 'beta', name: 'Beta Tool' }).PRODUCT, 'Beta Tool');
});

test('sales training (G-02): origin is file for its own content, default otherwise', () => {
  assert.equal(salesOrigin(salesContentFor({ slug: 'merawork', name: 'MeraWork' })), 'file');
  assert.equal(salesOrigin(salesContentFor({ slug: 'acme', name: 'Acme' })), 'default');
  assert.equal(salesOrigin(null), null);
});
