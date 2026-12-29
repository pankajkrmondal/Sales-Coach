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

/**
 * G-06 (28 Dec 2026): what a course lacks in AI buyers, in words. Learners practise with draft practice buyers too
 * (since 22 Dec), but a certification buyer must be approved, and each certification call needs another one.
 */
export function buyerShortfall(data, certRequired = 1) {
  const buyers = data?.personas || [];
  const cert = buyers.filter((p) => p.is_certification && p.status === 'approved').length;
  const problems = [];
  if (!buyers.some((p) => !p.is_certification && ['approved', 'draft'].includes(p.status))) {
    problems.push('There is no practice buyer, so learners have nobody to practise with and certification opens without practice calls.');
  }
  if (cert < certRequired) {
    problems.push(`Certification needs ${certRequired} approved certification buyer${certRequired === 1 ? '' : 's'}; ${cert} ${cert === 1 ? 'is' : 'are'} approved.`);
  }
  return problems;
}

/**
 * Approved buyer roles, split into those learners can practise with and the rest. As practiseRoles on the server
 * (roleplay.service.js): a draft practice buyer counts too, since 22 Dec; a certification buyer never does.
 */
export function roleCoverage(data) {
  const roles = data?.options?.role || [];
  const practice = (data?.personas || []).filter((p) => ['approved', 'draft'].includes(p.status) && !p.is_certification);
  const covered = roles.map((role) => ({ role, buyers: practice.filter((p) => p.role === role) })).filter((r) => r.buyers.length);
  const missing = roles.filter((role) => !practice.some((p) => p.role === role));
  return { covered, missing };
}

/** G-06: is the course open to learners? A new module of a live course can wait for approval; the course stays open. */
export const isOpen = (product) => product?.step === 'live' || product?.status === 'published';

const some = (n, one) => (n === 1 ? `the ${one}` : `the ${n} ${one}s`);

/** D7: who will see it when these waiting buyers are approved, for the question before it. */
export function approveBuyersText(waiting, live) {
  const cert = waiting.filter((b) => b.is_certification).length;
  const practice = waiting.length - cert;
  return [
    practice && (live ? `Learners already practise with ${some(practice, 'practice buyer')}.` : `Learners practise with ${some(practice, 'practice buyer')} when the course is live.`),
    cert && `Learners meet ${some(cert, 'certification buyer')} in their certification calls ${live ? 'from now on' : 'when the course is live'}.`,
  ]
    .filter(Boolean)
    .join(' ');
}

/** D7: the same for objections. Only buyers are written from them; learners never read the list. */
export const APPROVE_OBJECTIONS = {
  affected: 'Learners do not see this list. AI buyers built from now on can raise these objections in their calls.',
  kept: 'Buyers that are already built stay as they are.',
};
