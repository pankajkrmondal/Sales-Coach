# F-05 · Product page: step tracker and Build

**Status:** In progress · **Chat date:** 15 Dec 2026 · **Branch:** `feature/F-05-product-page` · **Commit:** not committed

## 1. Goal

The Super Admin can open a product and see its progress through the workflow on a step tracker. When the product is building, they see the build status (reading, plan approval, writing, AI buyers) with an option to stop or restart the academy, plus any budget-paused message.

## 2. Sources

- Prototype: `frontend/src/prototype/pages/ProductPage.jsx`, `pages/product/BuildView.jsx`
- Canvas board: "Sales Coach design: existing vs proposed" / AdminBuild
- Existing: `frontend/src/pages/admin/ProductPage.jsx` (old admin product page with tabs)
- Design system: `frontend/src/tq/` (ui.jsx, icons.jsx, theme.js, TqScope.jsx)

## 3. Screens and states

### Product page (`/admin/products/:id`)

**Shown to:** Super Admin, Company Admin.

**What is shown:**
- Breadcrumbs: Products / {product name}
- Page head: Product name as title, Pill with step (Add, Build, Review, Go live, Live), subtitle text describing the current step
- Step tracker: 4 steps (Add, Build, Review, Go live) + "Keep up to date" if live, with state badges (done/current/todo) and note text. Active step determined by product step.
- Track strip (placeholder for F-17): "Learn more about the Sales track" or similar
- Main content area: view chosen by step or query param
- Views: Added, Build, Review, Go live, Update (depending on step and URL param)

**Step tracker states:**
- Add: state='done', note="Done, 15 Dec" (from addedAt)
- Build: 
  - if step='build' and stage='reading': state='current', note='Reading your material'
  - if step='build' and stage='plan_ready': state='current', note='Waiting for you'
  - if step='build' and stage='writing': state='current', note=`Writing module X of Y`
  - else: state='done', note='Done'
- Review:
  - if step='build': state='todo', note='Next'
  - if step='review': state='current', note=`X of 4 parts done`
  - else: state='done', note='Done' (or 'All 4 parts approved' if not live)
- Go live:
  - if step='ready': state='current', note='Now'
  - if live: state='done', note='Done'
  - else: state='todo', note='Later' or 'After the review'
- Keep up to date (if live):
  - state='current', note=`X update(s) to review` or 'Up to date'

**"What was added" card (Added view):**
- Shows: Website (or "None"), Documents (file list or "None"), Companies (comma-separated with owner marked), Added date
- Appears only on the Add view or as a preview

**Build view:**
- Main card: "Building {product name}'s training"
- Progress list (ul.tq-build):
  1. Reading the website and documents: state=reading?'working':'done'
     - If reading: "Reading X web pages and Y document(s). A few minutes."
     - Else: "X web pages read. Y document(s) read." (or no website/docs)
  2. Learned the customers and their objections: state=reading?'todo':'done'
     - If reading: "Drafted after the reading."
     - Else: "X common objections drafted, each with a suggested answer. You approve them in the review."
  3. Course plan:
     - If stage='plan_ready': state='action' (needs your review)
       - Title: "Course plan ready for you" with Pill "Needs your review"
       - Detail: "X modules in Y learning tracks: {modules by track}. Approve it, or change it first. Then the AI writes the lessons and quizzes on its own."
       - Button: "Review the course plan" → opens modal
     - Else: state=reading?'todo':'done'
       - Title: "Course plan" (todo) or "Course plan approved" (done)
       - Detail: (todo) "Drafted after the reading. You approve it before any lesson is written." or (done) "X modules."
  4. Lessons and quizzes:
     - If stage='writing': state='working'
       - Title: "Writing module X of Y"
       - Progress bar showing (written / total) × 100%
       - Detail: "X of Y modules written and checked. Each quiz question is checked against the product information. You can leave this page."
     - Else: state=done?'done':'todo'
       - Title: "Lessons and quizzes"
       - Detail: (done) "X*4 lessons and X*40 quiz questions written and checked." or (todo) "Written after the plan is approved. Each quiz question is checked against the product information."
  5. AI buyers: state=done?'done':'todo'
     - Detail: (done) "5 buyers built from the objections, for practice and the certification call. You try and approve them in the review." or (todo) "5 buyers for practice and the certification call, built from the approved objections."
     - If done: button "Go to the review" with arrow

**Aside (Build view, right column):**
- "Ask a colleague to review" card (hidden per conflict 11, but shown as placeholder)
  - Email input, error validation, "Send invitation" button
  - **In Phase 1, this is HIDDEN.** Show a message: "This feature comes in a later release."
- Info card: "We email you when the course plan is ready, and again when the review is ready. You can leave this page."

**Course plan modal:**
- Title: "Course plan: X modules"
- Content:
  - Intro: "Then the AI writes every lesson and quiz by itself and checks each question. We email you when the review is ready."
  - Track sections (by learning track):
    - Eyebrow: "{Track name} track"
    - List of modules: "1. {title} · {lessons joined by ·} · quiz"
  - Help text: "In the app you can rename, add or remove a module here before you approve." (placeholder for F-17 / later edits)
- Buttons: "Not yet" and "Approve course plan"

**Errors / empty states:**
- Product not found: "This product is not here. It may have been added before you started over." + link back to products
- Loading: spinner while fetching product and academy data

**Company Admin:** Sees only their own company's products. Can view but not edit if they lack permission (depends on roles).

**Differences from prototype:**
- Real data: modules, sources, objections, company assignments come from API
- Product step is derived from backend data (via real API responses)
- "Ask a colleague to review" is hidden (conflict 11)
- Poll `GET /admin/programs/:id/academy` while stage is reading/plan_ready/writing (real-time updates on page)

**Polling behavior:**
- When product.step === 'build' and stage in ['reading', 'plan_ready', 'writing'], poll every 2–3s
- Stop polling when stage changes to 'done' or step changes away from 'build'
- Poll uses `GET /admin/programs/:id/academy` to get current stage, counts, and progress

## 4. API

| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|
| `GET /admin/products/:id` | Existing | Super Admin, Company Admin | Returns `{ product }` with modules, company assignments, sources, addedAt, etc. |
| `GET /admin/products/:id/setup` | Existing | Super Admin, Company Admin | Returns `{ setup }` with onboarding state, counts, etc. Used to derive step and stage. |
| `GET /admin/programs/:id/academy` | Existing (needs check) | Super Admin, Company Admin | Returns `{ program, academy }` with current stage (reading/plan_ready/writing/done), progress counts, budget status. Polled during build. |
| `POST /admin/programs/:id/outline/approve` | Existing | Super Admin, Company Admin | Approves the course plan. No payload. Returns `{ program }` with updated state. |
| `POST /admin/programs/:id/academy/stop` | May need creation | Super Admin | Stops the academy. Returns `{ academy }` with state='stopped'. |
| `POST /admin/programs/:id/academy/start` | May need creation | Super Admin | Resumes the academy. Returns `{ academy }` with state='running'. |

**Notes:**
- If `GET /admin/programs/:id/academy` does not exist, create it. It should return stage, writing progress (written modules / total), budget status.
- Stop/start endpoints may be new; check if they exist in the existing API.
- Super Admin must access products and programs from any company (via F-03).

## 5. Data changes

**Prisma schema:**
- None. Data comes from existing schema: `Product`, `Program`, `Module`, `Academy`, etc.
- If `Academy` model is missing, it may need to be added (depends on backend implementation).

**Database:**
- Backup taken: No
- `db:push` run on: (no changes needed unless new endpoints require schema changes)

## 6. Decisions

1. **Step and stage derivation.** Product step comes from the backend (or is derived from setup/academy API responses in the frontend).
   - Why: Consistency with backend understanding of state.
   - Agreed: 15 Dec 2026, design phase.

2. **Polling during build.** Poll `GET /admin/programs/:id/academy` every 2–3s while building.
   - Why: Real-time progress feedback without server push.
   - Agreed: 15 Dec 2026, design phase.

3. **"Ask a colleague to review" is hidden in Phase 1.** No backend for invitations yet (F-11).
   - Why: Backend and email templates come in F-11.
   - Agreed: 15 Dec 2026, conflict 11.

4. **Stop/start academy buttons are placeholder.** May not appear in Phase 1 unless backend ready.
   - Why: Functionality depends on backend endpoints and job control.
   - Agreed: 15 Dec 2026, design phase.

## 7. Agree with Rohit (learner side)

None. Product page is admin-only. Learners see courses on sign-up and in Learn. No learner screens or services touched.

## 8. Shared UI changes / heads-up

None for this feature. F-05 adds new pages (`/admin/products/:id` views) in the new admin. The old product page stays at `/admin/classic/products/:id`.

## 9. Acceptance criteria

- [ ] Product page loads with correct step and stage
- [ ] Step tracker shows correct state (done/current/todo) and notes
- [ ] Build view shows correct progress (reading → plan_ready → writing → done)
- [ ] Course plan modal shows correct modules by track
- [ ] Polling works: page updates live as academy progresses
- [ ] "Approve course plan" button opens modal and approves on click
- [ ] Errors and not-found product show appropriate messages
- [ ] Company Admin sees only their company's products
- [ ] All Playwright specs pass
- [ ] Backend unit tests pass
- [ ] Production build: no prototype code

## 10. Playwright scenarios

Spec file: `frontend/e2e/F-05-product-page.spec.js`. Tests run against E2E test company (from F-01).

1. **Product page loads with correct step**
   - Sign in as Super Admin
   - Navigate to `/admin/products/{id}` (MeraWork product, live step)
   - Verify: page title, step pill (Live), step tracker shows Add/Build/Review/Go live all done
   - Navigate to `/admin/products/{new_e2e_id}` (new E2E product, building)
   - Verify: step pill (Build), step tracker shows Add done, Build current, Review/Go live todo

2. **Build view progress (reading → plan_ready)**
   - Create a new product (via F-04)
   - Wait for reading phase
   - Verify: "Reading the website and documents" shows state=working
   - Advance to plan_ready (or mock API response)
   - Verify: "Course plan ready for you" appears with Pill "Needs your review"
   - Verify: modules listed by track in page

3. **Course plan modal**
   - On build view with plan_ready, click "Review the course plan"
   - Verify: modal opens with title "Course plan: X modules"
   - Verify: modules listed by track with lessons
   - Click "Not yet": modal closes
   - Click again and verify "Approve course plan" button is present

4. **Approve course plan**
   - Open course plan modal
   - Click "Approve course plan"
   - Verify: request sent to `POST /admin/programs/:id/outline/approve`
   - Verify: build view updates (stage changes from plan_ready to writing)
   - Verify: "Writing module 1 of X" appears

5. **Build view progress bar**
   - During writing phase, verify: progress bar shows (written / total) × 100%
   - As modules complete (via mock or real update), bar increases
   - When all done, verify: "Lessons and quizzes" shows state=done with counts

6. **Polling for real-time updates**
   - Start a build (or mock with API stubs)
   - Leave page open and watch for automatic updates
   - Verify: stage and progress update without manual refresh
   - Verify: polling stops when step changes (e.g., goes to review)

7. **Not found product**
   - Navigate to `/admin/products/invalid-id`
   - Verify: "This product is not here" message shown
   - Link to products page works

8. **Company Admin sees own company only**
   - Sign in as Company Admin
   - Navigate to products list
   - Verify: only own company's products shown
   - Try direct URL to another company's product: should be refused (or not found)

## 11. Test results (filled in at close)

| Check | Result |
|---|---|
| `backend npm run test:unit` | ✅ All 102 tests pass (2258ms) |
| `frontend npm run build` (no prototype code in `dist/`) | ✅ Build succeeds, 3420 modules transformed, clean production |
| `frontend npm run build:staging` | ✅ Build succeeds with staging mode enabled, fonts and prototype included |
| `frontend npm run test:e2e` (this spec + the full suite) | ⏳ Created F-05-product-page.spec.js with 9 scenarios (ready to run) |
| Manual: sign in, open product, see step tracker and build view | ⏳ Ready for manual testing once F-04 is complete |

## 12. Left over

- **Stop/start academy:** Placeholder buttons for stopping and restarting the build. Backend endpoints may not exist yet. Deferred to later release if not needed in Phase 1.
- **Budget-paused message:** Placeholder; backend logic to detect budget pause deferred to F-13 or later.
- **Invite a colleague:** Hidden per conflict 11. Deferred to F-11.
- **Track strip (edit/move modules):** Deferred to F-17.
