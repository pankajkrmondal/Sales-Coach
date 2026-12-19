/**
 * F-24 live run: what is left of a product in the database. Reads only.
 * Usage: node scripts/e2e-f24-check.mjs '<json from e2e-f19-fixture.mjs create>'
 *
 * Prints one JSON line:
 * - left: rows that still belong to the product, per table (all 0 after a delete);
 * - others: rows of the other products in E2E Test Co (products, programs, modules, lessons, questions),
 *   so a run can show that the delete touched nothing else;
 * - logged: "Removed product" entries in the activity log for the product (kept on purpose).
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
const prisma = new PrismaClient();

async function main() {
  const { productId, programId, moduleIds = [], lessonIds: lessonGroups = [] } = JSON.parse(process.argv[2] || '{}');
  // The fixture prints lessonIds as { live: [...], next: [...] }
  const lessonIds = Array.isArray(lessonGroups) ? lessonGroups : Object.values(lessonGroups).flat();
  if (!productId || !programId) throw new Error('Give the JSON that e2e-f19-fixture.mjs create printed.');
  const org = await prisma.organizations.findUnique({ where: { slug: E2E_ORG_SLUG } });
  if (!org) throw new Error('E2E Test Co does not exist.');

  const byProduct = { product_id: productId };
  const left = {
    products: await prisma.products.count({ where: { id: productId } }),
    product_companies: await prisma.product_companies.count({ where: byProduct }),
    product_assignments: await prisma.product_assignments.count({ where: byProduct }),
    programs: await prisma.programs.count({ where: { OR: [{ id: programId }, byProduct] } }),
    modules: await prisma.modules.count({ where: { OR: [{ id: { in: moduleIds } }, { program_id: programId }] } }),
    lessons: await prisma.lessons.count({ where: { id: { in: lessonIds } } }),
    lesson_revisions: await prisma.lesson_revisions.count({ where: { lesson_id: { in: lessonIds } } }),
    questions: await prisma.questions.count({ where: { module_id: { in: moduleIds } } }),
    personas: await prisma.personas.count({ where: { program_id: programId } }),
    kb_sources: await prisma.kb_sources.count({ where: byProduct }),
    kb_chunks: await prisma.kb_chunks.count({ where: byProduct }),
    product_segments: await prisma.product_segments.count({ where: byProduct }),
    objections: await prisma.objections.count({ where: byProduct }),
    sales_inputs: await prisma.sales_inputs.count({ where: byProduct }),
    api_keys: await prisma.api_keys.count({ where: byProduct }),
    sync_runs: await prisma.sync_runs.count({ where: byProduct }),
    content_updates: await prisma.content_updates.count({ where: byProduct }),
    teams: await prisma.teams.count({ where: byProduct }),
  };

  const otherProducts = { organization_id: org.id, id: { not: productId } };
  const otherPrograms = { product: otherProducts };
  const others = {
    products: await prisma.products.count({ where: otherProducts }),
    programs: await prisma.programs.count({ where: otherPrograms }),
    modules: await prisma.modules.count({ where: { program: otherPrograms } }),
    lessons: await prisma.lessons.count({ where: { module: { program: otherPrograms } } }),
    questions: await prisma.questions.count({ where: { module: { program: otherPrograms } } }),
  };

  const logged = await prisma.activity_log.count({ where: { resource_type: 'PRODUCT', resource_id: productId, action: 'DELETE' } });
  console.log(JSON.stringify({ left, others, logged }));
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
