/**
 * User, team and company management (G1). Admin-created accounts start active with a
 * starting password that the admin passes on; the user must change it at first login.
 * Users are never deleted (their calls and certificates stay traceable): disable instead.
 */
import bcrypt from 'bcryptjs';
import prisma from '../../config/database.js';
import config from '../../config/index.js';
import logger from '../../config/logger.js';
import {
  ROLE_LABELS, ROLES, TEAM_MANAGER_ROLES, TEAM_MEMBER_ROLES, USER_STATUS,
} from '../../config/roles.js';
import AppError from '../../utils/AppError.js';
import {
  assignableRoles, canManageUser, generatePassword, passwordProblem, programsAvailableTo, rankOf, slugify, userChangeProblem,
} from './policy.js';
import { sendEmail } from '../email/email.service.js';
import { inviteTemplate, resendInviteTemplate } from '../email/templates.js';
import { capture } from '../activity-log/activity-log.service.js';

const BCRYPT_ROUNDS = 12;

/** The organisation an admin works on: their own, or (super admins only) the one they chose. */
export async function targetOrganization(actor, orgId) {
  const id = orgId && actor.role === ROLES.SUPER_ADMIN ? orgId : actor.organization_id;
  const org = await prisma.organizations.findUnique({ where: { id }, select: { id: true, name: true, status: true } });
  if (!org) throw new AppError('Company not found.', 404);
  return org;
}

function userView(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    status: u.status,
    source: u.source,
    // Signed up, but never typed the code from the email: cannot be approved yet (admin.controller.js approveUser)
    email_unverified: u.source === 'self_signup' && !u.email_verified_at,
    must_change_password: u.must_change_password,
    last_login_at: u.last_login_at,
    created_at: u.created_at,
    organization_id: u.organization_id,
    programs: (u.enrollments || []).map((e) => ({ id: e.program.id, name: e.program.name })),
    products: (u.product_assignments || []).map((a) => ({ id: a.product.id, name: a.product.name })),
    teams: (u.team_members || []).map((m) => ({ id: m.team.id, name: m.team.name, role: m.role })),
  };
}

const USER_INCLUDE = {
  enrollments: { select: { program: { select: { id: true, name: true } } } },
  product_assignments: { select: { product: { select: { id: true, name: true } } } },
  team_members: { select: { role: true, team: { select: { id: true, name: true } } } },
};

const names = (list) => list.map((x) => x.name).sort();

/** A person as the activity log keeps them: what an admin can change, never a password. */
function personLog(u) {
  const { name, email, role, status, programs, products, teams } = userView(u);
  return { name, email, role, status, courses: names(programs), products: names(products), teams: names(teams) };
}

/**
 * G-01: one course as the user forms list it. `live` = its product is published (learners
 * see it). Pure, unit-tested.
 */
export function courseOption(p) {
  return { id: p.id, name: p.name, product_id: p.product_id, product_name: p.product?.name ?? null, live: p.product?.status === 'published' };
}

/** Everything the user forms need: roles the actor may give, and the company's programs, products and teams. */
export async function accessOptions(actor, orgId) {
  const org = await targetOrganization(actor, orgId);
  const [programs, products, teams, companies] = await Promise.all([
    // Courses of products the company owns or is assigned (doc 15, Phase 3)
    // G-01 (19 Dec): also the product's status, so the forms can say "not live yet". RETIRED select:
    // prisma.programs.findMany({ where: programsAvailableTo(org.id), select: { id: true, name: true, product_id: true }, orderBy: { name: 'asc' } }),
    prisma.programs.findMany({
      where: programsAvailableTo(org.id),
      select: { id: true, name: true, product_id: true, product: { select: { name: true, status: true } } },
      orderBy: { name: 'asc' },
    }),
    prisma.products.findMany({ where: { organization_id: org.id }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.teams.findMany({ where: { organization_id: org.id }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    actor.role === ROLES.SUPER_ADMIN
      ? prisma.organizations.findMany({ select: { id: true, name: true, status: true }, orderBy: { name: 'asc' } })
      : Promise.resolve([]),
  ]);
  return {
    organization: org,
    roles: assignableRoles(actor, org.id).map((r) => ({ value: r, label: ROLE_LABELS[r] })),
    programs: programs.map(courseOption),
    products,
    teams,
    companies,
  };
}

/** G-06: the People status filter. "invited" and "signed_in" split the active accounts by whether they ever signed in. */
function userStatusWhere(status) {
  if (!status) return {};
  if (status === 'invited') return { status: USER_STATUS.ACTIVE, last_login_at: null };
  if (status === 'signed_in') return { status: USER_STATUS.ACTIVE, last_login_at: { not: null } };
  return { status };
}

export async function listUsers(actor, { orgId, q, role, status } = {}) {
  // Super Admin can request 'all' to get users from all organizations
  const allOrgs = actor.role === ROLES.SUPER_ADMIN && orgId === 'all';
  const org = allOrgs ? { id: null, name: 'All companies', status: 'active' } : await targetOrganization(actor, orgId);

  const where = {
    ...(allOrgs ? {} : { organization_id: org.id }),
    ...(role ? { role } : {}),
    ...userStatusWhere(status),
    ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }] } : {}),
  };

  const users = await prisma.users.findMany({
    where,
    include: USER_INCLUDE,
    orderBy: [{ name: 'asc' }],
    take: 1000,
  });
  return {
    organization: org,
    users: users.map((u) => ({ ...userView(u), canManage: canManageUser(actor, u) && u.id !== actor.id, isSelf: u.id === actor.id }))
      .sort((a, b) => rankOf(b.role) - rankOf(a.role) || a.name.localeCompare(b.name)),
  };
}

/** Checks that every id belongs to the organisation. */
async function assertInOrg(model, ids, orgId, what) {
  if (!ids?.length) return;
  const count = await prisma[model].count({ where: { id: { in: ids }, organization_id: orgId } });
  if (count !== new Set(ids).size) throw new AppError(`One of the ${what} was not found.`, 400);
}

/** Replaces a user's enrolments, product assignments and team memberships (each only when given). */
async function setLinks(tx, user, { programIds, productIds, teamIds }, actorId) {
  if (programIds) {
    await tx.enrollments.deleteMany({ where: { user_id: user.id, program_id: { notIn: programIds } } });
    for (const programId of programIds) {
      await tx.enrollments.upsert({
        where: { user_id_program_id: { user_id: user.id, program_id: programId } },
        create: { user_id: user.id, program_id: programId },
        update: {},
      });
    }
  }
  // Only product managers carry assignments; any other role has them cleared
  const assigned = user.role === ROLES.PRODUCT_MANAGER ? productIds : [];
  if (assigned) {
    await tx.product_assignments.deleteMany({ where: { user_id: user.id, product_id: { notIn: assigned } } });
    for (const productId of assigned) {
      await tx.product_assignments.upsert({
        where: { user_id_product_id: { user_id: user.id, product_id: productId } },
        create: { user_id: user.id, product_id: productId, organization_id: user.organization_id, assigned_by: actorId },
        update: {},
      });
    }
  }
  // Team memberships from the user form are "member" rows; managers are set on the Teams screen
  const memberTeams = TEAM_MEMBER_ROLES.includes(user.role) ? teamIds : [];
  if (memberTeams) {
    await tx.team_members.deleteMany({ where: { user_id: user.id, role: 'member', team_id: { notIn: memberTeams } } });
    for (const teamId of memberTeams) {
      await tx.team_members.upsert({
        where: { team_id_user_id: { team_id: teamId, user_id: user.id } },
        create: { team_id: teamId, user_id: user.id, role: 'member' },
        update: {},
      });
    }
  }
  // A user who is no longer a sales manager cannot manage a team
  if (!TEAM_MANAGER_ROLES.includes(user.role)) {
    await tx.team_members.deleteMany({ where: { user_id: user.id, role: 'manager' } });
  }
}

/** `userId`: the person who is edited. Courses they already have stay valid when their company has lost them (plan item 11). */
async function validateLinks(orgId, { programIds, productIds, teamIds }, userId = null) {
  if (programIds?.length) {
    const allowed = [programsAvailableTo(orgId), ...(userId ? [{ enrollments: { some: { user_id: userId } } }] : [])];
    const count = await prisma.programs.count({ where: { AND: [{ id: { in: programIds } }, { OR: allowed }] } });
    if (count !== new Set(programIds).size) throw new AppError('One of the courses was not found.', 400);
  }
  await assertInOrg('products', productIds, orgId, 'products');
  await assertInOrg('teams', teamIds, orgId, 'teams');
}

/**
 * Creates an active account. Without a password, one is generated. Returns the
 * starting password once (it is never stored in plain text or shown again).
 * If sendInvite is true, sends an invitation email after the transaction commits.
 */
export async function createUser(actor, input) {
  const org = await targetOrganization(actor, input.organizationId);
  if (org.status === 'disabled') throw new AppError('This company is disabled.', 409);
  if (!assignableRoles(actor, org.id).includes(input.role)) throw new AppError('You cannot give this role.', 403);
  const email = input.email.trim().toLowerCase();
  if (await prisma.users.findUnique({ where: { email } })) throw new AppError('A user with this email already exists.', 409);
  const password = input.password || generatePassword();
  const problem = passwordProblem(password);
  if (problem) throw new AppError(problem, 400);
  await validateLinks(org.id, input);

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.users.create({
      data: {
        organization_id: org.id,
        email,
        name: input.name.trim(),
        password_hash: await bcrypt.hash(password, BCRYPT_ROUNDS),
        role: input.role,
        status: USER_STATUS.ACTIVE,
        source: 'admin',
        // The admin vouches for the address; a reset or first login proves it in practice
        email_verified_at: new Date(),
        must_change_password: true,
        created_by: actor.id,
      },
    });
    await setLinks(tx, created, input, actor.id);
    return created;
  });
  const full = await prisma.users.findUnique({ where: { id: user.id }, include: USER_INCLUDE });

  let inviteSent = false;
  if (input.sendInvite) {
    try {
      const template = inviteTemplate({
        name: input.name.trim(),
        company: org.name,
        appName: 'Sales Coach',
        appUrl: config.cors.frontendUrl,
        temporaryPassword: password,
      });
      await sendEmail({ to: email, subject: template.subject, text: template.text });
      inviteSent = true;
    } catch (err) {
      logger.error('Failed to send invite email', { email, error: err.message });
      inviteSent = false;
    }
  }

  await capture(org.id, actor.id, 'CREATE', 'USER', user.id, full.name, null, { ...personLog(full), inviteSent });
  return { user: userView(full), temporaryPassword: password, inviteSent };
}

async function managedUser(actor, userId) {
  const target = await prisma.users.findUnique({ where: { id: userId }, include: USER_INCLUDE });
  if (!target || (target.organization_id !== actor.organization_id && actor.role !== ROLES.SUPER_ADMIN)) {
    throw new AppError('User not found.', 404);
  }
  return target;
}

async function activeSuperAdmins() {
  return prisma.users.count({ where: { role: ROLES.SUPER_ADMIN, status: USER_STATUS.ACTIVE } });
}

/** Changes name, role, status, courses, products or teams. Rules: policy.userChangeProblem. */
export async function updateUser(actor, userId, input) {
  const target = await managedUser(actor, userId);
  const self = actor.id === target.id;
  // Own name may change; anything else about oneself needs another admin
  if (self && Object.keys(input).some((k) => k !== 'name')) throw new AppError('Ask another admin to change your own access.', 403);
  if (!self) {
    const problem = userChangeProblem({ actor, target, next: input, activeSuperAdmins: await activeSuperAdmins() });
    if (problem) throw new AppError(problem, 403);
  }
  await validateLinks(target.organization_id, input, target.id);
  const before = personLog(target);

  await prisma.$transaction(async (tx) => {
    const data = {};
    if (input.name !== undefined) data.name = input.name.trim();
    if (input.role !== undefined) data.role = input.role;
    if (input.status !== undefined) data.status = input.status;
    const updated = Object.keys(data).length ? await tx.users.update({ where: { id: target.id }, data }) : target;
    await setLinks(tx, updated, {
      programIds: input.programIds,
      // A role change away from product manager clears assignments even if none were sent
      productIds: input.productIds ?? (input.role && input.role !== ROLES.PRODUCT_MANAGER ? [] : undefined),
      teamIds: input.teamIds ?? (input.role && !TEAM_MEMBER_ROLES.includes(input.role) ? [] : undefined),
    }, actor.id);
  });
  const full = await prisma.users.findUnique({ where: { id: target.id }, include: USER_INCLUDE });
  await capture(target.organization_id, actor.id, 'UPDATE', 'USER', target.id, full.name, before, personLog(full));
  return { user: userView(full) };
}

/** A new starting password, shown once; the user must change it at the next login. */
export async function resetPassword(actor, userId) {
  const target = await managedUser(actor, userId);
  if (target.id === actor.id) throw new AppError('Use "Change password" for your own account.', 400);
  if (!canManageUser(actor, target)) throw new AppError('You cannot change this user.', 403);
  const password = generatePassword();
  await prisma.users.update({
    where: { id: target.id },
    data: { password_hash: await bcrypt.hash(password, BCRYPT_ROUNDS), must_change_password: true, password_changed_at: new Date() },
  });
  await capture(target.organization_id, actor.id, 'UPDATE', 'USER', target.id, target.name, null, { event: 'password reset' });
  return { temporaryPassword: password };
}

/** Resend an invitation email to an invited user and generate a new temporary password. */
export async function resendInvite(actor, userId) {
  const target = await managedUser(actor, userId);
  if (!canManageUser(actor, target)) throw new AppError('You cannot change this user.', 403);
  const org = await prisma.organizations.findUnique({ where: { id: target.organization_id }, select: { id: true, name: true } });

  // Generate and store new password
  const password = generatePassword();
  await prisma.users.update({
    where: { id: target.id },
    data: { password_hash: await bcrypt.hash(password, BCRYPT_ROUNDS), must_change_password: true, password_changed_at: new Date() },
  });

  let inviteSent = false;
  try {
    const template = resendInviteTemplate({
      name: target.name,
      company: org.name,
      appName: 'Sales Coach',
      appUrl: config.cors.frontendUrl,
      temporaryPassword: password,
    });
    await sendEmail({ to: target.email, subject: template.subject, text: template.text });
    inviteSent = true;
  } catch (err) {
    logger.error('Failed to send resend-invite email', { email: target.email, error: err.message });
    inviteSent = false;
  }

  await capture(target.organization_id, actor.id, 'UPDATE', 'USER', target.id, target.name, null, { event: 'invitation sent again', inviteSent });
  return { temporaryPassword: password, inviteSent };
}

/** The signed-in user changes their own password (also ends "must change password"). */
export async function changeOwnPassword(user, { currentPassword, newPassword }) {
  const stored = await prisma.users.findUnique({ where: { id: user.id } });
  if (!stored || !(await bcrypt.compare(currentPassword, stored.password_hash))) {
    throw new AppError('Your current password is not correct.', 400);
  }
  const problem = passwordProblem(newPassword);
  if (problem) throw new AppError(problem, 400);
  if (await bcrypt.compare(newPassword, stored.password_hash)) throw new AppError('Choose a password different from the current one.', 400);
  await prisma.users.update({
    where: { id: user.id },
    data: { password_hash: await bcrypt.hash(newPassword, BCRYPT_ROUNDS), must_change_password: false, password_changed_at: new Date() },
  });
}

// ── Teams ──────────────────────────────────────────────────────────────

function teamView(t) {
  const people = (role) => t.members.filter((m) => m.role === role).map((m) => ({ id: m.user.id, name: m.user.name, email: m.user.email, role: m.user.role, status: m.user.status }));
  return {
    id: t.id,
    name: t.name,
    description: t.description,
    organization_id: t.organization_id,
    product_id: t.product_id,
    course_name: t.product?.name,
    created_at: t.created_at,
    managers: people('manager'),
    members: people('member'),
  };
}

const TEAM_INCLUDE = {
  product: { select: { id: true, name: true } },
  members: { include: { user: { select: { id: true, name: true, email: true, role: true, status: true } } } },
};

/** A team as the activity log keeps it. */
function teamLog(t) {
  const { name, description, course_name, managers, members } = teamView(t);
  return { name, description: description || null, course: course_name || null, managers: names(managers), members: names(members) };
}

export async function listTeams(actor, { orgId } = {}) {
  // Super Admin can request 'all' to get teams from all organizations
  const allOrgs = actor.role === ROLES.SUPER_ADMIN && orgId === 'all';
  const org = allOrgs ? { id: null, name: 'All companies', status: 'active' } : await targetOrganization(actor, orgId);

  const teams = await prisma.teams.findMany({
    where: allOrgs ? {} : { organization_id: org.id },
    include: TEAM_INCLUDE,
    orderBy: { name: 'asc' }
  });
  return { organization: org, teams: teams.map(teamView) };
}

/** Checks managers are sales managers and members are learners or sales managers, all of the organisation. */
async function validateTeamPeople(orgId, { managerIds = [], memberIds = [] }) {
  const ids = [...new Set([...managerIds, ...memberIds])];
  if (managerIds.some((id) => memberIds.includes(id))) throw new AppError('A person cannot be both a manager and a member of the same team.', 400);
  const users = await prisma.users.findMany({ where: { id: { in: ids }, organization_id: orgId }, select: { id: true, role: true, name: true } });
  if (users.length !== ids.length) throw new AppError('One of the people was not found.', 400);
  const byId = new Map(users.map((u) => [u.id, u]));
  const badManager = managerIds.map((id) => byId.get(id)).find((u) => !TEAM_MANAGER_ROLES.includes(u.role));
  if (badManager) throw new AppError(`${badManager.name} is not a Sales Manager, so cannot manage a team.`, 400);
  const badMember = memberIds.map((id) => byId.get(id)).find((u) => !TEAM_MEMBER_ROLES.includes(u.role));
  if (badMember) throw new AppError(`${badMember.name} is an admin; only learners and sales managers join teams.`, 400);
}

async function setTeamPeople(tx, teamId, { managerIds, memberIds }) {
  for (const [role, ids] of [['manager', managerIds], ['member', memberIds]]) {
    if (!ids) continue;
    await tx.team_members.deleteMany({ where: { team_id: teamId, role, user_id: { notIn: ids } } });
    for (const userId of ids) {
      await tx.team_members.upsert({
        where: { team_id_user_id: { team_id: teamId, user_id: userId } },
        create: { team_id: teamId, user_id: userId, role },
        update: { role },
      });
    }
  }
}

async function teamNameFree(orgId, name, exceptId) {
  const clash = await prisma.teams.findFirst({ where: { organization_id: orgId, name: { equals: name, mode: 'insensitive' }, ...(exceptId ? { NOT: { id: exceptId } } : {}) } });
  if (clash) throw new AppError('A team with this name already exists.', 409);
}

/** G-06: a team's course may be a product the company owns or was given, as in programsAvailableTo(). */
async function assertTeamCourse(orgId, productId) {
  if (!productId) return;
  const product = await prisma.products.findFirst({
    where: { id: productId, OR: [{ organization_id: orgId }, { companies: { some: { organization_id: orgId } } }] },
    select: { id: true },
  });
  if (!product) throw new AppError('This company does not have that course.', 404);
}

export async function createTeam(actor, input) {
  const org = await targetOrganization(actor, input.organizationId);
  const name = input.name.trim();
  await teamNameFree(org.id, name);
  await validateTeamPeople(org.id, input);

  await assertTeamCourse(org.id, input.productId);

  const team = await prisma.$transaction(async (tx) => {
    const created = await tx.teams.create({
      data: {
        organization_id: org.id,
        product_id: input.productId || null,
        name,
        description: input.description || null,
        created_by: actor.id,
      },
    });
    await setTeamPeople(tx, created.id, input);
    return created;
  });
  const full = await prisma.teams.findUnique({ where: { id: team.id }, include: TEAM_INCLUDE });
  await capture(org.id, actor.id, 'CREATE', 'TEAM', team.id, full.name, null, teamLog(full));
  return { team: teamView(full) };
}

async function teamInScope(actor, teamId) {
  const team = await prisma.teams.findUnique({ where: { id: teamId }, include: TEAM_INCLUDE });
  if (!team || (team.organization_id !== actor.organization_id && actor.role !== ROLES.SUPER_ADMIN)) throw new AppError('Team not found.', 404);
  return team;
}

export async function updateTeam(actor, teamId, input) {
  const team = await teamInScope(actor, teamId);
  const before = teamLog(team);
  if (input.name !== undefined) await teamNameFree(team.organization_id, input.name.trim(), team.id);
  // The course it already has stays valid when the company has lost it
  if (input.productId !== team.product_id) await assertTeamCourse(team.organization_id, input.productId);
  // Validate the team as it will be after the change
  const current = await prisma.team_members.findMany({ where: { team_id: team.id } });
  await validateTeamPeople(team.organization_id, {
    managerIds: input.managerIds ?? current.filter((m) => m.role === 'manager').map((m) => m.user_id),
    memberIds: input.memberIds ?? current.filter((m) => m.role === 'member').map((m) => m.user_id),
  });
  await prisma.$transaction(async (tx) => {
    const data = {};
    if (input.name !== undefined) data.name = input.name.trim();
    if (input.description !== undefined) data.description = input.description || null;
    if (input.productId !== undefined) data.product_id = input.productId;
    if (Object.keys(data).length) await tx.teams.update({ where: { id: team.id }, data });
    await setTeamPeople(tx, team.id, input);
  });
  const full = await prisma.teams.findUnique({ where: { id: team.id }, include: TEAM_INCLUDE });
  await capture(team.organization_id, actor.id, 'UPDATE', 'TEAM', team.id, full.name, before, teamLog(full));
  return { team: teamView(full) };
}

/** Deleting a team removes its memberships only; the people and their work stay. */
export async function deleteTeam(actor, teamId) {
  const team = await teamInScope(actor, teamId);
  await prisma.teams.delete({ where: { id: team.id } });
  await capture(team.organization_id, actor.id, 'DELETE', 'TEAM', team.id, team.name, teamLog(team), null);
}

// ── Companies (Super Admin) ────────────────────────────────────────────

export async function listCompanies() {
  const orgs = await prisma.organizations.findMany({
    include: { _count: { select: { users: true, products: true, teams: true } } },
    orderBy: { name: 'asc' },
  });
  const admins = await prisma.users.findMany({
    where: { role: ROLES.COMPANY_ADMIN },
    select: { id: true, name: true, email: true, status: true, organization_id: true },
  });
  // G-06: who is affected when a course is taken away: { [companyId]: { [productId]: learners } }
  const learners = {};
  const onCourse = await prisma.enrollments.findMany({
    where: { user: { role: ROLES.LEARNER } },
    select: { user: { select: { organization_id: true } }, program: { select: { product_id: true } } },
  });
  for (const { user, program } of onCourse) {
    const own = (learners[user.organization_id] ||= {});
    own[program.product_id] = (own[program.product_id] || 0) + 1;
  }
  // P5: how many are enrolled when the company gets a live course
  const active = await prisma.users.groupBy({ by: ['organization_id'], where: { role: ROLES.LEARNER, status: 'active' }, _count: { _all: true } });
  return orgs.map((o) => ({
    id: o.id,
    name: o.name,
    slug: o.slug,
    status: o.status,
    created_at: o.created_at,
    users: o._count.users,
    products: o._count.products,
    teams: o._count.teams,
    admins: admins.filter((a) => a.organization_id === o.id),
    learners: learners[o.id] || {},
    active_learners: active.find((a) => a.organization_id === o.id)?._count._all || 0,
  }));
}

/** A new company with its first Company Admin. Returns that admin's starting password once. */
export async function createCompany(actor, { name, admin }) {
  const cleanName = name.trim();
  let slug = slugify(cleanName);
  for (let i = 2; await prisma.organizations.findUnique({ where: { slug } }); i += 1) slug = `${slugify(cleanName)}-${i}`;
  const email = admin.email.trim().toLowerCase();
  if (await prisma.users.findUnique({ where: { email } })) throw new AppError('A user with this email already exists.', 409);
  const password = admin.password || generatePassword();
  const problem = passwordProblem(password);
  if (problem) throw new AppError(problem, 400);

  const org = await prisma.$transaction(async (tx) => {
    const created = await tx.organizations.create({ data: { name: cleanName, slug } });
    await tx.users.create({
      data: {
        organization_id: created.id,
        email,
        name: admin.name.trim(),
        password_hash: await bcrypt.hash(password, BCRYPT_ROUNDS),
        role: ROLES.COMPANY_ADMIN,
        status: USER_STATUS.ACTIVE,
        source: 'admin',
        email_verified_at: new Date(),
        must_change_password: true,
        created_by: actor.id,
      },
    });
    return created;
  });
  await capture(org.id, actor.id, 'CREATE', 'COMPANY', org.id, org.name, null, { name: org.name, admin: email });
  return { company: { id: org.id, name: org.name, slug: org.slug, status: org.status }, adminEmail: email, temporaryPassword: password };
}

export async function updateCompany(actor, orgId, { name, status }) {
  const org = await prisma.organizations.findUnique({ where: { id: orgId } });
  if (!org) throw new AppError('Company not found.', 404);
  if (status === 'disabled' && org.id === actor.organization_id) throw new AppError('You cannot disable your own company.', 400);
  const updated = await prisma.organizations.update({
    where: { id: org.id },
    data: { ...(name !== undefined ? { name: name.trim() } : {}), ...(status !== undefined ? { status } : {}) },
  });
  await capture(org.id, actor.id, 'UPDATE', 'COMPANY', org.id, updated.name, { name: org.name, status: org.status }, { name: updated.name, status: updated.status });
  return { company: { id: updated.id, name: updated.name, slug: updated.slug, status: updated.status } };
}
