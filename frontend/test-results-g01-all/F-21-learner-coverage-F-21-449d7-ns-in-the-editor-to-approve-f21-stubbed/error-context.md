# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: F-21-learner-coverage.spec.js >> F-21 step 3: Add a buyer (Beta) >> the AI builds a draft from approved customers; it opens in the editor to approve
- Location: e2e\F-21-learner-coverage.spec.js:309:3

# Error details

```
Error: expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 7

- Array []
+ Array [
+   "Failed to load resource: the server responded with a status of 404 (Not Found)",
+   "Failed to load resource: the server responded with a status of 404 (Not Found)",
+   "Failed to load resource: the server responded with a status of 404 (Not Found)",
+   "Failed to load resource: the server responded with a status of 404 (Not Found)",
+   "Failed to load resource: the server responded with a status of 404 (Not Found)",
+ ]
```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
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
              - generic [ref=e91]:
                - text: /
                - link "Demo" [ref=e92] [cursor=pointer]:
                  - /url: /admin/products/11111111-1111-4111-8111-111111111111
              - generic [ref=e93]: / Course
            - generic [ref=e94]:
              - heading "Demo" [level=1] [ref=e95]
              - generic [ref=e96]: In review
            - paragraph [ref=e97]: Change the modules and lessons of both tracks. Nothing new reaches learners until you approve it; a live lesson changes through a draft.
          - button "Edit product" [ref=e99] [cursor=pointer]
        - list "Steps" [ref=e100]:
          - listitem [ref=e101]:
            - button "Add Done, 15 Dec" [ref=e102] [cursor=pointer]:
              - generic [ref=e106]:
                - generic [ref=e107]: Add
                - generic [ref=e108]: Done, 15 Dec
          - listitem [ref=e109]:
            - button "Build Done" [ref=e110] [cursor=pointer]:
              - generic [ref=e114]:
                - generic [ref=e115]: Build
                - generic [ref=e116]: Done
          - listitem [ref=e117]:
            - button "3 Review 1 of 3 modules approved" [ref=e118] [cursor=pointer]:
              - generic [ref=e119]: "3"
              - generic [ref=e120]:
                - generic [ref=e121]: Review
                - generic [ref=e122]: 1 of 3 modules approved
          - listitem [ref=e123]:
            - generic [ref=e124]: "4"
            - generic [ref=e125]:
              - generic [ref=e126]: Go live
              - generic [ref=e127]: After the review
        - navigation "Tracks of this product" [ref=e128]:
          - link "Product knowledge 2 modules · 0 live" [ref=e129] [cursor=pointer]:
            - /url: /admin/products/11111111-1111-4111-8111-111111111111?view=tracks&track=product
            - generic [ref=e134]:
              - generic [ref=e135]: Product knowledge
              - generic [ref=e136]: 2 modules · 0 live
          - link "Sales 1 module · 0 live" [ref=e137] [cursor=pointer]:
            - /url: /admin/products/11111111-1111-4111-8111-111111111111?view=tracks&track=sales
            - generic [ref=e143]:
              - generic [ref=e144]: Sales
              - generic [ref=e145]: 1 module · 0 live
          - link "AI buyers Loading…" [ref=e146] [cursor=pointer]:
            - /url: /admin/products/11111111-1111-4111-8111-111111111111?view=buyers
            - generic [ref=e150]:
              - generic [ref=e151]: AI buyers
              - generic [ref=e152]: Loading…
          - generic "Adding tracks comes in a later release" [ref=e153]:
            - text: Add a track
            - generic [ref=e156]: Beta
        - generic [ref=e157]:
          - note [ref=e158]:
            - generic [ref=e161]:
              - generic [ref=e162]: 3 modules have a plan that is not approved yet. Learners see a module only after its plan, its lessons and its quiz are approved.
              - button "Approve plan" [ref=e164] [cursor=pointer]
          - region "Product knowledge track · 2 modules" [ref=e165]:
            - generic [ref=e166]:
              - heading "Product knowledge track · 2 modules" [level=2] [ref=e167]:
                - text: Product knowledge track
                - generic [ref=e168]: · 2 modules
              - button "Add a module" [ref=e169] [cursor=pointer]
            - list "Modules of the Product knowledge track" [ref=e172]:
              - listitem [ref=e173]:
                - generic [ref=e174]:
                  - generic [ref=e175]:
                    - button "Move Meet the product up" [disabled] [ref=e176]
                    - button "Move Meet the product down" [ref=e179] [cursor=pointer]
                  - generic [ref=e183]:
                    - heading "1. Meet the product" [level=3] [ref=e184]
                    - generic [ref=e185]: Plan not approved
                  - generic [ref=e186]:
                    - button "Edit module Meet the product" [ref=e187] [cursor=pointer]: Edit
                    - button "Delete module Meet the product" [ref=e188] [cursor=pointer]: Delete
                - list "Lessons of Meet the product" [ref=e189]:
                  - listitem [ref=e190]:
                    - generic [ref=e191]:
                      - generic [ref=e192]:
                        - button "Move What it does up" [disabled] [ref=e193]
                        - button "Move What it does down" [ref=e196] [cursor=pointer]
                      - generic [ref=e199]:
                        - generic [ref=e200]: 1.1 What it does
                        - generic [ref=e201]: Not written yet
                      - generic [ref=e202]:
                        - button "Edit lesson What it does" [ref=e203] [cursor=pointer]: Edit
                        - button "Delete lesson What it does" [ref=e204] [cursor=pointer]: Delete
                  - listitem [ref=e205]:
                    - generic [ref=e206]:
                      - generic [ref=e207]:
                        - button "Move Who it is for up" [ref=e208] [cursor=pointer]
                        - button "Move Who it is for down" [disabled] [ref=e211]
                      - generic [ref=e214]:
                        - generic [ref=e215]: 1.2 Who it is for
                        - generic [ref=e216]: Not written yet
                      - generic [ref=e217]:
                        - button "Edit lesson Who it is for" [ref=e218] [cursor=pointer]: Edit
                        - button "Delete lesson Who it is for" [ref=e219] [cursor=pointer]: Delete
                - button "Add a lesson" [ref=e221] [cursor=pointer]
                - region "Quiz" [ref=e224]:
                  - generic [ref=e225]:
                    - heading "Quiz" [level=4] [ref=e227]
                    - button "Show the quiz of Meet the product" [ref=e228] [cursor=pointer]: Show the quiz
              - listitem [ref=e229]:
                - generic [ref=e230]:
                  - generic [ref=e231]:
                    - button "Move Plans and prices up" [ref=e232] [cursor=pointer]
                    - button "Move Plans and prices down" [disabled] [ref=e235]
                  - generic [ref=e239]:
                    - heading "2. Plans and prices" [level=3] [ref=e240]
                    - generic [ref=e241]: Plan not approved
                  - generic [ref=e242]:
                    - button "Edit module Plans and prices" [ref=e243] [cursor=pointer]: Edit
                    - button "Delete module Plans and prices" [ref=e244] [cursor=pointer]: Delete
                - list "Lessons of Plans and prices" [ref=e245]:
                  - listitem [ref=e246]:
                    - generic [ref=e247]:
                      - generic [ref=e248]:
                        - button "Move The plans up" [disabled] [ref=e249]
                        - button "Move The plans down" [ref=e252] [cursor=pointer]
                      - generic [ref=e255]:
                        - generic [ref=e256]: 2.1 The plans
                        - generic [ref=e257]: Not written yet
                      - generic [ref=e258]:
                        - button "Edit lesson The plans" [ref=e259] [cursor=pointer]: Edit
                        - button "Delete lesson The plans" [ref=e260] [cursor=pointer]: Delete
                  - listitem [ref=e261]:
                    - generic [ref=e262]:
                      - generic [ref=e263]:
                        - button "Move Choosing a plan up" [ref=e264] [cursor=pointer]
                        - button "Move Choosing a plan down" [disabled] [ref=e267]
                      - generic [ref=e270]:
                        - generic [ref=e271]: 2.2 Choosing a plan
                        - generic [ref=e272]: Not written yet
                      - generic [ref=e273]:
                        - button "Edit lesson Choosing a plan" [ref=e274] [cursor=pointer]: Edit
                        - button "Delete lesson Choosing a plan" [ref=e275] [cursor=pointer]: Delete
                - button "Add a lesson" [ref=e277] [cursor=pointer]
                - region "Quiz" [ref=e280]:
                  - generic [ref=e281]:
                    - heading "Quiz" [level=4] [ref=e283]
                    - button "Show the quiz of Plans and prices" [ref=e284] [cursor=pointer]: Show the quiz
          - region "Sales track · 1 module" [ref=e285]:
            - generic [ref=e286]:
              - heading "Sales track · 1 module" [level=2] [ref=e287]:
                - text: Sales track
                - generic [ref=e288]: · 1 module
              - button "Add a module" [ref=e289] [cursor=pointer]
            - list "Modules of the Sales track" [ref=e292]:
              - listitem [ref=e293]:
                - generic [ref=e294]:
                  - generic [ref=e295]:
                    - button "Move Handling objections up" [disabled] [ref=e296]
                    - button "Move Handling objections down" [disabled] [ref=e299]
                  - generic [ref=e303]:
                    - heading "1. Handling objections" [level=3] [ref=e304]
                    - generic [ref=e305]: Plan not approved
                  - generic [ref=e306]:
                    - button "Edit module Handling objections" [ref=e307] [cursor=pointer]: Edit
                    - button "Delete module Handling objections" [ref=e308] [cursor=pointer]: Delete
                - list "Lessons of Handling objections" [ref=e309]:
                  - listitem [ref=e310]:
                    - generic [ref=e311]:
                      - generic [ref=e312]:
                        - button "Move Listen first up" [disabled] [ref=e313]
                        - button "Move Listen first down" [ref=e316] [cursor=pointer]
                      - generic [ref=e319]:
                        - generic [ref=e320]: 1.1 Listen first
                        - generic [ref=e321]: Not written yet
                      - generic [ref=e322]:
                        - button "Edit lesson Listen first" [ref=e323] [cursor=pointer]: Edit
                        - button "Delete lesson Listen first" [ref=e324] [cursor=pointer]: Delete
                  - listitem [ref=e325]:
                    - generic [ref=e326]:
                      - generic [ref=e327]:
                        - button "Move Answer with proof up" [ref=e328] [cursor=pointer]
                        - button "Move Answer with proof down" [disabled] [ref=e331]
                      - generic [ref=e334]:
                        - generic [ref=e335]: 1.2 Answer with proof
                        - generic [ref=e336]: Not written yet
                      - generic [ref=e337]:
                        - button "Edit lesson Answer with proof" [ref=e338] [cursor=pointer]: Edit
                        - button "Delete lesson Answer with proof" [ref=e339] [cursor=pointer]: Delete
                - button "Add a lesson" [ref=e341] [cursor=pointer]
                - region "Quiz" [ref=e344]:
                  - generic [ref=e345]:
                    - heading "Quiz" [level=4] [ref=e347]
                    - button "Show the quiz of Handling objections" [ref=e348] [cursor=pointer]: Show the quiz
          - paragraph [ref=e349]: A new module goes at the end of its track. Modules open in order, so learners who had finished get one more to do. A live module keeps its lessons and its place.
          - region "Objections · What buyers push back with, and the answers" [ref=e350]:
            - generic [ref=e351]:
              - heading "Objections · What buyers push back with, and the answers" [level=2] [ref=e352]:
                - text: Objections
                - generic [ref=e353]: · What buyers push back with, and the answers
              - button "Show the objections" [ref=e354] [cursor=pointer]
            - paragraph [ref=e355]: Common objections with suggested answers. AI buyers are built from the approved ones; an edit to one here does not change buyers already built.
          - region "AI buyers · 2 buyers · 2 approved" [ref=e356]:
            - generic [ref=e357]:
              - heading "AI buyers · 2 buyers · 2 approved" [level=2] [ref=e358]:
                - text: AI buyers
                - generic [ref=e359]: · 2 buyers · 2 approved
              - button "Hide the AI buyers" [expanded] [ref=e360] [cursor=pointer]: Hide
            - generic [ref=e361]:
              - generic [ref=e363]:
                - button "Add a buyer" [ref=e364] [cursor=pointer]
                - generic [ref=e365]: Beta
              - generic [ref=e366]:
                - heading "Approved (2)" [level=3] [ref=e367]
                - list "Approved (2)" [ref=e368]:
                  - listitem [ref=e369]:
                    - generic [ref=e370]:
                      - generic [ref=e371]:
                        - generic [ref=e372]: Asha Rao
                        - generic [ref=e373]: Operations lead at Acme Widgets · Practice buyer
                      - generic [ref=e374]: Approved
                      - generic [ref=e375]:
                        - button "Edit buyer Asha Rao" [ref=e376] [cursor=pointer]: Edit
                        - button "Retire buyer Asha Rao" [ref=e377] [cursor=pointer]: Retire
                  - listitem [ref=e378]:
                    - generic [ref=e379]:
                      - generic [ref=e380]:
                        - generic [ref=e381]: Nina Shah
                        - generic [ref=e382]: Operations lead at Acme Widgets · Practice buyer
                      - generic [ref=e383]: Approved
                      - generic [ref=e384]:
                        - button "Edit buyer Nina Shah" [ref=e385] [cursor=pointer]: Edit
                        - button "Retire buyer Nina Shah" [ref=e386] [cursor=pointer]: Retire
  - generic:
    - generic [ref=e388]:
      - img "check-circle" [ref=e389]
      - generic [ref=e392]: Nina Shah is built as a draft. It used $0.12 of AI credit. Check the buyer, then approve them.
    - generic [ref=e394]:
      - img "check-circle" [ref=e395]
      - generic [ref=e398]: Buyer approved. Learners can meet them.
```

# Test source

```ts
  236 |   test('no customers: part 2 is as before', async ({ page, consoleErrors }) => {
  237 |     const { calls } = await stubAdmin(page, reviewing({ segments: [] }));
  238 |     await open(page, 'review');
  239 |     await part2(page).click();
  240 |     await expect(page.getByText('2 common objections, each with a suggested answer', { exact: false })).toBeVisible();
  241 |     await expect(page.getByRole('heading', { name: /^Customers \(/ })).toHaveCount(0);
  242 |     await expect(page.getByRole('heading', { name: /^Objections \(/ })).toHaveCount(0);
  243 |     await expect(page.getByText('Approves 1 objection.')).toBeVisible();
  244 |     await page.getByRole('button', { name: 'Approve customers and objections' }).click();
  245 |     await expect(page.getByText('Customers and objections approved.')).toBeVisible();
  246 |     expect(calls).toEqual([{ key: REVIEW_OBJ, body: { ids: ['o1'], decision: 'approved' } }]);
  247 |     expect(consoleErrors).toEqual([]);
  248 |   });
  249 | });
  250 | 
  251 | // ── Step 3: Add a buyer (Beta) ───────────────────────────────────────
  252 | const BUILD = `POST /admin/products/${PID}/personas`;
  253 | const hiddenObj = (n) => ({ objection_id: `lib${n}`, raise_as: `Concern ${n}`, when: 'Early', satisfied_when: `Proof ${n}`, library: { id: `lib${n}`, category: 'price', objection: `Library item ${n}`, response: 'Answer' } });
  254 | /** A persona as the API returns it, with a card the buyer editor can show. */
  255 | const BUYER = (id, status, name, extra = {}) => ({
  256 |   id,
  257 |   name,
  258 |   role: 'Operations lead',
  259 |   status,
  260 |   is_certification: false,
  261 |   sessions: 0,
  262 |   card: {
  263 |     name,
  264 |     title: 'Operations lead',
  265 |     company: { name: 'Acme Widgets', industry: 'Retail', employees: 45, team_setup: 'Office', about: 'Sells widgets.' },
  266 |     scenario_brief: 'A short brief.',
  267 |     situation: 'Growing.',
  268 |     current_tools: 'Sheets',
  269 |     pains: ['Lost hours'],
  270 |     goals: ['Save time'],
  271 |     success_measures: ['Hours saved'],
  272 |     budget_and_process: 'Tight',
  273 |     personality: 'Direct',
  274 |     company_facts: ['45 staff'],
  275 |     hidden_objections: [hiddenObj(1), hiddenObj(2), hiddenObj(3)],
  276 |     next_step_conditions: 'Sees a demo.',
  277 |   },
  278 |   ...extra,
  279 | });
  280 | const OPTIONS = { role: ['Finance head', 'Operations lead'], industry: ['Retail'], size: [], team: [], need: [] };
  281 | 
  282 | /** Edit course with the AI buyers: the API builds Nina Shah as a draft, unless `routes` says otherwise. */
  283 | function buyersApi({ options = OPTIONS, products, role, routes = {} } = {}) {
  284 |   const people = [BUYER('b1', 'approved', 'Asha Rao')];
  285 |   return {
  286 |     products,
  287 |     role,
  288 |     routes: {
  289 |       [`GET /admin/products/${PID}/personas`]: () => ({ success: true, program: { id: PROG, settings: {} }, options, personas: people }),
  290 |       [BUILD]: (b) => {
  291 |         const p = BUYER('b9', 'draft', 'Nina Shah', { role: b.role, is_certification: b.is_certification });
  292 |         people.push(p);
  293 |         return { success: true, persona: p, costUsd: 0.1184 };
  294 |       },
  295 |       'POST /admin/personas/b9/status': (b) => {
  296 |         people.find((p) => p.id === 'b9').status = b.status;
  297 |         return { success: true, persona: people.find((p) => p.id === 'b9') };
  298 |       },
  299 |       ...routes,
  300 |     },
  301 |   };
  302 | }
  303 | const showBuyers = async (page) => {
  304 |   await open(page, 'course');
  305 |   await page.getByRole('button', { name: 'Show the AI buyers' }).click();
  306 | };
  307 | 
  308 | test.describe('F-21 step 3: Add a buyer (Beta)', () => {
  309 |   test('the AI builds a draft from approved customers; it opens in the editor to approve', async ({ page, consoleErrors }) => {
  310 |     const { calls } = await stubAdmin(page, buyersApi());
  311 |     await showBuyers(page);
  312 |     const add = page.getByRole('button', { name: 'Add a buyer' });
  313 |     await expect(add.locator('xpath=..')).toContainText('Beta');
  314 |     await add.click();
  315 |     const form = page.getByRole('form', { name: 'Add a buyer' });
  316 |     await expect(form).toContainText('It uses AI credit');
  317 |     await expect(form).toContainText('Beta');
  318 |     // Only kinds with approved customers are offered; role is required
  319 |     await expect(form.getByLabel('Company size')).toHaveCount(0);
  320 |     await expect(form.getByLabel('Role')).toContainText('Finance head');
  321 |     await form.getByLabel('Role').selectOption('Operations lead');
  322 |     await form.getByLabel('Industry').selectOption('Retail');
  323 |     await form.getByLabel('Employees').fill('45');
  324 |     await form.getByLabel('Note to the AI').fill('Sceptical about privacy.');
  325 |     await form.getByRole('button', { name: 'Build the buyer' }).click();
  326 |     await expect(page.getByText('Nina Shah is built as a draft. It used $0.12 of AI credit. Check the buyer, then approve them.')).toBeVisible();
  327 |     await expect(form).toHaveCount(0);
  328 |     const editor = page.getByRole('form', { name: 'Edit AI buyer Nina Shah' });
  329 |     await expect(editor).toBeVisible();
  330 |     await editor.getByRole('button', { name: 'Approve buyer' }).click();
  331 |     await expect(page.getByText('Buyer approved. Learners can meet them.')).toBeVisible();
  332 |     expect(calls).toEqual([
  333 |       { key: BUILD, body: { role: 'Operations lead', industry: 'Retail', employees: 45, is_certification: false, note: 'Sceptical about privacy.' } },
  334 |       { key: 'POST /admin/personas/b9/status', body: { status: 'approved' } },
  335 |     ]);
> 336 |     expect(consoleErrors).toEqual([]);
      |                           ^ Error: expect(received).toEqual(expected) // deep equality
  337 |   });
  338 | 
  339 |   test('a certification buyer; a refusal keeps what was typed', async ({ page }) => {
  340 |     const { calls } = await stubAdmin(
  341 |       page,
  342 |       buyersApi({ routes: { [BUILD]: { status: 409, json: { success: false, message: 'The objection library needs at least 3 approved items first.' } } } }),
  343 |     );
  344 |     await showBuyers(page);
  345 |     await page.getByRole('button', { name: 'Add a buyer' }).click();
  346 |     const form = page.getByRole('form', { name: 'Add a buyer' });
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
```