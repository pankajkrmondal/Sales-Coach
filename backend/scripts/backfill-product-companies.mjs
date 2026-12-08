// Gives every product its owner company in product_companies (doc 15, Phase 3). Safe to run again.
// Run in backend\: node scripts/backfill-product-companies.mjs
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const db = await import(pathToFileURL(path.resolve('src/config/database.js')).href);
const prisma = db.default;

const products = await prisma.products.findMany({ select: { id: true, organization_id: true, created_at: true } });
const result = await prisma.product_companies.createMany({
  // The date assigned is the date the product was added
  data: products.map((p) => ({ product_id: p.id, organization_id: p.organization_id, assigned_at: p.created_at })),
  skipDuplicates: true,
});
console.log(JSON.stringify({ products: products.length, added: result.count }));
await db.disconnectDatabase();
