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
  sales: 'Sales learning',
  practise: 'Practise',
  cert: 'Certification',
  practising: 'Practising',
  certified: 'Certified',
};

/** G-06: the stages of GET /admin/overview (stageByUser) → the keys of STAGE_LABEL and StagePill. */
export const OVERVIEW_STAGE_PILL = { not_started: 'none', learning: 'learning', sales: 'sales', practise: 'practise', certification: 'cert', certified: 'certified' };
