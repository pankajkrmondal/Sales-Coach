# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: F-19-edit-course.spec.js >> F-19: Edit links from Review and Build >> Build: "Edit the plan" opens Edit course with Approve plan
- Location: e2e\F-19-edit-course.spec.js:798:3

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
            - generic [ref=e91]:
              - text: /
              - link "Demo" [ref=e92] [cursor=pointer]:
                - /url: /admin/products/11111111-1111-4111-8111-111111111111
            - generic [ref=e93]: / Course
          - generic [ref=e94]:
            - heading "Demo" [level=1] [ref=e95]
            - generic [ref=e96]: Building
          - paragraph [ref=e97]: Change the modules and lessons of both tracks. Nothing new reaches learners until you approve it; a live lesson changes through a draft.
        - button "Edit product" [ref=e99] [cursor=pointer]
      - list "Steps" [ref=e100]:
        - listitem [ref=e101]:
          - button "Add Done, 15 Dec" [ref=e102] [cursor=pointer]:
            - generic [ref=e106]:
              - generic [ref=e107]: Add
              - generic [ref=e108]: Done, 15 Dec
        - listitem [ref=e109]:
          - button "2 Build Waiting for you" [ref=e110] [cursor=pointer]:
            - generic [ref=e111]: "2"
            - generic [ref=e112]:
              - generic [ref=e113]: Build
              - generic [ref=e114]: Waiting for you
        - listitem [ref=e115]:
          - generic [ref=e116]: "3"
          - generic [ref=e117]:
            - generic [ref=e118]: Review
            - generic [ref=e119]: Next
        - listitem [ref=e120]:
          - generic [ref=e121]: "4"
          - generic [ref=e122]:
            - generic [ref=e123]: Go live
            - generic [ref=e124]: Later
      - navigation "Tracks of this product" [ref=e125]:
        - link "Product knowledge 2 modules · 0 live" [ref=e126] [cursor=pointer]:
          - /url: /admin/products/11111111-1111-4111-8111-111111111111?view=tracks&track=product
          - generic [ref=e131]:
            - generic [ref=e132]: Product knowledge
            - generic [ref=e133]: 2 modules · 0 live
        - link "Sales 1 module · 0 live" [ref=e134] [cursor=pointer]:
          - /url: /admin/products/11111111-1111-4111-8111-111111111111?view=tracks&track=sales
          - generic [ref=e140]:
            - generic [ref=e141]: Sales
            - generic [ref=e142]: 1 module · 0 live
        - link "AI buyers Open to see them" [ref=e143] [cursor=pointer]:
          - /url: /admin/products/11111111-1111-4111-8111-111111111111?view=buyers
          - generic [ref=e147]:
            - generic [ref=e148]: AI buyers
            - generic [ref=e149]: Open to see them
        - generic "Adding tracks comes in a later release" [ref=e150]:
          - text: Add a track
          - generic [ref=e153]: Beta
      - generic [ref=e154]:
        - note [ref=e155]:
          - generic [ref=e158]:
            - generic [ref=e159]: 3 modules have a plan that is not approved yet. Learners see a module only after its plan, its lessons and its quiz are approved.
            - button "Approve plan" [ref=e161] [cursor=pointer]
        - region "Product knowledge track · 2 modules" [ref=e162]:
          - generic [ref=e163]:
            - heading "Product knowledge track · 2 modules" [level=2] [ref=e164]:
              - text: Product knowledge track
              - generic [ref=e165]: · 2 modules
            - button "Add a module" [ref=e166] [cursor=pointer]
          - list "Modules of the Product knowledge track" [ref=e169]:
            - listitem [ref=e170]:
              - generic [ref=e171]:
                - generic [ref=e172]:
                  - button "Move Meet the product up" [disabled] [ref=e173]
                  - button "Move Meet the product down" [ref=e176] [cursor=pointer]
                - generic [ref=e180]:
                  - heading "1. Meet the product" [level=3] [ref=e181]
                  - generic [ref=e182]: Plan not approved
                - generic [ref=e183]:
                  - button "Edit module Meet the product" [ref=e184] [cursor=pointer]: Edit
                  - button "Delete module Meet the product" [ref=e185] [cursor=pointer]: Delete
              - list "Lessons of Meet the product" [ref=e186]:
                - listitem [ref=e187]:
                  - generic [ref=e188]:
                    - generic [ref=e189]:
                      - button "Move What it does up" [disabled] [ref=e190]
                      - button "Move What it does down" [ref=e193] [cursor=pointer]
                    - generic [ref=e196]:
                      - generic [ref=e197]: 1.1 What it does
                      - generic [ref=e198]: Not written yet
                    - generic [ref=e199]:
                      - button "Edit lesson What it does" [ref=e200] [cursor=pointer]: Edit
                      - button "Delete lesson What it does" [ref=e201] [cursor=pointer]: Delete
                - listitem [ref=e202]:
                  - generic [ref=e203]:
                    - generic [ref=e204]:
                      - button "Move Who it is for up" [ref=e205] [cursor=pointer]
                      - button "Move Who it is for down" [disabled] [ref=e208]
                    - generic [ref=e211]:
                      - generic [ref=e212]: 1.2 Who it is for
                      - generic [ref=e213]: Not written yet
                    - generic [ref=e214]:
                      - button "Edit lesson Who it is for" [ref=e215] [cursor=pointer]: Edit
                      - button "Delete lesson Who it is for" [ref=e216] [cursor=pointer]: Delete
              - button "Add a lesson" [ref=e218] [cursor=pointer]
              - region "Quiz" [ref=e221]:
                - generic [ref=e222]:
                  - heading "Quiz" [level=4] [ref=e224]
                  - button "Show the quiz of Meet the product" [ref=e225] [cursor=pointer]: Show the quiz
            - listitem [ref=e226]:
              - generic [ref=e227]:
                - generic [ref=e228]:
                  - button "Move Plans and prices up" [ref=e229] [cursor=pointer]
                  - button "Move Plans and prices down" [disabled] [ref=e232]
                - generic [ref=e236]:
                  - heading "2. Plans and prices" [level=3] [ref=e237]
                  - generic [ref=e238]: Plan not approved
                - generic [ref=e239]:
                  - button "Edit module Plans and prices" [ref=e240] [cursor=pointer]: Edit
                  - button "Delete module Plans and prices" [ref=e241] [cursor=pointer]: Delete
              - list "Lessons of Plans and prices" [ref=e242]:
                - listitem [ref=e243]:
                  - generic [ref=e244]:
                    - generic [ref=e245]:
                      - button "Move The plans up" [disabled] [ref=e246]
                      - button "Move The plans down" [ref=e249] [cursor=pointer]
                    - generic [ref=e252]:
                      - generic [ref=e253]: 2.1 The plans
                      - generic [ref=e254]: Not written yet
                    - generic [ref=e255]:
                      - button "Edit lesson The plans" [ref=e256] [cursor=pointer]: Edit
                      - button "Delete lesson The plans" [ref=e257] [cursor=pointer]: Delete
                - listitem [ref=e258]:
                  - generic [ref=e259]:
                    - generic [ref=e260]:
                      - button "Move Choosing a plan up" [ref=e261] [cursor=pointer]
                      - button "Move Choosing a plan down" [disabled] [ref=e264]
                    - generic [ref=e267]:
                      - generic [ref=e268]: 2.2 Choosing a plan
                      - generic [ref=e269]: Not written yet
                    - generic [ref=e270]:
                      - button "Edit lesson Choosing a plan" [ref=e271] [cursor=pointer]: Edit
                      - button "Delete lesson Choosing a plan" [ref=e272] [cursor=pointer]: Delete
              - button "Add a lesson" [ref=e274] [cursor=pointer]
              - region "Quiz" [ref=e277]:
                - generic [ref=e278]:
                  - heading "Quiz" [level=4] [ref=e280]
                  - button "Show the quiz of Plans and prices" [ref=e281] [cursor=pointer]: Show the quiz
        - region "Sales track · 1 module" [ref=e282]:
          - generic [ref=e283]:
            - heading "Sales track · 1 module" [level=2] [ref=e284]:
              - text: Sales track
              - generic [ref=e285]: · 1 module
            - button "Add a module" [ref=e286] [cursor=pointer]
          - list "Modules of the Sales track" [ref=e289]:
            - listitem [ref=e290]:
              - generic [ref=e291]:
                - generic [ref=e292]:
                  - button "Move Handling objections up" [disabled] [ref=e293]
                  - button "Move Handling objections down" [disabled] [ref=e296]
                - generic [ref=e300]:
                  - heading "1. Handling objections" [level=3] [ref=e301]
                  - generic [ref=e302]: Plan not approved
                - generic [ref=e303]:
                  - button "Edit module Handling objections" [ref=e304] [cursor=pointer]: Edit
                  - button "Delete module Handling objections" [ref=e305] [cursor=pointer]: Delete
              - list "Lessons of Handling objections" [ref=e306]:
                - listitem [ref=e307]:
                  - generic [ref=e308]:
                    - generic [ref=e309]:
                      - button "Move Listen first up" [disabled] [ref=e310]
                      - button "Move Listen first down" [ref=e313] [cursor=pointer]
                    - generic [ref=e316]:
                      - generic [ref=e317]: 1.1 Listen first
                      - generic [ref=e318]: Not written yet
                    - generic [ref=e319]:
                      - button "Edit lesson Listen first" [ref=e320] [cursor=pointer]: Edit
                      - button "Delete lesson Listen first" [ref=e321] [cursor=pointer]: Delete
                - listitem [ref=e322]:
                  - generic [ref=e323]:
                    - generic [ref=e324]:
                      - button "Move Answer with proof up" [ref=e325] [cursor=pointer]
                      - button "Move Answer with proof down" [disabled] [ref=e328]
                    - generic [ref=e331]:
                      - generic [ref=e332]: 1.2 Answer with proof
                      - generic [ref=e333]: Not written yet
                    - generic [ref=e334]:
                      - button "Edit lesson Answer with proof" [ref=e335] [cursor=pointer]: Edit
                      - button "Delete lesson Answer with proof" [ref=e336] [cursor=pointer]: Delete
              - button "Add a lesson" [ref=e338] [cursor=pointer]
              - region "Quiz" [ref=e341]:
                - generic [ref=e342]:
                  - heading "Quiz" [level=4] [ref=e344]
                  - button "Show the quiz of Handling objections" [ref=e345] [cursor=pointer]: Show the quiz
        - paragraph [ref=e346]: A new module goes at the end of its track. Modules open in order, so learners who had finished get one more to do. A live module keeps its lessons and its place.
        - region "Objections · What buyers push back with, and the answers" [ref=e347]:
          - generic [ref=e348]:
            - heading "Objections · What buyers push back with, and the answers" [level=2] [ref=e349]:
              - text: Objections
              - generic [ref=e350]: · What buyers push back with, and the answers
            - button "Show the objections" [ref=e351] [cursor=pointer]
          - paragraph [ref=e352]: Common objections with suggested answers. AI buyers are built from the approved ones; an edit to one here does not change buyers already built.
        - region "AI buyers · Who learners practise with" [ref=e353]:
          - generic [ref=e354]:
            - heading "AI buyers · Who learners practise with" [level=2] [ref=e355]:
              - text: AI buyers
              - generic [ref=e356]: · Who learners practise with
            - button "Show the AI buyers" [ref=e357] [cursor=pointer]
          - paragraph [ref=e358]: Made-up buyers for practice and certification calls. Learners meet only approved ones.
```

# Test source

```ts
  709 |   test('Fix on a live module: Save, then Approve question, in Review', async ({ page }) => {
  710 |     const { calls } = await stubAdmin(page, { products: [product('live')], modules: liveModules(), routes: reviewRoutes() });
  711 |     await openReview(page);
  712 |     await page.getByRole('button', { name: ON_M1 }).click();
  713 |     const form = page.getByRole('form', { name: 'Edit question' });
  714 |     await form.getByLabel('Option B is correct').check();
  715 |     await form.getByRole('button', { name: 'Save question' }).click();
  716 |     await expect(page.getByText('Saved. Approve it to put it in the quiz.')).toBeVisible();
  717 |     await expect(page.getByText('Saved. It passed your check.')).toBeVisible();
  718 |     await form.getByRole('button', { name: 'Approve question' }).click();
  719 |     await expect(page.getByText('Question approved. It is in the quiz.')).toBeVisible();
  720 |     await expect(form).toHaveCount(0);
  721 |     expect(writes(calls)).toEqual([
  722 |       { key: 'PATCH /admin/questions/q1', body: { correct_option_text: 'Support teams', options: ['Sales teams', 'Support teams', 'Finance teams', 'Every team'] } },
  723 |       { key: 'POST /admin/questions/q1/status', body: { status: 'verified' } },
  724 |     ]);
  725 |   });
  726 | 
  727 |   test('a lesson and the module are edited from Review', async ({ page }) => {
  728 |     const { calls } = await stubAdmin(page, {
  729 |       modules: written(),
  730 |       routes: reviewRoutes(quiz(), {
  731 |         'PATCH /admin/lessons/m1-0': (body, state) => (Object.assign(find(state, 'm1-0'), body, { status: 'draft' }), { lesson: find(state, 'm1-0') }),
  732 |         'PATCH /admin/modules/m1': { module: {} },
  733 |       }),
  734 |     });
  735 |     await openReview(page);
  736 |     await page.getByRole('button', { name: 'Edit lesson What it does' }).click();
  737 |     await page.getByLabel('Lesson text', { exact: true }).fill('# What it does\n\nIt keeps the whole team on one plan.');
  738 |     await page.getByRole('button', { name: 'Save lesson' }).click();
  739 |     await expect(page.getByText('Saved. Approve the lesson when it is ready.')).toBeVisible();
  740 |     await page.getByRole('button', { name: 'Edit module Meet the product' }).click();
  741 |     await page.getByLabel('Module title').fill('Meet Demo');
  742 |     await page.getByRole('button', { name: 'Save module' }).click();
  743 |     await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  744 |     expect(writes(calls).map((c) => c.key)).toEqual(['PATCH /admin/lessons/m1-0', 'PATCH /admin/modules/m1']);
  745 |     expect(writes(calls)[0].body).toEqual({ content_md: '# What it does\n\nIt keeps the whole team on one plan.' });
  746 |     expect(writes(calls)[1].body.title).toBe('Meet Demo');
  747 |   });
  748 | 
  749 |   test('an objection and an AI buyer are edited from Review', async ({ page }) => {
  750 |     const { calls } = await stubAdmin(page, { modules: written(), routes: reviewRoutes() });
  751 |     await openReview(page);
  752 |     await page.getByRole('button', { name: /2\. Customers and objections/ }).click();
  753 |     await page.getByRole('button', { name: 'Edit objection: It costs too much for a small team.' }).click();
  754 |     const obj = page.getByRole('form', { name: 'Edit objection' });
  755 |     await obj.getByLabel('Suggested answer').fill('Most small teams earn it back in the first month.');
  756 |     await obj.getByRole('button', { name: 'Save objection' }).click();
  757 |     await expect(page.getByText('Saved. Approve it to use it in training again.')).toBeVisible();
  758 |     await page.getByRole('button', { name: /4\. AI buyers/ }).click();
  759 |     await page.getByRole('button', { name: 'Edit buyer Asha Rao' }).click();
  760 |     const buyer = page.getByRole('form', { name: 'Edit AI buyer Asha Rao' });
  761 |     await buyer.getByLabel('Employees').fill('45');
  762 |     await buyer.getByRole('button', { name: 'Save buyer' }).click();
  763 |     await expect(page.getByText('Saved. Approve the buyer so learners can meet them.')).toBeVisible();
  764 |     expect(writes(calls).map((c) => c.key)).toEqual(['PATCH /admin/objections/o1', 'PATCH /admin/personas/b1']);
  765 |     expect(writes(calls)[0].body).toEqual({ response: 'Most small teams earn it back in the first month.' });
  766 |     expect(writes(calls)[1].body.card.company.employees).toBe(45);
  767 |   });
  768 | 
  769 |   test('another module with unsaved changes asks first, and Keep editing keeps them', async ({ page }) => {
  770 |     await stubAdmin(page, { modules: written(), routes: reviewRoutes() });
  771 |     await openReview(page);
  772 |     await page.getByRole('button', { name: ON_M1 }).click();
  773 |     const optionC = page.getByRole('form', { name: 'Edit question' }).getByLabel('Option C', { exact: true });
  774 |     await optionC.fill('Operations teams');
  775 |     const select = page.getByLabel('Module to review');
  776 |     await select.selectOption('m2');
  777 |     await page.getByRole('button', { name: 'Keep editing' }).click();
  778 |     // The first question fades out before it is removed: wait, so the second one is the only one.
  779 |     await expect(page.getByRole('dialog', { name: 'Leave without saving?' })).toHaveCount(0);
  780 |     await expect(optionC).toHaveValue('Operations teams');
  781 |     await expect(select).toHaveValue('m1');
  782 |     await select.selectOption('m2');
  783 |     await page.getByRole('button', { name: 'Leave without saving' }).click();
  784 |     await expect(page.getByRole('heading', { name: 'Plans and prices' })).toBeVisible();
  785 |     await expect(page.getByRole('form', { name: 'Edit question' })).toHaveCount(0);
  786 |   });
  787 | 
  788 |   test('read only: Review shows no Fix or Edit links', async ({ page }) => {
  789 |     await stubAdmin(page, { products: [product('review', { canEdit: false })], modules: written(), role: 'company_admin', routes: reviewRoutes() });
  790 |     await openReview(page);
  791 |     await expect(page.getByText('Needs a look first (1)')).toBeVisible();
  792 |     await expect(page.getByRole('button', { name: ON_M1 })).toHaveCount(0);
  793 |     await expect(page.getByRole('button', { name: /^Edit (module|lesson)/ })).toHaveCount(0);
  794 |     await page.getByRole('button', { name: /2\. Customers and objections/ }).click();
  795 |     await expect(page.getByRole('button', { name: /^Edit objection/ })).toHaveCount(0);
  796 |   });
  797 | 
  798 |   test('Build: "Edit the plan" opens Edit course with Approve plan', async ({ page, consoleErrors }) => {
  799 |     const { calls } = await stubAdmin(page, { products: [product('plan_ready')] });
  800 |     await page.goto(`/admin/products/${PID}`);
  801 |     await page.getByRole('button', { name: 'Review the course plan' }).click();
  802 |     await page.getByRole('dialog').getByRole('button', { name: 'Edit the plan' }).click();
  803 |     await expect(page).toHaveURL(/view=course/);
  804 |     await expect(page.getByRole('dialog')).toHaveCount(0);
  805 |     await expect(page.getByText('3 modules have a plan', { exact: false })).toBeVisible();
  806 |     await expect(page.getByRole('button', { name: 'Approve plan' })).toBeVisible();
  807 |     await expect(page.getByRole('button', { name: 'Edit module Meet the product' })).toBeVisible();
  808 |     expect(writes(calls)).toEqual([]);
> 809 |     expect(consoleErrors).toEqual([]);
      |                           ^ Error: expect(received).toEqual(expected) // deep equality
  810 |   });
  811 | 
  812 |   test('Build: someone who cannot edit the product gets no "Edit the plan"', async ({ page }) => {
  813 |     await stubAdmin(page, { products: [product('plan_ready', { canEdit: false })], role: 'company_admin' });
  814 |     await page.goto(`/admin/products/${PID}`);
  815 |     await page.getByRole('button', { name: 'Review the course plan' }).click();
  816 |     await expect(page.getByRole('dialog').getByText('Sales track')).toBeVisible();
  817 |     await expect(page.getByRole('button', { name: 'Edit the plan' })).toHaveCount(0);
  818 |   });
  819 | });
  820 | 
```