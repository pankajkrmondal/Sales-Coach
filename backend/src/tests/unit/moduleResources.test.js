import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyResource, moduleResources } from '../../services/learner/moduleResources.js';

test('classifies links by address and title', () => {
  assert.equal(classifyResource('https://x.com/book-a-demo').type, 'demo');
  assert.equal(classifyResource('https://youtu.be/abc').type, 'video');
  assert.equal(classifyResource('https://x.com/download').type, 'download');
  assert.equal(classifyResource('https://x.com/pricing').type, 'pricing');
  assert.equal(classifyResource('https://x.com/features').type, 'page');
});

test('module links first, plus at most two product-wide demo or video pages; no documents or duplicates', () => {
  const pages = [
    { url: 'https://x.com/features', title: 'Features' },
    { url: 'https://x.com/demo', title: 'Book a demo' },
    { url: 'https://x.com/videos/tour', title: 'Product tour' },
    { url: 'https://x.com/webinar', title: 'Webinar' },
    { url: 'https://x.com/about', title: 'About' },
  ];
  const r = moduleResources(['https://x.com/features', 'doc://1/file.pdf', 'https://x.com/features'], pages);
  assert.deepEqual(r.map((x) => x.url).sort(), ['https://x.com/demo', 'https://x.com/features', 'https://x.com/videos/tour']);
  assert.equal(r[0].type, 'demo'); // demos and videos come first
});
