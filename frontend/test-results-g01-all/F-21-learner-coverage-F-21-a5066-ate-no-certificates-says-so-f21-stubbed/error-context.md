# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: F-21-learner-coverage.spec.js >> F-21 step 5: Certificates in Keep up to date >> no certificates: says so
- Location: e2e\F-21-learner-coverage.spec.js:561:3

# Error details

```
Error: expect(locator).toContainText(expected) failed

Locator: getByRole('region', { name: 'Certificates' })
Expected substring: "No certificates yet."
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toContainText" getByRole('region', { name: 'Certificates' }) with timeout 10000ms
  - waiting for getByRole('region', { name: 'Certificates' })

```

# Page snapshot

```yaml
- generic [ref=e5]:
  - navigation [ref=e6]:
    - generic [ref=e7]:
      - generic [ref=e17]:
        - generic [ref=e18]: AAPNA AI
        - generic [ref=e19]: TrainIQ
      - generic [ref=e20]: All companies
    - generic [ref=e24]:
      - paragraph [ref=e25]: Overview
      - link "Home" [ref=e27] [cursor=pointer]:
        - /url: /admin
    - generic [ref=e32]:
      - paragraph [ref=e33]: Manage
      - generic [ref=e34]:
        - link "Products" [ref=e35] [cursor=pointer]:
          - /url: /admin/products
        - link "Tracks" [ref=e40] [cursor=pointer]:
          - /url: /admin/tracks
        - link "People" [ref=e47] [cursor=pointer]:
          - /url: /admin/people
        - link "Companies" [ref=e54] [cursor=pointer]:
          - /url: /admin/companies
    - generic [ref=e60]:
      - paragraph [ref=e61]: System
      - generic [ref=e62]:
        - link "Settings" [ref=e63] [cursor=pointer]:
          - /url: /admin/settings
        - link "Activity log" [ref=e70] [cursor=pointer]:
          - /url: /admin/activity-log
    - button "Account menu for Test Admin" [ref=e77] [cursor=pointer]:
      - generic [aria-hidden] [ref=e78]: T
      - generic [ref=e79]:
        - generic [ref=e80]: Test Admin
        - generic [ref=e81]: super admin
  - main [ref=e84]:
    - status [ref=e86]: Loading…
```

# Test source

```ts
  464 | 
  465 |   test('a Company Admin reads both in Settings', async ({ page }) => {
  466 |     await stubAdmin(page, goLiveApi({ live: true, role: 'company_admin', settings: { ...RULES, practice_requires_course: false, scoring_confirmed: true } }));
  467 |     await page.goto('/admin/settings');
  468 |     await expect(page.getByText('Certification rules: Demo')).toBeVisible();
  469 |     await expect(page.getByText('It is open from the start.', { exact: false })).toBeVisible();
  470 |     await expect(page.getByText('Pilot certificate', { exact: false })).toHaveCount(0);
  471 |     await expect(page.getByRole('switch')).toHaveCount(0);
  472 |   });
  473 | });
  474 | 
  475 | test.describe('F-21 step 5: Certificates in Keep up to date', () => {
  476 |   const cert = (id, name, rest = {}) => ({
  477 |     id,
  478 |     code: `SC-${id.toUpperCase()}`,
  479 |     title: 'Certified Demo Sales Professional',
  480 |     issued_at: '2026-12-16T10:00:00Z',
  481 |     is_pilot: false,
  482 |     overall: 84.5,
  483 |     status: 'valid',
  484 |     revoked_at: null,
  485 |     user: { name, email: `${name.toLowerCase()}@acme.com`, organization: { name: 'Acme' } },
  486 |     details: {},
  487 |     ...rest,
  488 |   });
  489 |   const REVOKE = 'POST /admin/certificates/c1/revoke';
  490 |   /** Keep it up to date needs its own calls answered; certificates come from stubAdmin's state. */
  491 |   const updateApi = ({ certificates = [], routes = {}, ...rest } = {}) => ({
  492 |     products: [product('live')],
  493 |     modules: courseModules('published', 3),
  494 |     certificates,
  495 |     routes: {
  496 |       [`GET /admin/products/${PID}/updates`]: { sources: { websitePages: 12, documents: [], lastRun: null }, updates: [] },
  497 |       [`GET /admin/products/${PID}/sales-inputs`]: { inputs: [] },
  498 |       ...routes,
  499 |     },
  500 |     ...rest,
  501 |   });
  502 |   const card = (page) => page.getByRole('region', { name: 'Certificates' });
  503 | 
  504 |   test('lists each certificate: learner, company, issued, score, status and Pilot; Revoke only on valid ones', async ({ page, consoleErrors }) => {
  505 |     await stubAdmin(page, updateApi({ certificates: [cert('c1', 'Asha', { is_pilot: true }), cert('c2', 'Ravi', { status: 'revoked', revoked_at: '2026-12-17T09:00:00Z' })] }));
  506 |     await open(page, 'update');
  507 |     await expect(card(page)).toContainText('1 valid of 2 given');
  508 |     const asha = card(page).getByRole('row', { name: /Asha/ });
  509 |     await expect(asha).toContainText('asha@acme.com');
  510 |     await expect(asha).toContainText('Acme');
  511 |     await expect(asha).toContainText('16 Dec 2026');
  512 |     await expect(asha).toContainText('85%');
  513 |     await expect(asha).toContainText('Valid');
  514 |     await expect(asha).toContainText('Pilot');
  515 |     await expect(asha.getByRole('link', { name: /Verify Asha/ })).toHaveAttribute('href', '/verify/SC-C1');
  516 |     const ravi = card(page).getByRole('row', { name: /Ravi/ });
  517 |     await expect(ravi).toContainText('Revoked 17 Dec 2026');
  518 |     await expect(ravi).not.toContainText('Pilot');
  519 |     await expect(card(page).getByRole('button', { name: /^Revoke/ })).toHaveCount(1);
  520 |     expect(consoleErrors).toEqual([]);
  521 |   });
  522 | 
  523 |   test('Revoke asks first: Cancel sends nothing, Revoke revokes and the list shows it', async ({ page }) => {
  524 |     const { calls } = await stubAdmin(
  525 |       page,
  526 |       updateApi({
  527 |         certificates: [cert('c1', 'Asha')],
  528 |         routes: {
  529 |           [REVOKE]: (body, state) => {
  530 |             state.certificates = state.certificates.map((c) => (c.id === 'c1' ? { ...c, status: 'revoked', revoked_at: '2026-12-19T09:00:00Z' } : c));
  531 |             return { certificate: { id: 'c1', status: 'revoked' } };
  532 |           },
  533 |         },
  534 |       }),
  535 |     );
  536 |     await open(page, 'update');
  537 |     await card(page).getByRole('button', { name: /^Revoke Asha/ }).click();
  538 |     const ask = page.getByRole('dialog').filter({ hasText: "Revoke Asha's certificate?" });
  539 |     await expect(ask).toContainText('must pass a new certification call');
  540 |     await ask.getByRole('button', { name: 'Cancel' }).click();
  541 |     await expect(ask).toBeHidden();
  542 |     expect(calls).toEqual([]);
  543 | 
  544 |     await card(page).getByRole('button', { name: /^Revoke Asha/ }).click();
  545 |     await page.getByRole('dialog').getByRole('button', { name: 'Revoke', exact: true }).click();
  546 |     await expect(page.getByText('The certificate is revoked.')).toBeVisible();
  547 |     await expect(card(page).getByRole('row', { name: /Asha/ })).toContainText('Revoked 19 Dec 2026');
  548 |     await expect(card(page).getByRole('button', { name: /^Revoke/ })).toHaveCount(0);
  549 |     expect(calls.map((c) => c.key)).toEqual([REVOKE]);
  550 |   });
  551 | 
  552 |   test('a refusal is shown and the certificate stays valid', async ({ page }) => {
  553 |     await stubAdmin(page, updateApi({ certificates: [cert('c1', 'Asha')], routes: { [REVOKE]: { status: 409, json: { success: false, message: 'This certificate is already revoked.' } } } }));
  554 |     await open(page, 'update');
  555 |     await card(page).getByRole('button', { name: /^Revoke Asha/ }).click();
  556 |     await page.getByRole('dialog').getByRole('button', { name: 'Revoke', exact: true }).click();
  557 |     await expect(page.getByText('The certificate was not revoked. This certificate is already revoked.')).toBeVisible();
  558 |     await expect(card(page).getByRole('row', { name: /Asha/ })).toContainText('Valid');
  559 |   });
  560 | 
  561 |   test('no certificates: says so', async ({ page }) => {
  562 |     await stubAdmin(page, updateApi());
  563 |     await open(page, 'update');
> 564 |     await expect(card(page)).toContainText('No certificates yet.');
      |                              ^ Error: expect(locator).toContainText(expected) failed
  565 |     await expect(card(page).getByRole('table')).toHaveCount(0);
  566 |   });
  567 | 
  568 |   test('read only: the list shows, with no Revoke', async ({ page }) => {
  569 |     await stubAdmin(page, updateApi({ products: [product('live', { canEdit: false })], certificates: [cert('c1', 'Asha')] }));
  570 |     await open(page, 'update');
  571 |     await expect(card(page).getByRole('row', { name: /Asha/ })).toContainText('Valid');
  572 |     await expect(card(page).getByRole('button', { name: /^Revoke/ })).toHaveCount(0);
  573 |   });
  574 | });
  575 | 
  576 | test.describe('F-21 step 6: Sales training made safe, and "Sales calls"', () => {
  577 |   const topic = (id, title) => ({ id, title, note: `${title} note` });
  578 |   const SALES = {
  579 |     available: true,
  580 |     isAdmin: true,
  581 |     steps: [],
  582 |     basics: { id: 'basics', name: 'Sales basics', passMark: 80, topics: [topic('t1', 'Listening first'), topic('t2', 'Handling price')] },
  583 |     beta: [{ id: 'calling', name: 'Calling', beta: true, topics: [{ title: 'Opening the call', note: 'Say who you are.' }] }],
  584 |     progress: {},
  585 |   };
  586 |   const salesTrack = (page) => open(page, 'tracks&track=sales');
  587 |   const see = (page) => page.getByRole('complementary', { name: 'What learners see in Sales training' });
  588 | 
  589 |   test('the Sales track shows what learners see in Sales training, read only, with Preview as a learner', async ({ page, consoleErrors }) => {
  590 |     await stubAdmin(page, { sales: SALES });
  591 |     await salesTrack(page);
  592 |     await expect(see(page).getByRole('list', { name: 'Topics of Sales basics' })).toContainText('1. Listening first');
  593 |     await expect(see(page).getByRole('list', { name: 'Topics of Sales basics' })).toContainText('2. Handling price');
  594 |     await expect(see(page)).toContainText('Required · pass at 80%');
  595 |     await expect(see(page).getByRole('list', { name: 'Topics of Calling' })).toContainText('Opening the call');
  596 |     await expect(see(page)).toContainText('Set in a data file for now; editing comes with Tracks.');
  597 |     await expect(see(page).getByRole('link', { name: 'Preview as a learner' })).toHaveAttribute('href', `/learn/programs/${PROG}/sales`);
  598 |     await expect(page.getByText('Learners do not see these modules while the product has Sales training')).toBeVisible();
  599 |     await expect(see(page).getByRole('button')).toHaveCount(0);
  600 |     expect(consoleErrors).toEqual([]);
  601 |   });
  602 | 
  603 |   test('a product without Sales training keeps the Product learning card, with no note', async ({ page }) => {
  604 |     await stubAdmin(page);
  605 |     await salesTrack(page);
  606 |     await expect(page.getByRole('complementary', { name: 'What learners see', exact: true })).toBeVisible();
  607 |     await expect(see(page)).toHaveCount(0);
  608 |     await expect(page.getByText('Learners do not see these modules')).toHaveCount(0);
  609 |   });
  610 | 
  611 |   test('the sales material screen is called "Sales calls": the track button, Keep up to date and the crumb', async ({ page }) => {
  612 |     await stubAdmin(page, {
  613 |       products: [product('live')],
  614 |       routes: {
  615 |         [`GET /admin/products/${PID}/updates`]: { sources: { websitePages: 12, documents: [], lastRun: null }, updates: [] },
  616 |         [`GET /admin/products/${PID}/sales-inputs`]: { inputs: [] },
  617 |       },
  618 |     });
  619 |     await salesTrack(page);
  620 |     await expect(page.getByRole('link', { name: 'Sales calls', exact: true })).toHaveAttribute('href', /view=inputs/);
  621 |     await open(page, 'update');
  622 |     await expect(page.getByRole('heading', { name: 'Sales calls', exact: true })).toBeVisible();
  623 |     await page.getByRole('button', { name: 'Open Sales calls' }).click();
  624 |     await expect(page).toHaveURL(/view=inputs/);
  625 |     await expect(page.locator('.tq-crumb')).toContainText('Sales calls');
  626 |     await expect(page.getByText('Sales training', { exact: true })).toHaveCount(0);
  627 |   });
  628 | });
  629 | 
```