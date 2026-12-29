// G-06 (28 Dec 2026): RETIRED, it checked the .md files of the first version, and the app no longer reads them.
// The content is now in prisma/data/sales-training/*.js and the unit tests check it (defaultSalesTraining.test.js).
console.log('Retired. Run the unit tests instead: npm test');

// /**
//  * Checks the Sales training files (prisma/data/sales-training) and prints a summary.
//  * Usage: node scripts/check-sales-training.mjs
//  * No database or AI needed.
//  */
// import { loadAll, SALES_DIR } from '../src/services/learner/salesContent.js';
//
// try {
//   const all = loadAll();
//   if (!all.length) {
//     console.log(`No product folders with a _track.md in ${SALES_DIR}`);
//     process.exit(1);
//   }
//   for (const c of all) {
//     console.log(`\n${c.product}: ${c.track.title}, pass mark ${c.track.passMark}%`);
//     c.topics.forEach((t, i) => {
//       const words = t.learn.md.split(/\s+/).filter(Boolean).length;
//       console.log(`  ${i + 1}. ${t.title} [${t.key}]: ${words} words, ${t.learn.keyPoints.length} key points, ${t.try.checks.length} checks, ${t.try.options.length} options, ${t.quiz.length} quiz questions`);
//     });
//     for (const m of c.more) console.log(`  More: ${m.title} (${m.format}), ${m.topics.length} topics, ${m.topics.filter((t) => t.example).length} with an example`);
//   }
//   console.log('\nAll files are valid.');
// } catch (err) {
//   console.error(`Not valid: ${err.message}`);
//   process.exit(1);
// }
