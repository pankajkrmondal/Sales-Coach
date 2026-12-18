/**
 * A website that has moved (F-19 step 4): which old page is which new page.
 *
 * Pure parts only; the rename itself is in pageMoves.service.js. Two ways to pair:
 *   1. by path, when the admin said the website moved: the old page's path under the old
 *      address, put under the new one (old.com/pricing -> new.com/pricing, or
 *      site.com/pricing -> site.com/product/pricing);
 *   2. by identical page text, when exactly one old page and exactly one new page have
 *      that text. This also covers one page that moved in a normal nightly check.
 * A paired page is renamed, not added again, so its lessons keep pointing at it.
 */

/** Host without "www.", lower case, and the path without a trailing slash ('' for the home page). */
export function pageKey(url) {
  const u = new URL(url);
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const path = u.pathname.replace(/\/+$/, '');
  return { host, path, key: `${host}${path}` };
}

/**
 * @param {{ id: string, url: string }[]} oldSources - the product's active website pages
 * @param {string[]} listedUrls - what the website lists now
 * @param {string} movedFrom - the old website address
 * @param {string} newBase - the new website address
 * @returns {Map<string, object>} new address -> old source
 */
export function pairByPath(oldSources, listedUrls, movedFrom, newBase) {
  const pairs = new Map();
  if (!movedFrom || !newBase) return pairs;
  let from;
  let to;
  try {
    from = pageKey(movedFrom);
    to = pageKey(newBase);
  } catch {
    return pairs;
  }
  const listed = new Map();
  for (const url of listedUrls) {
    try {
      listed.set(pageKey(url).key, url);
    } catch {
      /* not an address */
    }
  }
  const listedExact = new Set(listedUrls);
  for (const source of oldSources) {
    if (!source.url || listedExact.has(source.url)) continue; // still listed: it did not move
    let k;
    try {
      k = pageKey(source.url);
    } catch {
      continue;
    }
    if (k.host !== from.host) continue;
    if (from.path && k.path !== from.path && !k.path.startsWith(`${from.path}/`)) continue;
    const rest = k.path.slice(from.path.length);
    const url = listed.get(`${to.host}${to.path}${rest}`);
    if (!url || url === source.url || pairs.has(url)) continue;
    pairs.set(url, source);
  }
  return pairs;
}

/**
 * Pairs by text: only a hash found exactly once among the old pages and exactly once among
 * the new ones. Two pages with the same text are never paired.
 * @param {{ content_hash: string }[]} oldPages - old pages the website no longer lists
 * @param {{ hash: string }[]} freshPages - new pages that were read and have no pair yet
 * @returns {{ old: object, fresh: object }[]}
 */
export function pairByText(oldPages, freshPages) {
  const count = (list, hashOf) =>
    list.reduce((m, x) => {
      const h = hashOf(x);
      if (h) m.set(h, (m.get(h) || 0) + 1);
      return m;
    }, new Map());
  const oldCount = count(oldPages, (s) => s.content_hash);
  const freshCount = count(freshPages, (f) => f.hash);
  const byHash = new Map(oldPages.filter((s) => s.content_hash && oldCount.get(s.content_hash) === 1).map((s) => [s.content_hash, s]));
  return freshPages
    .filter((f) => f.hash && freshCount.get(f.hash) === 1 && byHash.has(f.hash))
    .map((f) => ({ old: byHash.get(f.hash), fresh: f }));
}

/** Replaces one address in a list of addresses. `changed` is false when it was not there. */
export function swapUrl(list, from, to) {
  if (!Array.isArray(list) || !list.includes(from)) return { value: list, changed: false };
  return { value: [...new Set(list.map((u) => (u === from ? to : u)))], changed: true };
}

/** Replaces one address in a [{ url }] list, keeping the other fields. */
export function swapRefs(refs, from, to) {
  if (!Array.isArray(refs) || !refs.some((r) => r?.url === from)) return { value: refs, changed: false };
  return { value: refs.map((r) => (r?.url === from ? { ...r, url: to } : r)), changed: true };
}

/**
 * Reads the new page first and renames only when that worked. If the new address
 * cannot be read, the error goes up and nothing is renamed.
 */
export async function readThenRename(read, rename) {
  const result = await read();
  await rename(result);
  return result;
}
