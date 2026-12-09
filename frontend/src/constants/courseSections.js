/**
 * The two learning sections of a course (doc 15, Phase 6, option A; Sachin, point 14).
 * Each module has a kind, set by the course outline: product | segment | skills.
 * Segment modules (selling to roles, industries, team types, company sizes) count as
 * product learning: they teach who buys and why. Move 'segment' to the skills section
 * here if Sachin prefers that; nothing else needs to change.
 */
export const COURSE_SECTIONS = Object.freeze([
  {
    key: 'learning',
    title: 'Product learning',
    kinds: ['product', 'segment'],
    text: 'The product, and the buyers who use it.',
  },
  {
    key: 'skills',
    title: 'Sales skill training',
    kinds: ['skills'],
    text: 'Discovery, pitching, demos, objection handling and closing.',
  },
]);

/** The section a module kind belongs to (unknown kinds count as product learning). */
export function sectionOf(kind) {
  return COURSE_SECTIONS.find((s) => s.kinds.includes(kind)) || COURSE_SECTIONS[0];
}

/**
 * Splits modules (already in course order) into the sections that have any.
 * @returns {{ section, modules }[]}
 */
export function groupBySection(modules) {
  return COURSE_SECTIONS
    .map((section) => ({ section, modules: modules.filter((m) => sectionOf(m.kind).key === section.key) }))
    .filter((g) => g.modules.length);
}

/** Sums the setup's per-kind counts (counts.byKind) for one section: { modules: {status: n}, lessons: {status: n} }. */
export function sectionCounts(byKind = {}, sectionKey) {
  const section = COURSE_SECTIONS.find((s) => s.key === sectionKey);
  const out = { modules: {}, lessons: {} };
  for (const kind of section.kinds) {
    for (const part of ['modules', 'lessons']) {
      for (const [status, n] of Object.entries(byKind[kind]?.[part] || {})) out[part][status] = (out[part][status] || 0) + n;
    }
  }
  return out;
}
