/**
 * Loads the hand-written Sales lessons and quiz questions (prisma/data/sales-modules/*.md) into the
 * MeraWork course, as drafts for review. See prisma/data/sales-modules/README.md for the file format.
 *
 *   node --env-file=.env.development scripts/load-sales-modules.mjs          check the files, write nothing
 *   node --env-file=.env.development scripts/load-sales-modules.mjs --write  load them
 *
 * Writing: each lesson's text and key points (status "draft"), and its questions (status "checked",
 * replacing earlier hand-written questions of that lesson). Approved lessons and approved (verified)
 * questions are never changed. Nothing is approved or published here.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import prisma from '../src/config/database.js';
import { sha256 } from '../src/utils/hash.js';
import { mentionsDiscountAmount } from '../src/utils/contentGuards.js';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '../prisma/data/sales-modules');
const PRODUCT = 'MeraWork';
const SOURCE = 'hand-written';
const TYPES = ['mcq', 'scenario_mcq', 'true_false'];
const LEVELS = ['easy', 'medium', 'hard'];
const write = process.argv.includes('--write');

/** One lesson file → { module, lesson, title, content_md, key_points, questions, problems }. */
export function parseLessonFile(text, file = '') {
  const problems = [];
  const src = text.replace(/\r\n/g, '\n');
  const fm = src.match(/^---\n([\s\S]*?)\n---\n/);
  if (!fm) return { problems: [`${file}: missing the --- header ---`] };
  const meta = Object.fromEntries(fm[1].split('\n').map((l) => l.split(/:\s*/)).filter((p) => p.length >= 2).map(([k, ...v]) => [k.trim(), v.join(': ').trim()]));
  const rest = src.slice(fm[0].length);
  const [body, afterBody = ''] = rest.split(/\n## Key points\n/);
  const [keyPart, quizPart = ''] = afterBody.split(/\n## Quiz\n/);
  const key_points = keyPart.split('\n').filter((l) => /^\s*-\s+/.test(l)).map((l) => l.replace(/^\s*-\s+/, '').trim());

  const questions = [];
  for (const block of quizPart.split(/\n(?=### )/).filter((b) => b.trim().startsWith('### '))) {
    const lines = block.trim().split('\n');
    const [type, difficulty, concept] = lines[0].replace(/^###\s*/, '').split('·').map((s) => s.trim());
    const options = [];
    let correct = null;
    const stem = [];
    let explanation = '';
    for (const line of lines.slice(1)) {
      const opt = line.match(/^\s*-\s+\[( |x)\]\s+(.*)$/i);
      if (opt) {
        options.push(opt[2].trim());
        if (opt[1].toLowerCase() === 'x') correct = correct === null ? opt[2].trim() : 'MANY';
      } else if (/^\s*>\s*Why:/i.test(line)) explanation = line.replace(/^\s*>\s*Why:\s*/i, '').trim();
      else if (line.trim() && !options.length) stem.push(line.trim());
    }
    const q = { type, difficulty, concept_id: concept, stem: stem.join(' '), options, correct_option_text: correct, explanation };
    const where = `${file} question "${q.stem.slice(0, 40)}…"`;
    if (!TYPES.includes(type)) problems.push(`${where}: type must be one of ${TYPES.join(', ')}`);
    if (!LEVELS.includes(difficulty)) problems.push(`${where}: difficulty must be one of ${LEVELS.join(', ')}`);
    if (!/^M\d+-C\d+$/.test(concept || '')) problems.push(`${where}: concept id like M16-C1 is missing`);
    if (!q.stem) problems.push(`${where}: no question text`);
    if (options.length < 2) problems.push(`${where}: needs at least two options`);
    if (correct === null) problems.push(`${where}: no option is marked [x]`);
    if (correct === 'MANY') problems.push(`${where}: more than one option is marked [x]`);
    if (type === 'true_false' && options.join('|') !== 'True|False') problems.push(`${where}: true/false options must be "True" then "False"`);
    if (!explanation) problems.push(`${where}: no "> Why:" explanation`);
    questions.push(q);
  }

  const out = { module: Number(meta.module), lesson: Number(meta.lesson), title: meta.title, content_md: body.trim(), key_points, questions, problems };
  if (!out.module || !out.lesson || !out.title) problems.push(`${file}: header needs module, lesson and title`);
  if (!out.content_md) problems.push(`${file}: the lesson text is empty`);
  if (!key_points.length) problems.push(`${file}: no "## Key points" list`);
  if (!questions.length) problems.push(`${file}: no questions under "## Quiz"`);
  if (mentionsDiscountAmount(`${out.content_md}\n${key_points.join('\n')}\n${JSON.stringify(questions)}`)) problems.push(`${file}: states a discount amount (only the public price list may be taught)`);
  return out;
}

async function main() {
  const files = readdirSync(DIR).filter((f) => /^\d+-\d+-.+\.md$/.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const lessons = files.map((f) => ({ file: f, ...parseLessonFile(readFileSync(join(DIR, f), 'utf8'), f) }));

  const program = await prisma.programs.findFirst({ where: { product: { name: PRODUCT }, type: 'sales' }, select: { id: true } });
  if (!program) throw new Error(`No sales course for ${PRODUCT}`);
  const modules = await prisma.modules.findMany({
    where: { program_id: program.id, sort_order: { in: [...new Set(lessons.map((l) => l.module))] } },
    select: { id: true, sort_order: true, title: true, status: true, outline: true, lessons: { select: { id: true, sort_order: true, title: true, status: true } } },
  });

  let problems = 0;
  const plan = [];
  for (const l of lessons) {
    const m = modules.find((x) => x.sort_order === l.module);
    const target = m?.lessons.find((x) => x.sort_order === l.lesson);
    const concepts = new Set((m?.outline?.concepts || []).map((c) => c.id));
    if (!m) l.problems.push(`${l.file}: module ${l.module} does not exist`);
    else if (m.status === 'published') l.problems.push(`${l.file}: module ${l.module} is already live; change it with a lesson revision instead`);
    if (m && !target) l.problems.push(`${l.file}: module ${l.module} has no lesson ${l.lesson}`);
    for (const q of l.questions || []) if (m && q.concept_id && !concepts.has(q.concept_id)) l.problems.push(`${l.file}: concept ${q.concept_id} is not in module ${l.module}'s plan`);
    const skip = target?.status === 'approved';
    for (const p of l.problems) console.log(`  ✗ ${p}`);
    problems += l.problems.length;
    console.log(`${l.problems.length ? '✗' : skip ? '–' : '✓'} M${l.module} L${l.lesson} ${l.title}: ${(l.content_md || '').split(/\s+/).length} words, ${l.key_points?.length || 0} key points, ${l.questions?.length || 0} questions${skip ? ' (lesson already approved: skipped)' : ''}`);
    if (!l.problems.length && !skip) plan.push({ ...l, lessonId: target.id, moduleId: m.id });
  }
  if (problems) {
    console.log(`\n${problems} problem(s): fix the files above. Nothing was written.`);
    process.exitCode = 1;
    return;
  }
  if (!write) {
    console.log(`\nCheck only: ${plan.length} lesson(s) ready. Run again with --write to load them as drafts.`);
    return;
  }

  for (const l of plan) {
    await prisma.$transaction(async (tx) => {
      await tx.lessons.update({
        where: { id: l.lessonId },
        data: { title: l.title, content_md: l.content_md, key_points: l.key_points, status: 'draft', content_hash: sha256(l.content_md), prompt_version: SOURCE, model: SOURCE, generated_at: new Date() },
      });
      await tx.questions.deleteMany({ where: { lesson_id: l.lessonId, prompt_version: SOURCE, status: { not: 'verified' } } });
      await tx.questions.createMany({
        data: l.questions.map((q) => ({
          module_id: l.moduleId,
          lesson_id: l.lessonId,
          concept_id: q.concept_id,
          type: q.type,
          difficulty: q.difficulty,
          stem: q.stem,
          options: q.options,
          correct_option_text: q.correct_option_text,
          explanation: q.explanation,
          status: 'checked',
          content_hash: sha256(`${q.stem}\n${q.options.join('\n')}`),
          prompt_version: SOURCE,
          model: SOURCE,
        })),
      });
    });
  }
  console.log(`\nLoaded ${plan.length} lesson(s) as drafts with their questions. Review and approve them in the admin panel.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main()
    .catch((err) => { console.error(err.message); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
}
