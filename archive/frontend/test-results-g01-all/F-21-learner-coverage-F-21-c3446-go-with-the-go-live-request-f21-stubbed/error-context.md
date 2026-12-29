# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: F-21-learner-coverage.spec.js >> F-21 step 4: Practise and certificate switches on Go live >> before go live: the switches show the saved values, the preview follows, and they go with the go-live request
- Location: e2e\F-21-learner-coverage.spec.js:427:3

# Error details

```
Error: expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 4

- Array []
+ Array [
+   "Failed to load resource: the server responded with a status of 404 (Not Found)",
+   "Failed to load resource: the server responded with a status of 404 (Not Found)",
+ ]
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
    - generic [ref=e85]:
      - generic [ref=e86]:
        - generic [ref=e87]:
          - paragraph [ref=e88]:
            - link "Products" [ref=e90] [cursor=pointer]:
              - /url: /admin/products
            - generic [ref=e91]: / Demo
          - generic [ref=e92]:
            - heading "Demo" [level=1] [ref=e93]
            - generic [ref=e94]: Ready to go live
          - paragraph [ref=e95]: Everything is approved. Check the rules, choose who learns it, and go live.
        - generic [ref=e96]:
          - button "Edit course" [ref=e97] [cursor=pointer]
          - button "Edit product" [ref=e101] [cursor=pointer]
      - list "Steps" [ref=e102]:
        - listitem [ref=e103]:
          - button "Add Done, 15 Dec" [ref=e104] [cursor=pointer]:
            - generic [ref=e108]:
              - generic [ref=e109]: Add
              - generic [ref=e110]: Done, 15 Dec
        - listitem [ref=e111]:
          - button "Build Done" [ref=e112] [cursor=pointer]:
            - generic [ref=e116]:
              - generic [ref=e117]: Build
              - generic [ref=e118]: Done
        - listitem [ref=e119]:
          - button "Review Done" [ref=e120] [cursor=pointer]:
            - generic [ref=e124]:
              - generic [ref=e125]: Review
              - generic [ref=e126]: Done
        - listitem [ref=e127]:
          - generic [ref=e128]: "4"
          - generic [ref=e129]:
            - generic [ref=e130]: Go live
            - generic [ref=e131]: Now
      - navigation "Tracks of this product" [ref=e132]:
        - link "Product knowledge 2 modules · 0 live" [ref=e133] [cursor=pointer]:
          - /url: /admin/products/11111111-1111-4111-8111-111111111111?view=tracks&track=product
          - generic [ref=e138]:
            - generic [ref=e139]: Product knowledge
            - generic [ref=e140]: 2 modules · 0 live
        - link "Sales 1 module · 0 live" [ref=e141] [cursor=pointer]:
          - /url: /admin/products/11111111-1111-4111-8111-111111111111?view=tracks&track=sales
          - generic [ref=e147]:
            - generic [ref=e148]: Sales
            - generic [ref=e149]: 1 module · 0 live
        - link "AI buyers Open to see them" [ref=e150] [cursor=pointer]:
          - /url: /admin/products/11111111-1111-4111-8111-111111111111?view=buyers
          - generic [ref=e154]:
            - generic [ref=e155]: AI buyers
            - generic [ref=e156]: Open to see them
        - generic "Adding tracks comes in a later release" [ref=e157]:
          - text: Add a track
          - generic [ref=e160]: Beta
      - region "Demo is live" [ref=e161]:
        - heading "Demo is live" [level=2] [ref=e163]
        - paragraph [ref=e164]: Learners see the course when they sign in. You can invite people from People. 2 learners enrolled.
        - generic [ref=e165]:
          - button "Keep it up to date" [ref=e166] [cursor=pointer]
          - link "Preview as a learner" [ref=e167] [cursor=pointer]:
            - /url: /learn/programs/55555555-5555-4555-8555-555555555555
```

# Test source

```ts
  347 |     await form.getByLabel('Role').selectOption('Finance head');
  348 |     await form.getByRole('switch').click();
  349 |     await form.getByLabel('Note to the AI').fill('Asks about payback.');
  350 |     await form.getByRole('button', { name: 'Build the buyer' }).click();
  351 |     await expect(form.getByRole('alert')).toHaveText('The objection library needs at least 3 approved items first.');
  352 |     await expect(form.getByLabel('Role')).toHaveValue('Finance head');
  353 |     await expect(form.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  354 |     await expect(form.getByLabel('Note to the AI')).toHaveValue('Asks about payback.');
  355 |     expect(calls).toEqual([{ key: BUILD, body: { role: 'Finance head', is_certification: true, note: 'Asks about payback.' } }]);
  356 |   });
  357 | 
  358 |   test('a role is required, and Cancel with something typed asks first', async ({ page }) => {
  359 |     const { calls } = await stubAdmin(page, buyersApi());
  360 |     await showBuyers(page);
  361 |     await page.getByRole('button', { name: 'Add a buyer' }).click();
  362 |     const form = page.getByRole('form', { name: 'Add a buyer' });
  363 |     await form.getByLabel('Employees').fill('1');
  364 |     await form.getByRole('button', { name: 'Build the buyer' }).click();
  365 |     await expect(form.getByText('Choose a role.')).toBeVisible();
  366 |     await expect(form.getByText('Enter a whole number from 2 to 200,000, or leave it empty.')).toBeVisible();
  367 |     expect(calls).toEqual([]);
  368 |     await form.getByRole('button', { name: 'Cancel' }).click();
  369 |     await page.getByRole('button', { name: 'Leave without saving' }).click();
  370 |     await expect(form).toHaveCount(0);
  371 |     await expect(page.getByRole('button', { name: 'Add a buyer' })).toBeVisible();
  372 |   });
  373 | 
  374 |   test('no approved role yet: the form says where to approve one', async ({ page }) => {
  375 |     await stubAdmin(page, buyersApi({ options: { role: [], industry: ['Retail'] } }));
  376 |     await showBuyers(page);
  377 |     await page.getByRole('button', { name: 'Add a buyer' }).click();
  378 |     const form = page.getByRole('form', { name: 'Add a buyer' });
  379 |     await expect(form).toContainText('No role is approved yet. Approve a customer of the kind Role in Review');
  380 |     await expect(form.getByRole('button', { name: 'Build the buyer' })).toHaveCount(0);
  381 |   });
  382 | 
  383 |   test('read only: no Add a buyer', async ({ page }) => {
  384 |     await stubAdmin(page, buyersApi({ products: [product('review', { canEdit: false })] }));
  385 |     await showBuyers(page);
  386 |     await expect(page.getByText('Asha Rao')).toBeVisible();
  387 |     await expect(page.getByRole('button', { name: 'Add a buyer' })).toHaveCount(0);
  388 |   });
  389 | 
  390 |   test('a Company Admin who edits the course does not add buyers (Super Admin only)', async ({ page }) => {
  391 |     await stubAdmin(page, buyersApi({ role: 'company_admin' }));
  392 |     await showBuyers(page);
  393 |     await expect(page.getByRole('button', { name: 'Retire buyer Asha Rao' })).toBeVisible();
  394 |     await expect(page.getByRole('button', { name: 'Add a buyer' })).toHaveCount(0);
  395 |   });
  396 | 
  397 |   test('on a phone the add form fits the screen', async ({ page }) => {
  398 |     await page.setViewportSize({ width: 390, height: 844 });
  399 |     await stubAdmin(page, buyersApi());
  400 |     await showBuyers(page);
  401 |     await page.getByRole('button', { name: 'Add a buyer' }).click();
  402 |     await expect(page.getByRole('form', { name: 'Add a buyer' })).toBeVisible();
  403 |     const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  404 |     expect(overflow).toBeLessThanOrEqual(0);
  405 |   });
  406 | });
  407 | 
  408 | // ── Step 4: Practise and certificate switches on Go live ─────────────
  409 | const RULES_URL = `/admin/products/${PID}/program-settings`;
  410 | /** GET program-settings as goLive.service.js effectiveRules gives it, with the two F-21 switches. */
  411 | const RULES = { pass_mark: 80, overall_pass_mark: 80, strict_order: true, certificate_title: 'Certified Demo Sales Professional', min_practice_calls: null, cert_required_personas: 1, practice_requires_course: true, scoring_confirmed: false };
  412 | const goLiveApi = ({ live = false, settings = RULES, role } = {}) => ({
  413 |   products: [product(live ? 'live' : 'ready')],
  414 |   role,
  415 |   setups: { [PID]: { counts: { modules: { published: 3 } } } },
  416 |   routes: {
  417 |     [`GET ${RULES_URL}`]: { productId: PID, live, settings, goLive: null },
  418 |     [`PATCH ${RULES_URL}`]: (b) => ({ productId: PID, settings: { ...settings, ...b } }),
  419 |     [`POST /admin/products/${PID}/go-live`]: { enrolled: 2, invited: 0, invitationsFailed: 0 },
  420 |     'GET /admin/teams': { teams: [] },
  421 |   },
  422 | });
  423 | const afterLearning = (page) => page.getByRole('switch', { name: 'Practise opens after the learning' });
  424 | const confirmed = (page) => page.getByRole('switch', { name: 'Scoring confirmed by a sales lead' });
  425 | 
  426 | test.describe('F-21 step 4: Practise and certificate switches on Go live', () => {
  427 |   test('before go live: the switches show the saved values, the preview follows, and they go with the go-live request', async ({ page, consoleErrors }) => {
  428 |     const { calls } = await stubAdmin(page, goLiveApi());
  429 |     await open(page, 'golive');
  430 |     const preview = page.getByRole('region', { name: 'What learners and Company Admins see' });
  431 |     await expect(afterLearning(page)).toHaveAttribute('aria-checked', 'true');
  432 |     await expect(confirmed(page)).toHaveAttribute('aria-checked', 'false');
  433 |     await expect(preview).toContainText('It opens once the learning is finished.');
  434 |     await expect(preview).toContainText('It says “Pilot certificate” until a sales lead confirms the scoring.');
  435 |     await afterLearning(page).click();
  436 |     await confirmed(page).click();
  437 |     await expect(preview).toContainText('It is open from the start.');
  438 |     await expect(preview).not.toContainText('Pilot certificate');
  439 |     expect(calls).toEqual([]); // saved only with Go live, as the other rules
  440 |     await page.getByRole('button', { name: 'Go live and send invitations' }).click();
  441 |     await page.getByRole('button', { name: 'Go live', exact: true }).click();
  442 |     await expect(page.getByTestId('live-card')).toBeVisible();
  443 |     expect(calls).toHaveLength(1);
  444 |     expect(calls[0].key).toBe(`POST /admin/products/${PID}/go-live`);
  445 |     expect(calls[0].body.settings).toMatchObject({ practice_requires_course: false, scoring_confirmed: true, overall_pass_mark: 80 });
  446 |     expect(calls[0].body.settings).not.toHaveProperty('pass_mark');
> 447 |     expect(consoleErrors).toEqual([]);
      |                           ^ Error: expect(received).toEqual(expected) // deep equality
  448 |   });
  449 | 
  450 |   test('live: Save rules sends the switches with the other rules', async ({ page }) => {
  451 |     const { calls } = await stubAdmin(page, goLiveApi({ live: true, settings: { ...RULES, scoring_confirmed: true } }));
  452 |     await open(page, 'golive');
  453 |     await expect(confirmed(page)).toHaveAttribute('aria-checked', 'true');
  454 |     await confirmed(page).click();
  455 |     await page.getByRole('button', { name: 'Save rules' }).click();
  456 |     await expect(page.getByText('Rules saved.', { exact: false })).toBeVisible();
  457 |     expect(calls).toEqual([
  458 |       {
  459 |         key: `PATCH ${RULES_URL}`,
  460 |         body: { overall_pass_mark: 80, strict_order: true, certificate_title: 'Certified Demo Sales Professional', min_practice_calls: null, cert_required_personas: 1, practice_requires_course: true, scoring_confirmed: false },
  461 |       },
  462 |     ]);
  463 |   });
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
```