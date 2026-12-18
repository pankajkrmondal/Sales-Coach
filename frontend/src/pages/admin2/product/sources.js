/** Web pages and documents the app has read for a product, from GET /admin/products/:id/setup. */
export function sourceCounts(setup) {
  const active = (setup?.counts?.sources || []).filter((s) => s.status === 'active');
  const of = (type) => active.filter((s) => s.type === type).reduce((n, s) => n + s.count, 0);
  return { pages: of('website'), docs: of('document') };
}

/** Sum of a { status: count } group, without the statuses in `except`. */
export const total = (byStatus, except = []) =>
  Object.entries(byStatus || {}).reduce((n, [status, count]) => (except.includes(status) ? n : n + count), 0);

/** A module is written when none of its lessons is only planned. */
export const isWritten = (m) => m.lessons.length > 0 && m.lessons.every((l) => l.status !== 'planned');
