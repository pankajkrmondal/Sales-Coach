/**
 * Puts a lesson's helpful links into its own text: each link goes on the first phrase that matches it
 * (the page's name, its address words, or a word for its kind such as "demo"). Links that match nothing
 * go into one closing sentence, so the lesson needs no separate box of link cards.
 */
const KIND_WORDS = {
  demo: ['book a free demo', 'book a demo', 'free demo', 'free trial', 'demo'],
  video: ['video', 'webinar', 'tutorial'],
  download: ['download', 'installer'],
  pricing: ['pricing', 'price plans', 'plans'],
  guide: ['help centre', 'help center', 'guide', 'support'],
  page: [],
};
const STOP = new Set(['the', 'and', 'for', 'with', 'your', 'how', 'what', 'why', 'www', 'com', 'html', 'index', 'page', 'pages', 'blog', 'en', 'in']);

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** "How Mera Work works | Mera Work" → "How Mera Work works" */
export function cleanTitle(title = '') {
  return String(title).replace(/[[\]]/g, '').split(/\s+[|–—]\s+|\s+-\s+/)[0].replace(/[:.]+$/, '').trim();
}

function phrasesFor(r) {
  const out = [];
  const title = cleanTitle(r.title);
  if (title && title.length <= 60 && !/^https?:/i.test(title)) out.push(title);
  if (/case[- ]stud/i.test(`${r.url} ${r.title}`)) out.push('case study');
  out.push(...(KIND_WORDS[r.type] || []));
  try {
    const parts = new URL(r.url).pathname.split('/').filter(Boolean);
    const last = parts[parts.length - 1];
    if (last) {
      const words = last.replace(/\.[a-z]+$/i, '').split(/[-_]+/).filter(Boolean);
      if (words.length > 1) out.push(words.join(' '));
      for (const w of words) if (w.length >= 5 && !STOP.has(w.toLowerCase())) out.push(w);
    }
  } catch { /* not a web address */ }
  return [...new Set(out.map((p) => p.trim()).filter((p) => p.length >= 4))];
}

/** Applies fn to the plain-text parts of a line, leaving existing links and inline code alone. */
function mapPlain(line, fn) {
  const re = /(`[^`]*`|!?\[[^\]]*\]\([^)]*\)|https?:\/\/\S+)/g;
  let out = '';
  let last = 0;
  let m;
  let done = false;
  while ((m = re.exec(line))) {
    const before = line.slice(last, m.index);
    if (!done) { const r = fn(before); out += r.text; done = r.done; } else out += before;
    out += m[0];
    last = m.index + m[0].length;
  }
  const rest = line.slice(last);
  if (!done) { const r = fn(rest); out += r.text; done = r.done; } else out += rest;
  return { text: out, done };
}

function linkFirst(lines, phrase, url) {
  const words = phrase.split(/\s+/).map(escapeRe).join('\\s+');
  const re = new RegExp(`(^|[^\\w])(${words})(?=$|[^\\w])`, 'i');
  let inCode = false;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^\s*```/.test(line)) { inCode = !inCode; continue; }
    if (inCode || /^\s*#/.test(line)) continue;
    const r = mapPlain(line, (text) => {
      const m = re.exec(text);
      if (!m) return { text, done: false };
      const at = m.index + m[1].length;
      return { text: `${text.slice(0, at)}[${m[2]}](${url})${text.slice(at + m[2].length)}`, done: true };
    });
    if (r.done) { lines[i] = r.text; return true; }
  }
  return false;
}

export function inlineLinks(md, resources = []) {
  const lines = String(md || '').split('\n');
  const left = [];
  for (const r of resources) {
    if (!r?.url) continue;
    const placed = phrasesFor(r).some((p) => linkFirst(lines, p, r.url));
    if (!placed) left.push(r);
  }
  let text = lines.join('\n');
  if (left.length) {
    const names = left.map((r) => `[${cleanTitle(r.title) || r.url.replace(/^https?:\/\/(www\.)?/, '')}](${r.url})`);
    const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
    text += `\n\nTo go further, see ${list}.`;
  }
  return text;
}
