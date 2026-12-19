/**
 * Where Sales training content comes from: a product's own data file (prisma/data/sales-training),
 * else the default for every product (G-02). When it moves to an API or to Tracks, change only this file.
 */
import * as merawork from '../../../prisma/data/sales-training/merawork.js';
import { defaultSalesTraining } from '../../../prisma/data/sales-training/default.js';

const CONTENT = [merawork];

// RETIRED (F-21 step 6, 19 Dec 2026): matched by product name, so renaming the product removed its
// Sales training stage. Replaced by the slug match below; kept for reference.
// const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
// export function salesContentFor(productName) {
//   return CONTENT.find((c) => norm(c.PRODUCT) === norm(productName)) || null;
// }

// RETIRED (G-02, 19 Dec 2026): only a product with its own file had Sales training; every other
// product returned null and its learners skipped stage 2. Replaced by the default below; kept for reference.
// /**
//  * The Sales training content for a product, matched by its slug (F-21 step 6), or null.
//  * product: { slug } (a program's product), or the slug itself.
//  */
// export function salesContentFor(product) {
//   const slug = typeof product === 'string' ? product : product?.slug;
//   if (!slug) return null;
//   return CONTENT.find((c) => c.SLUG === slug) || null;
// }

/**
 * The Sales training content for a product: its own file, matched by slug (F-21 step 6), else the
 * default with the product's name (G-02). `ORIGIN` is 'default' on the default; a file has none.
 * product: { slug, name } (a program's product). A bare slug gives only its own file (null otherwise),
 * because the default needs the product's name. No product gives null.
 */
export function salesContentFor(product) {
  const slug = typeof product === 'string' ? product : product?.slug;
  const own = slug ? CONTENT.find((c) => c.SLUG === slug) : null;
  if (own) return own;
  if (!product || typeof product !== 'object' || (!slug && !product.name)) return null;
  return defaultSalesTraining(product);
}

/** Where a product's Sales training comes from: 'file' (its own) or 'default' (G-02). */
export const salesOrigin = (content) => (content ? content.ORIGIN || 'file' : null);
