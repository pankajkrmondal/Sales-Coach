# Super Admin: rebuild to the TrainIQ design

The Super Admin part of the app (and the Company Admin screens that share it) is rebuilt to the approved **AAPNA AI TrainIQ** design v2 and the Phase 1 admin plan. The work is done **one feature at a time, one chat per feature**: pick it, design it, build it, test it with Playwright, close it.

| File | What it is |
|---|---|
| [FEATURES.md](./FEATURES.md) | The backlog: every feature, its status, what it depends on and what "done" means |
| [PLAN-prototype-screens-and-core.md](./PLAN-prototype-screens-and-core.md) | The plan to bring the prototype's screens into the real Super Admin, in five phases |
| [features/](./features/) | One design-and-results doc per feature, made from [TEMPLATE.md](./features/TEMPLATE.md) |
| [../WORK_LOG.md](../WORK_LOG.md) | One entry per closed feature, newest first |
| [../Sales-Coach-Design-Summary.md](../Sales-Coach-Design-Summary.md) | What was agreed on the design canvas, and the 15 Dec scrum |

**Sources of truth for the design**

- The design canvas "Sales Coach design: existing vs proposed" (claude.ai artifact). It has the Phase 1 plan boards PlanAdmin and PlanTech, and the screens V2AdminHome and V2Rules, and AdminAdd/Build/Review/GoLive/Update.
- The clickable prototype at `/prototype` (development and staging builds only), code in `frontend/src/prototype/`. Its `store.jsx` lists every action, and `selectors.js` holds the rules behind each screen.

---

## How to run one feature (one chat)

1. **Start.**
   - Open a new chat and say "next super admin feature".
   - Read [FEATURES.md](./FEATURES.md) and pick the first feature that is **Open** and whose dependencies are **Done**.
   - Set it to **In progress**.
2. **Design.**
   - Copy [features/TEMPLATE.md](./features/TEMPLATE.md) to `features/F-xx-<short-name>.md`.
   - Fill it in: goal, prototype files, screens and states, APIs (existing and new), data changes, decisions, items to agree with Rohit, **shared UI changes / heads-up**, acceptance criteria, Playwright scenarios.
   - Get it approved before writing code.
3. **Build.**
   - Suggested branch: `feature/F-xx-<short-name>`.
   - Commit only when asked.
4. **Test.** All must pass:
   ```powershell
   cd backend;  npm run test:unit
   cd frontend; npm run build          # production: must contain no prototype code
   cd frontend; npm run build:staging
   cd frontend; npm run test:e2e       # the feature's spec + the whole suite
   ```
5. **Close.**
   - Put the test results in the feature doc.
   - Set the feature to **Done** in FEATURES.md.
   - Add any shared UI change to the Heads-up log below.
   - Add an entry to [WORK_LOG.md](../WORK_LOG.md) (what, why, tests, commit).

**Safety rules**
- **Shared database.** Development and staging share the `salescoach_staging` database. Playwright specs that write data stay inside the E2E test company (F-01). Never touch MeraWork's data or real users from a test.
- **Schema changes.** Additive only. Run `db:push`, never `--accept-data-loss`. Take a database backup before any schema change.
- **Learner screens are Rohit's** (`frontend/src/pages/learner/*` and the learner services). Any change that learners can see is agreed with him first, and noted in the feature doc and in the Heads-up log.

---

## Where we are (15 Dec 2026)

V2 still has the old Ant Design admin:
- a sidebar with 7 items;
- a product page with 3 tabs and 6 review sub-tabs;
- a dashboard with 4 count tiles.

The approved design exists only as the prototype and on the canvas.

| Target screen | V2 today | Gap |
|---|---|---|
| TrainIQ shell: Overview / Manage / System menu groups, user card | `layouts/SidebarShell.jsx` and `pages/admin/adminNav.jsx`; "Sales Coach" name; Skyline theme | New shell and menu |
| **Home**: needs your action, AI cost, learners by stage, who may need help, products, company filter | `AdminDashboard.jsx`: 4 tiles and link cards | Dashboard service and page |
| **Products** list: Step, Waiting for, Companies, Last change | `ProductList.jsx`: Published/Draft and course state | Product step |
| **Add a product**: one form, then "Build the training" | 7-field drawer, then a separate "Create learning module" | Chain the existing calls |
| **Product page**: tracker Add → Build → Review → Go live → Keep up to date | 3 tabs plus 6 review sub-tabs | New page |
| **Build**: one pause for the plan, emails | `AcademyCard.jsx` never renders; the build stops 3 times | Continue after plan approval; quiz before live; emails |
| **Review**: checklist; approve a module in one click | Approvals in 8 places; lessons approved one by one | `approveModule` transaction |
| **Go live**: rules by stage, who learns, invitations | "Published" only lists the product on the sign-up page; pass mark fixed at 80 (`quiz.service.js` `QUIZ_PASS_MARK`) | Settings endpoint, go-live, invitations |
| **Keep it up to date**: one updates list, AI presets | `WebsiteUpdates.jsx`, plus revisions inside `CourseReview.jsx` | Merged list; document-change path |
| **Tracks**: add and move Sales modules | Modules grouped by `kind` only | Add and move endpoints |
| **People** with a Teams tab, Invite, Stage | `UsersPanel` and `TeamsPanel`; one-time password only | Invite email; stage |
| **Companies**, plus Give a course | `CompaniesPanel` | Use the existing, unused `PUT /admin/products/:id/companies` |
| **Settings** | None | New page |
| **Activity log** | None (AI cost page only) | New table and endpoints |
| Super Admin works across all companies | Product, content, sign-up and certificate routes are own-company only | Access-policy fix |

## Approach

- **Design system.**
  - `frontend/src/tq/` becomes the production copy of the prototype's `tq.css`, `theme.js`, `icons.jsx` and `ui.jsx`, plus:
    - `brand.js`: the single "AAPNA AI TrainIQ" constant, because the trademark check is pending;
    - `fonts.js`;
    - `TqScope.jsx`.
  - Native controls, with Ant Design only for pop-ups.
  - `TqScope` adds the `tq` class to `<body>` only while the new admin is mounted, because `tq.css` restyles `.tq .ant-btn` and `.tq .ant-modal`.
  - The prototype stays a frozen, separate copy.
- **Routing.**
  - The new shell is at `/admin/*` for super_admin and company_admin.
  - The old screens move to `/admin/classic/*`. They are the "Detailed review" and the Product Manager's screens (Beta).
  - `VITE_ADMIN_UI=classic` switches back to the old admin if needed.
- **Logic.** Product step, review parts, action items, learner stage and "who may need help" move to tested backend services. Display-only helpers stay in the frontend.
- **Backend rules stay.**
  - Every AI call goes through `ai/gateway.js`.
  - Every table carries `organization_id`.
  - Nothing AI-written reaches learners without approval.

**Decisions (15 Dec, Harish)**
1. Port the prototype's design rather than restyle the old Ant Design screens.
2. Full scope: frontend and backend.
3. The Super Admin sees and edits every company's products.
4. The prototype is copied into V2.
5. One feature per chat, recorded here.

---

## Heads-up log

Changes that other developers see: menu names, labels, routes, brand, shared files. Newest first.

Learner-side changes still to tell Rohit are collected in [ROHIT-HANDOFF.md](ROHIT-HANDOFF.md) and sent in one go.

### 28 Dec 2026 · Closing plan, step 1: courses taken away, AI errors, quiz after a lesson change (G-06, tell Rohit)

- **Learner API, additive:** each module in `GET /learn/programs/:id`, and `module` in `GET /learn/lessons/:id`, has `quizReady`. `hasQuiz` without `quizReady` means that the quiz is being updated: a lesson changed and fewer than 5 questions are approved. The module is not complete until its quiz is passed. The quiz page gets the reason in `blockedReason`.
- **Learner pages:** `courseNav.js` has `quizUpdating(module)`, used by Home, the course page, the course tree and the lesson page. Reading the last lesson before the others no longer says that the quiz is open.
- **Admin API, additive:** `GET /admin/products/:id/course` has `question_counts` per module. `PATCH /admin/lessons/:id`, `POST /admin/lesson-revisions/:id/approve` and `POST /admin/content-updates/:id/approve` answer with `recheck: { checked, flagged, waiting, failed }`. The last one no longer has `rechecked`.
- **AI errors answer 503** with one text for people. Never show `err.message` of a provider: it is in `err.detail`, for the log. A provider's 401 no longer signs people out.
- **Courses:** a learner stays enrolled when their company loses a course. Before opening a course for someone else, ask `programOpenTo` or `openEnrollment` (`users/policy.js`).
- **Tests:** Playwright project `g06-stubbed`. Helpers for unit tests without a database or an AI: `backend/src/tests/helpers/`.
- No schema change.
- Told: *(fill in)*.

### 21 Dec 2026 · Super Admin check: fixes handed over (G-06, planned, no code yet)

- A check of every Super Admin screen found 15 bugs and 9 gaps (Companies, People, Teams, Settings, Go live, Activity log). The fixes are planned task by task in [features/G-06-super-admin-check.md](features/G-06-super-admin-check.md) and handed to another developer. The P0 tasks are due for the 23 Dec deploy.
- **Decision (Harish): no self sign-up.** Public sign-up is to be switched off (env and database switch; the code stays). People join only when an admin invites them. ROHIT-HANDOFF item 8.
- The specs F-06 to F-11 are in no Playwright project and never ran. G-06 replaces them with a stubbed project, `g06-stubbed`.
- When G-06 is built, this entry gets the shared changes: `GET /admin/products/:productId`, the `signed_in` people filter, new activity types and `REJECT`, Settings reading `/admin/settings/overview`, and `inviteSent` on `POST /admin/companies`.

### 19 Dec 2026 · Add a buyer out of Beta, with a mood and a short prompt (G-04, tell Rohit)

- **API, additive:** `POST /admin/products/:id/personas` takes `mood` (`easy`, `realistic` or `tough`; ignored for certification) and `prompt` (up to 500 characters; refused with 400 when it names a discount amount). `note` is still accepted (`/admin/classic`).
- **Buyer card:** `personas.card` gains the optional `mood` and `prompt`, written by the Super Admin, never by the AI. `storedCardSchema` accepts them (`PATCH /admin/personas/:id`); the AI's output schema `personaCardSchema` is unchanged. An empty prompt is dropped on save.
- **Calls (learner-side backend, Rohit):** `startSession` uses the buyer's mood in practice whatever the learner picked (`sessionDifficulty()` in `roleplay.service.js`); no mood keeps the pick; certification stays Realistic. `buyerSystemPrompt` appends the short prompt (`adminPromptNote()` in `buyer.js`) in every call; `roleplay_buyer` v4 is unchanged. `publicPersona` gains `mood`. ROHIT-HANDOFF item 7 and ask D.
- **Build:** `specText` (now exported) tells the AI the mood and the short prompt, so the card fits them.
- **`replacedBuyers`** (`presets.js`): a draft replaces an approved buyer only when the mood and the prompt are the same too.
- **New admin:** Add a buyer has no Beta tag, a Mood select and "Short prompt" (was "Note to the AI"); Edit buyer has "How the buyer plays"; buyer rows show "Tough mood" and the like; Build a fresh version sends the mood and the prompt. Shared texts in `course/shared.js` (`BUYER_MOODS`, `moodText`).
- **Tests:** Playwright project `g04-stubbed`. F-21's step 3 spec now expects no Beta, "Short prompt", and `mood` in the body.
- No schema change.

### 19 Dec 2026 · Default Sales training for every product (G-02, tell Rohit)

- **Every product has Sales training (stage 2 of 4):** its own file by slug, else the default with its name (`prisma/data/sales-training/default.js`, new). `salesContentFor(product)` no longer returns `null` for a product; a bare slug still gives only its own file. MeraWork keeps its file.
- **So for every product:** the learner course view (`GET /learn/programs/:id`) has `sales` and leaves out the Sales track modules (`kind: skills`); Practise, Certification and the learner's stage on the admin Home wait for Sales training.
- **API, additive:** `GET /learn/programs/:id/sales` gains `origin` (`file` or `default`).
- **Admin:** the Sales track card "What learners see in Sales training" shows a pill, Default or Own content, with its note.
- **Learner pages (Rohit):** `SalesHome.jsx` and `SalesMore.jsx` name the product's sales team (`salesTeam()` in `useSales.js`), not MeraWork's. ROHIT-HANDOFF item 6.
- **Tests:** Playwright project `g02-stubbed`. A stub without `origin` is read as `file`.
- No schema change, no AI call.

### 19 Dec 2026 · Default customers, objection groups and AI buyers for every product (G-03)

- **Defaults for every product:** `services/products/productDefaults.js` (new). `loadProductData` and `effectiveSettings` fall back to them for `segments`, `objection-groups` and `personas`: saved, else the data file, else the default. `origin` can now be `default`. MeraWork keeps its files. Scripts that pass a slug get the file only.
- **API, relaxed:** `PUT /admin/products/:id/settings`: a segment's `url` may be empty or `null`, an objection group may have no pages, and `objection_groups.competitor_groups` (`{ focus, target, max }`) adds one group per top competitor.
- **API, additive:** `GET /admin/products/:id/personas` gains `presets` (each with `state`: `built`, `waiting` with `reason`, or `todo`), `readiness`, `build` (the last personas run, `busy` while it runs) and, per buyer, `newObjections` and `replaces`. `POST .../onboarding/personas` answers 409 with the reason when nothing can be built.
- **Build:** a new product's build now also writes the five role profiles and the default objection groups from its own material, about $2 of AI credit more. New prompt `segment_profile_material` v1. A segment objection group is made only for dimensions that have pages.
- **New admin pieces:** "What the AI builds buyers from" on the AI buyers tab (`product/buyers/BuyerSetup.jsx`), Build the AI buyers in Review part 4 (`buyers/BuildBuyers.jsx`), and "n new objections" with Build a fresh version on each buyer (`buyers/FreshVersion.jsx`). `course/queries.js` gains `buyersPoll`. `BuyersView` takes `setup`.
- **Tests:** Playwright project `g03-stubbed`. A Review spec with its own stub must answer `GET /admin/modules/:id/questions`.
- No schema change. No learner code change: learners of a new product see the roles once its buyers are approved (ROHIT-HANDOFF item 5).

### 19 Dec 2026 · AI buyers tab on the product page (F-25)

- **New view** `?view=buyers` (`product/BuyersView.jsx`) and a third tab, "AI buyers", in the track strip (`TrackStrip` takes `productId`). Crumb "AI buyers".
- **Shared lists:** `course/BuyerList.jsx` and `course/ObjectionList.jsx` gain `defaultShown` (Edit course keeps them folded); `course/AddBuyer.jsx` gains `initialRole`. The objection list gains a search box and a category filter, in Edit course too.
- **New helper** `course/queries.js` (`buyersQuery`, `objectionsQuery`, `roleCoverage`): same query keys as the lists.
- **Tests:** `adminStub.js` answers `GET .../personas` and `.../objections` (empty) by default; specs with their own stub must answer them too (F-16 and F-17 do).
- No backend, schema or learner change.

### 19 Dec 2026 · Learner coverage from the product page (F-21)

- **Label:** the admin's sales material screen (`?view=inputs`) is now "Sales calls" (was "Sales training"): crumb, Sales track button, Keep up to date card. "Sales training" now means only the learners' stage 2.
- **Learner side (Rohit):** Sales training content is found by product **slug** (`salesContent.js` `salesContentFor(product)`, `SLUG` in `prisma/data/sales-training/merawork.js`). Learners only practise with **buyers the admin approved**: `POST /learn/programs/:id/roleplay/personas` answers 403 "Buyers are set up by your admin." to learners; practice calls need an `approved` buyer; the roleplay hub's `roles` lists only roles with a practice buyer and `myPracticePersonas` is empty for learners. MeraWork's CEO card leaves Practise by role until a CEO practice buyer is approved.
- **Certification rules:** `practice_requires_course` and `scoring_confirmed` are part of the Go live rules (saved with Save rules or Go live, Super Admin only).
- **API, additive:** `GET /admin/products/:id/certificates` users gain `organization.name`. `PUT /admin/products/:id/settings` is sent `{ facts }` alone from Add and Edit product.
- **New admin pieces:** "What the AI knows" in the product form, customers in Review part 2, Add a buyer (Beta) in Edit course, Certificates card in Keep up to date, "What learners see in Sales training" on the Sales track.
- **Tests:** `e2e/adminStub.js` answers `GET .../segments`, `.../certificates` and `GET /learn/programs/:id/sales` by default.

### 19 Dec 2026 · Delete a draft product (F-24)

- **New route:** `DELETE /admin/products/:productId`, Super Admin only, body `{ name }` (the product's name, typed). 409 when live, once learners used it, or while the AI or the website check works on it. Removes the product and everything only it owns; keeps the AI cost log and the activity log ("Removed product" entry); teams lose their link to it.
- **`GET /admin/products`** items gain `canDelete` and `deleteNote` (additive).
- **Shared UI:** `pages/admin2/DeleteProductDialog.jsx` (new); button kinds `danger` and `danger-outline` in `tq/tq.css`. "Delete" beside "Open" on the Products list; a "Delete this product" card on Edit product.
- **Tests:** Playwright projects `f24-stubbed` and `f24-live`. `f24-live` deletes the F-19 throw-away product, so do not run it together with `f19-live`.
- No learner-visible change, no schema change.

### 19 Dec 2026 · Admin Home on `/admin/overview`; `/admin/dashboard` retired (F-23)

- **Retired, code kept:** `GET /admin/dashboard` (F-12). The route in `routes/index.js` and `getDashboard` in `admin.controller.js` are commented out with notes; `services/admin/dashboard.service.js` is in `archive/` since 29 Dec 2026. The route now answers 404.
- **`GET /admin/overview`** (`scoring/overview.service.js`) gains additive fields:
  - `go_live` action items;
  - `learnersByProduct`;
  - `ai: { monthUsd, perActiveLearnerUsd }`, Super Admin only.

  It also changes in three ways:
  - a chosen company now also covers the products it **owns**;
  - `week.activeMonth` uses the IST month;
  - responses are cached for 60 s per user and company.

  The classic dashboard and the classic People list use this endpoint; both checked on staging, 19 Dec.
- `frontend/src/tq/data.js` `STAGE_LABEL` gains `sales`, `practise`, `cert`.
- New Playwright project `f23-stubbed`. `e2e/F-12-dashboard.spec.js` is kept with a retired note (it was in no project).
- Learners (Rohit): no change; the Home only reads progress.
- Told: *(fill in: who and when)*.

### 19 Dec 2026 · Routing: sign-in keeps the page, admin user menu, old URL redirects (F-22, tell Rohit)

- **Sign-in returns to the page asked for.** `RequireAuth` (`App.jsx`) passes `state.from` to `/login` and `/change-password`. An expired session (`api.js`, 401) goes to `/login?next=<page>`. `LoginPage` and `ChangePasswordPage` go there after sign-in. Only paths inside the app are accepted: `safeNext()` in `constants/roles.js`. Learner pages are unchanged.
- **Admin shell** (`pages/admin2/AdminShell.jsx`): the user card opens a menu with Learner view (Super Admin), Change password and Log out. On screens wider than 800 px the side menu stays in place while the page scrolls. No theme picker in the admin: `tq.css` does not follow the theme yet.
- **Admin routes** (`pages/admin2/AdminRoutes.jsx`):
  - old addresses redirect: `users` → `people`, `teams` → `people?tab=teams`, `activity` → `activity-log`, `signups` and `ai-cost` → the classic screens, `home` → `/admin`;
  - an unknown address shows "This page is not here" (`NotHere.jsx`);
  - Companies is Super Admin only (`Refused.jsx` names the role).
- **Classic admin** keeps its base: links in `pages/admin/*` go through `useAdminPath()` (`pages/admin/base.js`), so `/admin/classic` stays `/admin/classic`.
- **Go live → "Preview as a learner"** opens `/learn/programs/<program id>`.
- Told: *(fill in)*.

### 18 Dec 2026 · Course editing: new lesson routes, Product knowledge add and move, and a lookup fix (F-19, tell Rohit)

- **New routes** (`routes/index.js`, `services/course/structure.service.js`): `POST /admin/modules/:id/lessons`, `DELETE /admin/lessons/:id`, `POST /admin/lessons/:id/move`. A live module refuses all three (409), and every structure change is refused while the AI is building.
- **Learners (Rohit):** a module added at the end of a live course now also works for **Product knowledge** (before, only Sales). Learners who had finished get one more module to do. `tracks.service.js` now allows add and move inside each track; Super Admin only. New Product knowledge modules are written by hand.
- `deleteModule` also allows a module with an approved plan that is not live (before: drafts only).
- **Bug fix** in `course.controller.js`: `questionInOrg` and `revisionInOrg` now use `orgWhere(user)`, so a Super Admin can edit another company's questions and lesson drafts.
- `websiteSync.service.js` and new `sync/pageMoves*.js`: a website that moved is paired page by page and renamed, not re-added (`settings.website.moved_from`; pending `content_updates.url` is renamed too).
- Admin only: Add page has the Open page's header and step bar; new Edit course view (`?view=course`). The prototype, the old admin and learner screens are unchanged. No schema change.
- Test helpers: `backend/scripts/e2e-f19-fixture.mjs`, `e2e-seed.mjs reset-passwords`.
- Told: *(fill in: who and when)*.

### 16 Dec 2026 · Replaced documents keep their reference; questions go unverified after an update (F-16, tell Rohit)

`documents.service.js` `saveDocument` no longer changes a document's `doc://` url when it is replaced, so lessons built from it stay linked. The change is proposed for review instead of indexed. After an approved update, the revised lessons' questions leave the quiz pool until rechecked (existing `approveRevision` behaviour, now reached from the product page).
- Told: *(fill in)*.

### 16 Dec 2026 · Quiz pass mark now read from the program (F-15, tell Rohit)

`services/quiz/quiz.service.js` has a new `programPassMark(settings)`; `quizOverview` and `submitAttempt` use it instead of the fixed `QUIZ_PASS_MARK`. Programs with no `pass_mark` stay at 80, and the Super Admin form keeps the pass mark locked, so nothing changes for learners yet. The fixed 80 in `LearnerDashboard.jsx:16` and `RoleplayHub.jsx:190, :229` should read `passMark` from the API before the lock is lifted.
- Told: *(fill in)*.

### 15 Dec 2026 · Side menu names change in both portals (tell Rohit)

The new design renames the side menus of the admin and the learner portal.
- `layouts/SidebarShell.jsx` is shared by `AdminLayout.jsx` and `AppLayout.jsx`.
- The brand comes from `components/ui.jsx` `Brand`.

| Portal | Today (V2 code) | New (design v2 / prototype) | Owner |
|---|---|---|---|
| Admin, Super Admin | **Overview:** Dashboard · **Products:** Products · **People:** Users, Teams, Sign-up approvals, Companies · **Platform:** AI cost | **Overview:** Home · **Manage:** Products, People (Users and Teams as tabs), Companies · **System:** Settings (holds the sign-up switch, marked Beta), Activity log (AI cost becomes its "AI calls" tab) | Harish (F-02, F-09, F-10) |
| Admin, Company Admin | Dashboard, Products, Users, Teams, Sign-up approvals | Home, People, Course preview, Settings (read-only rules) | Harish (F-02) |
| Admin, Product Manager (Beta) | Dashboard, Products | Unchanged: stays on the old screens at `/admin/classic` | – |
| Learner portal | Dashboard; My course, Roleplay, Certificate; Team (managers) | Home, Learn, Practise, Certification ("My progress" removed); Team stays for managers, as Beta | **Rohit**, agreed before any change |
| Brand (both portals) | "Sales Coach" and the Aapna logo | "AAPNA AI TrainIQ" lockup with the IQ mark (trademark check pending) | Shared |

**Rules**
- The new admin gets its own shell (`pages/admin2/AdminShell.jsx`). Admin features do not change `SidebarShell.jsx`, `AppLayout.jsx` or the learner menu.
- Told: *(fill in: who and when)*.

### 15 Dec 2026 · `/prototype` route added to the real app (F-00)

- `frontend/src/App.jsx` gets one lazy route, `/prototype/*`. It exists only in development and staging builds; the production bundle contains none of it (checked).
- `frontend/src/services/api.js`: on `/prototype`, a rejected old token is cleared but the page no longer redirects to `/login`.
- `frontend/package.json` adds `@fontsource/inter` and `@fontsource/poppins`, and `@playwright/test` as a dev dependency.
- Told: *(fill in)*.
