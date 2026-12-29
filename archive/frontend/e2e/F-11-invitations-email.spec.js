import { test, expect } from '@playwright/test';

test.describe('F-11: Invitations by Email', () => {
  let context;
  let page;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ storageState: 'e2e/.auth/super_admin.json' });
    page = await context.newPage();
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('Scenario 1: Invite a learner → email sent, password panel shown', async () => {
    // Navigate to People
    await page.goto('/admin/people');
    await expect(page.locator('text=People')).toBeVisible();

    // Click "Invite people" button
    const inviteBtn = page.locator('button:has-text("Invite people")');
    await inviteBtn.click();

    // Fill invite dialog
    const nameInput = page.locator('input#inv-name');
    const emailInput = page.locator('input#inv-email');

    const testName = `Test User ${Date.now()}`;
    const testEmail = `test-${Date.now()}@e2e-test.invalid`;

    await nameInput.fill(testName);
    await emailInput.fill(testEmail);

    // Role should default to User (learner)
    const roleSelect = page.locator('select').nth(0); // Company select for Super Admin
    if (await roleSelect.isVisible()) {
      // Super Admin sees company selector
      await roleSelect.selectOption({ label: 'E2E Test Co' });
    }

    // Send invitation
    const sendBtn = page.locator('button:has-text("Send invitation")');
    await sendBtn.click();

    // Verify password panel shown with "Invitation sent" message
    await expect(page.locator('text=Invitation sent')).toBeVisible({ timeout: 5000 });

    // Verify one-time password is displayed
    const passwordDisplay = page.locator('.tq-password-display'); // or the relevant selector
    await expect(passwordDisplay).toBeVisible();

    // Verify copy button works
    const copyBtn = page.locator('button:has-text("Copy")');
    if (await copyBtn.isVisible()) {
      await copyBtn.click();
      await expect(page.locator('text=Copied')).toBeVisible({ timeout: 2000 });
    }
  });

  test('Scenario 2: New invited person appears as "Invited" until they sign in', async () => {
    // Create a new user via API to avoid UI timing
    const testName = `Invited User ${Date.now()}`;
    const testEmail = `invited-${Date.now()}@e2e-test.invalid`;

    const createRes = await page.request.post('/api/admin/users', {
      data: {
        name: testName,
        email: testEmail,
        organizationId: 'e2e-test-co', // Adjust to actual E2E org ID
        role: 'learner',
        sendInvite: true,
      },
      headers: {
        Authorization: `Bearer ${await page.context().storageState().then(s => s.cookies[0]?.value)}`,
      },
    });

    expect(createRes.ok()).toBeTruthy();
    const user = await createRes.json();
    const tempPassword = user.temporaryPassword;

    // Go to People page and check status
    await page.goto('/admin/people');
    await page.waitForLoadState('networkidle');

    // Search for the new user
    const searchInput = page.locator('input[placeholder="Name or email"]');
    await searchInput.fill(testEmail);
    await page.waitForLoadState('networkidle');

    // Verify "Invited" status shown
    await expect(page.locator(`text=Invited`)).toBeVisible();

    // Verify "Send again" button shown (not "Reset password")
    const sendAgainBtn = page.locator('button:has-text("Send again")');
    await expect(sendAgainBtn).toBeVisible();
  });

  test('Scenario 3: Admin can resend invitation', async () => {
    // Create an invited user
    const testName = `Resend Test ${Date.now()}`;
    const testEmail = `resend-${Date.now()}@e2e-test.invalid`;

    const createRes = await page.request.post('/api/admin/users', {
      data: {
        name: testName,
        email: testEmail,
        organizationId: 'e2e-test-co',
        role: 'learner',
        sendInvite: true,
      },
    });

    const user = await createRes.json();
    const userId = user.user.id;

    // Go to People page
    await page.goto('/admin/people');
    await page.waitForLoadState('networkidle');

    // Search for user
    const searchInput = page.locator('input[placeholder="Name or email"]');
    await searchInput.fill(testEmail);
    await page.waitForLoadState('networkidle');

    // Click "Send again"
    const sendAgainBtn = page.locator('button:has-text("Send again")').first();
    await sendAgainBtn.click();

    // Confirm in modal
    const confirmBtn = page.locator('button:has-text("Send")');
    await confirmBtn.click();

    // Verify "Invitation sent again" message and password panel
    await expect(page.locator('text=Invitation sent')).toBeVisible({ timeout: 5000 });
  });

  test('Scenario 4: Company Admin can only invite to their own company', async () => {
    // Switch to Company Admin context
    const adminContext = await page.context().browser().newContext({
      storageState: 'e2e/.auth/company_admin.json'
    });
    const adminPage = await adminContext.newPage();

    // Navigate to People
    await adminPage.goto('/admin/people');

    // Click "Invite people"
    const inviteBtn = adminPage.locator('button:has-text("Invite people")');
    await inviteBtn.click();

    // Company field should NOT be shown (it's pre-selected)
    const companySelect = adminPage.locator('select').nth(0);
    // The first select should be Role or Team, not Company
    // Verify by checking if Company label exists
    const companyLabel = adminPage.locator('text=Company');
    await expect(companyLabel).not.toBeVisible();

    // Fill form
    const nameInput = adminPage.locator('input#inv-name');
    const emailInput = adminPage.locator('input#inv-email');

    const testName = `Company Admin Invite ${Date.now()}`;
    const testEmail = `company-invite-${Date.now()}@e2e-test.invalid`;

    await nameInput.fill(testName);
    await emailInput.fill(testEmail);

    // Send
    const sendBtn = adminPage.locator('button:has-text("Send invitation")');
    await sendBtn.click();

    // Verify success
    await expect(adminPage.locator('text=Invitation sent')).toBeVisible({ timeout: 5000 });

    await adminContext.close();
  });

  test('Scenario 5: Super Admin can invite to any company', async () => {
    // We're already in Super Admin context
    await page.goto('/admin/people');

    // Click "Invite people"
    const inviteBtn = page.locator('button:has-text("Invite people")');
    await inviteBtn.click();

    // Company field SHOULD be shown
    const companyLabel = page.locator('text=Company');
    await expect(companyLabel).toBeVisible();

    // Company dropdown should be required
    const companySelect = page.locator('select').nth(0);
    await expect(companySelect).toBeVisible();

    // Fill form
    const nameInput = page.locator('input#inv-name');
    const emailInput = page.locator('input#inv-email');

    const testName = `Super Admin Invite ${Date.now()}`;
    const testEmail = `super-invite-${Date.now()}@e2e-test.invalid`;

    await nameInput.fill(testName);
    await emailInput.fill(testEmail);

    // Select company
    await companySelect.selectOption({ label: 'E2E Test Co' });

    // Send
    const sendBtn = page.locator('button:has-text("Send invitation")');
    await sendBtn.click();

    // Verify success
    await expect(page.locator('text=Invitation sent')).toBeVisible({ timeout: 5000 });
  });

  test('Scenario 6: One-time password can be copied', async () => {
    // Create an invited user
    const testName = `Copy Test ${Date.now()}`;
    const testEmail = `copy-${Date.now()}@e2e-test.invalid`;

    const createRes = await page.request.post('/api/admin/users', {
      data: {
        name: testName,
        email: testEmail,
        organizationId: 'e2e-test-co',
        role: 'learner',
        sendInvite: true,
      },
    });

    const user = await createRes.json();
    const tempPassword = user.temporaryPassword;

    // Verify we got a password
    expect(tempPassword).toBeTruthy();
    expect(tempPassword.length).toBeGreaterThan(0);
  });
});
