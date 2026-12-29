/**
 * Pure role and access rules (G1). No database access here, so every rule is unit-tested.
 * Defaults chosen by Claude from the plan; Pankaj can change them (doc 13 section 5).
 */
import crypto from 'node:crypto';
import { ALL_ROLES, ORG_ADMIN_ROLES, ROLE_RANK, ROLES, USER_STATUS } from '../../config/roles.js';

export const rankOf = (role) => ROLE_RANK[role] || 0;

export const isOrgAdmin = (user) => ORG_ADMIN_ROLES.includes(user?.role);

/**
 * Roles the actor may give to a user of `targetOrgId`: every role below their own rank.
 * A super admin may also create super admins, but only in their own organisation.
 */
export function assignableRoles(actor, targetOrgId = actor.organization_id) {
  const roles = ALL_ROLES.filter((r) => rankOf(r) < rankOf(actor.role));
  if (actor.role === ROLES.SUPER_ADMIN && targetOrgId === actor.organization_id) roles.push(ROLES.SUPER_ADMIN);
  return roles.sort((a, b) => rankOf(b) - rankOf(a));
}

/** May the actor see and change this user at all? (Own organisation, lower rank; super admins: any organisation.) */
export function canManageUser(actor, target) {
  if (!actor || !target) return false;
  const sameOrg = actor.organization_id === target.organization_id;
  if (actor.role === ROLES.SUPER_ADMIN) {
    if (target.role === ROLES.SUPER_ADMIN) return sameOrg;
    return true;
  }
  if (!sameOrg) return false;
  return rankOf(actor.role) > rankOf(target.role);
}

/**
 * Checks a change to an existing user. Returns an error message, or null when allowed.
 * @param {object} p
 * @param {object} p.actor   the admin making the change
 * @param {object} p.target  the user as stored
 * @param {object} p.next    the requested values: { role?, status? }
 * @param {number} p.activeSuperAdmins  active super admins in total (for the last-one rule)
 */
export function userChangeProblem({ actor, target, next, activeSuperAdmins = 0 }) {
  if (!canManageUser(actor, target)) return 'You cannot change this user.';
  const self = actor.id === target.id;
  if (next.role !== undefined && next.role !== target.role) {
    if (self) return 'You cannot change your own role.';
    if (!assignableRoles(actor, target.organization_id).includes(next.role)) return 'You cannot give this role.';
  }
  if (next.status !== undefined && next.status !== target.status) {
    if (self) return 'You cannot change your own status.';
    if (![USER_STATUS.ACTIVE, USER_STATUS.DISABLED].includes(next.status)) return 'Status must be active or disabled.';
    if (next.status === USER_STATUS.ACTIVE && target.status === USER_STATUS.PENDING) {
      return 'Approve sign-ups in "Sign-ups to approve".';
    }
  }
  const losesSuperAdmin = target.role === ROLES.SUPER_ADMIN && target.status === USER_STATUS.ACTIVE
    && ((next.role !== undefined && next.role !== ROLES.SUPER_ADMIN) || next.status === USER_STATUS.DISABLED);
  if (losesSuperAdmin && activeSuperAdmins <= 1) return 'This is the last active Super Admin; it cannot be removed.';
  return null;
}

/** Product managers act only on products assigned to them; organisation admins on all of their organisation's; super admins on any product. */
export function canAccessProduct(user, product) {
  if (!user || !product) return false;
  if (user.role === ROLES.SUPER_ADMIN) return true;
  if (product.organization_id !== user.organization_id) return false;
  if (isOrgAdmin(user)) return true;
  if (user.role === ROLES.PRODUCT_MANAGER) return (user.productIds || []).includes(product.id);
  return false;
}

/**
 * Prisma filter for programs a company's people can learn (doc 15, Phase 3): programs of
 * products the company owns, or of products assigned to it (product_companies).
 */
export function programsAvailableTo(orgId) {
  return { OR: [{ organization_id: orgId }, { product: { companies: { some: { organization_id: orgId } } } }] };
}

/**
 * The same rule as programsAvailableTo(), for a program already loaded: is it (still) open to this company?
 * Load it with `PROGRAM_OPEN_SELECT`. A learner stays enrolled when their company loses the course, so every
 * place that opens a course for someone else asks this first.
 */
export const PROGRAM_OPEN_SELECT = { organization_id: true, product: { select: { companies: { select: { organization_id: true } } } } };

export function programOpenTo(program, orgId) {
  if (!program || !orgId) return false;
  return program.organization_id === orgId || (program.product?.companies || []).some((c) => c.organization_id === orgId);
}

/** The learner's first enrolment whose course is still open to their company; null when there is none. */
export function openEnrollment(learner) {
  return (learner.enrollments || []).find((e) => programOpenTo(e.program, learner.organization_id)) || null;
}

/**
 * Who previews a program (all modules open, roleplays as previews) rather than learns it:
 * admins of its product, and organisation admins of a company the product is assigned to.
 * `available` = the program is open to the user's company (owned or assigned).
 */
export function canPreviewProgram(user, program, available) {
  if (canAccessProduct(user, { id: program.product_id, organization_id: program.organization_id })) return true;
  return Boolean(available) && isOrgAdmin(user);
}

/**
 * May the reviewer read this learner's calls, scorecards, readiness and certificate?
 * Same organisation is checked by the caller. Sales managers: learners in the teams they
 * manage. Product managers: learners on a program of an assigned product.
 */
export function canReviewLearner(user, { learnerId, productId, managedUserIds = [] }) {
  if (!user) return false;
  if (learnerId === user.id) return true;
  if (isOrgAdmin(user)) return true;
  if (user.role === ROLES.PRODUCT_MANAGER) return (user.productIds || []).includes(productId);
  if (user.role === ROLES.SALES_MANAGER) return managedUserIds.includes(learnerId);
  return false;
}

export const MIN_PASSWORD = 8;

export function passwordProblem(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
  if (password.length > 200) return 'Use at most 200 characters.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Use letters and at least one number.';
  return null;
}

/** A starting password the admin passes on; the user must change it at first login. No look-alike characters. */
export function generatePassword(length = 12) {
  const letters = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789';
  const all = letters + digits;
  const pick = (set) => set[crypto.randomInt(set.length)];
  const chars = [pick(letters), pick(digits)];
  while (chars.length < length) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

/** URL-safe company slug from its name. */
export function slugify(name) {
  return String(name).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_-]+/g, '-').slice(0, 100) || 'company';
}

/**
 * Prisma where-clause for a user's organization scope. Super Admin gets no filter (all orgs).
 * Usage: `where: { ...orgWhere(user), other_filter: value }`
 */
export function orgWhere(user) {
  if (!user || user.role === ROLES.SUPER_ADMIN) return {};
  return { organization_id: user.organization_id };
}

/**
 * Prisma where-clause for products a user can access via their organization.
 * Super Admin gets no filter (all products/orgs). Used for nested product queries.
 * Usage: `where: { product: { ...productOrgWhere(user), other_filter: value } }`
 */
export function productOrgWhere(user) {
  if (!user || user.role === ROLES.SUPER_ADMIN) return {};
  return { organization_id: user.organization_id };
}
