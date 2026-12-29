/**
 * 8A (29 Dec 2026): the old admin is switched off. This finds the new page for an address of it, so that bookmarks
 * and links in old emails still work. `path` is what follows /admin/classic/, `search` the part after the "?".
 */
const PAGES = {
  users: '/admin/people',
  teams: '/admin/people?tab=teams',
  signups: '/admin/people?status=pending',
  activity: '/admin/activity-log',
  companies: '/admin/companies',
  'ai-cost': '/admin/ai-cost',
  settings: '/admin/settings',
  // Parts of "the last product": the person chooses the product now
  products: '/admin/products',
  course: '/admin/products',
  personas: '/admin/products',
  'content-review': '/admin/products',
  'website-updates': '/admin/products',
  certificates: '/admin/products',
};

/** The part of the old review page (?sub=) and the view of the product page that has it now. */
const VIEWS = { learning: 'course', roleplay: 'buyers', content: 'review', updates: 'update', certificates: 'update' };

export function newAddress(path = '', search = '') {
  const [page, productId] = path.split('/').filter(Boolean);
  if (page === 'products' && productId) {
    const view = VIEWS[new URLSearchParams(search).get('sub')];
    return `/admin/products/${productId}${view ? `?view=${view}` : ''}`;
  }
  return PAGES[page] || '/admin';
}
