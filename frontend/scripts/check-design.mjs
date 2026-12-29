/**
 * The automatic design check: npm run check:design (G-09, package 5B)
 *
 * The look lives in src/tq (ui.jsx, tq.css) and src/theme. A screen may not type its own
 *   size    text size   fontSize: 13   font-size: 13px      -> the classes of tq.css, or var(--tq-t-help)
 *   colour  #4F2FB8   rgb(...)                              -> var(--tq-violet)
 *   button  <button>, or Ant Design's <Button>              -> Button, TextLink, LinkButton of tq/ui.jsx
 *
 * What was there on 28 Dec 2026 is counted per file in design-exceptions.json. A count may only go down.
 *   node scripts/check-design.mjs            fails when a file has more than its count
 *   node scripts/check-design.mjs --lower    writes the lower counts after a screen was cleaned up
 *   node scripts/check-design.mjs --list QuizPage    shows the lines of the files with that name
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const KINDS = ['size', 'colour', 'button'];
const HEX = /(?<=["'`\s:(,])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi;
const RGB = /\brgba?\(/gi;
const SIZE = /\bfontSize\s*[:=]\s*(?!\{?\s*['"`]?(?:var\(|inherit))|\bfont-size\s*:\s*(?!\s*(?:var\(|inherit))/g;

/** Comments go, line breaks stay, so that line numbers still fit. */
const withoutComments = (text) =>
  text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' ')).replace(/(^|[\s;{}),])\/\/[^\n]*/g, '$1');

export function findings(text) {
  const code = withoutComments(text);
  const antd = /import\s*\{[^}]*\bButton\b[^}]*\}\s*from\s*['"]antd['"]/.test(code);
  const at = (kind, regex) => [...code.matchAll(regex)].map((m) => ({ kind, line: code.slice(0, m.index).split('\n').length }));
  return [...at('size', SIZE), ...at('colour', HEX), ...at('colour', RGB), ...at('button', antd ? /<(?:button|Button)\b/g : /<button\b/g)];
}

/** What a file has too much of, and what it has less of than its exception allows. */
export function compare(counts, allowed) {
  const more = [];
  const less = [];
  for (const file of new Set([...Object.keys(counts), ...Object.keys(allowed)])) {
    for (const kind of KINDS) {
      const now = counts[file]?.[kind] ?? 0;
      const max = allowed[file]?.[kind] ?? 0;
      if (now > max) more.push({ file, kind, now, max });
      if (now < max) less.push({ file, kind, now, max });
    }
  }
  return { more, less };
}

function screens(src) {
  // The classic admin is left out: package 8A switches it off
  return ['pages', 'components', 'layouts']
    .flatMap((dir) => readdirSync(join(src, dir), { recursive: true }).map((f) => join(src, dir, f)))
    .filter((f) => /\.(jsx?|css)$/.test(f) && !relative(src, f).startsWith(join('pages', 'admin') + sep));
}

function main() {
  const src = join(HERE, '..', 'src');
  const listFile = join(HERE, 'design-exceptions.json');
  const args = process.argv.slice(2);
  const found = Object.fromEntries(screens(src).map((f) => [relative(src, f).split(sep).join('/'), findings(readFileSync(f, 'utf8'))]));

  if (args[0] === '--list') {
    for (const [file, all] of Object.entries(found)) {
      if (!args[1] || file.includes(args[1])) all.forEach((x) => console.log(`src/${file}:${x.line}  ${x.kind}`));
    }
    return 0;
  }

  const counts = {};
  for (const [file, all] of Object.entries(found)) {
    if (all.length) counts[file] = Object.fromEntries(KINDS.map((k) => [k, all.filter((x) => x.kind === k).length]).filter(([, n]) => n));
  }
  const save = (list) => writeFileSync(listFile, `${JSON.stringify(Object.fromEntries(Object.entries(list).sort(([a], [b]) => (a < b ? -1 : 1))), null, 2)}\n`);
  const sum = (list) => KINDS.map((k) => `${k} ${Object.values(list).reduce((n, c) => n + (c[k] ?? 0), 0)}`).join(', ');

  if (!existsSync(listFile)) save(counts);
  const { more, less } = compare(counts, JSON.parse(readFileSync(listFile, 'utf8')));
  if (more.length) {
    console.log('design check: FAILED. Use the parts in src/tq/ui.jsx and the classes in src/tq/tq.css.');
    more.forEach((m) => console.log(`  src/${m.file}: ${m.kind} ${m.now}, allowed ${m.max}`));
    console.log('  Show the lines: node scripts/check-design.mjs --list <part of the file name>');
    return 1;
  }
  if (less.length && args[0] === '--lower') save(counts);
  console.log(`design check: ok. Still to clean up in ${Object.keys(counts).length} files: ${sum(counts)}`);
  if (less.length && args[0] !== '--lower') console.log(`  ${less.length} counts can go down: node scripts/check-design.mjs --lower`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = main();
