/**
 * Which live modules have fewer than 5 approved quiz questions (G-06 item 3)? Read-only: it changes nothing.
 *
 * Learners can take a quiz when 5 of its questions are approved. Below that the quiz says that it is being updated, and
 * whoever has not passed it yet cannot finish the module. Run this before a release: approve the missing questions in
 * the product's Edit course first.
 *
 * Usage (in backend\\): node scripts/check-live-quizzes.mjs
 */
import prisma, { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { quizStates } from '../src/services/learner/progress.service.js';
import { QUIZ_SIZE } from '../src/services/quiz/rules.js';

const people = (n) => `${n} learner${n === 1 ? '' : 's'}`;

await connectDatabase();
try {
  const modules = await prisma.modules.findMany({
    where: { status: 'published', kind: { not: 'skills' } }, // learners do not see the Sales modules (G-02)
    orderBy: [{ program_id: 'asc' }, { sort_order: 'asc' }],
    select: {
      id: true, sort_order: true, title: true, program_id: true,
      program: { select: { name: true, product: { select: { name: true } } } },
      questions: { where: { status: { not: 'retired' } }, select: { status: true } },
    },
  });
  const states = await quizStates(modules.map((m) => m.id));
  let paused = 0;
  let program = null;
  for (const m of modules) {
    const { approved, hasQuiz, quizReady } = states.get(m.id);
    if (quizReady) continue;
    if (program !== m.program_id) console.log(`\n${m.program.product?.name || 'No product'}: ${m.program.name}`);
    program = m.program_id;
    const waiting = m.questions.length - approved;
    const title = `  Module ${m.sort_order}, ${m.title}: ${approved} approved, ${waiting} waiting.`;
    if (!hasQuiz) {
      console.log(`${title} Its quiz was never in use: learners finish it without a quiz, as before.`);
      continue;
    }
    paused += 1;
    const [enrolled, passed] = await Promise.all([
      prisma.enrollments.count({ where: { program_id: m.program_id, user: { status: 'active' } } }),
      prisma.quiz_attempts.findMany({ where: { module_id: m.id, passed: true, user: { status: 'active' } }, select: { user_id: true }, distinct: ['user_id'] }),
    ]);
    console.log(`${title} Its quiz is closed until ${QUIZ_SIZE} are approved: ${people(Math.max(0, enrolled - passed.length))} did not pass it yet.`);
  }
  console.log(`\n${modules.length} live modules checked. ${paused} with a closed quiz.`);
} finally {
  await disconnectDatabase();
}
