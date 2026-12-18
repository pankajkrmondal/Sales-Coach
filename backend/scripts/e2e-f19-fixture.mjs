/**
 * F-19 live run: one throw-away product in E2E Test Co, written straight to the database.
 * Usage: node scripts/e2e-f19-fixture.mjs [create|remove]
 *
 * - `create`: product "F19 Live Run" with a Sales program, 2 modules (one live, one with its plan approved),
 *   lessons with text, and quiz questions. Prints one JSON line: { productId, programId, moduleIds, lessonIds }.
 *   No AI, no queue. The program does not set `questions_before_live`, so Approve plan cannot start the AI.
 * - `remove`: deletes that product (found by its slug inside E2E Test Co) and everything under it.
 *   It touches no other product and no other organization. Safe to run when nothing exists.
 *
 * The database comes from backend/.env.<NODE_ENV> (development by default), as in the app.
 */
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(backendRoot, `.env.${process.env.NODE_ENV || 'development'}`), quiet: true });
dotenv.config({ path: path.join(backendRoot, '.env'), quiet: true });

const E2E_ORG_SLUG = 'e2e-test-co';
const SLUG = 'f19-live-run';
const prisma = new PrismaClient();

async function orgOrThrow() {
  const org = await prisma.organizations.findUnique({ where: { slug: E2E_ORG_SLUG } });
  if (!org) throw new Error('E2E Test Co does not exist. Run `npm run e2e:seed` first.');
  return org;
}

async function findProduct(org) {
  return prisma.products.findUnique({ where: { organization_id_slug: { organization_id: org.id, slug: SLUG } } });
}

async function remove() {
  const org = await prisma.organizations.findUnique({ where: { slug: E2E_ORG_SLUG } });
  if (!org) return console.error('No E2E Test Co: nothing to remove.');
  const product = await findProduct(org);
  if (!product) return console.error('No F19 product: nothing to remove.');
  if (product.organization_id !== org.id) throw new Error('Refusing: the product is not in E2E Test Co.');

  const programs = await prisma.programs.findMany({ where: { product_id: product.id }, select: { id: true } });
  const programIds = programs.map((p) => p.id);
  const modules = await prisma.modules.findMany({ where: { program_id: { in: programIds } }, select: { id: true } });
  const moduleIds = modules.map((m) => m.id);
  const lessons = await prisma.lessons.findMany({ where: { module_id: { in: moduleIds } }, select: { id: true } });
  const lessonIds = lessons.map((l) => l.id);

  const counts = await prisma.$transaction(async (tx) => {
    const out = {};
    out.questions = (await tx.questions.deleteMany({ where: { module_id: { in: moduleIds } } })).count;
    out.revisions = (await tx.lesson_revisions.deleteMany({ where: { lesson_id: { in: lessonIds } } })).count;
    out.lessons = (await tx.lessons.deleteMany({ where: { id: { in: lessonIds } } })).count;
    out.modules = (await tx.modules.deleteMany({ where: { id: { in: moduleIds } } })).count;
    out.programs = (await tx.programs.deleteMany({ where: { id: { in: programIds } } })).count;
    out.companies = (await tx.product_companies.deleteMany({ where: { product_id: product.id } })).count;
    out.products = (await tx.products.deleteMany({ where: { id: product.id, organization_id: org.id } })).count;
    return out;
  });
  console.error(`Removed: ${JSON.stringify(counts)}`);
}

const question = (moduleId, lessonId, status, stem, extra = {}) => ({
  module_id: moduleId,
  lesson_id: lessonId,
  concept_id: 'M01-C1',
  type: 'mcq',
  difficulty: 'medium',
  stem,
  options: ['Sales teams', 'Support teams', 'Finance teams', 'Every team'],
  correct_option_text: 'Every team',
  explanation: 'The product is for every team.',
  ...(status === 'verified' ? { status, approved_at: new Date() } : { status }),
  ...extra,
});

async function create() {
  const org = await orgOrThrow();
  if (await findProduct(org)) throw new Error('The F19 product already exists. Run `remove` first.');

  const product = await prisma.products.create({
    data: {
      organization_id: org.id,
      name: 'F19 Live Run',
      slug: SLUG,
      description: 'Throw-away product for the F-19 live run. Safe to delete.',
      website_url: 'https://example.com',
      exclude_paths: [],
      status: 'draft',
      settings: {},
      onboarding: {
        ingest: { state: 'skipped' },
        segments: { state: 'skipped' },
        objections: { state: 'skipped' },
        personas: { state: 'skipped' },
      },
    },
  });
  await prisma.product_companies.create({ data: { product_id: product.id, organization_id: org.id } });
  const program = await prisma.programs.create({
    data: {
      organization_id: org.id,
      product_id: product.id,
      type: 'sales',
      name: 'F19 Live Run sales training',
      counterpart: 'buyer',
      settings: { pass_mark: 80, overall_pass_mark: 80, strict_order: true, cert_required_personas: 1 },
      status: 'draft',
    },
  });

  const outline = (title) => ({
    summary: `About ${title}`,
    objectives: ['Explain it'],
    concepts: [{ id: 'M01-C1', name: 'Core idea', description: '' }],
    source_urls: [],
    segment_tags: [],
  });
  const text = (t) => `# ${t}\n\nThe text of this lesson, long enough to read.`;
  const now = new Date();

  // Module 1: live. Lessons approved, quiz verified.
  const live = await prisma.modules.create({
    data: { organization_id: org.id, program_id: program.id, sort_order: 1, title: 'Meet the product', kind: 'product', outline: outline('Meet the product'), status: 'published', approved_at: now, published_at: now },
  });
  const liveLessons = [];
  for (const [i, t] of ['What it does', 'Who it is for'].entries()) {
    liveLessons.push(await prisma.lessons.create({
      data: { module_id: live.id, sort_order: i + 1, title: t, content_md: text(t), key_points: ['One point'], status: 'approved', approved_at: now },
    }));
  }
  await prisma.questions.createMany({
    data: [
      question(live.id, liveLessons[0].id, 'verified', 'Which teams is the product made for?'),
      question(live.id, liveLessons[1].id, 'verified', 'Which plan suits a team of five people?'),
    ],
  });

  // Module 2: plan approved. Lessons written (draft), quiz not yet approved.
  const next = await prisma.modules.create({
    data: { organization_id: org.id, program_id: program.id, sort_order: 2, title: 'Handling objections', kind: 'skills', outline: outline('Handling objections'), status: 'outline_approved', approved_at: now },
  });
  const nextLessons = [];
  for (const [i, t] of ['Price pushback', 'We already have a tool', 'Not now'].entries()) {
    nextLessons.push(await prisma.lessons.create({
      data: { module_id: next.id, sort_order: i + 1, title: t, content_md: text(t), key_points: ['One point'], status: 'draft' },
    }));
  }
  await prisma.questions.createMany({
    data: [
      question(next.id, nextLessons[0].id, 'checked', 'What do you do first when a buyer says it costs too much?'),
      question(next.id, nextLessons[1].id, 'flagged', 'Which answer fits a buyer who already has a tool?', { check_notes: 'The lesson does not say Finance.' }),
    ],
  });

  console.log(JSON.stringify({
    productId: product.id,
    programId: program.id,
    moduleIds: [live.id, next.id],
    lessonIds: { live: liveLessons.map((l) => l.id), next: nextLessons.map((l) => l.id) },
  }));
}

try {
  const command = process.argv[2];
  if (command === 'create') await create();
  else if (command === 'remove') await remove();
  else throw new Error('Usage: node scripts/e2e-f19-fixture.mjs [create|remove]');
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
