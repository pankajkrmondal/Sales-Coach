import { test, expect } from './fixtures.js';
import { PID, product, stubAdmin } from './adminStub.js';

/** G-06, plan item 9: in the old admin only a Super Admin changes the certification rules. The API is stubbed. */
const open = (page) => page.goto(`/admin/classic/products/${PID}?tab=review&sub=roleplay`);

test.describe('G-06: certification rules in the old admin', () => {
  for (const role of ['product_manager', 'company_admin']) {
    test(`a ${role} reads them and cannot change them`, async ({ page }) => {
      await stubAdmin(page, { products: [product('review')], setups: { [PID]: { estimates: {} } }, role });
      await open(page);
      await expect(page.getByText('Only a Super Admin can change these rules.')).toBeVisible();
      await expect(page.getByText('Certification buyers to pass')).toBeVisible();
      await expect(page.getByRole('spinbutton')).toHaveCount(0);
      await expect(page.getByRole('switch')).toHaveCount(0);
    });
  }

  test('a Super Admin changes them', async ({ page }) => {
    const key = `PATCH /admin/products/${PID}/roleplay-settings`;
    const { calls } = await stubAdmin(page, { products: [product('review')], setups: { [PID]: { estimates: {} } }, routes: { [key]: { success: true, program: { settings: {} } } } });
    await open(page);
    await page.getByRole('switch').last().click();
    await expect.poll(() => calls.filter((c) => c.key === key).map((c) => c.body)).toEqual([{ scoring_confirmed: true }]);
    await expect(page.getByText('Only a Super Admin can change these rules.')).toHaveCount(0);
  });
});
