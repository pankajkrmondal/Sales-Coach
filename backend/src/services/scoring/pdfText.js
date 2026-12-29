/**
 * G-06 (28 Dec 2026): text in any script for the certificate PDF. PDFKit's own Helvetica has Western letters only, so
 * a name in Hindi, Tamil or Greek printed as wrong signs. Such text is drawn with the Noto Sans file of its script
 * (assets/fonts, SIL Open Font License). Chinese, Japanese and Korean are not included: those fonts are very large.
 */
import { fileURLToPath } from 'node:url';

const FONT_DIR = fileURLToPath(new URL('../../assets/fonts/', import.meta.url));

// Everything Helvetica can print (the Windows-1252 set)
const WESTERN = /^[\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]*$/;
const SCRIPTS = [
  ['devanagari', /\p{Script=Devanagari}/u],
  ['bengali', /\p{Script=Bengali}/u],
  ['gujarati', /\p{Script=Gujarati}/u],
  ['gurmukhi', /\p{Script=Gurmukhi}/u],
  ['tamil', /\p{Script=Tamil}/u],
  ['telugu', /\p{Script=Telugu}/u],
  ['kannada', /\p{Script=Kannada}/u],
  ['malayalam', /\p{Script=Malayalam}/u],
  ['arabic', /\p{Script=Arabic}/u],
  ['greek', /\p{Script=Greek}/u],
  ['cyrillic', /[\u0400-\u045f\u0490\u0491\u04b0\u04b1\u2116]/],
  ['cyrillic-ext', /\p{Script=Cyrillic}/u],
  ['vietnamese', /[\u0102\u0103\u0110\u0111\u0128\u0129\u0168\u0169\u01a0\u01a1\u01af\u01b0\u1ea0-\u1ef9]/],
  ['latin-ext', /\p{Script=Latin}/u],
];
// A joiner, vowel sign or accent belongs to the letter before it, so it stays in that letter's font
const FOLLOWS = /[\p{M}\u200c\u200d]/u;

const PLAIN_MARKS = { mark: false, mkmk: false, abvm: false, blwm: false, curs: false };

/** A word as pieces of one font each: [{ script, text }]; script null = Helvetica. */
export function fontRuns(word) {
  const runs = [];
  for (const ch of String(word).normalize('NFC')) {
    const last = runs.at(-1);
    const script = last && FOLLOWS.test(ch) ? last.script : WESTERN.test(ch) ? null : SCRIPTS.find(([, re]) => re.test(ch))?.[0] ?? null;
    if (last && last.script === script) last.text += ch;
    else runs.push({ script, text: ch });
  }
  return runs;
}

/** Arabic and Urdu words that stand together are read from right to left. */
export function visualOrder(words) {
  const out = [];
  let group = [];
  const flush = () => { out.push(...group.reverse()); group = []; };
  for (const w of words) {
    if (/\p{Script=Arabic}/u.test(w)) group.push(w);
    else { flush(); out.push(w); }
  }
  flush();
  return out;
}

/** Draws text centred in a box, on more lines when needed. Same place and size as doc.text(…, { align: 'center' }). */
export function centredText(doc, text, x, y, { width, size, bold = false }) {
  const base = bold ? 'Helvetica-Bold' : 'Helvetica';
  if (WESTERN.test(text)) return doc.font(base).fontSize(size).text(text, x, y, { width, align: 'center' });

  const use = (script) => doc.font(script ? `${FONT_DIR}noto-sans-${script}-${bold ? 700 : 400}-normal.woff` : base).fontSize(size);
  // The PDF library fails on a few letter and sign pairs. Those are drawn without the fine placing of their signs.
  const sized = (r) => {
    try {
      return { ...r, width: use(r.script).widthOfString(r.text) };
    } catch {
      const features = { ...PLAIN_MARKS };
      return { ...r, features, width: use(r.script).widthOfString(r.text, { features }) };
    }
  };
  const measure = (word) => {
    const runs = fontRuns(word).map(sized);
    return { word, runs, width: runs.reduce((n, r) => n + r.width, 0) };
  };
  const space = use(null).widthOfString(' ');
  const lines = [[]];
  let used = 0;
  for (const w of String(text).split(/\s+/).filter(Boolean).map(measure)) {
    if (lines.at(-1).length && used + space + w.width > width) { lines.push([]); used = 0; }
    used += (lines.at(-1).length ? space : 0) + w.width;
    lines.at(-1).push(w);
  }
  const lineHeight = use(null).currentLineHeight(true);
  lines.forEach((line, i) => {
    const total = line.reduce((n, w) => n + w.width, 0) + space * (line.length - 1);
    let at = x + (width - total) / 2;
    const ordered = visualOrder(line.map((w) => w.word)).map((word) => line.find((w) => w.word === word));
    for (const w of ordered) {
      for (const r of w.runs) {
        // On one baseline: every font has its own height above it
        use(r.script).text(r.text, at, y + i * lineHeight + size * 0.77, { lineBreak: false, baseline: 'alphabetic', ...(r.features ? { features: r.features } : {}) });
        at += r.width;
      }
      at += space;
    }
  });
  return doc;
}
