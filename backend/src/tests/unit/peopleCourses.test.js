import { test } from 'node:test';
import assert from 'node:assert/strict';
import { courseOption } from '../../services/users/users.service.js';

// G-01: the user forms list each course with whether learners can see it yet

test('courseOption: a course of a published product is live', () => {
  const row = { id: 'pg1', name: 'MeraWork Sales', product_id: 'p1', product: { name: 'MeraWork', status: 'published' } };
  assert.deepEqual(courseOption(row), { id: 'pg1', name: 'MeraWork Sales', product_id: 'p1', product_name: 'MeraWork', live: true });
});

test('courseOption: a course of a draft product is not live', () => {
  const row = { id: 'pg2', name: 'New Sales', product_id: 'p2', product: { name: 'New', status: 'draft' } };
  assert.equal(courseOption(row).live, false);
});

test('courseOption: no product loaded means not live, with no name', () => {
  const out = courseOption({ id: 'pg3', name: 'Orphan', product_id: 'p3' });
  assert.equal(out.live, false);
  assert.equal(out.product_name, null);
});
