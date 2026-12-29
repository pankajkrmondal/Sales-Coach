import { test, expect } from './fixtures.js';
import { courseModules, PID, PROG, product, stubAdmin } from './adminStub.js';

/**
 * G-06, plan item 3: a lesson changes after its quiz was approved. The API is stubbed: no data is written. The server
 * rules (when a module has a quiz, 5 approved questions, the check after each change) are in
 * backend/src/tests/unit/quizAfterLessonChange.test.js.
 */
const TEXT = '# What it does\n\nThe live text of this lesson, long enough.';

/** Live modules with their questions by status, e.g. { m1: { checked: 6 } }; every other module has 10 in its quiz. */
function live(counts = {}, status = 'published') {
  return courseModules(status, 3).map((m) => ({
    ...m,
    outline: { summary: '', objectives: [], concepts: [{ id: 'M01-C1', name: 'Core idea', description: '' }] },
    question_counts: counts[m.id] || { verified: 10 },
    lessons: m.lessons.map((l, i) => ({ ...l, sort_order: i + 1, status: status === 'published' ? 'approved' : 'draft', content_md: TEXT, key_points: ['One point'] })),
  }));
}
const question = (id, status) => ({
  id, module_id: 'm1', lesson_id: 'm1-0', concept_id: 'M01-C1', type: 'mcq', difficulty: 'medium', stem: `Question ${id}: which teams is it for?`,
  options: ['Sales', 'Support', 'Finance', 'Every team'], correct_option_text: 'Every team', explanation: 'It is for every team.', status, check_notes: null,
});
const questionsOf = (list) => ({ counts: list.reduce((c, q) => ({ ...c, [q.status]: (c[q.status] || 0) + 1 }), {}), questions: list });
const UPDATES = { sources: { websitePages: 12, documents: [], lastRun: null }, updates: [] };
const updatesRoute = { [`GET /admin/products/${PID}/updates`]: UPDATES };
const proposed = (page) => page.getByRole('region', { name: /^Proposed updates/ });

test.describe('G-06: the quiz after a lesson change, for the admin', () => {
  test('Keep it up to date names the quizzes that wait and opens them', async ({ page, consoleErrors }) => {
    const waiting = ['q1', 'q2', 'q3', 'q4', 'q5'].map((id) => question(id, 'checked')).concat(question('q6', 'unverified'));
    await stubAdmin(page, {
      products: [product('live')],
      modules: live({ m1: { checked: 5, unverified: 1 }, m2: { verified: 9, checked: 1 }, m3: { checked: 4 } }),
      routes: { ...updatesRoute, 'GET /admin/modules/m1/questions': questionsOf(waiting) },
    });
    await page.goto(`/admin/products/${PID}?view=update`);
    const list = proposed(page).getByRole('list', { name: 'Quizzes that wait for you' });
    // The Sales module (m3) is not shown to learners, so its quiz is not in the list
    await expect(list.getByRole('listitem')).toHaveText([
      /Module 1, Meet the product: 5 questions to approve, 1 to check\. Learners cannot take this quiz until 5 are approved\./,
      /Module 2, Plans and prices: 1 question to approve\./,
    ]);
    await expect(page.getByText('Up to date. Nothing is waiting for you.')).toHaveCount(0);
    consoleErrors.length = 0; // the Certificates and Sales calls cards ask for more than this stub answers

    await list.getByRole('button', { name: 'Open the quiz of Meet the product' }).click();
    await expect(page).toHaveURL(/view=course&quiz=m1/);
    const quiz = page.getByRole('listitem', { name: /Meet the product/ }).getByRole('region', { name: 'Quiz' });
    await expect(quiz.getByText('Learners cannot take this quiz now. It needs 5 approved questions and has 0.')).toBeVisible();
    await expect(quiz.getByRole('button', { name: 'Approve all ready (5)' })).toBeInViewport();
    await expect(quiz).toContainText('1 question of "What it does" waits for a check against the lesson’s text.');
    // The other quizzes stay closed, with their counts
    await expect(page.getByRole('listitem', { name: /Plans and prices/ }).getByRole('region', { name: 'Quiz' })).toContainText('10 questions · 1 ready to approve · 9 in the quiz');
    expect(consoleErrors).toEqual([]);
  });

  test('up to date: only when no update and no quiz waits; a reader is not asked to approve', async ({ page }) => {
    await stubAdmin(page, { products: [product('live')], modules: live(), routes: updatesRoute });
    await page.goto(`/admin/products/${PID}?view=update`);
    await expect(page.getByText('Up to date. Nothing is waiting for you.')).toBeVisible();
    await expect(page.getByText('Quiz questions wait for you')).toHaveCount(0);

    await page.unrouteAll();
    await stubAdmin(page, { products: [product('live', { canEdit: false })], modules: live({ m1: { checked: 6 } }), role: 'company_admin', routes: updatesRoute });
    await page.goto(`/admin/products/${PID}?view=update`);
    await expect(page.getByRole('heading', { name: 'Proposed updates', exact: true })).toBeVisible();
    await expect(page.getByText('Quiz questions wait for you')).toHaveCount(0);
  });

  test('an approved change says what became of the questions, and every course screen has the new text', async ({ page }) => {
    const modules = live();
    modules[0].lessons[0].revisions = [{ id: 'r1', status: 'draft', origin: 'copy', ai_status: 'none', content_update_id: null, content_md: 'The new text, with the new plan names.', key_points: [], warnings: [] }];
    const { calls } = await stubAdmin(page, {
      products: [product('live')],
      modules,
      routes: {
        ...updatesRoute,
        'POST /admin/lesson-revisions/r1/approve': (_b, state) => {
          Object.assign(state.modules[0].lessons[0], { content_md: 'The new text, with the new plan names.', revisions: [] });
          state.modules[0].question_counts = { checked: 5, flagged: 1, verified: 4 };
          return { success: true, questionsToRecheck: 6, moduleQuestionsLive: 4, recheck: { checked: 5, flagged: 1, waiting: 0, failed: false } };
        },
      },
    });
    await page.goto(`/admin/products/${PID}?view=update`);
    await proposed(page).getByRole('button', { name: 'Approve', exact: true }).click();
    await expect(page.getByText('Approved. Learners see the new text now. The quiz questions were checked again: 5 to approve and 1 to fix.')).toBeVisible();
    await expect(proposed(page).getByRole('list', { name: 'Quizzes that wait for you' })).toContainText('Module 1, Meet the product: 5 questions to approve');
    expect(calls.map((c) => c.key)).toEqual(['POST /admin/lesson-revisions/r1/approve']);
    // Edit course, without a reload
    await page.getByRole('button', { name: 'Edit course' }).click();
    await page.getByRole('button', { name: 'Edit lesson What it does' }).click();
    await expect(page.getByLabel('Live text')).toContainText('The new text, with the new plan names.');
  });

  test('when the check could not run, the message says so and the questions can be checked by hand', async ({ page }) => {
    const list = [question('q1', 'unverified'), question('q2', 'unverified')];
    const modules = live();
    modules[0].lessons[0].revisions = [{ id: 'r1', content_md: 'The new text, with the new plan names.', key_points: ['One point'], ai_status: 'none', warnings: [] }];
    await stubAdmin(page, {
      products: [product('live')],
      modules,
      routes: {
        'GET /admin/modules/m1/questions': () => questionsOf(list),
        'POST /admin/lesson-revisions/r1/approve': (_b, state) => {
          state.modules[0].lessons[0].revisions = [];
          state.modules[0].question_counts = { unverified: 2 };
          return { success: true, recheck: { checked: 0, flagged: 0, waiting: 2, failed: true } };
        },
        'POST /admin/lessons/m1-0/questions/recheck': () => {
          list.forEach((q) => (q.status = 'checked'));
          return { success: true, checked: 2, flagged: 0 };
        },
      },
    });
    await page.goto(`/admin/products/${PID}?view=course&quiz=m1`);
    await page.getByRole('button', { name: 'Edit lesson What it does' }).click();
    await page.getByRole('button', { name: 'Approve draft' }).click();
    await expect(page.getByRole('dialog', { name: 'Put this draft live?' })).toContainText('they leave the quiz until you approve them again');
    await page.getByRole('button', { name: 'Put it live' }).click();
    await expect(page.getByText("The new text is live. 2 quiz questions could not be checked just now. Start the check again in the module's quiz.")).toBeVisible();
    await page.getByRole('button', { name: 'Re-check against the lesson' }).click();
    await page.getByRole('button', { name: 'Re-check', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Approve all ready (2)' })).toBeVisible();
  });

  test('before go live: a changed lesson has its questions checked, and Review can check the rest', async ({ page }) => {
    const list = [question('q1', 'checked'), question('q2', 'unverified')];
    const settings = { program: { id: PROG, name: 'Demo sales training', settings: { questions_before_live: true } } };
    const { calls } = await stubAdmin(page, {
      products: [product('review', settings)],
      modules: live({ m1: { checked: 1, unverified: 1 } }, 'outline_approved'),
      routes: {
        'GET /admin/modules/m1/questions': () => questionsOf(list),
        'PATCH /admin/lessons/m1-0': (b, state) => {
          Object.assign(state.modules[0].lessons[0], b);
          return { success: true, lesson: state.modules[0].lessons[0], recheck: { checked: 4, flagged: 1, waiting: 0, failed: false } };
        },
        'POST /admin/lessons/m1-0/questions/recheck': () => {
          list[1].status = 'checked';
          return { success: true, checked: 1, flagged: 0 };
        },
      },
    });
    await page.goto(`/admin/products/${PID}?view=review`);
    await expect(page.getByText('2 quiz questions · 1 of them waits for a check')).toBeVisible();
    await page.getByRole('button', { name: 'Edit lesson What it does' }).click();
    await page.getByLabel('Lesson text', { exact: true }).fill('# What it does\n\nA better text for this lesson.');
    await page.getByRole('button', { name: 'Save lesson' }).click();
    await expect(page.getByText('Saved. Approve the lesson when it is ready. The quiz questions were checked again: 4 passed and 1 to fix.')).toBeVisible();

    await page.getByRole('button', { name: 'Re-check against the lesson' }).click();
    await page.getByRole('button', { name: 'Re-check', exact: true }).click();
    await expect(page.getByText('2 quiz questions · every question checked against its lesson')).toBeVisible();
    expect(calls.map((c) => c.key)).toEqual(['PATCH /admin/lessons/m1-0', 'POST /admin/lessons/m1-0/questions/recheck']);
  });

  test('Review of a live module tells approved questions from those that wait', async ({ page }) => {
    const list = [question('q1', 'verified'), question('q2', 'checked'), question('q3', 'checked')];
    await stubAdmin(page, { products: [product('live')], modules: live({ m1: { verified: 1, checked: 2 } }), routes: { 'GET /admin/modules/m1/questions': questionsOf(list) } });
    await page.goto(`/admin/products/${PID}?view=review`);
    await expect(page.getByText('3 questions passed the check')).toBeVisible();
    await expect(page.getByText('· 1 in the quiz, 2 to approve')).toBeVisible();
    await page.getByRole('button', { name: 'Approve in Edit course' }).click();
    await expect(page.getByRole('button', { name: 'Approve all ready (2)' })).toBeVisible();
  });
});

test.describe('G-06: the quiz after a lesson change, for the learner', () => {
  const ACME = { id: 'acme-id', name: 'Acme', slug: 'acme' };
  const module = (n, extra) => ({
    id: `m${n}`, sort_order: n, title: `Module title ${n}`, kind: 'product', summary: '', objectives: [], unlocked: false, complete: false, lessonsDone: 0, lessonsTotal: 1,
    hasQuiz: true, quizReady: true, quizPassed: false, lessons: [{ id: `l${n}`, sort_order: 1, title: `Lesson ${n}`, completed: false }], quiz: null, ...extra,
  });
  const read = (n) => ({ unlocked: true, lessonsDone: 1, lessons: [{ id: `l${n}`, sort_order: 1, title: `Lesson ${n}`, completed: true }] });
  const learner = (page, modules, routes = {}) =>
    stubAdmin(page, {
      role: 'learner',
      routes: {
        'GET /learn/programs': { programs: [{ id: PROG, name: 'Acme course', type: 'sales', settings: {}, product: ACME }] },
        [`GET /learn/programs/${PROG}`]: {
          program: { id: PROG, name: 'Acme course', product: ACME, settings: {}, product_id: ACME.id },
          isAdmin: false,
          modules,
          totals: { modules: modules.length, modulesComplete: modules.filter((m) => m.complete).length, lessons: modules.length, lessonsComplete: 1, lessonsThisWeek: 1 },
          sales: null,
        },
        ...routes,
      },
    });
  const paused = () => [module(1, { ...read(1), quizReady: false }), module(2)];

  test('Home says that the quiz is being updated and offers the lessons', async ({ page }) => {
    await learner(page, paused());
    await page.goto('/learn');
    await expect(page.getByRole('heading', { name: 'Module 1 quiz: being updated' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Start the quiz/ })).toHaveCount(0);
    await expect(page.getByText('Being updated', { exact: true })).toBeVisible(); // the Quiz column
    await page.getByRole('button', { name: /Open the module/ }).click();
    await expect(page).toHaveURL(new RegExp(`/learn/programs/${PROG}\\?module=m1`));
    await expect(page.getByRole('heading', { name: 'Module title 1', level: 1 })).toBeVisible();
  });

  test('the course page does not lead into the quiz; the next module stays closed', async ({ page }) => {
    await learner(page, paused());
    await page.goto(`/learn/programs/${PROG}`);
    const row = page.getByRole('button', { name: /Module quiz/ });
    await expect(row).toContainText('Being updated. Please come back soon.');
    await expect(row).toBeDisabled();
    await expect(page.getByText('Every lesson is read. The quiz is being updated; please come back soon.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Take the quiz' })).toHaveCount(0);
    await expect(page.locator('.mw-learn-foot').getByRole('button', { name: /Read again/ })).toBeVisible();
    await expect(page.locator('.mw-tree')).toContainText('Module quizBeing updated');
    await expect(page.locator('.mw-tree')).toContainText('Next · opens after module 1');
  });

  test('reading the last lesson says why the quiz is not open', async ({ page }) => {
    let done = false;
    await learner(page, [module(1, { ...(done ? read(1) : { unlocked: true }), quizReady: false }), module(2)], {
      'GET /learn/lessons/l1': () => ({
        lesson: { id: 'l1', title: 'Lesson 1', sort_order: 1, content_md: 'The text.', key_points: [], source_refs: [], resources: [], completed: done },
        module: { id: 'm1', title: 'Module title 1', sort_order: 1, lessonsDone: done ? 1 : 0, lessonsTotal: 1, hasQuiz: true, quizReady: false, quizPassed: false },
        program: { id: PROG, name: 'Acme course', product: ACME, settings: {}, product_id: ACME.id }, prev: null, next: null,
      }),
      'POST /learn/lessons/l1/complete': () => {
        done = true;
        return { success: true };
      },
    });
    await page.goto('/learn/lessons/l1');
    await page.getByRole('button', { name: /Mark as read/ }).click();
    await expect(page.getByText('Every lesson is read. The module quiz is being updated; please come back soon.')).toBeVisible();
    await expect(page).toHaveURL(/lessons\/l1/);
    await expect(page.getByRole('button', { name: 'Back to the course' })).toBeVisible();
  });

  test('the quiz page gives the reason and cannot be started', async ({ page }) => {
    await learner(page, paused(), {
      'GET /learn/modules/m1/quiz': {
        module: { id: 'm1', title: 'Module title 1', sort_order: 1 }, program: { id: PROG, name: 'Acme course' }, passMark: 80, quizSize: 5, passed: false, canStart: false,
        blockedReason: 'This quiz is being updated. Please come back soon.', relearn: [], lastWeakConcepts: [], attempts: [],
      },
    });
    await page.goto('/learn/modules/m1/quiz');
    await expect(page.getByText('This quiz is being updated. Please come back soon.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Start the quiz/ })).toBeDisabled();
  });

  test('a question is removed while the learner answers: the page says so and a new quiz can start', async ({ page }) => {
    const note = 'This quiz changed while you were taking it, so this try does not count. Please start the quiz again.';
    await learner(page, [module(1, read(1)), module(2)], {
      'GET /learn/modules/m1/quiz': {
        module: { id: 'm1', title: 'Module title 1', sort_order: 1 }, program: { id: PROG, name: 'Acme course' }, passMark: 80, quizSize: 5, passed: false, canStart: true,
        blockedReason: null, relearn: [], lastWeakConcepts: [], attempts: [],
      },
      'POST /learn/modules/m1/quiz/attempts': { attemptId: 'a1', questions: [{ id: 'q1', type: 'mcq', stem: 'Where are the contracts?', options: ['In one place', 'By email'] }] },
      'POST /learn/quiz/attempts/a1/submit': { status: 409, json: { success: false, message: note } },
    });
    await page.goto('/learn/modules/m1/quiz');
    await page.getByRole('button', { name: /Start the quiz/ }).click();
    await page.getByRole('radio', { name: 'In one place' }).check();
    await page.getByRole('button', { name: /Finish and see my score/ }).click();
    await expect(page.getByText(note)).toBeVisible();
    await page.getByRole('button', { name: /Start the quiz/ }).click();
    await expect(page.getByRole('heading', { name: 'Where are the contracts?' })).toBeVisible();
  });

  test('who passed before keeps the pass and goes on', async ({ page }) => {
    const passed = { ...read(1), quizReady: false, quizPassed: true, complete: true, quiz: { best: 100, tries: 1, last: '2026-12-20T10:00:00Z' } };
    await learner(page, [module(1, passed), module(2, { unlocked: true })]);
    await page.goto(`/learn/programs/${PROG}?module=m1`);
    await expect(page.getByRole('button', { name: /Module quiz/ })).toContainText('Passed · best 100%');
    await page.goto('/learn');
    await expect(page.getByRole('heading', { name: 'Module 2: Module title 2' })).toBeVisible();
  });
});
