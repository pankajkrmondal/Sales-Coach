// Doc 15, Phase 6 (option A): module and lesson counts per module kind for the product page sections.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countByKind } from '../../services/products/productAdmin.service.js';

test('counts modules and lessons by status for each kind', () => {
  const counts = countByKind([
    { kind: 'product', status: 'published', lessons: [{ status: 'approved' }, { status: 'approved' }] },
    { kind: 'segment', status: 'published', lessons: [{ status: 'approved' }] },
    { kind: 'skills', status: 'published', lessons: [{ status: 'approved' }, { status: 'draft' }] },
    { kind: 'skills', status: 'draft', lessons: [{ status: 'planned' }] },
  ]);
  assert.deepEqual(counts, {
    product: { modules: { published: 1 }, lessons: { approved: 2 } },
    segment: { modules: { published: 1 }, lessons: { approved: 1 } },
    skills: { modules: { published: 1, draft: 1 }, lessons: { approved: 1, draft: 1, planned: 1 } },
  });
});

test('a module without a kind counts as product learning; no modules gives no kinds', () => {
  assert.deepEqual(countByKind([{ status: 'draft', lessons: [] }]), { product: { modules: { draft: 1 }, lessons: {} } });
  assert.deepEqual(countByKind([]), {});
});
