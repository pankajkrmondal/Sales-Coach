/**
 * Per-product settings: segments, objection groups, product facts, course settings
 * and persona presets.
 *
 * Since G2 they are edited in Admin → Products and saved in products.settings.
 * A part that has not been saved there yet falls back to the data file
 * prisma/data/<slug>.<name>.json, so MeraWork keeps working unchanged until an
 * admin saves its settings for the first time.
 *
 * G-03 (19 Dec 2026): segments, objection groups and persona presets have a third fallback,
 * the product-neutral defaults in productDefaults.js, so every product without its own list
 * gets customer roles, objection groups and AI buyers (origin "default").
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { productDefault } from './productDefaults.js';

const DATA_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../prisma/data');

/** Data file name → key in products.settings */
export const SETTINGS_KEYS = Object.freeze({
  product: 'facts',
  course: 'course',
  segments: 'segments',
  'objection-groups': 'objection_groups',
  personas: 'personas',
  website: 'website', // G2c: { fetch_mode: auto | http | browser, max_pages }
});

/** The data file only (no database), or `fallback`. */
export function loadDataFile(slug, name, fallback = null) {
  const file = path.join(DATA_DIR, `${slug}.${name}.json`);
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/**
 * Returns the saved setting, else the data file, else the G-03 default (segments, objection
 * groups and persona presets only), else `fallback`.
 * @param {string | { slug: string, settings?: object }} product  a products row (preferred) or a slug (scripts)
 * @param {keyof SETTINGS_KEYS} name
 */
export function loadProductData(product, name, fallback = null) {
  if (product && typeof product === 'object') {
    const saved = product.settings?.[SETTINGS_KEYS[name]];
    if (saved !== undefined && saved !== null) return saved;
    // G-03 (19 Dec 2026): RETIRED, replaced by the default fallback below
    // return loadDataFile(product.slug, name, fallback);
    const file = loadDataFile(product.slug, name, null);
    if (file !== null) return file;
    return productDefault(name) ?? fallback;
  }
  // Scripts that pass a slug keep the data file only
  return loadDataFile(product, name, fallback);
}

/** Every part, as the setup screen shows it, with where each came from: saved | file | default | none. */
export function effectiveSettings(product) {
  const settings = {};
  const origin = {};
  for (const [name, key] of Object.entries(SETTINGS_KEYS)) {
    const saved = product.settings?.[key];
    if (saved !== undefined && saved !== null) {
      settings[key] = saved;
      origin[key] = 'saved';
    } else {
      const file = loadDataFile(product.slug, name, null);
      // G-03 (19 Dec 2026): RETIRED, replaced by the default fallback below
      // settings[key] = file;
      // origin[key] = file === null ? 'none' : 'file';
      const fallback = file === null ? productDefault(name) : null;
      settings[key] = file ?? fallback;
      origin[key] = file !== null ? 'file' : fallback !== null ? 'default' : 'none';
    }
  }
  return { settings, origin };
}
