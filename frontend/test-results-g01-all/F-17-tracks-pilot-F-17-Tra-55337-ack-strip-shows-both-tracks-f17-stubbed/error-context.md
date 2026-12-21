# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: F-17-tracks-pilot.spec.js >> F-17: Tracks pilot >> the track strip shows both tracks
- Location: e2e\F-17-tracks-pilot.spec.js:52:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('navigation', { name: 'Tracks of this product' }).getByText('Product knowledge')
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByRole('navigation', { name: 'Tracks of this product' }).getByText('Product knowledge') with timeout 10000ms
  - waiting for getByRole('navigation', { name: 'Tracks of this product' }).getByText('Product knowledge')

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
    - button "Account menu for T" [ref=e77] [cursor=pointer]:
      - generic [aria-hidden] [ref=e78]: T
      - generic [ref=e79]:
        - generic [ref=e80]: T
        - generic [ref=e81]: super admin
  - main [ref=e84]:
    - generic [ref=e85]:
      - generic [ref=e86]:
        - generic [ref=e87]:
          - paragraph [ref=e88]:
            - link "Products" [ref=e90] [cursor=pointer]:
              - /url: /admin/products
            - generic [ref=e91]:
              - text: /
              - link "Demo" [ref=e92] [cursor=pointer]:
                - /url: /admin/products/11111111-1111-4111-8111-111111111111
            - generic [ref=e93]: / Sales track
          - generic [ref=e94]:
            - heading "Demo" [level=1] [ref=e95]
            - generic [ref=e96]: In review
          - paragraph [ref=e97]: Every product has its learning tracks. Open one to see its modules; a Super Admin can add and reorder them.
        - generic [ref=e98]:
          - button "Edit course" [ref=e99] [cursor=pointer]
          - button "Edit product" [ref=e103] [cursor=pointer]
      - list "Steps" [ref=e104]:
        - listitem [ref=e105]:
          - button "Add Done, 15 Dec" [ref=e106] [cursor=pointer]:
            - generic [ref=e110]:
              - generic [ref=e111]: Add
              - generic [ref=e112]: Done, 15 Dec
        - listitem [ref=e113]:
          - button "Build Done" [ref=e114] [cursor=pointer]:
            - generic [ref=e118]:
              - generic [ref=e119]: Build
              - generic [ref=e120]: Done
        - listitem [ref=e121]:
          - button "3 Review 1 of 3 modules approved" [ref=e122] [cursor=pointer]:
            - generic [ref=e123]: "3"
            - generic [ref=e124]:
              - generic [ref=e125]: Review
              - generic [ref=e126]: 1 of 3 modules approved
        - listitem [ref=e127]:
          - generic [ref=e128]: "4"
          - generic [ref=e129]:
            - generic [ref=e130]: Go live
            - generic [ref=e131]: After the review
      - navigation "Tracks of this product" [ref=e132]:
        - link "Product knowledge 1 module · live" [ref=e133] [cursor=pointer]:
          - /url: /admin/products/11111111-1111-4111-8111-111111111111?view=tracks&track=product
          - generic [ref=e138]:
            - generic [ref=e139]: Product knowledge
            - generic [ref=e140]: 1 module · live
        - link "Sales 2 modules · 0 live" [ref=e141] [cursor=pointer]:
          - /url: ""
          - generic [ref=e147]:
            - generic [ref=e148]: Sales
            - generic [ref=e149]: 2 modules · 0 live
        - generic "Adding tracks comes in a later release" [ref=e150]:
          - text: Add a track
          - generic [ref=e153]: Beta
      - generic [ref=e154]:
        - region "Sales track" [ref=e155]:
          - generic [ref=e163]:
            - heading "Sales track" [level=2] [ref=e164]
            - generic [ref=e165]: Required · opens after Product knowledge · ends in the certificate
          - generic [ref=e166]:
            - generic "Stages of this track" [ref=e167]:
              - generic [ref=e168]: Learning
              - generic [ref=e172]: Practise
              - generic [ref=e176]: Certification
            - generic [ref=e178]:
              - link "Sales calls" [ref=e179] [cursor=pointer]:
                - /url: /admin/products/11111111-1111-4111-8111-111111111111?view=inputs
              - button "Add a module" [ref=e180] [cursor=pointer]
          - table "Modules of the Sales track" [ref=e184]:
            - rowgroup [ref=e185]:
              - row [ref=e186]:
                - columnheader "Module" [ref=e187]
                - columnheader "Lessons" [ref=e188]
                - columnheader "Quiz" [ref=e189]
                - columnheader "Status" [ref=e190]
                - columnheader "Action" [ref=e191]
            - rowgroup [ref=e192]:
              - row [ref=e193]:
                - rowheader "Move module 1, Discovery, up Move module 1, Discovery, down 1. Discovery" [ref=e194]:
                  - generic [ref=e195]:
                    - generic [ref=e196]:
                      - button "Move module 1, Discovery, up" [disabled] [ref=e197]
                      - button "Move module 1, Discovery, down" [ref=e200] [cursor=pointer]
                    - generic [ref=e203]: 1. Discovery
                - cell "3" [ref=e204]
                - cell "Not written yet" [ref=e205]
                - cell "To review" [ref=e206]
                - cell [ref=e208]:
                  - button "Review" [ref=e209] [cursor=pointer]
              - row [ref=e212]:
                - rowheader "Move module 2, Objections, up Move module 2, Objections, down 2. Objections" [ref=e213]:
                  - generic [ref=e214]:
                    - generic [ref=e215]:
                      - button "Move module 2, Objections, up" [ref=e216] [cursor=pointer]
                      - button "Move module 2, Objections, down" [disabled] [ref=e219]
                    - generic [ref=e222]: 2. Objections
                - cell "4" [ref=e223]
                - cell "Not written yet" [ref=e224]
                - cell "To review" [ref=e225]
                - cell [ref=e227]:
                  - button "Review" [ref=e228] [cursor=pointer]
          - paragraph [ref=e231]: "Every new module goes through Review: learners see it only after you approve it. A live module cannot be moved. To change the text, use Edit course."
        - complementary "What learners see" [ref=e232]:
          - generic [ref=e238]:
            - heading "What learners see" [level=2] [ref=e239]
            - generic [ref=e240]: Product learning, before Sales training
          - generic [ref=e241]:
            - paragraph [ref=e242]: Product knowledge
            - list [ref=e246]:
              - listitem [ref=e247]:
                - generic [ref=e248]: 1. Basics
          - paragraph [ref=e252]: "Sales training opens when every quiz in Product knowledge is passed. A module that is not live yet shows as coming soon. Learners do not see the Sales track here: Sales training is a separate part now."
```

# Test source

```ts
  1   | import { test, expect } from './fixtures.js';
  2   | import { courseModules, product, setup } from './adminStub.js';
  3   | 
  4   | /**
  5   |  * F-17: Tracks pilot. The API is stubbed: no data is written and no backend is needed. The rules (kind to
  6   |  * track, append position, swap and the unique key, Super Admin only) are in backend/src/tests/unit/tracks.test.js.
  7   |  */
  8   | const PID = '11111111-1111-4111-8111-111111111111';
  9   | const PROG = '55555555-5555-4555-8555-555555555555';
  10  | 
  11  | async function boot(page, { role = 'super_admin' } = {}) {
  12  |   const calls = [];
  13  |   const sales = [
  14  |     { id: 's1', title: 'Discovery', kind: 'skills', status: 'draft', sort_order: 3, lessons: 3 },
  15  |     { id: 's2', title: 'Objections', kind: 'skills', status: 'draft', sort_order: 4, lessons: 4 },
  16  |   ];
  17  |   await page.addInitScript(() => localStorage.setItem('sc_token', 'stub'));
  18  |   await page.route('**/api/**', async (route) => {
  19  |     const req = route.request();
  20  |     const path = new URL(req.url()).pathname.replace(/^\/api/, '');
  21  |     const key = `${req.method()} ${path}`;
  22  |     const json = (body, status = 200) => route.fulfill({ status, json: body });
  23  |     if (req.method() !== 'GET') calls.push({ key, body: req.postDataJSON() });
  24  |     if (key === 'GET /auth/me') return json({ user: { id: 'u1', name: 'T', email: 't@e.com', role, organization_id: 'o1', must_change_password: false, status: 'active' } });
  25  |     if (key === 'GET /admin/products') return json({ products: [product('review')] });
  26  |     if (key === `GET /admin/products/${PID}/setup`) return json(setup(product('review')));
  27  |     if (key === `GET /admin/products/${PID}/course`) return json({ program: { modules: courseModules('published', 3) } });
  28  |     if (key === `GET /admin/programs/${PROG}/academy`) return json({});
  29  |     // F-21 step 6: the Sales track asks for the product's Sales training; none here
  30  |     if (key === `GET /learn/programs/${PROG}/sales`) return json({ available: false, isAdmin: true });
  31  |     if (key === `GET /admin/programs/${PROG}/tracks`) {
  32  |       return json({
  33  |         tracks: [
  34  |           { id: 'product', name: 'Product knowledge', editable: true, modules: [{ id: 'p1', title: 'Basics', kind: 'product', status: 'published', sort_order: 1, lessons: 2 }] },
  35  |           { id: 'sales', name: 'Sales', editable: true, modules: sales },
  36  |         ],
  37  |       });
  38  |     }
  39  |     if (key === `POST /admin/programs/${PROG}/modules`) return json({ module: { id: 's3' } }, 201);
  40  |     if (key === 'POST /admin/modules/s2/move') {
  41  |       sales.reverse();
  42  |       return json({ success: true });
  43  |     }
  44  |     return json({}, 404);
  45  |   });
  46  |   return calls;
  47  | }
  48  | 
  49  | const open = (page, track = 'sales') => page.goto(`/admin/products/${PID}?view=tracks&track=${track}`);
  50  | 
  51  | test.describe('F-17: Tracks pilot', () => {
  52  |   test('the track strip shows both tracks', async ({ page }) => {
  53  |     await boot(page);
  54  |     await open(page);
  55  |     const strip = page.getByRole('navigation', { name: 'Tracks of this product' });
> 56  |     await expect(strip.getByText('Product knowledge')).toBeVisible();
      |                                                        ^ Error: expect(locator).toBeVisible() failed
  57  |     await expect(strip.getByText('Sales', { exact: true })).toBeVisible();
  58  |     await expect(strip.getByText('2 modules')).toBeVisible();
  59  |   });
  60  | 
  61  |   test('add a Sales module by hand sends one create call', async ({ page }) => {
  62  |     const calls = await boot(page);
  63  |     await open(page);
  64  |     await page.getByRole('button', { name: 'Add a module' }).click();
  65  |     await page.getByLabel('Module title').fill('Handling price objections');
  66  |     await page.getByLabel("I'll write it").check();
  67  |     await page.getByRole('button', { name: 'Add the module' }).click();
  68  |     await expect(page.getByText(/is added to the Sales track/)).toBeVisible();
  69  |     expect(calls).toEqual([{ key: `POST /admin/programs/${PROG}/modules`, body: { title: 'Handling price objections', kind: 'skills', how: 'hand', brief: '' } }]);
  70  |   });
  71  | 
  72  |   test('move a Sales module up sends one move call and the first row has no Up', async ({ page }) => {
  73  |     const calls = await boot(page);
  74  |     await open(page);
  75  |     await expect(page.getByRole('button', { name: 'Move module 1, Discovery, up' })).toBeDisabled();
  76  |     await page.getByRole('button', { name: 'Move module 2, Objections, up' }).click();
  77  |     await expect(page.locator('tbody tr').first()).toContainText('Objections');
  78  |     expect(calls).toEqual([{ key: 'POST /admin/modules/s2/move', body: { direction: 'up' } }]);
  79  |   });
  80  | 
  81  |   test('Product knowledge (F-19): Add is by hand only, and a live module cannot move', async ({ page }) => {
  82  |     await boot(page);
  83  |     await open(page, 'product');
  84  |     await expect(page.getByRole('heading', { name: 'Product knowledge track' })).toBeVisible();
  85  |     await expect(page.getByRole('button', { name: 'Move module 1, Basics, up' })).toBeDisabled();
  86  |     await page.getByRole('button', { name: 'Add a module' }).click();
  87  |     await expect(page.getByRole('heading', { name: 'Add a module to the Product knowledge track' })).toBeVisible();
  88  |     await expect(page.getByLabel(/The AI drafts it/)).toBeDisabled();
  89  |     await expect(page.getByLabel("I'll write it")).toBeChecked();
  90  |   });
  91  | 
  92  |   test('a Company Admin sees no Add or Move on Sales', async ({ page }) => {
  93  |     await boot(page, { role: 'company_admin' });
  94  |     await open(page);
  95  |     await expect(page.getByRole('heading', { name: 'Sales track' })).toBeVisible();
  96  |     await expect(page.getByRole('button', { name: 'Add a module' })).toHaveCount(0);
  97  |     await expect(page.getByRole('button', { name: /Move .* (up|down)/ })).toHaveCount(0);
  98  |   });
  99  | 
  100 |   test('"Add a track" and "From a template" are disabled and marked January', async ({ page }) => {
  101 |     await boot(page);
  102 |     await open(page);
  103 |     await expect(page.getByText('Add a track')).toBeVisible();
  104 |     await page.getByRole('button', { name: 'Add a module' }).click();
  105 |     await expect(page.getByLabel(/From a template/)).toBeDisabled();
  106 |     await expect(page.getByText('January').first()).toBeVisible();
  107 |   });
  108 | });
  109 | 
```