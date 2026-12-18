/**
 * E2E test data seeding and cleanup.
 * Usage: node scripts/e2e-seed.mjs [seed|clean|reset-passwords]
 *
 * - `seed`: Creates "E2E Test Co" organization with test users and a test product.
 *   Passwords come from env vars: E2E_SUPERADMIN_PASSWORD, E2E_ADMIN_PASSWORD,
 *   E2E_LEARNER1_PASSWORD, E2E_LEARNER2_PASSWORD.
 *
 * - `clean`: Deletes only the E2E Test Co organization and all related data.
 *   Safe to run repeatedly; non-E2E rows are never touched.
 *
 * - `reset-passwords`: Sets new passwords for the 4 existing E2E users, from the same env vars.
 *   Only these 4 emails, and only when the user belongs to E2E Test Co. `seed` cannot do this,
 *   because it leaves users that already exist unchanged.
 *
 * The database comes from backend/.env.<NODE_ENV> (development by default), as in the app.
 *
 * Database is shared with staging. The seed script is finalized after a human review.
 */

import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

// Same env files as src/config/index.js; variables already set win.
const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(backendRoot, `.env.${process.env.NODE_ENV || 'development'}`), quiet: true });
dotenv.config({ path: path.join(backendRoot, '.env'), quiet: true });

const prisma = new PrismaClient();
const command = process.argv[2] || 'seed';

const E2E_ORG_SLUG = 'e2e-test-co';
const E2E_ORG_NAME = 'E2E Test Co';
const E2E_EMAIL_DOMAIN = 'e2e-test.com';

async function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

async function getEnvPassword(envVar) {
  const password = process.env[envVar];
  if (!password) {
    throw new Error(`Missing environment variable: ${envVar}`);
  }
  return password;
}

async function seed() {
  console.log('🌱 Seeding E2E test company...');

  // Get passwords from env vars
  const superAdminPassword = await getEnvPassword('E2E_SUPERADMIN_PASSWORD');
  const adminPassword = await getEnvPassword('E2E_ADMIN_PASSWORD');
  const learner1Password = await getEnvPassword('E2E_LEARNER1_PASSWORD');
  const learner2Password = await getEnvPassword('E2E_LEARNER2_PASSWORD');

  // Create or fetch organization
  const org = await prisma.organizations.upsert({
    where: { slug: E2E_ORG_SLUG },
    update: {},
    create: {
      name: E2E_ORG_NAME,
      slug: E2E_ORG_SLUG,
      status: 'active',
    },
  });
  console.log(`✓ Organization: ${org.name} (${org.id})`);

  // Create test users
  const users = [];

  // Super Admin
  const superAdmin = await prisma.users.upsert({
    where: { email: `e2e-superadmin@${E2E_EMAIL_DOMAIN}` },
    update: {},
    create: {
      organization_id: org.id,
      email: `e2e-superadmin@${E2E_EMAIL_DOMAIN}`,
      name: 'E2E Super Admin',
      password_hash: await hashPassword(superAdminPassword),
      role: 'super_admin',
      status: 'active',
      source: 'admin',
      email_verified_at: new Date(),
    },
  });
  users.push(superAdmin);
  console.log(`✓ Super Admin: ${superAdmin.email} (${superAdmin.id})`);

  // Company Admin
  const companyAdmin = await prisma.users.upsert({
    where: { email: `e2e-admin@${E2E_EMAIL_DOMAIN}` },
    update: {},
    create: {
      organization_id: org.id,
      email: `e2e-admin@${E2E_EMAIL_DOMAIN}`,
      name: 'E2E Company Admin',
      password_hash: await hashPassword(adminPassword),
      role: 'company_admin',
      status: 'active',
      source: 'admin',
      email_verified_at: new Date(),
    },
  });
  users.push(companyAdmin);
  console.log(`✓ Company Admin: ${companyAdmin.email} (${companyAdmin.id})`);

  // Learner 1
  const learner1 = await prisma.users.upsert({
    where: { email: `e2e-learner1@${E2E_EMAIL_DOMAIN}` },
    update: {},
    create: {
      organization_id: org.id,
      email: `e2e-learner1@${E2E_EMAIL_DOMAIN}`,
      name: 'E2E Learner 1',
      password_hash: await hashPassword(learner1Password),
      role: 'learner',
      status: 'active',
      source: 'admin',
      email_verified_at: new Date(),
    },
  });
  users.push(learner1);
  console.log(`✓ Learner 1: ${learner1.email} (${learner1.id})`);

  // Learner 2
  const learner2 = await prisma.users.upsert({
    where: { email: `e2e-learner2@${E2E_EMAIL_DOMAIN}` },
    update: {},
    create: {
      organization_id: org.id,
      email: `e2e-learner2@${E2E_EMAIL_DOMAIN}`,
      name: 'E2E Learner 2',
      password_hash: await hashPassword(learner2Password),
      role: 'learner',
      status: 'active',
      source: 'admin',
      email_verified_at: new Date(),
    },
  });
  users.push(learner2);
  console.log(`✓ Learner 2: ${learner2.email} (${learner2.id})`);

  // Create test team
  const team = await prisma.teams.upsert({
    where: { organization_id_name: { organization_id: org.id, name: 'E2E Test Team' } },
    update: {},
    create: {
      organization_id: org.id,
      name: 'E2E Test Team',
      description: 'Test team for E2E specs',
      created_by: superAdmin.id,
    },
  });
  console.log(`✓ Team: ${team.name} (${team.id})`);

  // Add learners to team
  for (const learner of [learner1, learner2]) {
    await prisma.team_members.upsert({
      where: { team_id_user_id: { team_id: team.id, user_id: learner.id } },
      update: {},
      create: {
        team_id: team.id,
        user_id: learner.id,
        role: 'member',
      },
    });
  }
  console.log(`✓ Added 2 learners to team`);

  // Create test product
  const product = await prisma.products.upsert({
    where: { organization_id_slug: { organization_id: org.id, slug: 'e2e-test-product' } },
    update: {},
    create: {
      organization_id: org.id,
      name: 'E2E Test Product',
      slug: 'e2e-test-product',
      description: 'Test product for E2E specs',
      website_url: 'https://example.com',
      sitemap_url: null,
      exclude_paths: [],
      status: 'draft',
      settings: {
        // Disable AI build: set all onboarding to skipped
      },
      onboarding: {
        ingest: { state: 'skipped' },
        segments: { state: 'skipped' },
        objections: { state: 'skipped' },
        personas: { state: 'skipped' },
      },
    },
  });
  console.log(`✓ Product: ${product.name} (${product.id})`);

  // Link product to organization (owner)
  await prisma.product_companies.upsert({
    where: { product_id_organization_id: { product_id: product.id, organization_id: org.id } },
    update: {},
    create: { product_id: product.id, organization_id: org.id },
  });
  console.log(`✓ Product linked to organization`);

  // Create test program (course)
  // Note: programs don't have a unique constraint, so we findFirst then update or create
  let program = await prisma.programs.findFirst({
    where: { product_id: product.id, type: 'sales' },
  });

  if (!program) {
    program = await prisma.programs.create({
      data: {
        organization_id: org.id,
        product_id: product.id,
        type: 'sales',
        name: 'E2E Test Learning Path',
        counterpart: 'buyer',
        settings: {
          pass_mark: 80,
          overall_pass_mark: 80,
          strict_order: true,
          cert_required_personas: 1,
        },
        status: 'draft',
      },
    });
  }
  console.log(`✓ Program: ${program.name} (${program.id})`);

  // Enroll learners in the program
  for (const learner of [learner1, learner2]) {
    await prisma.enrollments.upsert({
      where: { user_id_program_id: { user_id: learner.id, program_id: program.id } },
      update: {},
      create: { user_id: learner.id, program_id: program.id },
    });
  }
  console.log(`✓ Enrolled 2 learners in program`);

  console.log('✅ Seed complete!\n');
}

async function clean() {
  console.log('🧹 Cleaning E2E test data...');

  // Count before
  const countBefore = {
    orgs: await prisma.organizations.count({ where: { NOT: { slug: E2E_ORG_SLUG } } }),
    users: await prisma.users.count({ where: { NOT: { email: { contains: E2E_EMAIL_DOMAIN } } } }),
  };
  console.log(`Before: ${countBefore.orgs} orgs, ${countBefore.users} users (excluding E2E)`);

  // Find and delete the E2E organization (cascade deletes children)
  const org = await prisma.organizations.findUnique({
    where: { slug: E2E_ORG_SLUG },
  });

  if (!org) {
    console.log('⚠ E2E organization not found; skipping clean.');
  } else {
    // Delete in correct order due to foreign keys
    // 1. Delete enrollments (references users and programs)
    const enrollmentsDeleted = await prisma.enrollments.deleteMany({
      where: { program: { organization_id: org.id } },
    });
    console.log(`✓ Deleted ${enrollmentsDeleted.count} enrollments`);

    // 2. Delete team members
    const teamMembersDeleted = await prisma.team_members.deleteMany({
      where: { team: { organization_id: org.id } },
    });
    console.log(`✓ Deleted ${teamMembersDeleted.count} team members`);

    // 3. Delete teams
    const teamsDeleted = await prisma.teams.deleteMany({
      where: { organization_id: org.id },
    });
    console.log(`✓ Deleted ${teamsDeleted.count} teams`);

    // 4. Delete programs
    const programsDeleted = await prisma.programs.deleteMany({
      where: { organization_id: org.id },
    });
    console.log(`✓ Deleted ${programsDeleted.count} programs`);

    // 5. Delete product companies
    const productCompaniesDeleted = await prisma.product_companies.deleteMany({
      where: { organization_id: org.id },
    });
    console.log(`✓ Deleted ${productCompaniesDeleted.count} product companies`);

    // 6. Delete products
    const productsDeleted = await prisma.products.deleteMany({
      where: { organization_id: org.id },
    });
    console.log(`✓ Deleted ${productsDeleted.count} products`);

    // 7. Delete users
    const usersDeleted = await prisma.users.deleteMany({
      where: { organization_id: org.id },
    });
    console.log(`✓ Deleted ${usersDeleted.count} users`);

    // 8. Delete the organization
    await prisma.organizations.delete({
      where: { slug: E2E_ORG_SLUG },
    });
    console.log(`✓ Deleted organization`);
  }

  // Count after
  const countAfter = {
    orgs: await prisma.organizations.count({ where: { NOT: { slug: E2E_ORG_SLUG } } }),
    users: await prisma.users.count({ where: { NOT: { email: { contains: E2E_EMAIL_DOMAIN } } } }),
  };
  console.log(`After: ${countAfter.orgs} orgs, ${countAfter.users} users (excluding E2E)`);

  if (countBefore.orgs !== countAfter.orgs || countBefore.users !== countAfter.users) {
    throw new Error('⚠ ERROR: Non-E2E data was affected by clean! Counts do not match.');
  }

  console.log('✅ Clean complete!\n');
}

/** The 4 E2E users and the env var that holds each password. */
const E2E_USERS = [
  ['e2e-superadmin', 'E2E_SUPERADMIN_PASSWORD'],
  ['e2e-admin', 'E2E_ADMIN_PASSWORD'],
  ['e2e-learner1', 'E2E_LEARNER1_PASSWORD'],
  ['e2e-learner2', 'E2E_LEARNER2_PASSWORD'],
];

async function resetPasswords() {
  console.log('🔑 Setting new passwords for the E2E users...');
  const org = await prisma.organizations.findUnique({ where: { slug: E2E_ORG_SLUG } });
  if (!org) throw new Error(`No organization with slug ${E2E_ORG_SLUG}: run seed first`);

  // Check all 4 before changing any
  const plan = [];
  for (const [name, envVar] of E2E_USERS) {
    const email = `${name}@${E2E_EMAIL_DOMAIN}`;
    const password = await getEnvPassword(envVar);
    if (password.length < 12) throw new Error(`${envVar} is shorter than 12 characters`);
    const user = await prisma.users.findUnique({ where: { email } });
    if (!user) throw new Error(`No user ${email}: run seed first`);
    if (user.organization_id !== org.id) throw new Error(`${email} is not in ${E2E_ORG_NAME}: not changed`);
    plan.push({ user, password });
  }

  const hashes = await Promise.all(plan.map(({ password }) => hashPassword(password)));
  const now = new Date();
  await prisma.$transaction(
    plan.map(({ user }, i) =>
      prisma.users.update({
        where: { id: user.id },
        data: { password_hash: hashes[i], must_change_password: false, password_changed_at: now },
      })
    )
  );
  plan.forEach(({ user }) => console.log(`✓ ${user.email} (${user.role}, ${user.status})`));
  console.log(`✅ ${plan.length} passwords set. Nothing else changed.\n`);
}

async function main() {
  try {
    if (command === 'seed') {
      await seed();
    } else if (command === 'clean') {
      await clean();
    } else if (command === 'reset-passwords') {
      await resetPasswords();
    } else {
      console.error(`Unknown command: ${command}`);
      console.error('Usage: node scripts/e2e-seed.mjs [seed|clean|reset-passwords]');
      process.exit(1);
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
