# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: F-21-learner-coverage.spec.js >> F-21 step 5: Certificates in Keep up to date >> lists each certificate: learner, company, issued, score, status and Pilot; Revoke only on valid ones
- Location: e2e\F-21-learner-coverage.spec.js:504:3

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
            - generic [ref=e94]: Live
          - paragraph [ref=e95]: Keep the training in step with the product. Change any text yourself, or approve what the AI proposes when your website or documents change. Learners see a change only after you approve it.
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
          - button "Go live Done" [ref=e128] [cursor=pointer]:
            - generic [ref=e132]:
              - generic [ref=e133]: Go live
              - generic [ref=e134]: Done
        - listitem [ref=e135]:
          - generic [ref=e142]:
            - generic [ref=e143]: Keep up to date
            - generic [ref=e144]: Up to date
      - navigation "Tracks of this product" [ref=e145]:
        - link "Product knowledge 2 modules · live" [ref=e146] [cursor=pointer]:
          - /url: /admin/products/11111111-1111-4111-8111-111111111111?view=tracks&track=product
          - generic [ref=e151]:
            - generic [ref=e152]: Product knowledge
            - generic [ref=e153]: 2 modules · live
        - link "Sales 1 module · live" [ref=e154] [cursor=pointer]:
          - /url: /admin/products/11111111-1111-4111-8111-111111111111?view=tracks&track=sales
          - generic [ref=e160]:
            - generic [ref=e161]: Sales
            - generic [ref=e162]: 1 module · live
        - link "AI buyers Open to see them" [ref=e163] [cursor=pointer]:
          - /url: /admin/products/11111111-1111-4111-8111-111111111111?view=buyers
          - generic [ref=e167]:
            - generic [ref=e168]: AI buyers
            - generic [ref=e169]: Open to see them
        - generic "Adding tracks comes in a later release" [ref=e170]:
          - text: Add a track
          - generic [ref=e173]: Beta
      - generic [ref=e174]:
        - region "Your sources" [ref=e175]:
          - generic [ref=e176]:
            - heading "Your sources" [level=2] [ref=e177]
            - paragraph [ref=e178]: Checked every night. Only what changed turns into a proposed update.
          - generic [ref=e183]:
            - generic [ref=e184]: "Website: demo.com"
            - generic [ref=e185]: 12 website pages checked every night
          - generic [ref=e191]:
            - generic [ref=e192]: Documents
            - generic [ref=e193]: "None yet. Add a brochure or price list, or replace an old one: it is read the same way as at the start."
          - generic [ref=e194]:
            - button "Check the website now" [ref=e195] [cursor=pointer]
            - button "Add or replace a document" [ref=e196] [cursor=pointer]
        - region "Change text yourself" [ref=e197]:
          - generic [ref=e198]:
            - heading "Change text yourself" [level=2] [ref=e199]
            - paragraph [ref=e200]: Open any lesson, quiz question or AI buyer and edit it. Type it yourself, or ask the AI.
          - paragraph [ref=e201]: No live lessons yet.
      - region "Sales calls" [ref=e202]:
        - generic [ref=e203]:
          - generic [ref=e210]:
            - heading "Sales calls" [level=2] [ref=e211]
            - generic [ref=e212]: Real calls, recordings and buyer questions train the AI buyers. Send them by API, upload a file, or type them in.
          - button "Open Sales calls" [ref=e213] [cursor=pointer]
        - paragraph [ref=e214]: Nothing received yet. Add a call transcript, questions and answers, or a recording, or make an API key.
      - region "Proposed updates" [ref=e215]:
        - generic [ref=e217]:
          - heading "Proposed updates" [level=2] [ref=e218]
          - paragraph [ref=e219]: From the nightly check of your website, documents you replaced and text you changed.
        - note [ref=e220]:
          - paragraph [ref=e224]: Up to date. Nothing is waiting for you.
        - generic [ref=e225]: When you approve, learners see the new text straight away and keep their progress. Quiz questions on a changed topic are checked again and wait for your approval. Certificates already given stay valid.
      - region "Certificates" [ref=e229]:
        - generic [ref=e236]:
          - heading "Certificates" [level=2] [ref=e237]
          - generic [ref=e238]: 1 valid of 2 given. A revoked certificate shows as revoked on its verification page.
        - table "Certificates" [ref=e240]:
          - rowgroup [ref=e241]:
            - row [ref=e242]:
              - columnheader "Learner" [ref=e243]
              - columnheader "Company" [ref=e244]
              - columnheader "Issued" [ref=e245]
              - columnheader "Score" [ref=e246]
              - columnheader "Status" [ref=e247]
              - columnheader "Actions" [ref=e248]
          - rowgroup [ref=e250]:
            - row [ref=e251]:
              - rowheader "Asha asha@acme.com" [ref=e252]:
                - generic [ref=e253]:
                  - generic [ref=e254]: Asha
                  - generic [ref=e255]: asha@acme.com
              - cell "Acme" [ref=e256]
              - cell "16 Dec 2026" [ref=e257]
              - cell "85%" [ref=e258]
              - cell "Valid Pilot" [ref=e259]:
                - generic [ref=e260]:
                  - generic [ref=e261]: Valid
                  - generic [ref=e262]: Pilot
              - cell [ref=e263]:
                - generic [ref=e264]:
                  - link "Verify Asha's certificate (opens in a new tab)" [ref=e265] [cursor=pointer]:
                    - /url: /verify/SC-C1
                    - text: Verify
                  - button "Revoke Asha certificate" [ref=e266] [cursor=pointer]: Revoke
            - row [ref=e267]:
              - rowheader "Ravi ravi@acme.com" [ref=e268]:
                - generic [ref=e269]:
                  - generic [ref=e270]: Ravi
                  - generic [ref=e271]: ravi@acme.com
              - cell "Acme" [ref=e272]
              - cell "16 Dec 2026" [ref=e273]
              - cell "85%" [ref=e274]
              - cell "Revoked 17 Dec 2026" [ref=e275]
              - cell [ref=e278]:
                - link "Verify Ravi's certificate (opens in a new tab)" [ref=e280] [cursor=pointer]:
                  - /url: /verify/SC-C2
                  - text: Verify
```

# Test source

```ts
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
  447 |     expect(consoleErrors).toEqual([]);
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
> 520 |     expect(consoleErrors).toEqual([]);
      |                           ^ Error: expect(received).toEqual(expected) // deep equality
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
  564 |     await expect(card(page)).toContainText('No certificates yet.');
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
```