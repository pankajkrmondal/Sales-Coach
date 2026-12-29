import api, { errorMessage } from './api.js';

/** The address the server gives a new product when no sitemap is typed. It has to follow the website when that changes. */
export const defaultSitemap = (website) => (website ? `${new URL(website).origin}/sitemap.xml` : null);

/** What the server can read (documents.service.js). */
export const FILE_TYPES = ['.pdf', '.docx', '.pptx', '.txt', '.md', '.json'];

/** Also used by Keep it up to date. fields: { replaceId } for a new version of a document. */
export async function upload(productId, file, fields = {}) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  form.append('file', file);
  return (await api.post(`/admin/products/${productId}/documents`, form, { timeout: 180_000 })).data;
}

/**
 * F-21: what the AI knows (buyer summary, pricing rule, competitors). Only the `facts` part is sent, so the
 * product's other settings stay as they are (productAdmin.service.js saveSettings replaces only what it is given).
 * A failure is reported, not thrown: the rest of the save goes on.
 */
async function saveFacts(productId, facts, problems, onProgress) {
  if (!facts) return;
  onProgress('Saving what the AI knows');
  try {
    await api.put(`/admin/products/${productId}/settings`, { facts });
  } catch (err) {
    problems.push(`What the AI knows was not saved: ${errorMessage(err)}`);
  }
}

/**
 * Add a product: save it, upload its documents and pasted text, then start the build.
 * One build call is enough: /learning reads the sources first and then writes the course plan.
 * A separate "read" call would make the server refuse it, because a step is already running.
 *
 * @param {Object} payload - { name, website_url, sitemap_url, exclude_paths[], documents[], texts[{title, content}], facts? }
 * @param {Object} options - { productId (a product saved by an earlier try), onProgress(text) }
 * @returns {Promise<{ product, problems: string[], hasSources: boolean }>} hasSources false: nothing the AI can read got in
 */
export async function addProduct(payload, { productId, onProgress = () => {} } = {}) {
  const { documents = [], texts = [], facts = null } = payload;
  const body = {
    name: payload.name,
    website_url: payload.website_url || null,
    sitemap_url: payload.sitemap_url || (productId ? defaultSitemap(payload.website_url) : null),
    // The API takes a list, or nothing at all
    ...(payload.exclude_paths?.length ? { exclude_paths: payload.exclude_paths } : {}),
  };

  onProgress('Saving the product');
  const { data } = productId
    ? await api.patch(`/admin/products/${productId}`, body)
    : await api.post('/admin/products', body);
  const { product } = data;

  const problems = [];
  // Before the build starts, so the course plan, lessons and objections are written with them
  await saveFacts(product.id, facts, problems, onProgress);
  let accepted = 0;
  for (const [i, doc] of documents.entries()) {
    onProgress(`Uploading ${doc.name} (${i + 1} of ${documents.length})`);
    try {
      await upload(product.id, doc, { deferIndex: '1' });
      accepted += 1;
    } catch (err) {
      problems.push(`${doc.name}: ${errorMessage(err)}`);
    }
  }
  for (const text of texts) {
    onProgress('Saving the pasted text');
    try {
      await api.post(`/admin/products/${product.id}/text-sources`, { format: 'text', ...text, deferIndex: true });
      accepted += 1;
    } catch (err) {
      problems.push(`${text.title}: ${errorMessage(err)}`);
    }
  }

  const hasSources = Boolean(body.website_url || body.sitemap_url || accepted);
  if (hasSources) {
    onProgress('Starting the build');
    try {
      await api.post(`/admin/products/${product.id}/learning`, {});
    } catch (err) {
      problems.push(`The build did not start: ${errorMessage(err)}`);
    }
  }
  return { product, problems, hasSources };
}

/**
 * Saves changes to a product that exists. What happens to changed sources depends on the course:
 * - no course yet: everything is read again, so the plan is written from the new material;
 * - a course exists: a new website address or a replaced document goes through the normal check, and what
 *   changed waits for approval under Keep up to date. Lessons never change by themselves.
 *
 * @param {Object} product - { id, name, website_url, sitemap_url, exclude_paths[] } as saved now
 * @param {Object} values - from ProductForm
 * @returns {Promise<{ problems: string[], reading: boolean, checking: boolean }>}
 */
export async function saveProduct(product, values, { hasCourse, onProgress = () => {} }) {
  const site = values.website_url || null;
  // Left blank, the sitemap keeps following the website; one that was filled in by the server is not a change
  const auto = defaultSitemap(site);
  const keepsAuto = site === product.website_url && (!product.sitemap_url || product.sitemap_url === auto);
  const body = {
    name: values.name,
    website_url: site,
    sitemap_url: values.sitemap_url || (keepsAuto ? product.sitemap_url : auto),
    exclude_paths: values.exclude_paths,
  };
  const same = (k) => JSON.stringify(body[k] ?? null) === JSON.stringify(product[k] ?? null);
  const websiteChanged = !['website_url', 'sitemap_url', 'exclude_paths'].every(same);

  onProgress('Saving the product');
  if (websiteChanged || !same('name')) await api.patch(`/admin/products/${product.id}`, body);

  const problems = [];
  await saveFacts(product.id, values.facts, problems, onProgress);
  let documentsChanged = 0;
  const attempt = async (label, progress, run) => {
    onProgress(progress);
    try {
      await run();
      documentsChanged += 1;
    } catch (err) {
      problems.push(`${label}: ${errorMessage(err)}`);
    }
  };
  const path = `/admin/products/${product.id}`;
  // Without a course, one read at the end indexes everything
  const defer = hasCourse ? {} : { deferIndex: '1' };
  for (const { id, file } of values.replace) {
    await attempt(file.name, `Uploading ${file.name}`, async () => {
      if (hasCourse) await upload(product.id, file, { replaceId: id });
      else {
        await upload(product.id, file, defer);
        await api.delete(`/admin/documents/${id}`);
      }
    });
  }
  for (const file of values.documents) await attempt(file.name, `Uploading ${file.name}`, () => upload(product.id, file, defer));
  for (const text of values.texts) {
    await attempt(text.title, 'Saving the pasted text', () => api.post(`${path}/text-sources`, { format: 'text', ...text, deferIndex: !hasCourse }));
  }
  for (const id of values.remove) await attempt('A document', 'Removing a document', () => api.delete(`/admin/documents/${id}`));

  const result = { problems, reading: false, checking: false };
  const read = async (url, flag, payload = {}) => {
    onProgress('Starting to read');
    try {
      await api.post(url, payload);
      result[flag] = true;
    } catch (err) {
      problems.push(`Saved, but the new material was not read: ${errorMessage(err)}`);
    }
  };
  if (!hasCourse && (websiteChanged || documentsChanged)) await read(`${path}/onboarding/ingest`, 'reading');
  if (hasCourse && websiteChanged && (body.website_url || body.sitemap_url)) {
    // The same website at a new address: the check renames its pages instead of adding them again (F-19 step 4)
    const moved = values.website_move === 'same' && product.website_url && body.website_url && body.website_url !== product.website_url;
    await read(`${path}/sync`, 'checking', moved ? { moved_from: product.website_url } : {});
    result.moved = Boolean(moved && result.checking);
  }
  return result;
}
