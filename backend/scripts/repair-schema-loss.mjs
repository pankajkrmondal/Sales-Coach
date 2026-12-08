// Repairs data lost when a schema push from the 1 Dec starter code dropped and re-added
// columns and tables in the shared database (doc 15, section 7.5.1). It makes NO AI calls:
// everything comes from rows that survived and from saved AI answers in ai_cache.
//
//   node scripts/repair-schema-loss.mjs [--product merawork]            dry run (default): writes nothing
//   node scripts/repair-schema-loss.mjs [--product merawork] --apply    writes the confirmed repairs
//   add --details to list every lesson, batch and objection group
//
// What it restores, only into fields that are still empty (so it is safe to run again):
//  1. questions.lesson_id and content_hash. Each lesson's questions were saved in one
//     createMany (one created_at), lesson by lesson in sort order, so batch N of a module is
//     lesson N. Every pairing is checked by word overlap; only confirmed pairings are written.
//  2. lessons.key_points, content_hash, model, prompt_version, generated_at from the saved
//     lesson_write answer whose content_md equals the lesson's text exactly.
//  3. lessons.focus and plan, and modules.kind, from the saved course_outline answer, mapped
//     with the same page inventory and normaliser as the app. A lesson is confirmed only when
//     its title matches and the pages it cites (source_refs) are inside the restored plan.
//  4. The objection library, as DRAFTS (they need the owner's approval again): each saved
//     objection_library answer is matched to its group by the URLs it cites, then cleaned
//     with the app's sanitizeItems. The newest answer per group wins, as in the app.
// Not restorable here: approval/publish records (who, when), check notes of flagged
// questions, lesson revisions, teams and product assignments.
import prisma, { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { sha256 } from '../src/utils/hash.js';
import { loadProductData } from '../src/services/products/productData.js';
import { buildPageInventory, normalizeOutline } from '../src/services/course/outline.service.js';
import { segmentTag } from '../src/services/segments/segmentRegistry.js';
import { objectionGroupsFor } from '../src/services/products/onboarding.service.js';
import {
  sanitizeItems, segmentGroupSources, websiteGroupSources,
} from '../src/services/objections/objectionLibrary.service.js';

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : fallback;
};
const APPLY = args.includes('--apply');
const DETAILS = args.includes('--details');
const slug = arg('product', 'merawork');

const questionHash = (q) => sha256(`${q.stem.trim().toLowerCase()}\n${q.correct_option_text.trim().toLowerCase()}`);
const words = (text) => new Set((text.toLowerCase().match(/[a-z][a-z0-9'-]{3,}/g) || []));
const isEmptyJson = (v, empty) => JSON.stringify(v ?? empty) === JSON.stringify(empty);
const line = (s = '') => console.log(s);

// ── 1. Question → lesson links ─────────────────────────────────────
async function planQuestionLinks(program) {
  const modules = await prisma.modules.findMany({
    where: { program_id: program.id },
    orderBy: { sort_order: 'asc' },
    include: { lessons: { where: { status: 'approved' }, orderBy: { sort_order: 'asc' } } },
  });
  const updates = [];
  const rows = [];
  for (const m of modules) {
    const questions = await prisma.questions.findMany({ where: { module_id: m.id }, orderBy: { created_at: 'asc' } });
    const unlinked = questions.filter((q) => !q.lesson_id);
    const batches = [...new Map(questions.map((q) => [q.created_at.getTime(), []])).keys()]
      .map((t) => questions.filter((q) => q.created_at.getTime() === t));
    const row = { module: m.sort_order, lessons: m.lessons.length, batches: batches.length, questions: questions.length, unlinked: unlinked.length, confirmed: 0, result: '' };
    rows.push(row);
    if (!unlinked.length) { row.result = 'already linked'; continue; }
    if (batches.length !== m.lessons.length) { row.result = 'SKIP: batch count differs from lesson count'; continue; }

    // Word overlap, each word weighted by how few of the module's lessons use it
    const lessonWords = m.lessons.map((l) => words(`${l.title}\n${l.content_md}\n${(l.key_points || []).join('\n')}`));
    const df = new Map();
    for (const ws of lessonWords) for (const w of ws) df.set(w, (df.get(w) || 0) + 1);
    const notes = [];
    batches.forEach((batch, i) => {
      const qWords = words(batch.map((q) => `${q.stem}\n${q.correct_option_text}\n${q.explanation}`).join('\n'));
      const scores = lessonWords.map((ws) => [...qWords].reduce((s, w) => s + (ws.has(w) ? 1 / df.get(w) : 0), 0));
      const best = scores.indexOf(Math.max(...scores));
      const ok = best === i;
      if (ok) {
        row.confirmed += 1;
        for (const q of batch) {
          if (q.lesson_id) continue;
          updates.push({ id: q.id, lesson_id: m.lessons[i].id, content_hash: q.content_hash || questionHash(q) });
        }
      }
      notes.push(`${ok ? 'ok ' : 'NO '} batch ${i + 1} (${batch.length} q) → lesson ${m.lessons[i].sort_order} "${m.lessons[i].title}"` +
        `${ok ? '' : `; best match is lesson ${m.lessons[best].sort_order}`} [scores ${scores.map((s) => s.toFixed(1)).join(' / ')}]`);
    });
    row.result = row.confirmed === batches.length ? 'all batches confirmed' : `${batches.length - row.confirmed} batch(es) NOT confirmed (left as is)`;
    if (DETAILS) row.notes = notes;
  }
  return { updates, rows };
}

// ── 2. Lesson text metadata from lesson_write answers ─────────────
async function planLessonText(program) {
  const lessons = await prisma.lessons.findMany({ where: { module: { program_id: program.id } }, include: { module: { select: { sort_order: true } } } });
  const answers = await prisma.ai_cache.findMany({ where: { route: 'lesson_write' }, orderBy: { created_at: 'asc' } });
  const byText = new Map();
  for (const a of answers) {
    const md = a.response?.data?.content_md;
    if (md) byText.set(md, a); // newest wins
  }
  const updates = [];
  let matched = 0;
  const missing = [];
  for (const l of lessons) {
    const a = byText.get(l.content_md);
    if (!a) { missing.push(`M${l.module.sort_order} L${l.sort_order} ${l.title}`); continue; }
    matched += 1;
    const data = {};
    if (isEmptyJson(l.key_points, []) && a.response.data.key_points?.length) data.key_points = a.response.data.key_points;
    if (!l.content_hash) data.content_hash = sha256(l.content_md);
    if (!l.model) data.model = a.model;
    if (!l.prompt_version) data.prompt_version = a.prompt_version;
    if (!l.generated_at) data.generated_at = a.created_at; // when the AI wrote it (the save was seconds later)
    if (Object.keys(data).length) updates.push({ id: l.id, data });
  }
  return { updates, total: lessons.length, matched, missing };
}

// ── 3. Lesson focus and plan, module kind, from the course_outline answer ──
async function planOutline(program, product, objectionUrlsByCategory) {
  const answers = await prisma.ai_cache.findMany({ where: { route: 'course_outline' }, orderBy: { created_at: 'desc' } });
  if (!answers.length) return { note: 'no saved course_outline answer', lessonUpdates: [], moduleUpdates: [], rows: [] };
  const course = loadProductData(product, 'course', {}) || {};
  const facts = loadProductData(product, 'product', {}) || {};
  const inventory = await buildPageInventory(product.id, {
    excludePaths: course.exclude_paths || [],
    comparisonPath: course.comparison_path || null,
    topCompetitors: facts.top_competitors || [],
  });
  const segments = await prisma.product_segments.findMany({ where: { product_id: product.id, status: { not: 'rejected' } } });
  const allowedTags = segments.map((s) => segmentTag(s.dimension, s.name));
  const modules = await prisma.modules.findMany({
    where: { program_id: program.id },
    orderBy: { sort_order: 'asc' },
    include: { lessons: { orderBy: { sort_order: 'asc' } } },
  });

  // Several saved outlines: use the one whose module and lesson titles match the course best
  let best = null;
  for (const a of answers) {
    const { modules: outline, warnings } = normalizeOutline(a.response.data, { pages: inventory, allowedTags });
    const titleHits = modules.reduce((n, m, i) => n + (outline[i]?.title === m.title ? 1 : 0)
      + m.lessons.filter((l, k) => outline[i]?.lessons[k]?.title === l.title).length, 0);
    if (!best || titleHits > best.titleHits) best = { a, outline, warnings, titleHits };
  }
  const { outline, warnings } = best;

  const lessonUpdates = [];
  const moduleUpdates = [];
  const rows = [];
  modules.forEach((m, i) => {
    const om = outline[i];
    const row = { module: m.sort_order, title_match: om?.title === m.title, kind: om?.kind ?? '', lessons: m.lessons.length, confirmed: 0, problems: [] };
    rows.push(row);
    if (!om || om.title !== m.title) { row.problems.push('module title differs: skipped'); return; }
    if (m.kind === 'product' && om.kind && om.kind !== 'product') moduleUpdates.push({ id: m.id, data: { kind: om.kind } });
    m.lessons.forEach((l, k) => {
      const ol = om.lessons[k];
      if (!ol || ol.title !== l.title) { row.problems.push(`L${l.sort_order} title differs`); return; }
      // A lesson may cite its planned pages and the pages behind the objections of its
      // planned categories (lesson.service: allowedUrls = pages + objections' source_urls)
      const allowed = new Set([
        ...ol.source_urls,
        ...ol.objection_categories.flatMap((c) => [...(objectionUrlsByCategory.get(c) || [])]),
      ]);
      const cited = (l.source_refs || []).map((r) => r.url).filter(Boolean);
      const outside = cited.filter((u) => !allowed.has(u));
      if (outside.length) { row.problems.push(`L${l.sort_order} cites ${outside.length} page(s) outside the restored plan`); return; }
      row.confirmed += 1;
      const data = {};
      if (!l.focus) data.focus = ol.focus;
      if (isEmptyJson(l.plan, {})) data.plan = { source_urls: ol.source_urls, objection_categories: ol.objection_categories };
      if (Object.keys(data).length) lessonUpdates.push({ id: l.id, data });
    });
  });
  return { lessonUpdates, moduleUpdates, rows, inventory: inventory.length, outlineWarnings: warnings.length, savedAt: best.a.created_at };
}

// ── 4. Objection library, as drafts ───────────────────────────────
async function planObjections(product) {
  const existing = await prisma.objections.count({ where: { product_id: product.id } });
  const answers = await prisma.ai_cache.findMany({ where: { route: 'objection_library' }, orderBy: { created_at: 'asc' } });
  const config = loadProductData(product, 'objection-groups', null);
  const dimensions = (await prisma.product_segments.groupBy({ by: ['dimension'], where: { product_id: product.id } })).map((d) => d.dimension);
  const groups = objectionGroupsFor(config, dimensions);
  const allSegments = await prisma.product_segments.findMany({ where: { product_id: product.id }, select: { dimension: true, name: true } });
  const allowedTags = allSegments.map((s) => segmentTag(s.dimension, s.name)).sort();

  const groupUrls = [];
  for (const g of groups) {
    const sources = g.dimension ? await segmentGroupSources(product.id, g.dimension) : await websiteGroupSources(product.id, g);
    groupUrls.push({ group: g, urls: sources.map((s) => s.url) });
  }

  // Match each saved answer to the one group that holds every URL it cites
  const perGroup = new Map();
  const unmatched = [];
  for (const a of answers) {
    const cited = [...new Set((a.response?.data?.items || []).flatMap((it) => it.source_urls || []))];
    const fits = groupUrls.filter((g) => g.urls.length && cited.length && cited.every((u) => g.urls.includes(u)));
    // Prefer the smallest group that fits (a segment group's pages can also sit under a website prefix)
    fits.sort((x, y) => x.urls.length - y.urls.length);
    if (!fits.length) { unmatched.push({ saved: a.created_at.toISOString(), items: a.response?.data?.items?.length || 0, cited: cited.length }); continue; }
    if (fits.length > 1 && fits[0].urls.length === fits[1].urls.length) {
      unmatched.push({ saved: a.created_at.toISOString(), items: a.response?.data?.items?.length || 0, cited: cited.length, note: `ambiguous: ${fits.map((f) => f.group.key).join(', ')}` });
      continue;
    }
    const key = fits[0].group.key;
    const list = perGroup.get(key) || [];
    list.push(a);
    perGroup.set(key, list);
  }

  const creates = [];
  const rows = [];
  const seen = new Set();
  for (const { group, urls } of groupUrls) {
    const list = perGroup.get(group.key) || [];
    const a = list[list.length - 1]; // newest answer for the group, as the app keeps
    if (!a) { rows.push({ group: group.key, saved_answers: 0, items: 0, kept: 0, dropped: 0 }); continue; }
    const { kept, dropped } = sanitizeItems(a.response.data.items, { allowedUrls: urls, allowedTags });
    let added = 0;
    for (const item of kept) {
      if (seen.has(item.content_hash)) continue; // same item from another group: stored once, as the app does
      seen.add(item.content_hash);
      added += 1;
      creates.push({
        organization_id: product.organization_id,
        product_id: product.id,
        ...item,
        group_key: group.key,
        source_type: 'website',
        status: 'draft',
        prompt_version: a.prompt_version,
        model: a.model,
        created_at: a.created_at,
      });
    }
    rows.push({ group: group.key, saved_answers: list.length, items: a.response.data.items.length, kept: added, dropped: dropped.length });
  }
  return { existing, answers: answers.length, groups: groups.length, rows, creates, unmatched };
}

// ── Run ───────────────────────────────────────────────────────────
await connectDatabase();
try {
  const product = await prisma.products.findFirstOrThrow({ where: { slug } });
  const program = await prisma.programs.findFirstOrThrow({ where: { product_id: product.id, type: 'sales' } });
  line(`${APPLY ? 'APPLY' : 'DRY RUN (nothing is written; add --apply to write)'}: product "${product.name}", program "${program.name}"`);

  const q = await planQuestionLinks(program);
  line('\n1. Question → lesson links');
  console.table(q.rows.map(({ notes, ...r }) => r));
  if (DETAILS) for (const r of q.rows) for (const n of r.notes || []) line(`   M${r.module} ${n}`);
  line(`   → ${q.updates.length} question(s) would get lesson_id${q.updates.some((u) => u.content_hash) ? ' and content_hash' : ''}`);

  const lt = await planLessonText(program);
  line('\n2. Lesson key points and write metadata (from saved lesson_write answers)');
  line(`   ${lt.matched} of ${lt.total} lessons match a saved answer exactly; ${lt.updates.length} would be updated`);
  if (lt.missing.length) line(`   No saved answer for: ${lt.missing.join('; ')}`);
  if (DETAILS) for (const u of lt.updates) line(`   ${u.id}: ${Object.keys(u.data).join(', ')}${u.data.key_points ? ` (${u.data.key_points.length} key points)` : ''}`);

  // The objections are planned first: the outline check needs their pages
  const ob = await planObjections(product);
  const objectionUrlsByCategory = new Map();
  for (const o of ob.creates) {
    const set = objectionUrlsByCategory.get(o.category) || new Set();
    for (const u of o.source_urls) set.add(u);
    objectionUrlsByCategory.set(o.category, set);
  }

  const ol = await planOutline(program, product, objectionUrlsByCategory);
  line('\n3. Lesson focus and plan, module kind (from the saved course outline)');
  if (ol.note) line(`   ${ol.note}`);
  else {
    line(`   Outline saved ${ol.savedAt.toISOString()}; page inventory now has ${ol.inventory} pages; outline warnings ${ol.outlineWarnings}`);
    console.table(ol.rows.map((r) => ({ ...r, problems: r.problems.join('; ') })));
    line(`   → ${ol.lessonUpdates.length} lesson(s) would get focus/plan; ${ol.moduleUpdates.length} module(s) would get kind ` +
      `(${ol.moduleUpdates.map((m) => m.data.kind).join(', ') || 'none'})`);
  }

  line('\n4. Objection library (restored as DRAFTS: the owner must approve them again)');
  line(`   ${ob.existing} objection(s) in the table now; ${ob.answers} saved answers; ${ob.groups} groups`);
  console.table(ob.rows);
  if (ob.unmatched.length) { line('   Saved answers not matched to a group (left out):'); console.table(ob.unmatched); }
  if (ob.existing) line('   The table is not empty, so objections are NOT restored (run again after checking).');
  line(`   → ${ob.existing ? 0 : ob.creates.length} draft objection(s) would be created`);

  if (!APPLY) {
    line('\nDry run finished. Nothing was written.');
  } else {
    line('\nWriting…');
    const linked = await prisma.$transaction(
      q.updates.map((u) => prisma.questions.updateMany({ where: { id: u.id, lesson_id: null }, data: { lesson_id: u.lesson_id, content_hash: u.content_hash } })),
    );
    line(`   questions linked: ${linked.reduce((n, r) => n + r.count, 0)}`);
    await prisma.$transaction([
      ...lt.updates.map((u) => prisma.lessons.update({ where: { id: u.id }, data: u.data })),
      ...(ol.lessonUpdates || []).map((u) => prisma.lessons.update({ where: { id: u.id }, data: u.data })),
      ...(ol.moduleUpdates || []).map((u) => prisma.modules.update({ where: { id: u.id }, data: u.data })),
    ]);
    line(`   lessons updated: ${lt.updates.length} (text metadata), ${(ol.lessonUpdates || []).length} (focus/plan); modules: ${(ol.moduleUpdates || []).length}`);
    if (!ob.existing && ob.creates.length) {
      const made = await prisma.objections.createMany({ data: ob.creates, skipDuplicates: true });
      line(`   draft objections created: ${made.count}`);
    }
    line('Done.');
  }
} finally {
  await disconnectDatabase();
}
