# Super Admin feature backlog

One feature per chat, in this order. Pick the first **Open** feature whose dependencies are **Done**. See [README.md](./README.md) for the workflow.

**Status values:** Open · In progress · Done · Parked (with the reason)

**Timeline:**
- Build until 17 Dec, demo 18–21 Dec, production 23 Dec, live 31 Dec.
- The target for the 17 Dec demo is F-01 to F-06. Otherwise demo with `/prototype`.
- The tracks pilot (F-17) is due 31 Dec. Anything not done by then moves to January.

| ID | Feature | Depends on | Status | Doc |
|---|---|---|---|---|
| F-00 | Setup: backlog, prototype in V2, Playwright | – | **Done** (15 Dec) | [WORK_LOG](../WORK_LOG.md) |
| F-01 | E2E test company and Playwright sign-in | F-00 | **Done** (15 Dec) | [features/F-01-auth.md](features/F-01-auth.md) |
| F-02 | Admin shell and design system | F-01 | **Done** (15 Dec) | [features/F-02-admin-shell.md](features/F-02-admin-shell.md) |
| F-03 | Super Admin across companies (backend) | F-01 | **Done** (15 Dec) | |
| F-04 | Products list and Add a product | F-02, F-03 | **Done** (reopened and fixed, 17 Dec) | [features/F-04-products-list.md](features/F-04-products-list.md) |
| F-05 | Product page: step tracker and Build | F-04 | **Done** (reopened and fixed, 17 Dec; Edit product added); AI writing parked | [features/F-05-product-page.md](features/F-05-product-page.md) |
| F-06 | Review on existing APIs | F-05 | Done (15 Dec) | [features/F-06-review.md](features/F-06-review.md) |
| F-07 | People and Teams | F-02 | Done (16 Dec) | [features/F-07-people-and-teams.md](features/F-07-people-and-teams.md) |
| F-08 | Companies and Give a course | F-03 | Done (16 Dec) | [features/F-08-companies-give-course.md](features/F-08-companies-give-course.md) |
| F-09 | Settings and Home v1 | F-02 | Done (16 Dec) | [WORK_LOG](../WORK_LOG.md) |
| F-10 | Activity log | F-02 | **Done** (16 Dec) | [features/F-10-activity-log.md](features/F-10-activity-log.md) |
| F-11 | Invitations by email | F-07 | Parked: testing pending | [features/F-11-invitations-email.md](features/F-11-invitations-email.md) |
| F-12 | Dashboard service and Home v2 | F-09, F-10 | Replaced by F-23 (19 Dec); service archived 29 Dec | [features/F-12-dashboard-service-and-home-v2.md](features/F-12-dashboard-service-and-home-v2.md) |
| F-13 | Build flow: one pause, emails, quiz before live | F-05 | Parked: testing pending (AI question build and email delivery) | [features/F-13-build-flow.md](features/F-13-build-flow.md) |
| F-14 | Approve a module in one click | F-06, F-13 | **Done** (16 Dec; live API run pending) | [features/F-14-approve-module.md](features/F-14-approve-module.md) |
| F-15 | Go live and certification rules | F-12, F-11 | Parked: built and unit-tested (16 Dec); real-API run, full Playwright suite and email check pending | [features/F-15-go-live-and-certification-rules.md](features/F-15-go-live-and-certification-rules.md) |
| F-16 | Keep it up to date | F-06 | Built and tested with the API stubbed (16 Dec); live run pending | [features/F-16-keep-it-up-to-date.md](features/F-16-keep-it-up-to-date.md) |
| F-17 | Tracks pilot (Product knowledge × Sales) | F-14 | Built (16 Dec, Option A; stubbed Playwright 6 of 6). Live run, AI-draft run and Rohit's lock answer pending | [features/F-17-tracks-pilot.md](features/F-17-tracks-pilot.md) |
| F-19 | Add page like the Open page, and full course editing | F-05, F-14, F-17 | **Done** (18 Dec; unit 189 of 189, stubbed 109 tests, live run 10 of 10 in E2E Test Co without AI; moved website unit-tested only; not committed) | [features/F-19-edit-course.md](features/F-19-edit-course.md) |
| F-20 | Review, Go live and Keep up to date in the prototype's look | F-14, F-15, F-16 | Built (17 Dec; stubbed specs 76 of 76); real-data check pending | [features/F-20-match-prototype-review-golive-update.md](features/F-20-match-prototype-review-golive-update.md) |
| F-21 | Everything a learner sees, set from the product page: facts, customers, Add a buyer (Beta), Practise and certificate switches, certificates, Sales training by slug, buyers only from the admin | F-15, F-19 | **Done** (19 Dec; unit 209 of 209, all stubbed 157 of 157, both builds; Rohit to be told; not committed) | [features/F-21-learner-coverage.md](features/F-21-learner-coverage.md) |
| F-22 | Routing fixes: return to the page after sign-in, admin user menu, fixed side menu, old URL redirects, Companies Super Admin only, preview opens the product's course, classic admin base | F-02 | **Done** (19 Dec; F-22 spec 21 of 21, stubbed suites 122 of 122, both builds; not committed) | [features/F-22-routing.md](features/F-22-routing.md) |
| F-23 | Super Admin Home on the prototype board: working company filter, actions per product, six stages and weekly stats, real help reasons, AI cost per learner, product steps (uses `/admin/overview`; F-12's `/admin/dashboard` retired) | F-12, F-22 | **Done** (19 Dec; unit 203 of 203, stubbed f23 5 of 5, live check on staging; not committed) | [features/F-23-admin-home.md](features/F-23-admin-home.md) |
| F-24 | Delete a draft product (not live, no learners) from the Products list and Edit product, after typing its name | F-04, F-05 | **Done** (19 Dec; unit 203 of 203, stubbed f24 7 of 7 and all stubbed 149 of 149, live f24 5 of 5, both builds; not committed) | [features/F-24-delete-draft-product.md](features/F-24-delete-draft-product.md) |
| F-25 | AI buyers and objections in their own tab on the product page: see everything, edit it, roles learners can practise with, Add a buyer for a missing role | F-19, F-21 | **Done** (19 Dec; f25 10 of 10, all stubbed 167 of 167, both builds, read-only look at MeraWork; not committed) | [features/F-25-ai-buyers-tab.md](features/F-25-ai-buyers-tab.md) |
| G-01 | People in Internal get their course: Invite with Courses and your own company preselected, Edit a person (name, role, courses, teams); a port of the old `UserAdmin.jsx` | F-07 | **Done** (19 Dec; unit 212 of 212, stubbed g01 6 of 6, all stubbed 151 + 12 rerun alone 15 of 15, both builds; not committed) | [features/G-01-people-get-their-course.md](features/G-01-people-get-their-course.md) |
| G-02 | Default Sales training for every product: product-neutral Sales basics with the product's name, for every product without its own file (the slug match, the read-only card and "Sales calls" are done in F-21 step 6) | F-21 | **Done** (19 Dec; unit 237 of 237, stubbed g02 4 of 4, all other stubbed 183 + 8 rerun alone 8 of 8, both builds, read-only live check; Rohit to be told; not committed) | [features/G-02-default-sales-training.md](features/G-02-default-sales-training.md) |
| G-03 | Default customer roles, objection groups and AI buyers for every product (MeraWork's as the default), editable by the admin only; "Build buyers" in Review (buyers only from the admin: done in F-21 step 7) | F-21, F-24, F-25 (its AI buyers tab holds the editors) | **Done** (19 Dec; unit 224 of 224, stubbed g03 9 of 9 and all stubbed 182 of 182, both builds; live AI run in G-05; not committed) | [features/G-03-default-buyers.md](features/G-03-default-buyers.md) |
| G-04 | Add a buyer out of Beta, with a mood and a short prompt set by the admin | G-03 | **Done** (20 Dec; unit 237 of 237, stubbed g04 11 of 11, all other stubbed 185 + 8 rerun alone 8 of 8, both builds, read-only look at MeraWork; live AI run in G-05; Rohit to be told; not committed) | [features/G-04-buyer-mood-prompt.md](features/G-04-buyer-mood-prompt.md) |
| G-05 | Live run in Internal, end to end (invite, add, AI build, review, go live, learner to certificate) | G-01 to G-04, F-21 | Open: needs OpenRouter credit above the $10 floor and a new email secret | |
| G-06 | Super Admin check fixes: 15 bugs and 9 gaps found on 21 Dec (Companies, People, Teams, Settings, Go live, Activity log, public sign-up off); P0 tasks due for the 23 Dec deploy | G-01 to G-04 | **In progress** (28 Dec): it is now steps 1 to 3 of the closing plan. Step 1 (items 1 to 11 and 41), step 2 (items 12 to 22, 24 and 25: Companies, People, Teams, Settings, sign-up, Go live), step 3 (items 23 and 26 to 32: activity log, Updates, Review, buyers) and the server fixes of step 4 (items 34 to 40 and 42 to 48) are done, and step 6 (packages 6A to 6H) on 29 Dec; not committed | [features/G-06-super-admin-check.md](features/G-06-super-admin-check.md) |
| G-07 | One Learning stage (Product learning + Sales learning under one menu group, 3 stages) and sales basics as AI chat drills in Practise ("Practise the basics"); Try it leaves the sales topics. Changes Sachin's 17 Dec decision | Sachin's decision | **Done in the real app** (29 Dec, step 7 of the closing plan; not checked live, not committed). Before that: (approved by Sachin 21 Dec, all as proposed; built in the prototype 21 Dec, not committed; the real app follows in its own plan) | [G-07](features/G-07-learning-and-practise.md) · [Design canvas](https://claude.ai/artifact/CsWuGyr32ZhLcn8YtdQQJQ) · [Design images](../g07-design/README.md) · [WORK_LOG](../WORK_LOG.md) |
| G-08 | "Forgot password?" by email: a 6-digit code and a new password | G-06 | **Built** (28 Dec, package 6D), waits for one database addition (`email_verifications.purpose`); not checked live; not committed | [features/G-08-password-reset.md](features/G-08-password-reset.md) |
| G-09 | One look for every screen: shared design parts, sign-in screens, tab names, phone menu bar, automatic design check | G-06 | **Shared parts done** (28 Dec), step 5 of the closing plan; **admin screens done** (29 Dec, package 6H); **learner screens done** (29 Dec, package 7F); not committed | [WORK_LOG](../WORK_LOG.md) |
| L-01 | TrainIQ name in backend strings and emails | Trademark check | Parked: waits for the trademark check | |
| L-02 | Retire the old ("classic") admin screens | F-06 to F-17 | Done 29 Dec (package 8A), not checked live; files in `archive/` | |

---

## Phases: the prototype's screens on these features (17 Dec)

Full plan: [PLAN-prototype-screens-and-core.md](PLAN-prototype-screens-and-core.md).

| Phase | Covers | Status |
|---|---|---|
| 1 | F-04, F-05 and the step rules of F-12: shared look, Products, Add a product, product page, Build | **Done** (17 Dec) |
| 2 | F-06, F-14: Review, plus default objections and AI buyers for new products | Open |
| 3 | F-15, F-16, F-17: Go live, Tracks, Keep it up to date | Open |
| 4 | F-02, F-07, F-08, F-09, F-12: menu, People, Companies, Settings, Home | Open |
| 5 | F-10: Activity log | Open |

## Conflicts found between the approved plan and the code (15 Dec)

Read these before designing the feature they affect.

1. **The quiz pass mark is hard-coded.**
   - `backend/src/services/quiz/quiz.service.js` sets `QUIZ_PASS_MARK = 80`, and `QUIZ_SIZE = 5`. So only 60, 80 or 100 behave differently, not "any value from 50 to 100".
   - The learner screens also hard-code 80: `LearnerDashboard.jsx:16`, `RoleplayHub.jsx:190` and `:229`.
   - This is Rohit's code. → F-15
2. **The new build order (questions before the module is live) is blocked in five places:**
   - `questionPool.service.js` `lessonContext` and `buildModulePool` use approved lessons only;
   - `course.controller.js` `buildQuestions` needs the module published;
   - `approvePool` needs the module published;
   - `setQuestionStatus('verified')` needs the question checked and the module published.
   → F-13
3. **New products get no objections or AI buyers by default.** `products/productData.js` `loadProductData` only falls back to `prisma/data/<slug>.<name>.json`. → F-05, F-13
4. **"Published" today only lists a product on the sign-up page.** Learners see published modules as soon as they are enrolled. So "go live" has to be published + companies + enrolments + emails. → F-15
5. **The Super Admin is limited to their own company in many places:**
   - `policy.js` `canAccessProduct` and `access.service.js`;
   - the `*InOrg` helpers in `course.controller.js`;
   - `content.controller.js`, `persona.controller.js`, `scoring.controller.js`;
   - `admin.controller.js` `contentUpdates`;
   - `syncChanges.service.js` `reviewContentUpdate`;
   - `team.service.js` `programScope`.
   → F-03
6. **A Super Admin's course preview of another company's product is blocked** by `learner/progress.service.js` (`programsAvailableTo`). This is learner code. → F-03, agree with Rohit
7. **Replacing a document overwrites its `url`** (`documents.service.js` `saveDocument` with `replaceId`), so the change history is lost. → F-16
8. **Adding or moving modules can re-lock learners.** Modules open strictly in order (`computeModuleStates`). → F-17, agree with Rohit
9. **`team.service.js` `teamReadiness` runs one query per learner (N+1)** and is own-company only. The dashboard must not reuse it. → F-12
10. **`tq.css` restyles `.tq .ant-btn` and `.tq .ant-modal`**, and the `tq` class sits on `<body>`. The old screens must not render while it is there. → F-02
11. **"Ask a colleague to review" (prototype Build view) has no backend.** Hide it in Phase 1. → F-05
12. **"Sales Coach" is hard-coded in the backend:**
    - `syncChanges.service.js:235`
    - `signup.service.js:52`
    - `certificate.service.js:231`
    - `ai/openrouter.js:11`
    - `VITE_APP_NAME` in `LoginPage.jsx` and `SignupPage.jsx`
    → L-01

---

## F-00 · Setup (Done, 15 Dec)

- Prototype copied into V2 (`frontend/src/prototype/`). The `/prototype/*` route exists in dev and staging builds only. The `api.js` 401 handler no longer redirects `/prototype` to `/login`. The fonts `@fontsource/inter` and `@fontsource/poppins` were added.
- Playwright:
  - config: `frontend/playwright.config.js`
  - specs and helpers: `frontend/e2e/` (`fixtures.js`, `global-setup.js`, `smoke.spec.js`)
  - script: `npm run test:e2e`
- These docs, plus `WORK_LOG.md` and `Sales-Coach-Design-Summary.md`, copied from V1.

## F-01 · E2E test company and Playwright sign-in

**Goal:** specs can sign in as each Phase 1 role without touching real data.

**Backend:** `backend/scripts/e2e-seed.mjs` with `seed` and `clean`.
- **Seed** creates "E2E Test Co" (slug `e2e-test-co`) with:
  - a Company Admin, two learners and one team;
  - a test product owned by E2E Test Co, with a copy of MeraWork's settings, **no AI build**;
  - a Super Admin test account (`e2e-superadmin@…`).
- Every row is found by the E2E slug or email domain. **Clean** deletes only those rows.
- Passwords come from environment variables; nothing is stored in git.

**Frontend:**
- `e2e/auth.setup.js` signs each role in through `POST /api/auth/login` and saves `sc_token` to `e2e/.auth/<role>.json`.
- Credentials come from `frontend/.env.e2e`, which is ignored by git.
- Projects in `playwright.config.js`: `smoke` (no API) and `app` (needs `npm run dev` from the repo root).

**Done when:**
- seed, clean, seed works twice in a row;
- a spec signed in as each role lands on its home page;
- nothing outside the E2E rows changes (checked with counts before and after).

**Risk:** the database is shared with staging. Review the seed script's `where` clauses closely.

## F-02 · Admin shell and design system

**Goal:** `/admin` opens the new TrainIQ shell for super_admin and company_admin, with the old screens one click away.

**Frontend:**
- `src/tq/`:
  - copied from the prototype: `tq.css`, `theme.js`, `icons.jsx`, `ui.jsx`;
  - new: `format.js`, which takes `STAGE_LABEL` and `initials` out of the prototype's `data.js` and `selectors.js`;
  - new: `brand.js`, `fonts.js`, and `TqScope.jsx` (adds and removes the `tq` class on `<body>`).
- `src/pages/admin2/`: `AdminShell.jsx` (port of `ProtoShell.jsx`, using `useAuth()`), `nav.js`, `AdminRoutes.jsx`, `Refused.jsx`, `features.js` (flags), and placeholder pages that link to the old screens.
- Move the old screens to `/admin/classic`:
  - new `pages/admin/base.js` with `CLASSIC = '/admin/classic'`;
  - path edits in `adminNav.jsx`, `AdminApp.jsx`, `ProductList.jsx`, `ProductPage.jsx` and `AdminDashboard.jsx`.
- `App.jsx`:
  - `/admin/classic/*` → the old `AdminApp`, for every admin role;
  - `/admin/*` → the gate. Product managers, or `VITE_ADMIN_UI=classic`, go to the old screens; everyone else gets `TqScope` and `AdminRoutes`.
- `constants/roles.js` `homePathFor`: product_manager goes to `/admin/classic`.

**Menus:**
- **Super Admin:** Home, Products, People, Companies, Settings, Activity log.
- **Company Admin:** Home, People, Course preview, Settings.

**Heads-up:** admin menu names change. This is already in the README's Heads-up log; fill in who was told. The learner portal is not touched.

**Done when:**
- each role lands on the right shell;
- the old screens open at `/admin/classic` with no TrainIQ styling leaking in (buttons and modals look as before);
- the Product Manager flow works as before;
- the production build is clean.

## F-03 · Super Admin across companies (backend)

**Goal:** the Super Admin can open and edit any company's products, content, sign-ups, updates and certificates. Company Admins and Product Managers stay scoped exactly as today.

**Backend:**
- `policy.js` `canAccessProduct`: a Super Admin passes.
- `access.service.js`: `assertProductAccess` and `accessibleProductIds` give a Super Admin every product.
- New helpers `orgWhere(user)` and `productOrgWhere(user)`. Use them in every own-company filter in conflict 5. Find them with a grep for `organization_id: req.user.organization_id` and `user.organization_id`.

**Tests:** in `roles.test.js`:
- a Super Admin can reach another company's product;
- a Company Admin still cannot;
- a Product Manager without the assignment still cannot.

**Agree with Rohit:** the learner preview (conflict 6) and the wider `isProgramAdmin` / `isSessionAdmin` for Super Admin.

## F-04 · Products list and Add a product

**Prototype:** `pages/Products.jsx`, `pages/AddProduct.jsx`, `selectors.js` `productInfo`.

**Frontend:**
- Products table: Product, Step, Waiting for, Companies (owner marked), Last change, Open. Search covers product and company names.
- The step is worked out in the frontend for now (`admin2/derive/productStep.js`, deleted in F-12).
- Add a product:
  - fields: name, website and documents; an Advanced section with sitemap, pages to leave out, pasted text and companies;
  - "Build the training →".
- Move the add sequence out of `ProductList.jsx` into `services/addProduct.js`, so the old and new screens share it:
  1. `POST /admin/products`
  2. documents, with `deferIndex`
  3. text sources
  4. `onboarding/ingest`
  5. `POST /admin/products/:id/learning`
- Unlike the prototype, the sitemap and pages to leave out **are** saved (`sitemap_url`, `exclude_paths`).

**Done when:** a website-only product and a document-only product each start the build and open the product page; an empty form and a bad address each show a plain message. Test against the E2E company with the AI build switched off or stubbed.

## F-05 · Product page: step tracker and Build

**Prototype:** `pages/ProductPage.jsx`, `pages/product/BuildView.jsx`.

**Frontend:**
- Step tracker: Add, Build, Review, Go live, and Keep up to date once live.
- "What was added" card.
- Build card built from `GET /admin/products/:id/setup` and `GET /admin/programs/:id/academy` (polled while busy):
  - reading;
  - customers and objections;
  - the course plan, with an "Approve course plan" modal (`POST .../outline/approve`);
  - writing k of n;
  - AI buyers.
- Stop and start the academy.
- Show the budget-paused message.
- Hide "Ask a colleague to review" (conflict 11).

**Backend:** none.

**Done when:** the tracker matches the backend state for MeraWork (live) and for a new E2E product (building).

## F-06 · Review on existing APIs

**Prototype:** `pages/product/ReviewView.jsx`, `selectors.js` `reviewParts`.

**Frontend:**
- Checklist with four parts: course plan, customers and objections, lessons and quizzes, AI buyers.
- Per module:
  - flagged questions with Fix (`PATCH /admin/questions/:id`) and Remove (status `retired`);
  - the passed count, with "Show the questions";
  - lessons with "Preview as a learner";
  - approve, using the existing calls (approve lessons, publish, approve the question pool) until F-14 replaces them with one call.
- Objections: bulk approve (`POST /admin/objections/review`).
- AI buyers: approve, and "Try in a test call".
- A "Detailed review" link to `/admin/classic/products/:id?tab=review&sub=…`.

**Done when:** the MeraWork review shows the real counts; approving a module of the E2E product makes it visible to the E2E learner.

## F-07 · People and Teams

**Prototype:** `pages/People.jsx`.

**Frontend:**
- People tab:
  - filters: company (Super Admin, including "All companies"), search, role, status;
  - table: user, company, role (with a Beta tag), status (Active / Invited / Turned off), course, stage, last sign-in;
  - actions: send again, reset password, turn off and on;
  - one-time password panel.
- Teams tab, and "Make a team".
- "Invited" is worked out as `last_login_at == null`.

**Backend (small):**
- `listUsers` accepts `orgId=all` for the Super Admin.
- The `status` filter accepts `invited`.

**Done when:** invite → one-time password shown → the person signs in and is no longer "Invited". A Company Admin sees only their own company.

## F-08 · Companies and Give a course

**Prototype:** `pages/Companies.jsx`.

**Frontend:**
- Table: company (with a "yours" pill), Company Admins, people, courses, added, the Active switch (disabled for your own company), and "Give a course".
- New company with its first Company Admin.
- Turning a company off asks for confirmation first.

**Backend:** uses the existing `PUT /admin/products/:id/companies`, which no screen uses today.

## F-09 · Settings and Home v1

**Prototype:** `pages/Settings.jsx` and `pages/AdminHome.jsx` (the parts that need no new backend).

**Frontend:**
- Settings (Super Admin):
  - AI limits, read-only: daily and monthly caps from `GET /admin/ai/usage`, and the per-learner daily limits;
  - rules for new products, read-only (defaults);
  - Beta areas, including the public sign-up switch (`GET`/`PUT /admin/settings/signup`).
- Settings (Company Admin): read-only rules per live product.
- Home v1:
  - needs your action, from existing counts (pending sign-ups, pending updates, products waiting);
  - AI cost card (Super Admin);
  - products table.

**Backend:** perhaps a small read-only endpoint for the per-learner limits in `config/index.js`.

## F-10 · Activity log — DONE (16 Dec)

**Prototype:** `pages/ActivityLog.jsx`.

**Backend (MVP):**
- `activity_log` Prisma model:
  - `id`, `organization_id`, `user_id`, `action` (CREATE|UPDATE|DELETE), `resource_type` (PRODUCT|PROGRAM|TEAM|ENROLLMENT|SETTINGS);
  - `resource_id`, `resource_name`, `before_state` (JSON), `after_state` (JSON), `changes_summary`;
  - `created_at`; indexes on `organization_id`, `user_id`, `created_at`, `resource_type`.
- `services/activity-log/activity-log.service.js`:
  - `list()`: filters by date range, resource type, action, user; scoped to organization (Company Admin = own org, Super Admin = all or filtered by orgId).
  - `getDetail()`: fetch single activity with before/after states.
  - `capture()`: called after CRUD operations; computes changes summary.
- Activity capture integrated into `services/products/productAdmin.service.js` on product create and update.
- `GET /admin/activity-log`: query params `from`, `to`, `resourceType`, `action`, `userId`, `organizationId`, `limit`, `offset`.
- `GET /admin/activity-log/:id`: detail view with full before/after JSON.

**Frontend:**
- Activity Log page at `/admin/activity-log` with date range picker (default: last 7 days), filters (resource type, action), table (timestamp, user, action badge, resource, changes), and pagination.
- Detail modal shows before/after JSON side-by-side, timestamps, and who made the change.
- Color-coded action badges: CREATE (green), UPDATE (amber), DELETE (red).
- Sidebar navigation link in Super Admin and Company Admin menus.

**Tests:** 11 Playwright scenarios in `e2e/F-10-activity-log.spec.js`. Coverage: navigation, filters, table display, detail modal, pagination, access control, before/after JSON.

**Future work (F-16+):**
- Extend activity capture to teams, programs, enrollments, settings.
- Export/download functionality (CSV, JSON).
- Real-time stream (WebSocket).
- System events: academy runs, sync runs, emails sent.

## F-11 · Invitations by email

**Backend:**
- `services/email/templates.js`: invite, plan ready, review ready, go live. The brand comes from `config/brand.js`.
- `createUser` with `sendInvite` (default true): sends the email after the transaction and returns `inviteSent` and the one-time password.
- `POST /admin/users/:id/resend-invite`: resets the password, then emails.

**Frontend:** People's Invite and "Send again" use them. The one-time password stays as the fallback.

**Risk:** email on staging uses `SC_EMAIL_REDIRECT_TO`. The temporary password in the email is accepted for Phase 1, because the first sign-in forces a password change.

## F-12 · Dashboard service and Home v2

**Backend:**
- `services/admin/productStatus.service.js`:
  - pure `productStep` and `reviewParts`;
  - `GET /admin/products/:id/overview`;
  - `listProducts` gains `step`.
- `services/admin/dashboard.service.js` (in `archive/` since 29 Dec 2026):
  - pure `learnerStage`, `helpReasons`, `actionItems`;
  - set-based queries over enrolments, lesson progress, quiz attempts, roleplay sessions and certificates, with no per-learner loop;
  - 60 s cache.
- `GET /admin/dashboard?companyId=`: a Company Admin is forced to their own company and gets no AI cost.

**Frontend:**
- Home v2 adds learners by stage, who may need help, the per-learner AI cost and the company filter.
- Delete `admin2/derive/`.

**Tests:** `dashboard.test.js`, using tables of example inputs.

**Agree with Rohit:** what "lesson finished" and "quiz passed" mean. The dashboard only reads them.

## F-13 · Build flow: one pause, emails, quiz before live

**Backend:**
- Approving the plan starts the academy again.
- Plan-ready and review-ready emails (F-11 templates).
- `programs.settings.questions_before_live = true` for **new** products only. With the flag on, lessons are written, then questions are written and checked, then the module goes to review (conflict 2).
- MeraWork's flow is unchanged.

**Tests:** extend `academy.test.js` with the flag on and off. `course.test.js` and `quiz.test.js` must still pass.

## F-14 · Approve a module in one click

**Backend:** `approveModule` in `courseState.service.js` is one transaction:
1. Every lesson must have content and pass the content checks; otherwise the error names the lesson.
2. At least `QUIZ_SIZE` checked questions.
3. Approve the lessons and verify the checked questions. Flagged questions stay out.
4. Publish the module, and publish its chunks with the same transaction client.

Route: `POST /admin/modules/:id/approve`.

**Frontend:** Review uses it.

**Done when:** approve → the E2E learner sees the module with its quiz. One failing lesson means nothing is approved, and the lesson is named.

## F-15 · Go live and certification rules

**Backend:**
- `PATCH /admin/products/:id/program-settings`:

  | Setting | Value |
  |---|---|
  | `pass_mark` | 60, 80 or 100 |
  | `overall_pass_mark` | 50–100 |
  | `strict_order` | on or off |
  | `certificate_title` | text |
  | `min_practice_calls` | optional, 1–50 |
  | `cert_required_personas` | 1–5 |

  The defaults keep today's behaviour.
- `POST /admin/products/:id/go-live`:
  - in one transaction: published, companies (`setProductCompanies`), enrolments for the chosen companies' learners;
  - then a job that sends the go-live and invite emails;
  - safe to run twice.

**Frontend:** Go live view with the rules grouped by stage, a rules preview, who learns it, invitation preview, and "Go live and send invitations". Company Admins see the rules read-only in Settings.

**Agree with Rohit (blocking):**
- the pass mark is read from the program in `quiz.service.js`;
- `strict_order` in `computeModuleStates`;
- the fixed 80 in the learner screens;
- whether `min_practice_calls` is enforced.

## F-16 · Keep it up to date

**Backend:**
- `updateRevisions.service.js` `draftRevisionsForUpdate`: an AI revision of each affected lesson, started only by an admin action.
- `POST /admin/content-updates/:id/approve` with `revisionIds`: approves the change and its revisions, then rechecks the questions.
- Replacing a document keeps its `url` and goes through a `document-change` job into content updates (conflict 7).
- `GET /admin/products/:id/updates`: one list, newest first.

**Frontend:** Your sources; Change text yourself, with the AI presets Shorter, Simpler words, Add a sales example and Match the website (these are preset notes on today's AI revision); Proposed updates (Approve, Edit, Reject, Approve all); Decided.

**Agree with Rohit:** questions rechecked after an approval are unverified for a while.

## F-17 · Tracks pilot (Product knowledge × Sales)

**First:** check MeraWork's module kinds (`SELECT kind, count(*) FROM modules … GROUP BY kind`). Product knowledge = kinds product and segment; Sales = kind skills.

**Backend:**
- `POST /admin/programs/:id/modules` with `{ title, kind, how: 'ai' | 'hand', brief }`:
  - appended at the end of its track;
  - `ai` queues a `module-draft` job (a new route in `aiRoutes.js` and a new prompt, through `callAI`).
- `POST /admin/modules/:id/move`: swaps with the neighbour in a transaction (`sort_order` is unique per program).

**Frontend:**
- Track strip on the product page.
- Track view: stages, modules table, add and move for Sales only, "What learners see".
- "Add a track" and "From a template" are shown as January.

**Agree with Rohit (blocking):** learner progress and locks when modules move or are inserted (conflict 8). The learner sees groups in Learn (option A, agreed 15 Dec).
