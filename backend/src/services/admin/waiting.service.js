/**
 * G-06 (28 Dec 2026): what waits for the admin in a course that is finished: quiz questions, lesson drafts, objections
 * and certification buyers. Home, the product card and the step bar all read it here, so they say the same.
 * While a product is being built or reviewed, its step says what to do.
 */
import prisma from '../../config/database.js';
import { QUIZ_SIZE } from '../quiz/rules.js';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const oldest = (a, b) => (!a || (b && b < a) ? b : a);

/**
 * Map of product id → items [{ kind, count, title, text, since, at }], in the order an admin should do them.
 * `at`: the place on the product page ({ view, quiz?, part? }).
 * products: loaded with STATUS_SELECT and withStatusFields (productStatus.service.js).
 */
export async function waitingFor(products, db = prisma) {
  const out = new Map();
  const programs = new Map(); // program id → product
  for (const p of products) {
    if (['live', 'ready'].includes(p.step) && p.programs?.[0]) programs.set(p.programs[0].id, p);
  }
  if (!programs.size) return out;
  const programIds = [...programs.keys()];
  const productIds = [...programs.values()].map((p) => p.id);
  const inLiveModule = { status: 'published', program_id: { in: programIds } };

  const modules = await db.modules.findMany({
    where: inLiveModule,
    select: { id: true, title: true, kind: true, program_id: true, sort_order: true },
    orderBy: { sort_order: 'asc' },
  });
  // Learners take no quiz in a Sales module (G-02)
  const withQuiz = modules.filter((m) => m.kind !== 'skills');
  const [questions, revisions, lessons, objections, buyers] = await Promise.all([
    db.questions.groupBy({
      by: ['module_id', 'status'],
      where: { module_id: { in: withQuiz.map((m) => m.id) }, status: { in: ['checked', 'unverified', 'flagged', 'verified'] } },
      _count: { _all: true }, _min: { created_at: true },
    }),
    // A change with a content update behind it is counted with the proposed updates
    db.lesson_revisions.findMany({
      where: { status: 'draft', content_update_id: null, ai_status: { not: 'running' }, lesson: { module: inLiveModule } },
      select: { created_at: true, lesson: { select: { module_id: true } } },
    }),
    db.lessons.findMany({ where: { status: 'draft', module: inLiveModule }, select: { module_id: true, created_at: true } }),
    db.objections.groupBy({
      by: ['product_id'], where: { status: 'draft', product_id: { in: productIds } }, _count: { _all: true }, _min: { created_at: true },
    }),
    db.personas.groupBy({
      by: ['program_id'], where: { status: 'draft', is_certification: true, program_id: { in: programIds } }, _count: { _all: true }, _min: { created_at: true },
    }),
  ]);
  const programOf = new Map(modules.map((m) => [m.id, m.program_id]));
  const since = (rows) => rows.reduce((t, r) => oldest(t, r.created_at), null);

  for (const [programId, p] of programs) {
    const items = [];
    const add = (item) => items.push(item);

    const quizzes = [];
    const toFix = [];
    for (const m of withQuiz.filter((x) => x.program_id === programId)) {
      const rows = questions.filter((q) => q.module_id === m.id);
      const pick = (list, statuses) => {
        const found = rows.filter((q) => statuses.includes(q.status));
        const count = found.reduce((sum, q) => sum + q._count._all, 0);
        if (count) list.push({ module: m, count, since: found.reduce((t, q) => oldest(t, q._min.created_at), null) });
      };
      pick(quizzes, ['checked', 'unverified']);
      // Flagged questions may wait while the quiz has enough others (the same rule as quizTodo in the screens)
      if ((rows.find((q) => q.status === 'verified')?._count._all || 0) < QUIZ_SIZE) pick(toFix, ['flagged']);
    }
    for (const [kind, list, what] of [['quiz', quizzes, 'to approve or check'], ['quiz_fix', toFix, 'to fix']]) {
      if (!list.length) continue;
      const count = list.reduce((sum, q) => sum + q.count, 0);
      const one = list.length === 1;
      add({
        kind, count, title: `${plural(count, 'quiz question')} ${what}`,
        text: one ? list[0].module.title : `In ${list.length} modules`,
        since: list.reduce((t, q) => oldest(t, q.since), null),
        // Several quizzes: Keep up to date lists them all, each with its link
        at: one || p.step !== 'live' ? { view: 'course', quiz: list[0].module.id } : { view: 'update' },
      });
    }
    const changed = revisions.filter((r) => programOf.get(r.lesson.module_id) === programId);
    if (changed.length) {
      add({ kind: 'lessons', count: changed.length, title: `${plural(changed.length, 'lesson draft')} to approve`, text: 'Learners keep the current text until you approve', since: since(changed), at: { view: p.step === 'live' ? 'update' : 'course' } });
    }
    const added = lessons.filter((l) => programOf.get(l.module_id) === programId);
    if (added.length) {
      add({ kind: 'new_lessons', count: added.length, title: `${plural(added.length, 'new lesson')} to approve`, text: 'Learners do not see it until you approve', since: since(added), at: { view: 'course' } });
    }
    const o = objections.find((x) => x.product_id === p.id);
    if (o) add({ kind: 'objections', count: o._count._all, title: `${plural(o._count._all, 'objection')} to approve`, text: 'The AI buyers use approved objections only', since: o._min.created_at, at: { view: 'review', part: 'objections' } });
    const b = buyers.find((x) => x.program_id === programId);
    if (b) add({ kind: 'buyers', count: b._count._all, title: `${plural(b._count._all, 'certification buyer')} to approve`, text: 'Learners cannot be certified by a buyer that waits', since: b._min.created_at, at: { view: 'review', part: 'buyers' } });
    if (items.length) out.set(p.id, items);
  }
  return out;
}
