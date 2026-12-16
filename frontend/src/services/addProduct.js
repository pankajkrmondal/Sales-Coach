import api from './api.js';

function errorMessage(error) {
  if (error.response?.data?.message) return error.response.data.message;
  if (error.message) return error.message;
  return 'Unknown error';
}

/**
 * Add a product: create it, upload documents, add text sources, start ingest, create learning.
 * Reused by old and new admin screens.
 *
 * @param {Object} payload - { name, website_url, sitemap_url, exclude_paths, documents[], texts[], organizationIds[] }
 * @param {Object} options - { onProgress(stage, current, total), signal }
 * @returns {Promise<{ product, problems[] }>}
 */
export async function addProduct(payload, options = {}) {
  const { onProgress, signal } = options;
  const progress = onProgress || (() => {});

  try {
    // 1. Create product
    progress('Adding the product', 0, 0);
    const { data: productData } = await api.post('/admin/products', {
      name: payload.name,
      description: payload.description,
      website_url: payload.website_url,
      sitemap_url: payload.sitemap_url,
      exclude_paths: payload.exclude_paths,
      ...(payload.organizationIds?.length ? { organizationIds: payload.organizationIds } : {}),
    }, { signal });

    const product = productData.product;
    const problems = [];

    // 2. Upload documents
    const documents = payload.documents || [];
    for (let i = 0; i < documents.length; i += 1) {
      const doc = documents[i];
      progress(`Uploading ${doc.name}`, i + 1, documents.length);
      const formData = new FormData();
      formData.append('file', doc);
      formData.append('deferIndex', '1');
      try {
        await api.post(`/admin/products/${product.id}/documents`, formData, { timeout: 180_000, signal });
      } catch (err) {
        problems.push(`${doc.name}: ${errorMessage(err)}`);
      }
    }

    // 3. Add text sources
    const texts = payload.texts || [];
    for (let i = 0; i < texts.length; i += 1) {
      const text = texts[i];
      progress(`Adding ${text.title || 'pasted text'}`, i + 1, texts.length);
      try {
        await api.post(`/admin/products/${product.id}/text-sources`, {
          ...text,
          deferIndex: true,
        }, { signal });
      } catch (err) {
        problems.push(`${text.title || 'Pasted text'}: ${errorMessage(err)}`);
      }
    }

    // 4. Start ingest if any sources
    const hasSources = payload.website_url || documents.length > problems.filter((p) => p.includes('Uploading')).length || texts.length;
    if (hasSources) {
      progress("Starting 'Read website and documents'", 0, 0);
      try {
        await api.post(`/admin/products/${product.id}/onboarding/ingest`, {}, { signal });
      } catch (err) {
        problems.push(`Read website and documents: ${errorMessage(err)}`);
      }
    }

    // 5. Create learning (program)
    progress('Creating learning program', 0, 0);
    try {
      await api.post(`/admin/products/${product.id}/learning`, {}, { signal });
    } catch (err) {
      problems.push(`Create learning program: ${errorMessage(err)}`);
    }

    return { product, problems };
  } catch (err) {
    throw err;
  }
}
