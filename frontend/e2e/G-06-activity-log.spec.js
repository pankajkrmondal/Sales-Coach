import { test, expect } from './fixtures.js';
import { ORG, stubAdmin } from './adminStub.js';

/** G-06, package 3C (28 Dec 2026): the activity log names and filters every kind of entry (item 23). The API is stubbed. */
const entry = (id, action, resource_type, resource_name, rest = {}) => ({
  id, action, resource_type, resource_name, before_state: null, after_state: null, changes_summary: null,
  created_at: '2026-12-28T06:00:00Z', user: { name: 'Mira', email: 'mira@x.com' }, organization: ORG, ...rest,
});
const ALL = [
  entry('1', 'UPDATE', 'USER', 'Asha', { after_state: { event: 'password reset' }, changes_summary: 'password reset' }),
  entry('2', 'REJECT', 'CONTENT_UPDATE', 'Price changed', { before_state: { status: 'pending' }, after_state: { status: 'rejected' }, changes_summary: 'status' }),
  entry('3', 'DELETE', 'TEAM', 'North', { before_state: { name: 'North' } }),
];

test('the filters fit what is logged, and an entry opens', async ({ page }) => {
  await stubAdmin(page);
  const asked = [];
  await page.route('**/admin/activity-log?*', (route) => {
    if (route.request().resourceType() === 'document') return route.fallback();
    const q = new URL(route.request().url()).searchParams;
    asked.push(q);
    const activities = ALL.filter((a) => (!q.get('resourceType') || a.resource_type === q.get('resourceType')) && (!q.get('action') || a.action === q.get('action')));
    return route.fulfill({ json: { success: true, activities, total: activities.length } });
  });
  await page.goto('/admin/activity-log');

  const row = (name) => page.getByRole('row', { name });
  await expect(row('Asha')).toContainText('Person');
  await expect(row('Asha')).toContainText('password reset');
  await expect(row('Price changed')).toContainText('Rejected');

  await expect(page.getByLabel('What', { exact: true })).toHaveCount(0); // 6H: under More filters
  await page.getByRole('button', { name: 'More filters' }).click();
  const what = page.getByLabel('What', { exact: true });
  await expect(what.locator('option')).toHaveText([
    'Anything', 'Product', 'Module', 'Lesson', 'Document', 'Content update', 'Objection', 'Customer profile', 'Buyer', 'Person', 'Team', 'Company', 'Certificate', 'Settings',
  ]);
  await page.getByLabel('Action', { exact: true }).selectOption({ label: 'Rejected' });
  await expect(row('Asha')).toHaveCount(0);
  expect(asked.at(-1).get('action')).toBe('REJECT');
  await page.getByRole('button', { name: 'Reset' }).click();

  // A deleted thing has no state after it
  await row('North').getByRole('button', { name: 'See details' }).click();
  const dialog = page.getByRole('dialog', { name: 'Removed: North' });
  await expect(dialog.getByText('Before', { exact: true })).toBeVisible();
  await expect(dialog.getByText('After', { exact: true })).toHaveCount(0);
});
