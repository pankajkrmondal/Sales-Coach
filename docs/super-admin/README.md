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
