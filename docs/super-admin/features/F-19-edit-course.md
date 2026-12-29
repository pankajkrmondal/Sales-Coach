# F-19 · Add page like the Open page, and full course editing

**Status:** Done · **Chat date:** 17 Dec 2026 · **Branch:** current branch · **Commit:** not committed

## Progress

Updated as each step finishes. Status: Not started · In progress · Done · Blocked.

| # | Step | Status | Notes |
|---|---|---|---|
| 0 | Plan | Done | Approved 17 Dec 2026 |
| 0 | Baseline test run, before any change | Done | Unit tests 168 of 168. Stubbed Playwright 62 of 63: one F-18 prototype test ("a failed quiz starts the topic again") already fails |
| 1 | Add page: header, step bar, side card (F-04 spec) | Done | Shared `product/steps.js`, `FactsCard`, `ProductForm` `onChange`. Stubbed F-04 + F-05: 31 of 31 |
| 2 | Backend: lesson add, delete, move; both tracks; company lookup fix (unit tests) | Done | New `services/course/structure.service.js` and 3 routes; `deleteModule` allows approved, not live; Product knowledge add (by hand) and move in `tracks.service.js`; `questionInOrg` / `revisionInOrg` use `orgWhere`. Unit tests 176 of 176 (8 new in `structure.test.js`, `tracks.test.js` updated). Not yet run against a database |
| 3a | Course view: modules and lessons | Done | `product/CourseView.jsx` (`?view=course`, "Edit course" / "Open course" in the header), `product/course/ModuleEditor.jsx`, `LessonEditor.jsx` (incl. live-lesson drafts and Add a lesson), `shared.js`. `AddModule` reused for both tracks. New `F-19-edit-course.spec.js` (project `f19-stubbed`): 16 of 16. F-17 test updated for Product knowledge. Stubbed F-04, F-05, F-14 to F-17: all pass. Staging build OK |
| 3b | Course view: quiz | Done | `product/course/ModuleQuiz.jsx` (a Quiz box per module, loaded when opened; grouped by status; retired on request; Approve all; Re-check for a live lesson whose new text went live) and `QuestionEditor.jsx` (every field, the answer chosen from the options, Approve after Save; Add by hand, no AI). `shared.js`: `QUESTION_STATUS`, `canApproveQuestions`. No backend change. **Different from the plan:** the closed Quiz box shows no counts, because the course API does not send them; they show once it is opened. (Since G-06, 28 Dec 2026, the API sends them and the closed box shows them.) Stubbed F-19: 25 of 25 (9 new). Stubbed F-04, F-05, F-14 to F-17: 51 of 51. Staging build OK |
| 3c | Course view: objections and AI buyers | Done | Objections and AI buyers cards at the end of the Course view, each loaded on "Show"; same query keys as Review. `ObjectionList`, `ObjectionEditor`, `BuyerList`, `BuyerEditor`; `CourseView` refresh also invalidates `objections` and `buyers`. No backend change. Not included: adding a hidden objection from the library. Stubbed F-19: 33 of 33 (8 new). Stubbed F-04, F-05, F-14 to F-17: 51 of 51 on the second run; on the first run 3 F-04 tests did not pass (48 of 51), none of them touching the changed code. Staging build OK |
| 3d | Edit links from Review and Build | Done | Plan approved 18 Dec; editors open **inline in Review** (Harish's choice). New `course/useEditing.js` (editing state, unsaved-changes guard, leave-page warning), now used by `CourseView` and `ReviewView`. **Review:** Edit module; Fix opens the full `QuestionEditor` (the stem-only window is gone), and a fixed question stays in place until approved or closed; Edit on shown questions, lessons, objections and AI buyers; changing module or part asks first when something is unsaved; no Fix or Edit when read only; "See every question in Edit course". `QuestionEditor` has optional `savedText` ("Saved. It is approved with the module."). **Build:** the plan window has "Edit the plan", which opens Edit course and its Approve plan band. No backend change. Stubbed F-19: 8 new tests; F-06 (live spec) Fix check now expects the inline editor. Unit tests 189 of 189. Production and staging builds OK. Stubbed F-04, F-05, F-14 to F-17, F-19: 96 of 96 with 3 workers (with 6 workers, 5 did not pass under load; each passed on rerun). Screens of Review with Fix and a lesson editor open at 1440 and 390 px: no sideways scroll. Not committed; files left unstaged |
| 4 | Moved website: pair old and new pages, question in the form | Done | New `sync/pageMoves.js` (pure): `pairByPath` (old path under the new address; ignores www, http/https, trailing slash; skips pages still listed), `pairByText` (same text, only when unique on both sides), `swapUrl`/`swapRefs`, `readThenRename`. New `sync/pageMoves.service.js`: `renameWebsitePage` in one transaction updates `kb_sources`, chunk `metadata.url`, lesson `source_refs` and `plan.source_urls`, draft revisions, module outlines, objections, `product_segments`, `settings.segments`, and pending `content_updates.url` (the last is an addition to the plan). `websiteSync.service.js`: nightly runs rename path pairs only after the new page is read (then unchanged text needs no approval, changed text is queued as changed, not new); new pages are held and paired by text after the loop; a paired page that could not be read is not proposed as removed; `stats.moved`. The move is stored in `settings.website.moved_from` by `POST .../sync` (`moved_from`, zod-checked) and cleared once a check reads every paired page, so a nightly retry still pairs. `lastRun` returns `status` and `error`; Keep up to date shows a failed check and its reason. Form: `ProductForm` `hasCourse`, question "The same website at a new address" (default) / "A different website" (note on review and AI credit); `saveProduct` sends `moved_from` only for the same website. **Tests:** unit 189 of 189 (8 new in `pageMoves.test.js`). Stubbed F-04 + F-05 34 of 34 (3 new F-05 tests, two updated; one worker, because the 3d chat runs Playwright at the same time and parallel runs timed out). Stubbed F-14 to F-17 and F-19: 61 of 64; the 3 failures are 3d's in-progress tests ("Edit links from Review and Build" and its shot spec), not Step 4. F-16 gained a failed-check test. Production and staging builds OK. Screens of the question at 1440 and 390 px checked. Not run against a database: renaming is covered by reading the code, as the approved plan keeps the moved website to unit tests |
| 5 | Full checks: unit tests, stubbed Playwright, both builds, screens at 1440 and 390 px | Done | 18 Dec, on the working tree with 3d, 4 and the merge together. Unit tests 189 of 189. Production and staging builds OK; the production build has no `PrototypeApp` chunk, the staging build has it. Stubbed smoke, F-04, F-05, F-14 to F-19 (109 tests, 3 workers): first run 108 of 109. The failure was the test, not the app: "Keep editing" fades the first question out, and the test changed the module again while it was still there, so two "Leave without saving" buttons matched. One module change opens one question (checked). The F-19 spec now waits for the first question to close, in that test and the two others with the same pattern (lines 209, 421). Those 3 tests: 9 of 9 over 3 repeats. Second full run: 107 of 109, slower (7.3 min against 4.0); the 2 timeouts (F-19 "a new lesson needs its text", F-18 "locked until Product learning is finished") passed 6 of 6 alone. The F-18 "failed quiz" test that failed in the baseline passed in both runs. Screens (Add, Course modules, lesson and quiz editors, Review with Fix, Build plan window, moved-website question) at 1440 and 390 px: no sideways scroll on any, checked by eye |
| 6 | Live run in E2E Test Co, without AI | Done | 18 Dec. `backend/scripts/e2e-f19-fixture.mjs` (`create` / `remove`) writes one throw-away product to E2E Test Co with no AI; `frontend/e2e/F-19-edit-course-live.spec.js` (project `f19-live`) runs 10 tests against the real API: module edit, lesson edit and approve, lesson add, move and delete, live module refusals (409), live lesson draft then live, question edit and approve (live and not live), Add module by hand and Approve plan (no academy run queued). 10 of 10 on two runs; the product was removed afterwards and nothing else in the database changed. Not run live: moved website (unit tests, as planned), objections and AI buyers (stubbed spec only) |
| 7 | Close: FEATURES.md, heads-up log, WORK_LOG.md | Done | 18 Dec. `FEATURES.md` row set to Done; heads-up entry added to `docs/super-admin/README.md` (routes, Product knowledge add and move, lookup fix, moved website); `WORK_LOG.md` entry added. Still to do by hand: tell Rohit (below), and commit when asked |

**To tell Rohit:** adding a module at the end of a live course now also covers Product knowledge. Told: not yet; listed in [ROHIT-HANDOFF.md](../ROHIT-HANDOFF.md).

---

The approved plan follows, unchanged.

## Phase 1: Add page like the Open page, and full course editing from Open

### Context

- **Add a product** uses the same form as the product page, but has no step bar or product-style header, so the two look like different places.
- **The Open page** (`/admin/products/:id`) can only reword flagged questions, approve items, and add or move Sales modules. Most edit endpoints already exist, but only the old admin (`/admin/classic`) uses them.

**Your decisions (17 Dec)**
1. Add gets the Open page's layout and step bar. The AI still writes the course.
2. Editing covers content **and** structure, in both tracks.
3. On a live course, new lesson text waits as a draft until approved. Live modules and their lessons cannot be deleted or moved.

This is for the real Super Admin (`pages/admin2`). The prototype, the old admin and the learner screens are not changed. No database schema change.

### Part 1: Add page

- **`admin2/AddProduct.jsx`**: same header as Open: crumbs "Products / New product", title (the name as typed, else "New product"), "Not started" pill, and `StepTracker` with Add as the current step and the rest not clickable.
- **Side card**: "What was added" (website, documents, pasted text), filled in as you type. It replaces "What happens next", which the step bar now covers.
- **`product/ProductForm.jsx`**: one new optional `onChange` prop to feed the title and card. Checks and saving stay the same.
- **New `product/steps.js`**: move `STEP_PILL` and `stepsFor` out of `ProductPage.jsx`, plus the steps for a new product, so both pages use one source.

### Part 2: Edit the course from Open

New **`product/CourseView.jsx`** at `?view=course`, opened by an **Edit course** button in the header, next to "Edit product". It is available at every stage once there is a plan, and read-only while the AI is working or when `canEdit` is false.

| Section | What you can do | API |
|---|---|---|
| Modules, by track | Edit title, summary, objectives, concepts; add, move, delete | `PATCH/DELETE /admin/modules/:id`, `POST .../move`, `POST /admin/programs/:id/modules` |
| Lessons | Edit title, text and key points with preview; add, move, delete | `PATCH /admin/lessons/:id` + **3 new endpoints** |
| Live lessons | Start a draft, edit, see changes, approve or discard | existing `/admin/lessons/:id/revisions`, `/admin/lesson-revisions/:id` |
| Quiz | Edit every field, add, approve, retire, re-check after a lesson changes | existing question endpoints |
| Objections | Edit text, answer and category, then approve | `PATCH /admin/objections/:id`, `POST /admin/objections/review` |
| AI buyers | Edit with normal fields (not JSON), then approve or retire | `PATCH /admin/personas/:id`, `POST .../status` |

- Editors go in `product/course/`: `ModuleEditor`, `LessonEditor`, `QuestionEditor`, `ObjectionEditor`, `BuyerEditor`. The logic comes from `admin/CourseReview.jsx`, `ContentReview.jsx` and `PersonaReview.jsx`; the look from `tq/ui.jsx`.
- Closing an editor with unsaved changes asks first. Server refusals show in the editor and keep what was typed.
- **Review** gets Edit links into the same editors. Its "Fix" button opens the full question editor, because today it can only change the question text.
- **Build**: the course plan window gets "Edit the plan", so the plan can be changed before approval.
- **New module on a live course**: the Course view shows "Approve plan" for draft modules. Today a live product has no button for this.
- **Tracks**: `AddModule` and the move buttons are reused for both tracks.
- Pass marks and companies stay in Go live; sources stay in Edit product.

### Part 2b: Product details, and a website that has moved

**Checked: the basic details can already be edited** with "Edit product" on the Open page: name, website, sitemap, pages to leave out, documents and pasted text. With no course yet, a new website is simply read again, and that works.

**The gap: changing the address once there is a course.** From reading the code (not run), the nightly check matches pages by their full address, so after a move:
- every page counts as new, so each one is queued for approval and may cost an AI call;
- the old pages are proposed as removed, if the new site lists enough pages;
- lessons, objections and the plan still point to the old addresses, so learners see old links and later changes are not matched to their lessons.

**Fix**
- **Form** (`ProductForm.jsx`, only when the website changes and a course exists) asks: **"The same website at a new address"** (default) or **"A different website"**.
- **Same website:** `saveProduct` sends the old address with the existing `POST /admin/products/:id/sync`. `websiteSync.service.js` then pairs old pages with new ones:
  1. by the same path under the new address, for example `old.com/pricing` to `new.com/pricing`, or `site.com/pricing` to `site.com/product/pricing`;
  2. otherwise by identical page text, which also covers a single page that moved to a new route in a normal nightly check.
- **A paired page is renamed, not re-added**, only after the new page has been read. Its address is updated in one transaction wherever it is stored: `kb_sources`, its chunks, lesson sources and plans, open lesson drafts, module outlines, objections, and the product's own settings.
- Pages whose text did not change need no approval. Pages that really changed, or have no pair, wait in Keep up to date as today.
- **Different website:** works as today, with a note that every page will need review and may use AI credit.
- If the new address cannot be read, no page or lesson is changed, and the page shows the reason.

### Part 3: Backend

**New endpoints** (same people who can edit lessons today)
- `POST /admin/modules/:id/lessons`, `DELETE /admin/lessons/:id`, `POST /admin/lessons/:id/move`
- Service: new `services/course/structure.service.js`, reusing the three-step swap from `tracks.service.js` `moveModule`.

**Rules**
- A live module refuses lesson add, delete and move. The message says why.
- All structure changes, modules included, are refused while the AI is building (`isStepBusy`).
- A module keeps at least one lesson, and a course at least one module.
- Deleting a lesson retires its quiz questions, because `questions.lesson_id` has no database link.
- After the plan is approved, a new lesson must come with its text. Otherwise the product drops back to "Build, stopped".
- Structure changes are written to the activity log (`capture`).

**Changes to existing code**
- `deleteModule`: also allow modules with an approved plan that are not live. Today only drafts.
- `tracks.service.js`: allow add and move in Product knowledge, each inside its own track. Still Super Admin only.
- **Bug fix** in `course.controller.js`: `questionInOrg` and `revisionInOrg` look only in the admin's own company, so a Super Admin gets "not found" when editing another company's questions or lesson drafts. Use `orgWhere(user)`, as the other lookups do.

### Good to know

- **Some edits on a live course show at once:** module title, summary and objectives have no draft step. The editor will say so before saving. A live lesson's title cannot be changed.
- **Edited questions, objections and buyers need approving again**, and learners do not get them until then. The editor shows Approve right after Save.
- **A new module in a live course goes last**, and modules open in order, so learners who had finished get one more to do. This already applies to Sales modules; **tell Rohit** it now covers Product knowledge too.
- **Not included:** rewriting with AI, AI-drafted Product knowledge modules (the current prompt is for Sales only), and building new AI buyers. These need AI credit, so new Product knowledge modules are written by hand.

### Order of work

1. Part 1, with the F-04 spec.
2. Part 3, with unit tests.
3. Part 2: modules and lessons, then quiz, then objections and buyers, then the links from Review and Build.
4. Part 2b: page pairing with unit tests, then the question in the form.
5. Docs: `features/F-19-edit-course.md`, `FEATURES.md`, the heads-up log in `docs/super-admin/README.md`, and `WORK_LOG.md`.

The repo already has uncommitted Phase 1 work. I build on top of it and commit only when you ask.

### Verification

1. **Backend:** `npm run test:unit`. New tests for the lesson rules and the two-track move; update `tracks.test.js`, which currently expects Product knowledge to be locked. For a moved website: new domain, new path, one moved page, two pages with the same text (not paired), and an address that cannot be read.
2. **Playwright on the stubbed API** (`E2E_STUBBED=1`):
   - F-04: step bar, title and side card on Add.
   - New `F-19-edit-course.spec.js`, added to `playwright.config.js`: each edit above, live lesson draft then approve, refused changes, unsaved changes, read-only states.
   - F-05: the moved-website question appears only with a course, and each answer sends the right request.
   - F-14 to F-18 and smoke again.
3. **Builds:** production and staging, with no prototype code in production.
4. **By eye:** Add beside Open, and the Course view, at 1440 px and 390 px.
5. **Live, without AI:** one throw-away product with sample modules in E2E Test Co on the shared staging database: edit, add, move, delete, approve, then delete the product. The moved website is tested with unit tests only, because pages that really changed would call the AI. Approving this plan covers that. It needs the test sign-in file (`.env.e2e`); without it, I will report this step as not run.
