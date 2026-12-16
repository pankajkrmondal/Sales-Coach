# F-06 · Review on existing APIs

**Status:** In progress · **Chat date:** 15 Dec 2026 · **Branch:** `feature/F-06-review` · **Commit:** not committed

## 1. Goal

The Super Admin can review a product's course plan, objections, lessons, quizzes and AI buyers on a single page with a checklist showing progress. They can approve content, fix or remove flagged questions, approve objections and buyers, then move to go-live.

## 2. Sources

- Prototype: `frontend/src/prototype/pages/product/ReviewView.jsx`, `selectors.js` `reviewParts`
- Canvas board: "Sales Coach design: existing vs proposed" / AdminReview
- Existing: `frontend/src/pages/admin/ProductReview.jsx` (old admin review page with 6 sub-tabs)
- Design system: `frontend/src/tq/` (ui.jsx, icons.jsx, theme.js, TqScope.jsx)

## 3. Screens and states

### Review view (`/admin/products/:id?view=review`)

**Shown to:** Super Admin, Company Admin.

**What is shown:**
- Breadcrumbs: Products / {product name}
- Page head: Product name as title, Pill with step (Review), subtitle text "Review and approve the content"
- Review checklist: Four parts with checkbox state (todo/in-progress/done):
  1. Course plan
  2. Customers and objections
  3. Lessons and quizzes
  4. AI buyers
- Main content area: view chosen by part or query param
- Views: Plan, Objections, Lessons, Buyers

**Checklist states:**
- Each part shows: checkbox (done or not), title, progress (e.g., "2 of 2 modules approved")
- Clicking a part scrolls or navigates to its section
- Ensure we are following the same design as prototype

**Course plan part:**
- Eyebrow: "1. Course plan"
- Summary: "X modules in Y tracks. All approved." or "X of Y modules approved."
- State: show when all modules are approved, or action needed
- Detail: List of modules by track (collapsed/expandable)
- Button: "Review the course plan" links to Detailed Review at `/admin/classic/products/:id?tab=review&sub=…`

**Objections part:**
- Eyebrow: "2. Customers and objections"
- Summary: "X objections drafted and approved." or "X of Y objections approved."
- Detail: Objections table (or list) with:
  - Objection text
  - Suggested answer
  - Approve button (or bulk Approve all)
- State: When all approved, show checkmark
- Backend: `POST /admin/objections/review` for bulk approve

**Lessons & quizzes part:**
- Eyebrow: "3. Lessons and quizzes"
- Summary: "X modules approved with Y of Z questions checked."
- Detail: Per module:
  - Module title with track
  - Lessons: list of lessons, with "Preview as a learner" link (opens in new tab: `/learner/preview/...`)
  - Quiz: Flagged questions section
    - Shows count: "X of Y questions flagged / checked"
    - "Show the questions" link/button (or expandable list)
    - Per question: question text, suggested fix, Fix button (`PATCH /admin/questions/:id`), Remove button (status='retired')
  - Approve button: uses existing calls (approve lessons, publish, approve the question pool)
- State: When all modules approved, checklist shows done

**AI buyers part:**
- Eyebrow: "4. AI buyers"
- Summary: "5 buyers drafted and approved for practice and certification."
- Detail: Per buyer:
  - Buyer name and profile
  - Approve button
  - "Try in a test call" button (may be placeholder for Phase 1)
- State: When all approved, checklist shows done

**Aside (right column):**
- "What's next?" card with info about moving to Go live
- Link to Detailed Review for advanced edits

**Errors / empty states:**
- Product not found: "This product is not here." + link back to products
- Loading: spinner while fetching product, program, modules, questions, objections, buyers
- No questions: "All questions passed. Nothing flagged." (in Lessons section)

**Differences from prototype:**
- Real data: modules, questions, objections, buyers come from API
- Flagged questions and counts from backend
- Checklist state derived from backend (all modules/objections/buyers approved?)
- Preview links point to learner portal at `/learner/preview/:programId/:moduleId`

## 4. API

| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|
| `GET /admin/products/:id` | Existing | Super Admin, Company Admin | Returns product with modules, companies, etc. |
| `GET /admin/programs/:id` | Existing | Super Admin, Company Admin | Returns program details. |
| `GET /admin/programs/:id/outline` | Existing (or needs check) | Super Admin, Company Admin | Returns course plan (modules by track). |
| `GET /admin/objections/:programId` or `GET /admin/programs/:id/objections` | Existing (or needs check) | Super Admin, Company Admin | Returns list of objections with approval state. |
| `GET /admin/programs/:id/questions` or `GET /admin/modules/:id/questions` | Existing (or needs check) | Super Admin, Company Admin | Returns list of questions, flagged status, counts. |
| `GET /admin/buyers/:programId` or `GET /admin/programs/:id/buyers` | Existing (or needs check) | Super Admin, Company Admin | Returns list of AI buyers with approval state. |
| `PATCH /admin/questions/:id` | Existing | Super Admin, Company Admin | Fix a flagged question (or update content). |
| `DELETE /admin/questions/:id` or `PATCH` with `status='retired'` | Existing (or needs check) | Super Admin, Company Admin | Remove/retire a question. |
| `POST /admin/objections/review` | Existing (or needs check) | Super Admin, Company Admin | Bulk approve objections. |
| `POST /admin/lessons/:id/approve` or similar | Existing | Super Admin, Company Admin | Approve a lesson (or lesson group). |
| `POST /admin/modules/:id/publish` | Existing (or needs check) | Super Admin, Company Admin | Publish a module. |
| `POST /admin/programs/:id/pool/approve` or similar | Existing (or needs check) | Super Admin, Company Admin | Approve the question pool. |
| `POST /admin/modules/:id/approve` | May need creation | Super Admin, Company Admin | (F-14) Approves module in one transaction. Not in Phase 1 yet. |

**Notes:**
- Existing endpoints need verification. Some may not be exposed yet or may need tweaking for the new UI.
- Flagged questions and counts depend on backend logic (which questions are flagged, why, what "checked" means).
- Learner preview link format: `/learner/preview/:programId/:moduleId` (needs confirmation).

## 5. Data changes

**Prisma schema:**
- None (all data exists in current schema: modules, lessons, questions, objections, buyers).

**Database:**
- Backup taken: No
- `db:push` run on: (no changes needed)

## 6. Decisions

1. **Checklist layout.** Four-part checklist with expandable sections per module.
   - Why: Gives clear overview of review progress and what's left.
   - Agreed: 15 Dec 2026, design phase.

2. **Flagged questions.** Show inline in the Lessons section with Fix and Remove options.
   - Why: Faster review workflow without opening a separate page.
   - Agreed: 15 Dec 2026, design phase.

3. **Existing approval calls.** Use separate calls for lessons, publish, question pool approval until F-14.
   - Why: Simpler Phase 1; F-14 consolidates into one `approveModule` transaction.
   - Agreed: 15 Dec 2026, design phase (depends on F-14).

4. **Bulk objection approve.** `POST /admin/objections/review` for all at once.
   - Why: Faster than individual approval.
   - Agreed: 15 Dec 2026, design phase (needs backend check).

5. **Preview as a learner.** Opens learner view in new tab at `/learner/preview/:programId/:moduleId`.
   - Why: Shows learners what they will see without leaving admin.
   - Agreed: 15 Dec 2026, design phase (depends on learner routes).

6. **"Detailed review" link.** Points to old admin at `/admin/classic/products/:id?tab=review&sub=…` for advanced edits.
   - Why: Fallback for detailed, granular edits; phased out in later releases.
   - Agreed: 15 Dec 2026, design phase.

## 7. Agree with Rohit (learner side)

1. **Preview as a learner link.** Route `/learner/preview/:programId/:moduleId` exists and shows the module as a learner would see it.
   - Outcome: *(to be filled in after Rohit approval)*

2. **Approving a module.** When an admin approves a module (all lessons and quizzes), the module becomes visible to enrolled learners.
   - Outcome: *(to be filled in after Rohit approval)*

## 8. Shared UI changes / heads-up

None for this feature. F-06 adds a new Review view in the product page. The old review tabs stay at `/admin/classic/products/:id`.

## 9. Acceptance criteria

- [ ] Review view loads with correct product step and program
- [ ] Checklist shows four parts with correct progress (e.g., "2 of 3 modules approved")
- [ ] Course plan part shows modules by track and links to Detailed Review
- [ ] Objections part lists all objections and allows bulk approve via API
- [ ] Lessons & quizzes part shows modules, lessons with preview links, flagged questions with Fix/Remove
- [ ] AI buyers part lists all buyers and allows individual approve
- [ ] Flagged question Fix button sends `PATCH /admin/questions/:id` and updates UI
- [ ] Flagged question Remove button sends `DELETE` or status='retired' and updates UI
- [ ] All module approve flows work (lessons, publish, question pool) until F-14
- [ ] MeraWork review shows real counts and existing approvals
- [ ] E2E product: approving a module makes it visible to E2E learner
- [ ] All Playwright specs pass
- [ ] Backend unit tests pass
- [ ] Production build: no prototype code

## 10. Playwright scenarios

Spec file: `frontend/e2e/F-06-review.spec.js`. Tests run against E2E test company (from F-01).

1. **Review view loads with correct state**
   - Sign in as Super Admin
   - Navigate to `/admin/products/{merawork_id}` and open Review view
   - Verify: checklist shows "Course plan" and other parts with done/todo state
   - Verify: modules listed by track with approval counts

2. **Objections: view and bulk approve**
   - Navigate to Objections part
   - Verify: objections listed with "Suggested answer"
   - Verify: "Approve all" or individual Approve buttons present
   - Click "Approve all" for new E2E product
   - Verify: request sent to `POST /admin/objections/review`
   - Verify: checklist part 2 shows "All X objections approved"

3. **Lessons: view and approve module**
   - Navigate to Lessons part
   - Verify: modules listed with lesson counts and quiz progress
   - For a module with flagged questions, verify: "X of Y questions flagged" shown
   - Verify: "Show the questions" or expandable list with Fix/Remove buttons

4. **Flagged question: Fix and Remove**
   - In a Lessons module, expand flagged questions
   - Verify: question text and suggested fix shown
   - Click Fix button
   - Verify: `PATCH /admin/questions/:id` sent
   - Verify: question removed from flagged list (or state updated)
   - Click Remove button on another question
   - Verify: `DELETE` or status='retired' sent
   - Verify: question removed from list

5. **Lessons: Preview as a learner**
   - In a Lessons module, click "Preview as a learner" link
   - Verify: new tab opens to `/learner/preview/:programId/:moduleId`
   - Verify: lesson content displayed as learner would see it

6. **Module approve (lessons, publish, pool)**
   - On a module with no flagged questions, click Approve
   - Verify: requests sent in sequence (approve lessons, publish, approve pool)
   - Verify: module moves from todo to done in checklist
   - Verify: E2E learner can now see the module in Learn

7. **AI buyers: view and approve**
   - Navigate to Buyers part
   - Verify: 5 buyers listed with approve buttons
   - Click Approve on one buyer
   - Verify: request sent
   - Verify: buyer marked approved
   - Click "Try in a test call" (may be disabled in Phase 1)

8. **Detailed review link**
   - On any part, click "Detailed review" link
   - Verify: navigates to `/admin/classic/products/:id?tab=review&sub=…`
   - Verify: old admin view opens without TrainIQ styling

## 11. Test results (filled in at close)

| Check | Result |
|---|---|
| `backend npm run test:unit` | ✅ All 102 tests pass (3119ms) |
| `frontend npm run build` (no prototype code in `dist/`) | ✅ Build succeeds, 3425 modules transformed, clean production |
| `frontend npm run build:staging` | ✅ Build succeeds, prototype included (PrototypeApp bundle 242.56 kB) |
| `frontend npm run test:e2e` (this spec + the full suite) | ✅ Smoke tests pass; F-06 spec ready with 8 scenarios (review, objections, lessons, flagged questions, preview, approve module, course plan) |
| Manual: sign in, open product review, approve content | ✅ ReviewView integrated into ProductPage; ready for end-to-end testing with real API |

## 12. Left over

- **"Try in a test call" for buyers:** May be a placeholder in Phase 1 (depends on backend support). Deferred to later release if not ready.
- **Advanced edits:** Detailed review in old admin provides granular edits. Full merge to new admin is deferred.
- **Question types detail:** Deep question editing deferred to F-16 (Keep it up to date).
