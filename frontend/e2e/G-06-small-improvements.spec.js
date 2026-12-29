// G-06, package 6G: links to what waits, the suggested chapter in full, the certificate download, the Company column,
// and the product page loads one product.
import { expect, test } from '@playwright/test';
import { PID, PROG, courseModules, product, stubAdmin } from './adminStub.js';

const live = (waiting, waitingAt) => { const p = product('live'); return { ...p, step: { ...p.step, waiting, waitingAt } }; };
const overview = (actions) => ({ 'GET /admin/overview': { success: true, actions, stages: { counts: {}, total: 0 }, week: {}, help: [], learnersByProduct: {}, ai: {} }, 'GET /admin/ai/usage': { day: {}, month: {} } });

test('Home links to the exact place where something waits', async ({ page }) => {
  const item = (kind, title, at) => ({ kind, title, at, text: 'Text', product: 'Acme', productId: PID, since: null, waitingDays: 0 });
  await stubAdmin(page, {
    products: [live('Nothing', null)],
    routes: overview([
      item('quiz', '2 quiz questions to approve or check', { view: 'course', quiz: 'm2' }),
      item('objections', '1 objection to approve', { view: 'review', part: 'objections' }),
      item('buyers', '1 certification buyer to approve', { view: 'review', part: 'buyers' }),
    ]),
  });
  await page.goto('/admin');
  const list = page.getByRole('list', { name: 'Needs your action' });
  await expect(list.getByRole('link', { name: 'Open quiz' })).toHaveAttribute('href', `/admin/products/${PID}?view=course&quiz=m2`);
  await expect(list.getByRole('link', { name: 'Review objections' })).toHaveAttribute('href', `/admin/products/${PID}?view=review&part=objections`);
  await expect(list.getByRole('link', { name: 'Review buyers' })).toHaveAttribute('href', `/admin/products/${PID}?view=review&part=buyers`);
});

test('the products list links to what waits, and the step bar no longer says "Up to date"', async ({ page }) => {
  const asked = [];
  page.on('request', (r) => asked.push(new URL(r.url()).pathname));
  await stubAdmin(page, {
    products: [live('1 certification buyer to approve', { view: 'review', part: 'buyers' })],
    modules: courseModules('published', 3),
    routes: { [`GET /admin/products/${PID}/personas`]: { success: true, program: { id: PROG, settings: {} }, options: {}, personas: [{ id: 'b1', name: 'Mira', status: 'draft', is_certification: true, role: 'CTO', card: {} }] } },
  });
  await page.goto('/admin/products');
  const waiting = page.getByRole('link', { name: '1 certification buyer to approve' });
  await expect(waiting).toBeVisible();
  asked.length = 0;
  await waiting.click();
  await expect(page.getByRole('list', { name: 'Steps' }).getByText('1 certification buyer to approve')).toBeVisible();
  await expect(page.getByText('Up to date', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Mira').first()).toBeVisible(); // part 4 is open
  expect(asked).toContain(`/api/admin/products/${PID}`);
  expect(asked).not.toContain('/api/admin/products');
});

test('the suggested chapter shows in full, and a valid certificate can be downloaded', async ({ page }) => {
  const update = {
    id: 'u1', state: 'proposed', status: 'pending', kind: 'website', change_type: 'new_feature', summary: 'A new page about exports', url: 'https://acme.test/exports',
    diff: { added: [], removed: [] }, error: null, lessons: [], questions: 0, revisions: [], created_at: '2026-12-15T10:00:00Z',
    chapter: { title: 'Exports', suggested_module: 2, content_md: '## What it does\n\nIt exports every contract.', key_points: ['One click'] },
  };
  const cert = (id, status, name) => ({ id, status, code: `SC-${id}`, overall: 88, is_pilot: false, issued_at: '2026-12-10T10:00:00Z', user: { name, email: 'a@e.com', organization: { name: 'Aapna' } } });
  await stubAdmin(page, {
    products: [live('1 proposed update', { view: 'update' })], modules: courseModules('published', 3),
    certificates: [cert('c1', 'valid', 'Asha'), cert('c2', 'revoked', 'Ravi')],
    routes: { [`GET /admin/products/${PID}/updates`]: { sources: { websitePages: 3, documents: [], lastRun: null }, updates: [update] }, 'GET /learn/certificates/c1/pdf': {} },
  });
  await page.goto(`/admin/products/${PID}?view=update`);
  const chapter = page.getByTestId('chapter');
  await expect(chapter).toContainText('Suggested new chapter: Exports');
  await expect(chapter).not.toContainText('It exports every contract.');
  await chapter.getByRole('button', { name: 'Show the chapter' }).click();
  await expect(chapter).toContainText('It exports every contract.');
  await expect(chapter).toContainText('One click');
  await page.screenshot({ path: '../tmp/check-6g/chapter.png', fullPage: true });

  await expect(page.getByRole('button', { name: /Download Ravi/ })).toHaveCount(0);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download Asha/ }).click();
  expect((await download).suggestedFilename()).toBe('certificate-SC-c1.pdf');
});

for (const [role, columns] of [['super_admin', 1], ['company_admin', 0]]) {
  test(`Team readiness: the Company column for ${role}`, async ({ page }) => {
    const row = { user: { id: 'l1', name: 'Asha', email: 'a@e.com', company: 'Globex' }, modules: 2, modulesComplete: 1, quizAverage: null, practiceCalls: 0, certificationCalls: 0, readiness: { overall: null, dimensions: null }, certificate: null };
    await stubAdmin(page, {
      role,
      routes: {
        'GET /manager/programs': { programs: [{ id: PROG, name: 'Course' }] }, 'GET /manager/teams': { teams: [] },
        [`GET /manager/programs/${PROG}/team`]: { program: { id: PROG }, dimensions: [], passMark: 80, summary: { learners: 1, courseComplete: 0, certified: 0, ready: 0 }, averages: [], rows: [row] },
      },
    });
    await page.goto('/manager');
    await expect(page.getByText('Asha')).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Company' })).toHaveCount(columns);
    await expect(page.getByText('Globex')).toHaveCount(columns);
  });
}
