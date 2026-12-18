// F-19 step 4: a website that moved. Which old page is which new page (pure parts; no database, no network).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageKey, pairByPath, pairByText, readThenRename, swapRefs, swapUrl } from '../../services/sync/pageMoves.js';

const src = (id, url, content_hash = null) => ({ id, url, content_hash });
const pairs = (map) => Object.fromEntries([...map].map(([to, s]) => [to, s.id]));

test('a new domain: every page is paired by its path', () => {
  const old = [src('a', 'https://old.com/'), src('b', 'https://old.com/pricing'), src('c', 'https://old.com/features/teams/')];
  const listed = ['https://new.com/', 'https://new.com/pricing', 'https://new.com/features/teams/', 'https://new.com/blog-new'];
  assert.deepEqual(pairs(pairByPath(old, listed, 'https://old.com', 'https://new.com')), {
    'https://new.com/': 'a',
    'https://new.com/pricing': 'b',
    'https://new.com/features/teams/': 'c',
  });
});

test('the same site under a new path: site.com/pricing becomes site.com/product/pricing', () => {
  const old = [src('a', 'https://site.com/pricing'), src('b', 'https://site.com/about')];
  const listed = ['https://site.com/product/pricing', 'https://site.com/product/about'];
  assert.deepEqual(pairs(pairByPath(old, listed, 'https://site.com/', 'https://site.com/product/')), {
    'https://site.com/product/pricing': 'a',
    'https://site.com/product/about': 'b',
  });
});

test('www, http or https and a trailing slash do not stop a pair', () => {
  const old = [src('a', 'http://www.old.com/pricing/'), src('b', 'https://old.com/about')];
  const listed = ['https://new.com/pricing', 'https://www.new.com/about/'];
  assert.deepEqual(pairs(pairByPath(old, listed, 'https://www.old.com/', 'http://new.com')), {
    'https://new.com/pricing': 'a',
    'https://www.new.com/about/': 'b',
  });
  assert.deepEqual(pageKey('HTTPS://WWW.Acme.com/Pricing/'), { host: 'acme.com', path: '/Pricing', key: 'acme.com/Pricing' });
});

test('no pair: a page the new site does not list, another site, a page outside the old path, a page still listed', () => {
  const old = [
    src('gone', 'https://old.com/retired'),
    src('other', 'https://elsewhere.com/pricing'),
    src('outside', 'https://site.com/blog/post'),
    src('still', 'https://site.com/docs/pricing'),
  ];
  const listed = ['https://new.com/pricing', 'https://site.com/docs/pricing', 'https://site.com/new/blog/post'];
  assert.equal(pairByPath(old, listed, 'https://old.com', 'https://new.com').size, 0);
  assert.equal(pairByPath(old, listed, 'https://site.com/docs', 'https://site.com/new').size, 0);
  assert.equal(pairByPath(old, listed, null, 'https://new.com').size, 0);
  assert.equal(pairByPath(old, listed, 'not an address', 'https://new.com').size, 0);
});

test('one page moved to a new route: paired by its text', () => {
  const gone = [src('a', 'https://site.com/pricing', 'h1'), src('b', 'https://site.com/old-news', 'h2')];
  const fresh = [{ page: { url: 'https://site.com/plans' }, hash: 'h1' }, { page: { url: 'https://site.com/new-page' }, hash: 'h9' }];
  const out = pairByText(gone, fresh);
  assert.equal(out.length, 1);
  assert.equal(out[0].old.id, 'a');
  assert.equal(out[0].fresh.page.url, 'https://site.com/plans');
});

test('two pages with the same text are not paired, on either side', () => {
  const twoOld = [src('a', 'https://s.com/x', 'same'), src('b', 'https://s.com/y', 'same')];
  assert.deepEqual(pairByText(twoOld, [{ page: { url: 'https://s.com/z' }, hash: 'same' }]), []);
  const twoNew = [{ page: { url: 'https://s.com/z1' }, hash: 'same' }, { page: { url: 'https://s.com/z2' }, hash: 'same' }];
  assert.deepEqual(pairByText([src('a', 'https://s.com/x', 'same')], twoNew), []);
  assert.deepEqual(pairByText([src('a', 'https://s.com/x', null)], [{ page: { url: 'https://s.com/z' }, hash: null }]), []);
});

test('a new address that cannot be read: nothing is renamed', async () => {
  let renamed = 0;
  await assert.rejects(
    readThenRename(
      async () => {
        throw new Error('ENOTFOUND new.com');
      },
      async () => {
        renamed += 1;
      },
    ),
    /ENOTFOUND/,
  );
  assert.equal(renamed, 0);
  const read = await readThenRename(async () => ({ text: 'ok' }), async (r) => {
    renamed += r.text === 'ok' ? 1 : 0;
  });
  assert.deepEqual(read, { text: 'ok' });
  assert.equal(renamed, 1);
});

test('swapping an address leaves the others alone', () => {
  assert.deepEqual(swapUrl(['https://o.com/a', 'https://o.com/b'], 'https://o.com/a', 'https://n.com/a'), { value: ['https://n.com/a', 'https://o.com/b'], changed: true });
  assert.deepEqual(swapUrl(['https://o.com/b'], 'https://o.com/a', 'https://n.com/a'), { value: ['https://o.com/b'], changed: false });
  assert.deepEqual(swapUrl(['https://o.com/a', 'https://n.com/a'], 'https://o.com/a', 'https://n.com/a').value, ['https://n.com/a']);
  assert.equal(swapUrl(undefined, 'x', 'y').changed, false);
  const refs = [{ url: 'https://o.com/a', heading: 'Pricing' }, { url: 'https://o.com/b' }];
  assert.deepEqual(swapRefs(refs, 'https://o.com/a', 'https://n.com/a'), {
    value: [{ url: 'https://n.com/a', heading: 'Pricing' }, { url: 'https://o.com/b' }],
    changed: true,
  });
  assert.equal(swapRefs(refs, 'https://o.com/z', 'https://n.com/z').changed, false);
  assert.equal(swapRefs({}, 'x', 'y').changed, false);
});
