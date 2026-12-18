/**
 * Utility functions extracted from prototype's data.js and selectors.js.
 * These are used by the TrainIQ design system components and admin shell.
 */

/** "Asha Rao" gives "AR"; an empty name gives nothing. */
export function initials(name) {
  return (name || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

export const STAGE_LABEL = {
  learning: 'Learning',
  practise: 'Practise',
  cert: 'Certification',
  certified: 'Certified',
  none: 'Not started',
};

export function roleLabel(role) {
  const labels = {
    learner: 'Learner',
    sales_manager: 'Sales Manager',
    product_manager: 'Product Manager',
    company_admin: 'Company Admin',
    super_admin: 'Super Admin',
  };
  return labels[role] || String(role || '').replace(/_/g, ' ');
}
