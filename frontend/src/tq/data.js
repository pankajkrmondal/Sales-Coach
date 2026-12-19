/** TrainIQ design system constants for the admin shell. */

export const ROLE_LABEL = {
  super_admin: 'Super Admin',
  company_admin: 'Company Admin',
  learner: 'User',
  sales_manager: 'Sales Manager',
  product_manager: 'Product Manager',
};

export const BETA_ROLES = ['sales_manager', 'product_manager'];

export const STAGE_LABEL = {
  none: 'Not started',
  learning: 'Learning',
  // F-23: the six stages of the admin Home (pill keys of the st-* styles in tq.css)
  sales: 'Sales training',
  practise: 'Practise',
  cert: 'Certification',
  practising: 'Practising',
  certified: 'Certified',
};
