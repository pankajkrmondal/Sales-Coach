/**
 * G-03 (19 Dec 2026): the customer roles, objection groups and AI buyer presets every product
 * starts with: MeraWork's lists, made product-neutral and without web pages.
 *
 * They are the third fallback in productData.js: the saved setting, else the product's data
 * file (MeraWork), else these. Nothing is copied into a product, so a change here reaches every
 * product that has not saved its own list. Pure: no database, no AI.
 *
 * With no pages, the AI writes each customer profile and each objection group from a search of
 * the product's own material (website, documents, pasted text): see material.service.js.
 */

/** Customer roles (dimension "role"), no page each. */
export const DEFAULT_SEGMENTS = Object.freeze(
  ['CEO', 'CFO', 'CHRO', 'CIO/CTO', 'COO'].map((name) => Object.freeze({ dimension: 'role', name, url: null })),
);

/**
 * Objection groups without pages. `competitor_groups` adds one group per top competitor in
 * "What the AI knows" (products.settings.facts.top_competitors), up to `max`; see
 * onboarding.service.js objectionGroupsFor.
 */
export const DEFAULT_OBJECTION_GROUPS = Object.freeze({
  groups: [
    {
      key: 'trust',
      label: 'Trust: privacy, security, compliance and data',
      focus: '"Is our data safe?", "Is it allowed for us?", "Where is our data stored?", who can see what, data retention, certifications, pushback from staff.',
      urls: [],
      target: '10 to 14',
    },
    {
      key: 'pricing',
      label: 'Price, plans, trial and return on investment',
      focus: '"Too expensive", "we only need part of it", "what does it cost for our team", trial, cancellation and refunds, support levels, ROI.',
      urls: [],
      target: '10 to 14',
    },
    {
      key: 'adoption',
      label: 'Adoption, rollout and setup',
      focus: '"It will be hard to roll out", "our IT team has no time", setup effort, how long until the first results, user acceptance, integrations with existing tools.',
      urls: [],
      target: '10 to 14',
    },
    {
      key: 'proof',
      label: 'Proof: does it work for companies like ours?',
      focus: 'Sceptical buyers: "does this actually improve anything?", "show me a company like us", "what results do customers get?". Answer with the case studies and customer results in the material.',
      urls: [],
      target: '10 to 16',
    },
  ],
  competitor_groups: {
    focus: 'Objections from buyers who use or are considering {{competitor}}: "we already use {{competitor}}", price, features, what {{competitor}} does that we do not, switching effort.',
    target: '10 to 14',
    max: 3,
  },
});

/**
 * Buyer presets: one practice buyer per role, so learners see all five roles (F-21: a role shows
 * only with an approved practice buyer), and MeraWork's three certification buyers. Role and
 * company size only: the AI picks an industry and a team that fit.
 */
export const DEFAULT_PERSONAS = Object.freeze([
  { key: 'practice-ceo', label: 'Practice: CEO of a ~100-employee company', role: 'CEO', employees: 100, is_certification: false },
  { key: 'practice-cfo', label: 'Practice: CFO of a ~60-employee company', role: 'CFO', employees: 60, is_certification: false },
  { key: 'practice-chro', label: 'Practice: HR head of a ~1,000-employee company', role: 'CHRO', employees: 1000, is_certification: false },
  { key: 'practice-cio-cto', label: 'Practice: IT head of a ~1,200-employee company', role: 'CIO/CTO', employees: 1200, is_certification: false },
  { key: 'practice-coo', label: 'Practice: COO of a ~300-employee company', role: 'COO', employees: 300, is_certification: false },
  { key: 'cert-ceo', label: 'Certification: CEO of a ~100-employee company', role: 'CEO', employees: 100, is_certification: true },
  { key: 'cert-chro', label: 'Certification: HR head of a ~1,000-employee company', role: 'CHRO', employees: 1000, is_certification: true },
  { key: 'cert-coo', label: 'Certification: COO of a ~300-employee company', role: 'COO', employees: 300, is_certification: true },
].map((p) => Object.freeze(p)));

/** Data file name (productData.js SETTINGS_KEYS) → default. Parts not listed here have none. */
const DEFAULTS = Object.freeze({
  segments: DEFAULT_SEGMENTS,
  'objection-groups': DEFAULT_OBJECTION_GROUPS,
  personas: DEFAULT_PERSONAS,
});

/** A fresh copy of the default for one part, or null when the part has none. */
export function productDefault(name) {
  const value = DEFAULTS[name];
  return value === undefined ? null : structuredClone(value);
}
