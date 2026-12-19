import api from '../../../../services/api.js';

/**
 * F-25: the product's AI buyers and objections, with the same keys and answers as BuyerList and ObjectionList
 * (['buyers', id], ['objections', id]), so the AI buyers tab, Edit course and Review share one cache.
 */
export const buyersQuery = (productId) => ({
  queryKey: ['buyers', productId],
  queryFn: async () => (await api.get(`/admin/products/${productId}/personas`)).data,
  retry: false,
  // G-03: follow Build the AI buyers while it runs
  refetchInterval: buyersPoll,
});

/** G-03: how often the buyers list is fetched again: every 4 s while Build the AI buyers runs. */
export const BUYERS_POLL_MS = 4000;
export const buyersPoll = (q) => (q.state.data?.build?.busy ? BUYERS_POLL_MS : false);

export const objectionsQuery = (productId) => ({
  queryKey: ['objections', productId],
  queryFn: async () => (await api.get(`/admin/products/${productId}/objections`)).data,
});

/** Approved buyer roles, split into those learners can practise with (an approved practice buyer) and the rest. */
export function roleCoverage(data) {
  const roles = data?.options?.role || [];
  const practice = (data?.personas || []).filter((p) => p.status === 'approved' && !p.is_certification);
  const covered = roles.map((role) => ({ role, buyers: practice.filter((p) => p.role === role) })).filter((r) => r.buyers.length);
  const missing = roles.filter((role) => !practice.some((p) => p.role === role));
  return { covered, missing };
}
