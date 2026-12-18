/**
 * Where Sales training content comes from: one data file per product for now
 * (prisma/data/sales-training). When it moves to an API or to Tracks, change only this file.
 */
import * as merawork from '../../../prisma/data/sales-training/merawork.js';

const CONTENT = [merawork];
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** The Sales training content for a product, matched by name (spaces and capitals ignored), or null. */
export function salesContentFor(productName) {
  return CONTENT.find((c) => norm(c.PRODUCT) === norm(productName)) || null;
}
