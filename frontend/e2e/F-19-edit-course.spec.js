import { test, expect } from './fixtures.js';
import { courseModules, PID, PROG, product, stubAdmin } from './adminStub.js';

/**
 * F-19: Edit course from the product page (?view=course). The API is stubbed: no data is written.
 * The server rules (live modules, the AI building, at least one lesson, text after plan approval)
 * are in backend/src/tests/unit/structure.test.js.
 */
const open = (page) => page.goto(`/admin/products/${PID}?view=course`);
const writes = (calls) => calls; // stubAdmin records writes only
const find = (state, id) => state.modules.flatMap((m) => m.lessons).find((l) => l.id === id);

function written(status = 'outline_approved') {
  return courseModules(status, 3).map((m) => ({
    ...m,
    outline: { summary: `About ${m.title}`, objectives: ['Explain it'], concepts: [{ id: 'M01-C1', name: 'Core idea', description: '' }] },
    lessons: m.lessons.map((l, i) => ({ ...l, sort_order: i + 1, content_md: `# ${l.title}\n\nThe live text of this lesson, long enough.`, key_points: ['One point'] })),
  }));
}

// ── Step 3b: the quiz ────────────────────────────────────────────────
const Q = (id, status, stem, extra = {}) => ({
  id,
  module_id: 'm1',
  lesson_id: null,
  concept_id: 'M01-C1',
  type: 'mcq',
  difficulty: 'medium',
  stem,
  options: ['Sales teams', 'Support teams', 'Finance teams', 'Every team'],
  correct_option_text: 'Every team',
  explanation: 'The product is for every team.',
  status,
  check_notes: null,
  ...extra,
});
const quiz = () => [
  Q('q1', 'flagged', 'Which teams is the product made for?', { check_notes: 'The lesson does not say Finance.' }),
  Q('q2', 'checked', 'Which plan suits a team of five people?'),
  Q('q3', 'verified', 'What does the product keep the team on?'),
  Q('q4', 'retired', 'An old question that left the quiz long ago?'),
  Q('q5', 'unverified', 'What changed in the new plan names this year?', { lesson_id: 'm1-0' }),
];
/** The question endpoints of module m1, answering in the controller's shapes. */
function quizRoutes(questions, extra = {}) {
  const counts = () => questions.reduce((c, q) => ({ ...c, [q.status]: (c[q.status] || 0) + 1 }), {});
  const byId = (id) => questions.find((q) => q.id === id);
  const routes = {
    'GET /admin/modules/m1/questions': () => ({ success: true, counts: counts(), questions }),
    'POST /admin/modules/m1/questions/approve': () => {
      const ready = questions.filter((q) => q.status === 'checked');
      ready.forEach((q) => (q.status = 'verified'));
      return { success: true, approved: ready.length };
    },
    'POST /admin/modules/m1/questions': (b) => {
      const q = Q(`q${questions.length + 1}`, 'checked', b.stem, b);
      questions.push(q);
      return { status: 201, json: { success: true, question: q } };
    },
    'POST /admin/lessons/m1-0/questions/recheck': () => {
      byId('q5').status = 'checked';
      return { success: true, checked: 1, flagged: 0 };
    },
  };
  for (const q of questions) {
    routes[`PATCH /admin/questions/${q.id}`] = (b) => {
      Object.assign(q, b, { status: 'checked', check_notes: null });
      return { success: true, question: q };
    };
    routes[`POST /admin/questions/${q.id}/status`] = (b) => {
      q.status = b.status;
      return { success: true, question: q };
    };
  }
  return { ...routes, ...extra };
}
/** A live course, as the server has it: every lesson of a live module is approved. */
function liveModules() {
  const modules = written('published');
  modules.forEach((m) => m.lessons.forEach((l) => (l.status = 'approved')));
  return modules;
}
const liveQuiz = (page, questions = quiz(), extra = {}) => stubAdmin(page, { products: [product('live')], modules: liveModules(), routes: quizRoutes(questions, extra) });
const showQuiz = (page) => page.getByRole('button', { name: 'Show the quiz of Meet the product' }).click();

test.describe('F-19: Edit course, the quiz', () => {
  test('the quiz loads when opened and lists questions by status', async ({ page, consoleErrors }) => {
    const { calls } = await liveQuiz(page);
    await open(page);
    await expect(page.getByText('Ready to approve (1)')).toHaveCount(0);
    await showQuiz(page);
    const quizBox = page.getByRole('region', { name: 'Quiz' }).first();
    await expect(quizBox).toContainText('4 questions · 1 needs a look · 1 ready to approve · 1 waiting for a check · 1 in the quiz');
    for (const h of ['Needs a look (1)', 'Ready to approve (1)', 'Waiting for a check (1)', 'In the quiz (1)']) await expect(quizBox.getByText(h, { exact: true })).toBeVisible();
    await expect(quizBox).toContainText('The lesson does not say Finance.');
    await expect(quizBox.getByText('An old question that left the quiz long ago?')).toHaveCount(0);
    await quizBox.getByRole('button', { name: 'Show retired (1)' }).click();
    await expect(quizBox.getByText('An old question that left the quiz long ago?')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Edit question: An old question/ })).toHaveCount(0);
    // A live lesson's new text: its question waits for a re-check
    await expect(quizBox).toContainText('1 question of "What it does" waits for a check');
    await quizBox.getByRole('button', { name: 'Re-check against the lesson' }).click();
    await expect(page.getByText('This uses a little AI credit', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Re-check', exact: true }).click();
    await expect(page.getByText('1 ready to approve, 0 need a look.')).toBeVisible();
    expect(writes(calls)).toEqual([{ key: 'POST /admin/lessons/m1-0/questions/recheck', body: null }]);
    expect(consoleErrors).toEqual([]);
  });

  test('an edit sends only what changed; the answer is chosen; Approve shows after Save', async ({ page }) => {
    const { calls } = await liveQuiz(page);
    await open(page);
    await showQuiz(page);
    await page.getByRole('button', { name: /^Edit question: Which teams/ }).click();
    const form = page.getByRole('form', { name: 'Edit question' });
    await expect(form).toContainText('The check found: The lesson does not say Finance.');
    const save = form.getByRole('button', { name: 'Save question' });
    await expect(save).toBeDisabled();
    await form.getByLabel('Option C', { exact: true }).fill('Operations teams');
    await form.getByLabel('Option B is correct').check();
    await save.click();
    await expect(page.getByText('Saved. Approve it to put it in the quiz.')).toBeVisible();
    await form.getByRole('button', { name: 'Approve question' }).click();
    await expect(page.getByText('Question approved. It is in the quiz.')).toBeVisible();
    await expect(form).toHaveCount(0);
    expect(writes(calls)).toEqual([
      { key: 'PATCH /admin/questions/q1', body: { options: ['Sales teams', 'Support teams', 'Operations teams', 'Every team'], correct_option_text: 'Support teams' } },
      { key: 'POST /admin/questions/q1/status', body: { status: 'verified' } },
    ]);
  });

  test('a new question is checked before it is sent', async ({ page }) => {
    const modules = written('published');
    modules[0].lessons[0].status = 'approved';
    const { calls } = await stubAdmin(page, { products: [product('live')], modules, routes: quizRoutes(quiz()) });
    await open(page);
    await showQuiz(page);
    await page.getByRole('button', { name: 'Add a question' }).click();
    const form = page.getByRole('form', { name: 'Add a question to Meet the product' });
    await form.getByRole('button', { name: 'Add the question' }).click();
    for (const t of ['Write the question: at least 15 characters.', 'Fill in every option.', 'Choose the correct option.', 'Write an explanation: at least 5 characters.']) {
      await expect(form.getByText(t)).toBeVisible();
    }
    await form.getByLabel('Question', { exact: true }).fill('Who signs off a new plan for the team?');
    for (const [l, v] of [['A', 'The team lead'], ['B', 'The buyer'], ['C', 'The team lead'], ['D', 'Nobody']]) await form.getByLabel(`Option ${l}`, { exact: true }).fill(v);
    await form.getByLabel('Option A is correct').check();
    await form.getByLabel('Explanation').fill('The lead signs it off.');
    await form.getByRole('button', { name: 'Add the question' }).click();
    await expect(form.getByText('Each option must be different.')).toBeVisible();
    expect(writes(calls)).toEqual([]);
    await form.getByLabel('Option C', { exact: true }).fill('The finance team');
    await form.getByLabel('Lesson it comes from').selectOption('m1-0');
    await form.getByRole('button', { name: 'Add the question' }).click();
    await expect(page.getByText('Question added. Approve it to put it in the quiz.')).toBeVisible();
    expect(writes(calls)).toEqual([
      {
        key: 'POST /admin/modules/m1/questions',
        body: {
          stem: 'Who signs off a new plan for the team?',
          options: ['The team lead', 'The buyer', 'The finance team', 'Nobody'],
          correct_option_text: 'The team lead',
          explanation: 'The lead signs it off.',
          concept_id: 'M01-C1',
          difficulty: 'medium',
          lesson_id: 'm1-0',
        },
      },
    ]);
  });

  test('retire and approve all ask first', async ({ page }) => {
    const { calls } = await liveQuiz(page);
    await open(page);
    await showQuiz(page);
    await page.getByRole('button', { name: /^Retire question: What does the product/ }).click();
    await page.getByRole('button', { name: 'Keep it' }).click();
    await page.getByRole('button', { name: /^Retire question: What does the product/ }).click();
    await page.getByRole('button', { name: 'Retire', exact: true }).click();
    await expect(page.getByText('Question retired. It has left the quiz.')).toBeVisible();
    await page.getByRole('button', { name: 'Approve all ready (1)' }).click();
    await expect(page.getByText('Learners get them in the quiz at once.')).toBeVisible();
    await page.getByRole('button', { name: 'Approve', exact: true }).click();
    await expect(page.getByText('1 question approved. It is in the quiz.')).toBeVisible();
    expect(writes(calls)).toEqual([
      { key: 'POST /admin/questions/q3/status', body: { status: 'retired' } },
      { key: 'POST /admin/modules/m1/questions/approve', body: null },
    ]);
  });

  test("a refused question save shows the server's reason and keeps what was typed", async ({ page }) => {
    await liveQuiz(page, quiz(), { 'PATCH /admin/questions/q2': { status: 400, json: { success: false, message: 'Please fix the question: mentions a discount amount.' } } });
    await open(page);
    await showQuiz(page);
    await page.getByRole('button', { name: /^Edit question: Which plan suits/ }).click();
    const stem = page.getByLabel('Question', { exact: true });
    await stem.fill('Which plan suits a team of five, at 20% off?');
    await page.getByRole('button', { name: 'Save question' }).click();
    await expect(page.getByRole('alert')).toContainText('Please fix the question: mentions a discount amount.');
    await expect(stem).toHaveValue('Which plan suits a team of five, at 20% off?');
  });

  test('a question with unsaved changes asks before it closes', async ({ page }) => {
    const { calls } = await liveQuiz(page);
    await open(page);
    await showQuiz(page);
    await page.getByRole('button', { name: /^Edit question: Which plan suits/ }).click();
    await page.getByLabel('Question', { exact: true }).fill('Which plan suits a team of six people?');
    await page.getByRole('form', { name: 'Edit question' }).getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: 'Keep editing' }).click();
    await expect(page.getByRole('dialog', { name: 'Leave without saving?' })).toHaveCount(0);
    await expect(page.getByLabel('Question', { exact: true })).toHaveValue('Which plan suits a team of six people?');
    await page.getByRole('button', { name: 'Hide the quiz of Meet the product' }).click();
    await page.getByRole('button', { name: 'Leave without saving' }).click();
    await expect(page.getByRole('form', { name: 'Edit question' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Show the quiz of Meet the product' })).toBeVisible();
    expect(writes(calls)).toEqual([]);
  });

  test('questions of a module that is not live wait for it to go live', async ({ page }) => {
    await stubAdmin(page, { modules: written(), routes: quizRoutes(quiz()) });
    await open(page);
    await showQuiz(page);
    await expect(page.getByText('Questions can be approved once the module is live.')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Approve (question|all)/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Edit question: Which plan suits/ })).toBeVisible();
  });

  test('read only: the quiz shows with no buttons', async ({ page }) => {
    const p = product('writing');
    p.step = { ...p.step, busy: true };
    await stubAdmin(page, { products: [p], modules: written(), routes: quizRoutes(quiz()) });
    await open(page);
    await showQuiz(page);
    await expect(page.getByText('Which teams is the product made for?')).toBeVisible();
    await expect(page.getByRole('button', { name: /^(Edit|Approve|Retire) question/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Add a question|Approve all|Re-check/ })).toHaveCount(0);
  });
});

test.describe('F-19: Edit course', () => {
  test('Edit course opens both tracks with their modules and lessons', async ({ page, consoleErrors }) => {
    await stubAdmin(page, { modules: written() });
    await page.goto(`/admin/products/${PID}`);
    await page.getByRole('button', { name: 'Edit course' }).click();
    await expect(page).toHaveURL(/view=course/);
    consoleErrors.length = 0; // the Review screen it starts on calls more than this stub answers
    await expect(page.locator('.tq-crumb')).toContainText('Course');
    await expect(page.getByRole('heading', { name: /Product knowledge track/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Sales track/ })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Lessons of Meet the product' }).getByRole('listitem')).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Edit course' })).toHaveCount(0);
    expect(consoleErrors).toEqual([]);
  });

  test('a module edit sends title, objectives and concepts; Save waits for a change', async ({ page }) => {
    const { calls } = await stubAdmin(page, { modules: written('draft'), routes: { 'PATCH /admin/modules/m1': { module: {} } } });
    await open(page);
    await page.getByRole('button', { name: 'Edit module Meet the product' }).click();
    const save = page.getByRole('button', { name: 'Save module' });
    await expect(save).toBeDisabled();
    await page.getByLabel('Module title').fill('Meet Demo');
    await page.getByLabel('Objectives').fill('Explain it\nShow the demo');
    await save.click();
    await expect(page.getByText('Saved.')).toBeVisible();
    expect(writes(calls)).toEqual([
      {
        key: 'PATCH /admin/modules/m1',
        body: { title: 'Meet Demo', summary: 'About Meet the product', objectives: ['Explain it', 'Show the demo'], concepts: [{ id: 'M01-C1', name: 'Core idea', description: '' }] },
      },
    ]);
  });

  test('a live module says the change shows at once', async ({ page }) => {
    await stubAdmin(page, { products: [product('live')], modules: written('published') });
    await open(page);
    await page.getByRole('button', { name: 'Edit module Meet the product' }).click();
    await expect(page.getByText('A change here shows to learners as soon as you save.')).toBeVisible();
  });

  test('a lesson is written, saved, then approved', async ({ page }) => {
    const modules = courseModules('outline_approved', 0);
    const { calls } = await stubAdmin(page, {
      modules,
      routes: {
        'PATCH /admin/lessons/m1-0': (body, state) => {
          Object.assign(find(state, 'm1-0'), body, { status: 'draft' });
          return { lesson: find(state, 'm1-0') };
        },
        'POST /admin/lessons/m1-0/approve': (_b, state) => {
          find(state, 'm1-0').status = 'approved';
          return { lesson: find(state, 'm1-0') };
        },
      },
    });
    await open(page);
    await page.getByRole('button', { name: 'Edit lesson What it does' }).click();
    await page.getByLabel('Lesson text', { exact: true }).fill('# What it does\n\nIt keeps the team on one plan.');
    await page.getByRole('tab', { name: 'Preview' }).click();
    await expect(page.getByLabel('Preview').getByRole('heading', { name: 'What it does' })).toBeVisible();
    await page.getByRole('button', { name: 'Save lesson' }).click();
    await expect(page.getByText('Saved. Approve the lesson when it is ready.')).toBeVisible();
    await page.getByRole('button', { name: 'Approve lesson' }).click();
    await expect(page.getByText('Lesson approved.')).toBeVisible();
    expect(writes(calls)).toEqual([
      { key: 'PATCH /admin/lessons/m1-0', body: { content_md: '# What it does\n\nIt keeps the team on one plan.' } },
      { key: 'POST /admin/lessons/m1-0/approve', body: null },
    ]);
  });

  test('after plan approval a new lesson needs its text', async ({ page }) => {
    const { calls } = await stubAdmin(page, { modules: written(), routes: { 'POST /admin/modules/m3/lessons': (b) => ({ status: 201, json: { lesson: { id: 'n1', title: b.title } } }) } });
    await open(page);
    await page.getByRole('listitem', { name: /Handling objections/ }).getByRole('button', { name: 'Add a lesson' }).click();
    await page.getByLabel('Lesson title').fill('Price pushback');
    await page.getByRole('button', { name: 'Add the lesson' }).click();
    await expect(page.getByText(/so the AI will not write this lesson/)).toBeVisible();
    expect(writes(calls)).toEqual([]);
    await page.getByLabel('Lesson text', { exact: true }).fill('Acknowledge, then show the value of the plan.');
    await page.getByRole('button', { name: 'Add the lesson' }).click();
    await expect(page.getByText('"Price pushback" is added at the end of the module.')).toBeVisible();
    expect(writes(calls)).toEqual([
      { key: 'POST /admin/modules/m3/lessons', body: { title: 'Price pushback', focus: '', content_md: 'Acknowledge, then show the value of the plan.', key_points: [] } },
    ]);
  });

  test('lessons move and delete; delete asks first', async ({ page }) => {
    const { calls } = await stubAdmin(page, {
      modules: written(),
      routes: { 'POST /admin/lessons/m1-0/move': { success: true }, 'DELETE /admin/lessons/m1-1': { success: true, retiredQuestions: 2 } },
    });
    await open(page);
    await expect(page.getByRole('button', { name: 'Move What it does up' })).toBeDisabled();
    await page.getByRole('button', { name: 'Move What it does down' }).click();
    await page.getByRole('button', { name: 'Delete lesson Who it is for' }).click();
    await page.getByRole('button', { name: 'Keep it' }).click();
    await page.getByRole('button', { name: 'Delete lesson Who it is for' }).click();
    await page.getByRole('button', { name: 'Delete lesson', exact: true }).click();
    await expect(page.getByText('"Who it is for" is deleted. 2 quiz questions are retired with it.')).toBeVisible();
    expect(writes(calls)).toEqual([
      { key: 'POST /admin/lessons/m1-0/move', body: { direction: 'down' } },
      { key: 'DELETE /admin/lessons/m1-1', body: null },
    ]);
  });

  test('a module that is not live can be deleted; a live one cannot', async ({ page }) => {
    const modules = written();
    modules[0].status = 'published';
    const { calls } = await stubAdmin(page, { modules, routes: { 'DELETE /admin/modules/m2': { success: true } } });
    await open(page);
    await expect(page.getByRole('button', { name: 'Delete module Meet the product' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Delete lesson What it does' })).toHaveCount(0);
    await expect(page.getByRole('listitem', { name: /Meet the product/ }).getByRole('button', { name: 'Add a lesson' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Delete module Plans and prices' }).click();
    await expect(page.getByText('Its 2 lessons and quiz questions are deleted too.', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Delete module', exact: true }).click();
    await expect(page.getByText('"Plans and prices" is deleted.')).toBeVisible();
    expect(writes(calls)).toEqual([{ key: 'DELETE /admin/modules/m2', body: null }]);
  });

  test('a live lesson changes through a draft: start, edit, see changes, approve', async ({ page }) => {
    const modules = written('published');
    const { calls } = await stubAdmin(page, {
      products: [product('live')],
      modules,
      routes: {
        'POST /admin/lessons/m1-0/revisions': (_b, state) => {
          const l = find(state, 'm1-0');
          l.revisions = [{ id: 'r1', content_md: l.content_md, key_points: l.key_points, ai_status: 'none', warnings: [] }];
          return { status: 201, json: { revision: l.revisions[0] } };
        },
        'PATCH /admin/lesson-revisions/r1': (b, state) => {
          Object.assign(find(state, 'm1-0').revisions[0], b);
          return { revision: find(state, 'm1-0').revisions[0] };
        },
        'POST /admin/lesson-revisions/r1/approve': (_b, state) => {
          find(state, 'm1-0').revisions = [];
          return { success: true };
        },
      },
    });
    await open(page);
    await page.getByRole('button', { name: 'Edit lesson What it does' }).click();
    await expect(page.getByLabel('Lesson title')).toHaveCount(0);
    await page.getByRole('button', { name: 'Start a draft' }).click();
    const text = page.getByLabel('Draft text', { exact: true });
    await expect(text).toHaveValue(/The live text/);
    await text.fill('# What it does\n\nThe new text, with the new plan names.');
    await expect(page.getByRole('button', { name: 'Approve draft' })).toBeDisabled();
    await page.getByRole('button', { name: 'See changes' }).click();
    await expect(page.getByLabel('Changes from the live text')).toContainText('The new text, with the new plan names.');
    await page.getByRole('button', { name: 'Save draft' }).click();
    await expect(page.getByText('Draft saved. Learners still see the live text.')).toBeVisible();
    await page.getByRole('button', { name: 'Approve draft' }).click();
    await page.getByRole('button', { name: 'Put it live' }).click();
    await expect(page.getByText(/The new text is live/)).toBeVisible();
    expect(writes(calls).map((c) => c.key)).toEqual([
      'POST /admin/lessons/m1-0/revisions',
      'PATCH /admin/lesson-revisions/r1',
      'POST /admin/lesson-revisions/r1/approve',
    ]);
  });

  test("a refused save shows the server's reason and keeps what was typed", async ({ page }) => {
    await stubAdmin(page, {
      modules: written('draft'),
      routes: { 'PATCH /admin/modules/m1': { status: 409, json: { success: false, message: 'A concept that already has quiz questions cannot be removed.' } } },
    });
    await open(page);
    await page.getByRole('button', { name: 'Edit module Meet the product' }).click();
    await page.getByLabel('Module title').fill('Kept title');
    await page.getByRole('button', { name: 'Save module' }).click();
    await expect(page.getByRole('alert')).toContainText('A concept that already has quiz questions cannot be removed.');
    await expect(page.getByLabel('Module title')).toHaveValue('Kept title');
  });

  test('closing with unsaved changes asks first', async ({ page }) => {
    const { calls } = await stubAdmin(page, { modules: written('draft') });
    await open(page);
    await page.getByRole('button', { name: 'Edit module Meet the product' }).click();
    await page.getByLabel('Module title').fill('Changed');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Keep editing' }).click();
    await expect(page.getByRole('dialog', { name: 'Leave without saving?' })).toHaveCount(0);
    await expect(page.getByLabel('Module title')).toHaveValue('Changed');
    await page.getByRole('button', { name: 'Edit lesson What it does' }).click();
    await page.getByRole('button', { name: 'Leave without saving' }).click();
    await expect(page.getByLabel('Module title')).toHaveCount(0);
    await expect(page.getByLabel('Lesson title')).toBeVisible();
    expect(writes(calls)).toEqual([]);
  });

  test('read only while the AI is working', async ({ page }) => {
    const p = product('writing');
    p.step = { ...p.step, busy: true };
    await stubAdmin(page, { products: [p], modules: written() });
    await open(page);
    await expect(page.getByText('The AI is working on this course.', { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: /^(Edit|Delete) (module|lesson) / })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Add a (lesson|module)/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Read lesson What it does' }).click();
    await expect(page.getByText('The live text of this lesson', { exact: false })).toBeVisible();
  });

  test('read only for a company that cannot edit the product', async ({ page }) => {
    await stubAdmin(page, { products: [product('review', { canEdit: false })], modules: written(), role: 'company_admin' });
    await page.goto(`/admin/products/${PID}`);
    await page.getByRole('button', { name: 'Open course' }).click();
    await expect(page.getByText('You can read this course.', { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: /^(Edit|Delete) (module|lesson) / })).toHaveCount(0);
  });

  test('a Company Admin edits lessons but does not add or move modules', async ({ page }) => {
    await stubAdmin(page, { modules: written(), role: 'company_admin' });
    await open(page);
    await expect(page.getByRole('button', { name: 'Edit lesson What it does' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add a module' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Move (Meet the product|Plans and prices|Handling objections) (up|down)/ })).toHaveCount(0);
  });

  test('a Super Admin adds a Product knowledge module by hand; the AI is for Sales only', async ({ page }) => {
    const { calls } = await stubAdmin(page, { modules: written(), routes: { [`POST /admin/programs/${PROG}/modules`]: { status: 201, json: { module: { id: 'm9' } } } } });
    await open(page);
    await page.getByRole('heading', { name: /Product knowledge track/ }).locator('..').getByRole('button', { name: 'Add a module' }).click();
    await expect(page.getByLabel(/The AI drafts it/)).toBeDisabled();
    await page.getByLabel('Module title').fill('Integrations');
    await page.getByRole('button', { name: 'Add the module' }).click();
    await expect(page.getByText('"Integrations" is added to the Product knowledge track.', { exact: false })).toBeVisible();
    expect(writes(calls)).toEqual([{ key: `POST /admin/programs/${PROG}/modules`, body: { title: 'Integrations', kind: 'product', how: 'hand', brief: '' } }]);
  });

  test('a new module on a live course gets Approve plan', async ({ page }) => {
    const modules = written('published');
    modules.push({ id: 'm4', title: 'Integrations', kind: 'product', status: 'draft', sort_order: 4, outline: {}, lessons: [{ id: 'm4-0', title: 'Integrations', status: 'planned', sort_order: 1, revisions: [] }] });
    const { calls } = await stubAdmin(page, {
      products: [product('live')],
      modules,
      routes: { [`POST /admin/programs/${PROG}/outline/approve`]: { success: true, modules: 1, academy: { started: false } } },
    });
    await open(page);
    await expect(page.getByText('"Integrations" has a plan that is not approved yet.', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Approve plan' }).click();
    await expect(page.getByText('Plan approved.')).toBeVisible();
    expect(writes(calls)).toEqual([{ key: `POST /admin/programs/${PROG}/outline/approve`, body: null }]);
  });

  test('on a phone the course view fits the screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubAdmin(page, { products: [product('live')], modules: written('published'), routes: quizRoutes(quiz()) });
    await open(page);
    await page.getByRole('button', { name: 'Show the quiz of Meet the product' }).click();
    await page.getByRole('button', { name: /^Edit question: Which teams/ }).click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('on a phone the lesson editor fits the screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubAdmin(page, { modules: written() });
    await open(page);
    await page.getByRole('button', { name: 'Edit lesson What it does' }).click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

// ── Step 3c: objections and AI buyers ────────────────────────────────
const OBJ = (id, status, objection, extra = {}) => ({
  id, product_id: PID, group_key: 'general', category: 'price', objection, response: 'It pays for itself within a month for most teams.',
  proof_point: null, competitor: null, segment_tags: ['SMBs'], source_urls: [], status, ...extra,
});
const objections = () => [
  OBJ('o1', 'draft', 'It costs too much for a small team.'),
  OBJ('o2', 'approved', 'We already use another tool.', { category: 'competitor', competitor: 'OtherCo' }),
  OBJ('o3', 'rejected', 'An old objection nobody raises.'),
];
const hidden = (n) => ({ objection_id: `lib${n}`, raise_as: `Concern number ${n}`, when: 'Early', satisfied_when: `Shows proof ${n}`, library: { id: `lib${n}`, category: 'price', objection: `Library item ${n}`, response: 'Answer' } });
const BUYER = (id, status, name, extra = {}) => ({
  id, name, role: 'CEO', status, is_certification: false, sessions: 0,
  card: {
    name, title: 'CEO', company: { name: 'Acme Widgets', industry: 'Retail', employees: 40, team_setup: 'Office', about: 'Sells widgets.' },
    scenario_brief: 'A short brief.', situation: 'Growing.', current_tools: 'Sheets', pains: ['Lost hours'], goals: ['Save time'], success_measures: ['Hours saved'],
    budget_and_process: 'Tight', personality: 'Direct', company_facts: ['40 staff'], hidden_objections: [hidden(1), hidden(2), hidden(3), hidden(4)], next_step_conditions: 'Sees a demo.',
  },
  ...extra,
});
const buyers = () => [BUYER('b1', 'draft', 'Asha Rao'), BUYER('b2', 'approved', 'Ben Cole', { is_certification: true }), BUYER('b3', 'retired', 'Old Buyer'), BUYER('b4', 'auto', 'Learner Made')];
function libraryRoutes(objs = objections(), people = buyers(), extra = {}) {
  const routes = {
    [`GET /admin/products/${PID}/objections`]: () => ({ success: true, objections: objs }),
    [`GET /admin/products/${PID}/personas`]: () => ({ success: true, program: { id: PROG }, options: {}, personas: people }),
    'POST /admin/objections/review': (b) => {
      objs.filter((o) => b.ids.includes(o.id)).forEach((o) => (o.status = b.decision));
      return { success: true, updated: b.ids.length };
    },
  };
  for (const o of objs) routes[`PATCH /admin/objections/${o.id}`] = (b) => (Object.assign(o, b, { status: 'draft' }), { success: true, objection: o });
  for (const p of people) {
    routes[`PATCH /admin/personas/${p.id}`] = (b) => (Object.assign(p, b, { status: 'draft' }, b.card ? { name: b.card.name } : {}), { success: true, persona: p });
    routes[`POST /admin/personas/${p.id}/status`] = (b) => ((p.status = b.status), { success: true, persona: p });
  }
  return { ...routes, ...extra };
}

test.describe('F-19: Edit course, objections and AI buyers', () => {
  test('objections load when opened, grouped; edit sends only changes, then Approve', async ({ page, consoleErrors }) => {
    const { calls } = await stubAdmin(page, { modules: written(), routes: libraryRoutes() });
    await open(page);
    await page.getByRole('button', { name: 'Show the objections' }).click();
    const box = page.getByRole('region', { name: /^Objections/ });
    await expect(box).toContainText('2 objections · 1 needs approval · 1 approved');
    await expect(box.getByText('An old objection nobody raises.', { exact: false })).toHaveCount(0);
    await box.getByRole('button', { name: 'Show rejected (1)' }).click();
    await expect(box.getByText('An old objection nobody raises.', { exact: false })).toBeVisible();
    await box.getByRole('button', { name: /^Edit objection: We already use/ }).click();
    const form = page.getByRole('form', { name: 'Edit objection' });
    await expect(form).toContainText('A change takes it out until you approve it again.');
    await form.getByLabel('Suggested answer').fill('Teams switch in a day, and we import your data.');
    await form.getByLabel('Competitor', { exact: false }).fill('');
    await form.getByRole('button', { name: 'Save objection' }).click();
    await expect(page.getByText('Saved. Approve it to use it in training again.')).toBeVisible();
    await form.getByRole('button', { name: 'Approve objection' }).click();
    await expect(page.getByText('Objection approved. It is used in training.')).toBeVisible();
    expect(writes(calls)).toEqual([
      { key: 'PATCH /admin/objections/o2', body: { response: 'Teams switch in a day, and we import your data.', competitor: null } },
      { key: 'POST /admin/objections/review', body: { ids: ['o2'], decision: 'approved' } },
    ]);
    expect(consoleErrors).toEqual([]);
  });

  test('reject asks first; approve all waiting', async ({ page }) => {
    const { calls } = await stubAdmin(page, { modules: written(), routes: libraryRoutes() });
    await open(page);
    await page.getByRole('button', { name: 'Show the objections' }).click();
    await page.getByRole('button', { name: /^Reject objection: We already use/ }).click();
    await page.getByRole('button', { name: 'Keep it' }).click();
    await page.getByRole('button', { name: 'Approve all waiting (1)' }).click();
    await page.getByRole('button', { name: 'Approve', exact: true }).click();
    await expect(page.getByText('1 objection approved.', { exact: false })).toBeVisible();
    expect(writes(calls)).toEqual([{ key: 'POST /admin/objections/review', body: { ids: ['o1'], decision: 'approved' } }]);
  });

  test("a refused objection save shows the server's reason and keeps what was typed", async ({ page }) => {
    await stubAdmin(page, { modules: written(), routes: libraryRoutes(objections(), buyers(), { 'PATCH /admin/objections/o1': { status: 409, json: { success: false, message: 'Another item already has this objection and response.' } } }) });
    await open(page);
    await page.getByRole('button', { name: 'Show the objections' }).click();
    await page.getByRole('button', { name: /^Edit objection: It costs/ }).click();
    const said = page.getByLabel('The buyer says');
    await said.fill('We already use another tool.');
    await page.getByRole('button', { name: 'Save objection' }).click();
    await expect(page.getByRole('alert')).toContainText('Another item already has this objection and response.');
    await expect(said).toHaveValue('We already use another tool.');
  });

  test('AI buyers: learner-made ones are not listed; edit with fields, the whole card is sent', async ({ page }) => {
    const { calls } = await stubAdmin(page, { modules: written(), routes: libraryRoutes() });
    await open(page);
    await page.getByRole('button', { name: 'Show the AI buyers' }).click();
    const box = page.getByRole('region', { name: /^AI buyers/ });
    await expect(box).toContainText('2 buyers · 1 needs approval · 1 approved');
    await expect(box.getByText('Learner Made')).toHaveCount(0);
    await expect(box.getByText('Old Buyer')).toHaveCount(0);
    await box.getByRole('button', { name: 'Edit buyer Ben Cole' }).click();
    const form = page.getByRole('form', { name: 'Edit AI buyer Ben Cole' });
    await expect(form).toContainText('Learners meet this buyer when the course is live.');
    // 23 Dec 2026: the editor opens as a short card
    await form.getByRole('button', { name: 'Show all details to change more' }).click();
    await form.getByLabel('Employees').fill('1');
    await form.getByLabel('Pains', { exact: true }).fill('Lost hours\nLate invoices');
    await form.getByRole('button', { name: 'Save buyer' }).click();
    await expect(form.getByText('Enter a whole number from 2 to 200,000.')).toBeVisible();
    expect(writes(calls)).toEqual([]);
    await form.getByLabel('Employees').fill('45');
    await form.getByRole('button', { name: 'Remove hidden objection 4' }).click();
    await expect(form.getByRole('button', { name: 'Remove hidden objection 1' })).toBeDisabled();
    await form.getByRole('switch').click();
    await form.getByRole('button', { name: 'Save buyer' }).click();
    await expect(page.getByText('Saved. Learners can practise with this buyer when the course is live.')).toBeVisible();
    const [patch] = writes(calls);
    expect(patch.key).toBe('PATCH /admin/personas/b2');
    expect(patch.body.is_certification).toBe(false);
    expect(patch.body.card.company).toEqual({ name: 'Acme Widgets', industry: 'Retail', employees: 45, team_setup: 'Office', about: 'Sells widgets.' });
    expect(patch.body.card.pains).toEqual(['Lost hours', 'Late invoices']);
    expect(patch.body.card.hidden_objections.map((o) => o.library.id)).toEqual(['lib1', 'lib2', 'lib3']);
    await form.getByRole('button', { name: 'Approve buyer' }).click();
    await expect(page.getByText('Buyer approved. Learners can meet them when the course is live.')).toBeVisible();
    expect(writes(calls)[1]).toEqual({ key: 'POST /admin/personas/b2/status', body: { status: 'approved' } });
  });

  test('AI buyers: retire asks first; a refused approve shows the reason', async ({ page }) => {
    const { calls } = await stubAdmin(page, {
      modules: written(),
      routes: libraryRoutes(objections(), buyers(), { 'POST /admin/personas/b1/status': { status: 409, json: { success: false, message: 'This persona has fewer than 3 hidden objections.' } } }),
    });
    await open(page);
    await page.getByRole('button', { name: 'Show the AI buyers' }).click();
    await page.getByRole('button', { name: 'Retire buyer Ben Cole' }).click();
    await page.getByRole('button', { name: 'Retire', exact: true }).click();
    await expect(page.getByText('Buyer retired. Learners no longer meet them.')).toBeVisible();
    await page.getByRole('button', { name: 'Approve buyer Asha Rao' }).click();
    await expect(page.getByText('This persona has fewer than 3 hidden objections.')).toBeVisible();
    expect(writes(calls)).toEqual([
      { key: 'POST /admin/personas/b2/status', body: { status: 'retired' } },
      { key: 'POST /admin/personas/b1/status', body: { status: 'approved' } },
    ]);
  });

  test('read only: objections and buyers can be read, not changed', async ({ page }) => {
    await stubAdmin(page, { products: [product('review', { canEdit: false })], modules: written(), role: 'company_admin', routes: libraryRoutes() });
    await open(page);
    await page.getByRole('button', { name: 'Show the objections' }).click();
    await expect(page.getByText('It costs too much for a small team.', { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: /^(Edit|Approve|Reject) objection/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Show the AI buyers' }).click();
    await expect(page.getByRole('button', { name: /^(Edit|Approve|Retire) buyer/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Read buyer Asha Rao' }).click();
    const form = page.getByRole('form', { name: 'AI buyer Asha Rao' });
    await expect(form.getByLabel('Name', { exact: true })).toBeDisabled();
    await expect(form.getByRole('button', { name: 'Save buyer' })).toHaveCount(0);
  });

  test('a product with no sales program says so', async ({ page }) => {
    await stubAdmin(page, { modules: written(), routes: { ...libraryRoutes(), [`GET /admin/products/${PID}/personas`]: { status: 404, json: { success: false, message: 'This product has no sales program.' } } } });
    await open(page);
    await page.getByRole('button', { name: 'Show the AI buyers' }).click();
    await expect(page.getByRole('alert')).toContainText('This product has no sales program.');
  });

  test('on a phone the buyer editor fits the screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubAdmin(page, { modules: written(), routes: libraryRoutes() });
    await open(page);
    await page.getByRole('button', { name: 'Show the AI buyers' }).click();
    await page.getByRole('button', { name: 'Edit buyer Asha Rao' }).click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

// ── Step 3d: Edit links from Review and Build ────────────────────────
const openReview = (page) => page.goto(`/admin/products/${PID}?view=review`);
/** Review reads the course, the objections, the AI buyers and the selected module's quiz. */
const reviewRoutes = (questions = quiz(), extra = {}) => ({
  ...libraryRoutes(),
  ...quizRoutes(questions),
  'GET /admin/modules/m2/questions': { success: true, counts: {}, questions: [] },
  ...extra,
});
const ON_M1 = 'Fix question: Which teams is the product made for?';

test.describe('F-19: Edit links from Review and Build', () => {
  test('Fix opens the full question editor in Review; the saved question goes with the module', async ({ page, consoleErrors }) => {
    const { calls } = await stubAdmin(page, { modules: written(), routes: reviewRoutes() });
    await openReview(page);
    await expect(page.getByText('Needs a look first (1)')).toBeVisible();
    await page.getByRole('button', { name: ON_M1 }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const form = page.getByRole('form', { name: 'Edit question' });
    await expect(form).toContainText('The check found: The lesson does not say Finance.');
    await expect(form.getByRole('button', { name: 'Save question' })).toBeDisabled();
    await form.getByLabel('Option C', { exact: true }).fill('Operations teams');
    await form.getByRole('button', { name: 'Save question' }).click();
    await expect(page.getByText('Saved. It is approved with the module.')).toBeVisible();
    await expect(form).toHaveCount(0);
    await expect(page.getByText('Needs a look first')).toHaveCount(0);
    expect(writes(calls)).toEqual([
      { key: 'PATCH /admin/questions/q1', body: { options: ['Sales teams', 'Support teams', 'Operations teams', 'Every team'], correct_option_text: 'Every team' } },
    ]);
    expect(consoleErrors).toEqual([]);
  });

  test('Fix on a live module: Save, then Approve question, in Review', async ({ page }) => {
    const { calls } = await stubAdmin(page, { products: [product('live')], modules: liveModules(), routes: reviewRoutes() });
    await openReview(page);
    // G-06 (3B): Review opens at the first part that waits, here the objections
    await page.getByRole('button', { name: /3\. Lessons and quizzes/ }).click();
    await page.getByRole('button', { name: ON_M1 }).click();
    const form = page.getByRole('form', { name: 'Edit question' });
    await form.getByLabel('Option B is correct').check();
    await form.getByRole('button', { name: 'Save question' }).click();
    await expect(page.getByText('Saved. Approve it to put it in the quiz.')).toBeVisible();
    await expect(page.getByText('Saved. It passed your check.')).toBeVisible();
    await form.getByRole('button', { name: 'Approve question' }).click();
    await expect(page.getByText('Question approved. It is in the quiz.')).toBeVisible();
    await expect(form).toHaveCount(0);
    expect(writes(calls)).toEqual([
      { key: 'PATCH /admin/questions/q1', body: { correct_option_text: 'Support teams', options: ['Sales teams', 'Support teams', 'Finance teams', 'Every team'] } },
      { key: 'POST /admin/questions/q1/status', body: { status: 'verified' } },
    ]);
  });

  test('a lesson and the module are edited from Review', async ({ page }) => {
    const { calls } = await stubAdmin(page, {
      modules: written(),
      routes: reviewRoutes(quiz(), {
        'PATCH /admin/lessons/m1-0': (body, state) => (Object.assign(find(state, 'm1-0'), body, { status: 'draft' }), { lesson: find(state, 'm1-0') }),
        'PATCH /admin/modules/m1': { module: {} },
      }),
    });
    await openReview(page);
    await page.getByRole('button', { name: 'Edit lesson What it does' }).click();
    await page.getByLabel('Lesson text', { exact: true }).fill('# What it does\n\nIt keeps the whole team on one plan.');
    await page.getByRole('button', { name: 'Save lesson' }).click();
    await expect(page.getByText('Saved. Approve the lesson when it is ready.')).toBeVisible();
    await page.getByRole('button', { name: 'Edit module Meet the product' }).click();
    await page.getByLabel('Module title').fill('Meet Demo');
    await page.getByRole('button', { name: 'Save module' }).click();
    await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
    expect(writes(calls).map((c) => c.key)).toEqual(['PATCH /admin/lessons/m1-0', 'PATCH /admin/modules/m1']);
    expect(writes(calls)[0].body).toEqual({ content_md: '# What it does\n\nIt keeps the whole team on one plan.' });
    expect(writes(calls)[1].body.title).toBe('Meet Demo');
  });

  test('an objection and an AI buyer are edited from Review', async ({ page }) => {
    const { calls } = await stubAdmin(page, { modules: written(), routes: reviewRoutes() });
    await openReview(page);
    await page.getByRole('button', { name: /2\. Customers and objections/ }).click();
    await page.getByRole('button', { name: 'Edit objection: It costs too much for a small team.' }).click();
    const obj = page.getByRole('form', { name: 'Edit objection' });
    await obj.getByLabel('Suggested answer').fill('Most small teams earn it back in the first month.');
    await obj.getByRole('button', { name: 'Save objection' }).click();
    await expect(page.getByText('Saved. Approve it to use it in training again.')).toBeVisible();
    await page.getByRole('button', { name: /4\. AI buyers/ }).click();
    await page.getByRole('button', { name: 'Edit buyer Asha Rao' }).click();
    const buyer = page.getByRole('form', { name: 'Edit AI buyer Asha Rao' });
    await buyer.getByRole('button', { name: 'Show all details to change more' }).click();
    await buyer.getByLabel('Employees').fill('45');
    await buyer.getByRole('button', { name: 'Save buyer' }).click();
    await expect(page.getByText('Saved. Learners can practise with this buyer when the course is live.')).toBeVisible();
    expect(writes(calls).map((c) => c.key)).toEqual(['PATCH /admin/objections/o1', 'PATCH /admin/personas/b1']);
    expect(writes(calls)[0].body).toEqual({ response: 'Most small teams earn it back in the first month.' });
    expect(writes(calls)[1].body.card.company.employees).toBe(45);
  });

  test('another module with unsaved changes asks first, and Keep editing keeps them', async ({ page }) => {
    await stubAdmin(page, { modules: written(), routes: reviewRoutes() });
    await openReview(page);
    await page.getByRole('button', { name: ON_M1 }).click();
    const optionC = page.getByRole('form', { name: 'Edit question' }).getByLabel('Option C', { exact: true });
    await optionC.fill('Operations teams');
    const select = page.getByLabel('Module to review');
    await select.selectOption('m2');
    await page.getByRole('button', { name: 'Keep editing' }).click();
    // The first question fades out before it is removed: wait, so the second one is the only one.
    await expect(page.getByRole('dialog', { name: 'Leave without saving?' })).toHaveCount(0);
    await expect(optionC).toHaveValue('Operations teams');
    await expect(select).toHaveValue('m1');
    await select.selectOption('m2');
    await page.getByRole('button', { name: 'Leave without saving' }).click();
    await expect(page.getByRole('heading', { name: 'Plans and prices' })).toBeVisible();
    await expect(page.getByRole('form', { name: 'Edit question' })).toHaveCount(0);
  });

  test('read only: Review shows no Fix or Edit links', async ({ page }) => {
    await stubAdmin(page, { products: [product('review', { canEdit: false })], modules: written(), role: 'company_admin', routes: reviewRoutes() });
    await openReview(page);
    await expect(page.getByText('Needs a look first (1)')).toBeVisible();
    await expect(page.getByRole('button', { name: ON_M1 })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Edit (module|lesson)/ })).toHaveCount(0);
    await page.getByRole('button', { name: /2\. Customers and objections/ }).click();
    await expect(page.getByRole('button', { name: /^Edit objection/ })).toHaveCount(0);
  });

  test('Build: "Edit the plan" opens Edit course with Approve plan', async ({ page, consoleErrors }) => {
    const { calls } = await stubAdmin(page, { products: [product('plan_ready')] });
    await page.goto(`/admin/products/${PID}`);
    await page.getByRole('button', { name: 'Review the course plan' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Edit the plan' }).click();
    await expect(page).toHaveURL(/view=course/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText('3 modules have a plan', { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Approve plan' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Edit module Meet the product' })).toBeVisible();
    expect(writes(calls)).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('Build: someone who cannot edit the product gets no "Edit the plan"', async ({ page }) => {
    await stubAdmin(page, { products: [product('plan_ready', { canEdit: false })], role: 'company_admin' });
    await page.goto(`/admin/products/${PID}`);
    await page.getByRole('button', { name: 'Review the course plan' }).click();
    await expect(page.getByRole('dialog').getByText('Sales track')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Edit the plan' })).toHaveCount(0);
  });
});
