// Live check of doc 15 Phase 3 access rules on the shared database. Creates a temporary company
// "Phase 3 check (temp)", assigns the given product to it, checks what that company's people
// can and cannot reach, takes the product away again, and deletes the company. Writes nothing else.
// Run in backend\: node scripts/check-product-companies.mjs <productId>
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const productId = process.argv[2];
if (!/^[0-9a-f-]{36}$/.test(productId || '')) throw new Error('Give the product id');
const load = (p) => import(pathToFileURL(path.resolve(p)).href);
const db = await load('src/config/database.js');
const prisma = db.default;
const { learnerPrograms, programView } = await load('src/services/learner/progress.service.js');
const { managerPrograms } = await load('src/services/scoring/team.service.js');
const { accessOptions } = await load('src/services/users/users.service.js');
const { assertProductAccess } = await load('src/services/users/access.service.js');
const { setProductCompanies, listProducts } = await load('src/services/products/productAdmin.service.js');

const product = await prisma.products.findUniqueOrThrow({ where: { id: productId }, include: { programs: { where: { type: 'sales' } } } });
const program = product.programs[0];
const superAdmin = await prisma.users.findFirstOrThrow({ where: { role: 'super_admin', status: 'active', organization_id: product.organization_id } });
const org = await prisma.organizations.create({ data: { name: 'Phase 3 check (temp)', slug: `phase3-check-temp-${Date.now()}` } });
const fake = (role) => ({ id: '00000000-0000-4000-8000-000000000000', role, organization_id: org.id, status: 'active', productIds: [] });
const ca = fake('company_admin');
const sm = fake('sales_manager');
const results = [];
const check = async (name, fn) => {
  await fn();
  results.push(`ok  ${name}`);
};

try {
  await check('before assigning: the other company sees no course', async () => {
    assert.equal((await learnerPrograms(ca)).length, 0);
    await assert.rejects(programView(ca, program.id), (e) => e.statusCode === 404);
  });

  const companies = await setProductCompanies(superAdmin, product.id, [org.id]);
  await check('assigning keeps the owner and adds the company', async () => {
    const ids = companies.map((c) => c.organization.id);
    assert.ok(ids.includes(product.organization_id) && ids.includes(org.id));
  });
  await check('its company admin sees the course and previews it', async () => {
    assert.deepEqual((await learnerPrograms(ca)).map((p) => p.id), [program.id]);
    const view = await programView(ca, program.id);
    assert.equal(view.isAdmin, true);
    assert.ok(view.modules.length > 0);
  });
  await check('its sales manager sees the course in Team', async () => {
    assert.ok((await managerPrograms(sm)).some((p) => p.id === program.id));
  });
  await check('its admins can enrol their people in the course (Users form)', async () => {
    assert.ok((await accessOptions(ca, org.id)).programs.some((p) => p.id === program.id));
  });
  await check('its admins cannot edit the product (content stays with the owner)', async () => {
    await assert.rejects(assertProductAccess(ca, [product.id]), (e) => e.statusCode === 404);
  });
  await check('product list: shown to its admins, read only', async () => {
    const row = (await listProducts(ca, [])).find((p) => p.id === product.id);
    assert.ok(row && row.canEdit === false && row.companies.some((c) => c.id === org.id));
  });

  await setProductCompanies(superAdmin, product.id, []);
  await check('taking it away closes the course again; the owner stays', async () => {
    assert.equal((await learnerPrograms(ca)).length, 0);
    await assert.rejects(programView(ca, program.id), (e) => e.statusCode === 404);
    const left = await prisma.product_companies.findMany({ where: { product_id: product.id } });
    assert.deepEqual(left.map((c) => c.organization_id), [product.organization_id]);
  });
} finally {
  await prisma.product_companies.deleteMany({ where: { organization_id: org.id } });
  await prisma.organizations.delete({ where: { id: org.id } });
  console.log(results.join('\n'));
  console.log('temporary company deleted');
  await db.disconnectDatabase();
  process.exit(0);
}
