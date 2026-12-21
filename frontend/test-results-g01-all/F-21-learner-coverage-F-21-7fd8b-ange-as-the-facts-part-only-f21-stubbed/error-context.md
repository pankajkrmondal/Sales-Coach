# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: F-21-learner-coverage.spec.js >> F-21 step 1: what the AI knows >> Edit product shows the saved facts and saves a change as the facts part only
- Location: e2e\F-21-learner-coverage.spec.js:83:3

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
              - generic [ref=e91]: / Demo
            - generic [ref=e92]:
              - heading "Demo" [level=1] [ref=e93]
              - generic [ref=e94]: Live
            - paragraph [ref=e95]: Where the product information comes from. Change it here; nothing reaches learners until you approve it.
          - button "Edit course" [ref=e97] [cursor=pointer]
        - list "Steps" [ref=e101]:
          - listitem [ref=e102]:
            - generic [ref=e106]:
              - generic [ref=e107]: Add
              - generic [ref=e108]: Done, 15 Dec
          - listitem [ref=e109]:
            - button "Build Done" [ref=e110] [cursor=pointer]:
              - generic [ref=e114]:
                - generic [ref=e115]: Build
                - generic [ref=e116]: Done
          - listitem [ref=e117]:
            - button "Review Done" [ref=e118] [cursor=pointer]:
              - generic [ref=e122]:
                - generic [ref=e123]: Review
                - generic [ref=e124]: Done
          - listitem [ref=e125]:
            - button "Go live Done" [ref=e126] [cursor=pointer]:
              - generic [ref=e130]:
                - generic [ref=e131]: Go live
                - generic [ref=e132]: Done
          - listitem [ref=e133]:
            - button "Keep up to date Up to date" [ref=e134] [cursor=pointer]:
              - generic [ref=e141]:
                - generic [ref=e142]: Keep up to date
                - generic [ref=e143]: Up to date
        - navigation "Tracks of this product" [ref=e144]:
          - link "Product knowledge 2 modules · 0 live" [ref=e145] [cursor=pointer]:
            - /url: /admin/products/11111111-1111-4111-8111-111111111111?view=tracks&track=product
            - generic [ref=e150]:
              - generic [ref=e151]: Product knowledge
              - generic [ref=e152]: 2 modules · 0 live
          - link "Sales 1 module · 0 live" [ref=e153] [cursor=pointer]:
            - /url: /admin/products/11111111-1111-4111-8111-111111111111?view=tracks&track=sales
            - generic [ref=e159]:
              - generic [ref=e160]: Sales
              - generic [ref=e161]: 1 module · 0 live
          - link "AI buyers Open to see them" [ref=e162] [cursor=pointer]:
            - /url: /admin/products/11111111-1111-4111-8111-111111111111?view=buyers
            - generic [ref=e166]:
              - generic [ref=e167]: AI buyers
              - generic [ref=e168]: Open to see them
          - generic "Adding tracks comes in a later release" [ref=e169]:
            - text: Add a track
            - generic [ref=e172]: Beta
        - generic [ref=e173]:
          - generic [ref=e174]:
            - group [ref=e175]:
              - generic [ref=e176]:
                - generic [ref=e177]: Product name
                - textbox "Product name" [ref=e178]: Demo
              - generic [ref=e179]:
                - generic [ref=e180]: Website
                - textbox "Website" [ref=e181]:
                  - /placeholder: https://
                  - text: https://demo.com
                - paragraph [ref=e182]: We read every page of the website. Careers, blog and legal pages are left out on their own.
              - generic [ref=e183]:
                - generic [ref=e184]: Documents (optional)
                - generic [ref=e185]:
                  - generic [ref=e189]: Drop brochures, price lists, sales decks or manuals
                  - generic [ref=e190]: PDF, Word, PowerPoint or text, up to 15 MB each
                  - button "Choose files" [ref=e191] [cursor=pointer]
              - group "Its tracks" [ref=e192]:
                - generic [ref=e194]:
                  - generic [ref=e195]:
                    - checkbox "Product knowledge Always included Built from the product’s website and documents." [checked] [disabled] [ref=e196]
                    - generic [ref=e197]:
                      - generic [ref=e198]:
                        - text: Product knowledge
                        - generic [ref=e199]: Always included
                      - generic [ref=e200]: Built from the product’s website and documents.
                  - generic [ref=e201]:
                    - checkbox "Sales Always included Sales skills for this product, built from the same material." [checked] [disabled] [ref=e202]
                    - generic [ref=e203]:
                      - generic [ref=e204]:
                        - text: Sales
                        - generic [ref=e205]: Always included
                      - generic [ref=e206]: Sales skills for this product, built from the same material.
              - 'button "Advanced: sitemap, pages to leave out, pasted text, what the AI knows" [ref=e207] [cursor=pointer]'
              - paragraph [ref=e210]:
                - text: This course is for
                - strong [ref=e211]: AAPNA
                - text: . You can change this at Go live.
            - generic [ref=e212]:
              - generic [ref=e213]:
                - button "Save changes" [disabled] [ref=e214]
                - button "Cancel" [ref=e215] [cursor=pointer]
              - status [ref=e216]: Lessons do not change by themselves. Changes to the website or a replaced document wait for you in Keep up to date.
          - complementary "What was added" [ref=e217]:
            - heading "What was added" [level=2] [ref=e218]
            - generic [ref=e219]:
              - generic [ref=e220]:
                - generic [ref=e221]: Added
                - generic [ref=e222]: 15 Dec 2026
              - generic [ref=e223]:
                - generic [ref=e224]: Added to
                - generic [ref=e225]: AAPNA
              - generic [ref=e226]:
                - generic [ref=e227]: Web pages read
                - generic [ref=e228]: "42"
              - generic [ref=e229]:
                - generic [ref=e230]: Documents
                - generic [ref=e231]: None
              - generic [ref=e232]:
                - generic [ref=e233]: Last read
                - generic [ref=e234]: 15 Dec 2026, 15:50
  - generic [ref=e236]:
    - img "check-circle" [ref=e237]
    - generic [ref=e240]: Saved.
```

# Test source

```ts
  7   |  */
  8   | const ADD = 'POST /admin/products';
  9   | const LEARN = `POST /admin/products/${PID}/learning`;
  10  | const SETTINGS = `PUT /admin/products/${PID}/settings`;
  11  | const open = (page, view) => page.goto(`/admin/products/${PID}${view ? `?view=${view}` : ''}`);
  12  | const advanced = (page) => page.getByRole('button', { name: /^Advanced/ });
  13  | 
  14  | /** An API where adding works, and the new product is then being read. */
  15  | const adding = (routes = {}) => ({
  16  |   products: [],
  17  |   routes: {
  18  |     [ADD]: (body, state) => {
  19  |       state.products = [product('reading', { name: body.name, website_url: body.website_url })];
  20  |       return { status: 201, json: { product: { id: PID, name: body.name } } };
  21  |     },
  22  |     [SETTINGS]: { settings: {} },
  23  |     [LEARN]: { status: 202, json: { steps: ['ingest'], jobId: 'j1' } },
  24  |     ...routes,
  25  |   },
  26  | });
  27  | 
  28  | test.describe('F-21 step 1: what the AI knows', () => {
  29  |   test('on Add, the facts typed are saved before the build starts, and only the facts part', async ({ page, consoleErrors }) => {
  30  |     const { calls } = await stubAdmin(page, adding());
  31  |     await page.goto('/admin/products/new');
  32  |     await page.getByLabel('Product name').fill('Acme');
  33  |     await page.getByRole('textbox', { name: 'Website' }).fill('https://acme.com');
  34  |     await advanced(page).click();
  35  |     await expect(page.getByRole('group', { name: 'What the AI knows' })).toContainText('Used when the AI writes the lessons');
  36  |     await page.getByLabel('What the product is').fill('Acme is time tracking for small teams.');
  37  |     await page.getByLabel('Pricing rule').fill('$5 per user per month.');
  38  |     await page.getByLabel('Top competitors').fill('Toggl, Harvest, ');
  39  |     await page.getByRole('button', { name: 'Build the training' }).click();
  40  |     await expect(page).toHaveURL(/view=build/);
  41  |     expect(calls.map((c) => c.key)).toEqual([ADD, SETTINGS, LEARN]);
  42  |     expect(calls[1].body).toEqual({
  43  |       facts: { buyer_summary: 'Acme is time tracking for small teams.', pricing_rule: '$5 per user per month.', top_competitors: ['Toggl', 'Harvest'] },
  44  |     });
  45  |     expect(consoleErrors).toEqual([]);
  46  |   });
  47  | 
  48  |   test('on Add, no facts typed: no settings call (the F-04 sequence is unchanged)', async ({ page }) => {
  49  |     const { calls } = await stubAdmin(page, adding());
  50  |     await page.goto('/admin/products/new');
  51  |     await page.getByLabel('Product name').fill('Acme');
  52  |     await page.getByRole('textbox', { name: 'Website' }).fill('https://acme.com');
  53  |     await page.getByRole('button', { name: 'Build the training' }).click();
  54  |     await expect(page).toHaveURL(/view=build/);
  55  |     expect(calls.map((c) => c.key)).toEqual([ADD, LEARN]);
  56  |   });
  57  | 
  58  |   test('a fact that could not be saved is reported, and the build still starts', async ({ page }) => {
  59  |     const { calls } = await stubAdmin(page, adding({ [SETTINGS]: { status: 400, json: { message: 'Nothing to save' } } }));
  60  |     await page.goto('/admin/products/new');
  61  |     await page.getByLabel('Product name').fill('Acme');
  62  |     await page.getByRole('textbox', { name: 'Website' }).fill('https://acme.com');
  63  |     await advanced(page).click();
  64  |     await page.getByLabel('Pricing rule').fill('$5 per user per month.');
  65  |     await page.getByRole('button', { name: 'Build the training' }).click();
  66  |     await expect(page).toHaveURL(/view=build/);
  67  |     await expect(page.getByText(/What the AI knows was not saved: Nothing to save/)).toBeVisible();
  68  |     expect(calls.map((c) => c.key)).toEqual([ADD, SETTINGS, LEARN]);
  69  |   });
  70  | 
  71  |   test('more than 20 competitors are refused before anything is sent', async ({ page }) => {
  72  |     const { calls } = await stubAdmin(page, adding());
  73  |     await page.goto('/admin/products/new');
  74  |     await page.getByLabel('Product name').fill('Acme');
  75  |     await page.getByRole('textbox', { name: 'Website' }).fill('https://acme.com');
  76  |     await advanced(page).click();
  77  |     await page.getByLabel('Top competitors').fill(Array.from({ length: 21 }, (_, i) => `Rival ${i + 1}`).join(', '));
  78  |     await page.getByRole('button', { name: 'Build the training' }).click();
  79  |     await expect(page.getByText('Up to 20 competitors.')).toBeVisible();
  80  |     expect(calls).toEqual([]);
  81  |   });
  82  | 
  83  |   test('Edit product shows the saved facts and saves a change as the facts part only', async ({ page, consoleErrors }) => {
  84  |     const facts = { buyer_summary: 'Demo is a CRM.', pricing_rule: '$10 a month.', top_competitors: ['Zoho'] };
  85  |     const { calls } = await stubAdmin(page, {
  86  |       products: [product('live')],
  87  |       setups: { [PID]: { settings: { facts } } },
  88  |       routes: {
  89  |         [SETTINGS]: (body, state) => {
  90  |           state.setups[PID] = { settings: { facts: body.facts } };
  91  |           return { settings: { facts: body.facts } };
  92  |         },
  93  |       },
  94  |     });
  95  |     await open(page, 'added');
  96  |     await advanced(page).click();
  97  |     await expect(page.getByLabel('What the product is')).toHaveValue('Demo is a CRM.');
  98  |     await expect(page.getByLabel('Pricing rule')).toHaveValue('$10 a month.');
  99  |     await expect(page.getByLabel('Top competitors')).toHaveValue('Zoho');
  100 |     await expect(page.getByRole('group', { name: 'What the AI knows' })).toContainText('Lessons already written keep their text.');
  101 |     const save = page.getByRole('button', { name: 'Save changes' });
  102 |     await expect(save).toBeDisabled(); // nothing changed yet
  103 |     await page.getByLabel('Pricing rule').fill('$12 a month.');
  104 |     await save.click();
  105 |     await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  106 |     expect(calls).toEqual([{ key: SETTINGS, body: { facts: { ...facts, pricing_rule: '$12 a month.' } } }]);
> 107 |     expect(consoleErrors).toEqual([]);
      |                           ^ Error: expect(received).toEqual(expected) // deep equality
  108 |   });
  109 | });
  110 | 
  111 | // ── Step 2: customers in Review ──────────────────────────────────────
  112 | const PROFILE = (name) => ({
  113 |   summary: `${name} want fewer hours lost to admin.`,
  114 |   pains: ['Hours lost to admin'],
  115 |   goals: ['Save time'],
  116 |   measures: [],
  117 |   objections: [{ objection: 'It costs too much.', supported_answer: 'It pays back in a month.' }],
  118 |   faqs: [],
  119 |   proof_points: [],
  120 | });
  121 | /** A row of GET /admin/products/:id/segments. profile null: the AI has not written it yet. */
  122 | const SEG = (id, dimension, name, status, profile = PROFILE(name)) => ({ id, product_id: PID, dimension, name, source_url: null, profile, status });
  123 | /** In the order the API gives them: by dimension, then name. */
  124 | const customers = () => [
  125 |   SEG('s2', 'industry', 'Retail', 'approved'),
  126 |   SEG('s4', 'role', 'Finance head', 'draft'),
  127 |   SEG('s1', 'role', 'Operations lead', 'draft'),
  128 |   SEG('s3', 'size', 'SMBs', 'draft', null),
  129 | ];
  130 | const OBJ = (id, status) => ({ id, product_id: PID, category: 'price', objection: `Objection ${id}`, response: 'An answer.', segment_tags: [], status });
  131 | const REVIEW_OBJ = `POST /admin/objections/review`;
  132 | const approveSeg = (id) => `POST /admin/segments/${id}/approve`;
  133 | 
  134 | /** Review with the modules waiting, the objections given and the customers given. */
  135 | function reviewing({ segments = customers(), objections = [OBJ('o1', 'draft'), OBJ('o2', 'approved')], products, routes = {} } = {}) {
  136 |   const segRoutes = {};
  137 |   for (const s of segments) {
  138 |     segRoutes[approveSeg(s.id)] = () => ((s.status = 'approved'), { success: true, segment: s });
  139 |   }
  140 |   return {
  141 |     products,
  142 |     modules: courseModules('outline_approved', 3),
  143 |     segments,
  144 |     routes: {
  145 |       [`GET /admin/products/${PID}/objections`]: () => ({ success: true, objections }),
  146 |       [`GET /admin/products/${PID}/personas`]: { success: true, program: { id: PROG, settings: {} }, options: {}, personas: [] },
  147 |       'GET /admin/modules/m1/questions': { success: true, counts: {}, questions: [] },
  148 |       [REVIEW_OBJ]: (b) => {
  149 |         objections.filter((o) => b.ids.includes(o.id)).forEach((o) => (o.status = b.decision));
  150 |         return { success: true, updated: b.ids.length };
  151 |       },
  152 |       ...segRoutes,
  153 |       ...routes,
  154 |     },
  155 |   };
  156 | }
  157 | const part2 = (page) => page.getByRole('button', { name: /2\. Customers and objections/ });
  158 | 
  159 | test.describe('F-21 step 2: customers in Review', () => {
  160 |   test('part 2 lists the customers with their status, and one is approved on its own', async ({ page, consoleErrors }) => {
  161 |     const { calls } = await stubAdmin(page, reviewing());
  162 |     await open(page, 'review');
  163 |     await expect(part2(page)).toContainText('2 customers to approve');
  164 |     await part2(page).click();
  165 |     await expect(page.getByRole('heading', { name: 'Customers (4)' })).toBeVisible();
  166 |     await expect(page.getByRole('heading', { name: 'Objections (2)' })).toBeVisible();
  167 |     const list = page.getByRole('list', { name: 'Customers' });
  168 |     const row = (name) => list.getByRole('listitem').filter({ hasText: name });
  169 |     await expect(list.getByRole('listitem')).toHaveCount(4);
  170 |     await expect(row('Retail')).toContainText('Industry');
  171 |     await expect(row('Retail')).toContainText('Approved');
  172 |     await expect(row('Operations lead')).toContainText('Role');
  173 |     await expect(row('Operations lead')).toContainText('Needs your review');
  174 |     await expect(row('SMBs')).toContainText('Company size');
  175 |     await expect(row('SMBs')).toContainText('Not written yet');
  176 |     await expect(row('SMBs')).toContainText('The AI has not written this profile yet');
  177 |     // Only the written drafts can be approved; the unwritten one has no profile to show
  178 |     await expect(page.getByRole('button', { name: /^Approve customer / })).toHaveCount(2);
  179 |     await expect(row('SMBs').getByRole('button')).toHaveCount(0);
  180 | 
  181 |     await page.getByRole('button', { name: 'Show the profile of Operations lead' }).click();
  182 |     await expect(row('Operations lead')).toContainText('Hours lost to admin');
  183 |     await expect(row('Operations lead')).toContainText('Objections they raise');
  184 |     await expect(row('Operations lead')).toContainText('It costs too much. Answer: It pays back in a month.');
  185 | 
  186 |     await page.getByRole('button', { name: 'Approve customer Operations lead' }).click();
  187 |     await expect(page.getByText('Operations lead approved.')).toBeVisible();
  188 |     await expect(row('Operations lead')).toContainText('Approved');
  189 |     await expect(part2(page)).toContainText('1 customer to approve');
  190 |     expect(calls).toEqual([{ key: approveSeg('s1'), body: null }]);
  191 |     expect(consoleErrors).toEqual([]);
  192 |   });
  193 | 
  194 |   test("the part's one button approves the objections, then each customer waiting", async ({ page }) => {
  195 |     const { calls } = await stubAdmin(page, reviewing());
  196 |     await open(page, 'review');
  197 |     await part2(page).click();
  198 |     await expect(page.getByText('Approves 1 objection and 2 customers.')).toBeVisible();
  199 |     await page.getByRole('button', { name: 'Approve customers and objections' }).click();
  200 |     await expect(page.getByText('Customers and objections approved.')).toBeVisible();
  201 |     expect(calls.map((c) => c.key)).toEqual([REVIEW_OBJ, approveSeg('s4'), approveSeg('s1')]);
  202 |     expect(calls[0].body).toEqual({ ids: ['o1'], decision: 'approved' });
  203 |     await expect(page.getByRole('button', { name: /^Approve customers/ })).toHaveCount(0);
  204 |     await expect(page.getByRole('button', { name: /^Approve customer / })).toHaveCount(0);
  205 |     await expect(part2(page)).not.toContainText('to approve');
  206 |   });
  207 | 
```