import prisma from '../../config/database.js';

/**
 * Helpful links for a lesson (demo, video, download, pricing, guides). Taken from the pages the
 * module's lessons were written from, plus the product's own demo and video pages, which help in
 * any module. Classified by address and title, so it costs no AI call and never invents a link.
 */
const TYPES = [
  { type: 'video', label: 'Video', re: /(youtube\.com|youtu\.be|vimeo\.com|loom\.com|wistia\.|\/videos?(\/|$|\?)|webinar|tutorial)/i },
  { type: 'demo', label: 'Demo', re: /(demo|free-?trial|\/trial|book-a-|schedule|get-started|sign-?up)/i },
  { type: 'download', label: 'Download', re: /(download|\.exe(\?|$)|\.dmg(\?|$)|\.pdf(\?|$))/i },
  { type: 'pricing', label: 'Pricing', re: /(pricing|\/plans?(\/|$))/i },
  { type: 'guide', label: 'Guide', re: /(\/docs?(\/|$)|help|support|knowledge-?base|\/kb\/|faq|how-?to|guide)/i },
];
const PRODUCT_WIDE = new Set(['video', 'demo']);
const MAX_LINKS = 6;
const MAX_PRODUCT_WIDE = 2;

export function classifyResource(url, title = '') {
  const hay = `${url} ${title}`;
  for (const t of TYPES) if (t.re.test(hay)) return { type: t.type, label: t.label };
  return { type: 'page', label: 'Page' };
}

const isWeb = (u) => typeof u === 'string' && /^https?:\/\//i.test(u);
const ORDER = { demo: 0, video: 1, download: 2, pricing: 3, guide: 4, page: 5 };

/**
 * @param {string[]} moduleUrls  pages this module's lessons use
 * @param {{ url: string, title: string | null }[]} productPages  every active page of the product
 */
export function moduleResources(moduleUrls, productPages) {
  const titles = new Map(productPages.map((p) => [p.url, p.title || '']));
  const seen = new Set();
  const out = [];
  const add = (url, { onlyTypes } = {}) => {
    if (!isWeb(url) || seen.has(url)) return;
    const title = titles.get(url) || '';
    const c = classifyResource(url, title);
    if (onlyTypes && !onlyTypes.has(c.type)) return;
    seen.add(url);
    out.push({ url, title: title || url.replace(/^https?:\/\/(www\.)?/, ''), ...c });
  };
  for (const u of moduleUrls) add(u);
  let wide = 0;
  for (const p of productPages) {
    if (wide >= MAX_PRODUCT_WIDE) break;
    const before = out.length;
    add(p.url, { onlyTypes: PRODUCT_WIDE });
    if (out.length > before) wide += 1;
  }
  return out.sort((a, b) => ORDER[a.type] - ORDER[b.type]).slice(0, MAX_LINKS);
}

/** Links for one lesson: the pages it was written from, then the product's demo and video pages. */
export async function lessonResources(lesson, productId) {
  const urls = [...(lesson.source_refs || []).map((r) => r?.url), ...(lesson.plan?.source_urls || [])];
  const productPages = await prisma.kb_sources.findMany({
    where: { product_id: productId, status: 'active', url: { startsWith: 'http' } },
    select: { url: true, title: true },
    orderBy: { url: 'asc' },
  });
  return moduleResources(urls, productPages);
}
