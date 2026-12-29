# G-06 · Super Admin check fixes (handover)

**Status on 28 Dec 2026:** in progress, as part of the closing plan that Harish approved that day. Its step 1 repairs more urgent problems first (see [WORK_LOG](../../WORK_LOG.md)). The tasks T0 to T18 below are its steps 2 and 3, and are not started. Its test project `g06-stubbed` exists.

**Status on 21 Dec 2026:** Open, handed over (Harish). Estimate: about **2 working days** for one developer. The **P0** part, which must be in for the 23 Dec production deploy, is about **half a day**.

**Where this comes from:** a check of every Super Admin screen on 21 Dec, done by reading the code (no app run). Line numbers are as of commit `9d4c675` ("All Super-admin features"): check them before editing. Paths are from the repo root (`Sales-Coach/`).

## Decisions already taken (Harish, 21 Dec): do not reopen
1. Fix everything listed: all bugs (A) and gaps (B).
2. **No self sign-up.** People join only when an admin invites them. Public sign-up is **switched off; the code stays** (it is not retired). Settings shows it as Off, read only.
3. Company Admins keep inviting people into their own company, as built (F-07, G-01).
4. Going live with no approved AI buyers: **warn, but allow**. The backend does not block it.
5. People shows each learner's **real stage**.

## Rules of this repo (read before coding)
- **Shared database:** development and staging use the same database. Playwright specs that write data stay inside **E2E Test Co**. All G-06 specs are **stubbed** (no backend, no writes).
- **No schema change is needed.** `activity_log.resource_type` and `action` are `VarChar(20)`, not enums.
- **Retired code is commented out with a note, never deleted.** Pattern:
  `// G-06 (DD Dec 2026): RETIRED, <why>. <old line>`
- **Learner screens are Rohit's.** G-06 changes none. The only learner-visible effect is sign-up off (already in ROHIT-HANDOFF).
- **Branch:** `feature/G-06-super-admin-check`. Commit when the lead asks.
- **Progress:** tick tasks in this doc as you go. At the close, fill in the Results section, set FEATURES.md to Done, and add a `docs/WORK_LOG.md` entry.
- **Tests that must pass at the close:**
  ```powershell
  cd backend;  npm run test:unit
  cd frontend; npm run build; npm run build:staging      # production build must contain no prototype code
  cd frontend; npx playwright test --project=g06-stubbed
  cd frontend; npm run test:e2e                          # every stubbed project
  ```

## Why these bugs got through
These specs are in **no project** in `frontend/playwright.config.js`, so they never ran:

| Spec | Screen |
|---|---|
| F-06 | Review |
| F-07 | People |
| F-08 | Companies |
| F-09 | Settings and Home v1 |
| F-10 | Activity log |
| F-11 | Invitations |

They also sign in through the real API and write data. **T0** replaces them with one stubbed spec in a project.

---

## Findings (each task names the ones it closes)

**A. Bugs**

| # | Bug | Where |
|---|---|---|
| A1 | Companies: the Active switch always shows On (reads `c.active`; the API sends `status`). A company that is turned off can never be turned on again from this page. | `Companies.jsx:184, :280` |
| A2 | Companies: Courses is always "None yet" (`includes` on objects). | `Companies.jsx:179` |
| A3 | Companies: a new company's one-time password is lost. The page reads `organization`, `user` and `otp_code`; the API returns `{company, adminEmail, temporaryPassword}`. The page says "we emailed", but no email is sent. | `Companies.jsx:213-229`; `users.service.js:483-512` |
| A4 | Companies: the server's error messages are hidden (reads `data.error`; the API sends `data.message`). | `Companies.jsx:38, :98` |
| A5 | Companies: the list does not refresh after Give a course. | `Companies.jsx:338` |
| A6 | People → Teams: Members is always 0 (reads `t.teams`; the API sends `members`). | `People.jsx:368` |
| A7 | People: Stage is hard-coded to "Learning". | `People.jsx:312` |
| A8 | People: pending and turned-off people who never signed in show as "Invited", with Send again (which resets the password). An invited person cannot be turned off. The "Active" filter returns rows labelled "Invited". | `People.jsx:220, :329-336`; `users.service.js:98` |
| A9 | Public sign-up is **on**: `SC_SIGNUP_ENABLED=true` in every env file. Home's "waiting for approval → Review" goes to People, which cannot approve. | `backend/.env.*`; `AdminHome.jsx:46`; `overview.service.js:147-161` |
| A10 | People: error messages are generic ("Failed to …"). | `People.jsx:86, :112, :139, :169` |
| A11 | Settings: the numbers are hard-coded, and one is wrong ("Messages in one call 12"; the real cap is 16). There are made-up fallbacks `\|\| 5` and `\|\| 30`. `GET /admin/settings/overview` already returns the real values. | `Settings.jsx:147-190` |
| A12 | Settings: the sign-up state is not shown. | `Settings.jsx` BetaAreasCard |
| A13 | Go live: "opens when all 4 parts are approved" is not true (only modules are checked). Going live with no approved buyers leaves learners nobody to practise with. | `GoLiveView.jsx:146, :164` |
| A14 | `GET /admin/products/:id/overview` always answers 404: `inProduct` scopes on `:productId`, but the route uses `:id`. | `routes/index.js:590` |
| A15 | **Make a team fails for every client company that was only *given* a course.** The dialog lists only products the company *owns* (`access-options.products`), and `createTeam` accepts only owned products. The Super Admin owns every product, so a client's list is always empty. | `TeamDialog.jsx:34, :102-110`; `users.service.js:406-409` |

**B. Gaps**

| # | Gap | Where |
|---|---|---|
| B1 | Content-update approvals are logged under the Super Admin's own company. Rejections are not logged. | `admin.controller.js:296-308` |
| B2 | Activity log filters do not match the data: `LESSON` is written but cannot be filtered; Enrolment and Course are offered but never written. | `routes/index.js:572`; `ActivityLog.jsx:11-19` |
| B3 | Nothing is logged for people, teams, companies, Give a course, the sign-up switch, module approval, buyer and objection approval, or certificate revoke. | see T16 |
| B4 | Activity log dates use server-local time; AI cost uses IST. | `activity-log.service.js:17-18` |
| B5 | Teams cannot be edited or deleted in the new admin. `updateTeam` also ignores `productId`. | `People.jsx` Teams tab; `users.service.js:433-451` |
| B6 | A company cannot be renamed, and a course cannot be taken away. | `Companies.jsx` |
| B7 | Companies counts come from `/admin/users?orgId=all` (stops at 1,000 rows). `listCompanies` already returns `users` and `admins`. | `Companies.jsx:157-181` |
| B8 | People search sends a request per keystroke, and an older answer can arrive last. | `People.jsx:61-95` |
| B9 | The product page polls the whole products list every 5 s while a build runs. | `ProductPage.jsx:65-70` |

---

## Order of work

| Task | Closes | Priority | Estimate |
|---|---|---|---|
| T0 Test harness: `g06-stubbed` project and spec | – | P0 | 1 h |
| T11 Sign-up off (env, database switch, Home) | A9 | **P0** | 0.5 h + the switch |
| T1–T4 Companies: switch, courses, new company, errors and counts | A1–A5, B7 | **P0** | 1 h |
| T6, T8 People: Teams count, status | A6, A8 | **P0** | 1 h |
| T10a Make a team for given courses | A15 | **P0** | 0.5 h |
| T12 Settings: real values and sign-up row | A11, A12 | **P0** | 1 h |
| T13 Go live: buyer warning | A13 | **P0** | 1 h |
| T7 People: real Stage | A7 | P1 | 0.5 h |
| T9 People: errors and search | A10, B8 | P1 | 0.5 h |
| T10b Teams: edit and delete | B5 | P1 | 1 h |
| T5 Companies: rename, take a course away | B6 | P1 | 1 h |
| T14 Product overview route | A14 | P1 | 0.25 h |
| T15 Activity log: company, filters, IST | B1, B2, B4 | P1 | 1 h |
| T16 Activity log coverage | B3 | P1 | 2 h |
| T17 Product page fetches one product | B9 | P1 | 1 h |
| T18 Close: full run, staging check, docs | – | – | 1 h |

Write each task's Playwright case in the G-06 spec as you go (T0 sets it up).

---

## T0 · Test harness (do first)

**Files:** `frontend/playwright.config.js`, new `frontend/e2e/G-06-super-admin-check.spec.js`, and the headers of `e2e/F-06…F-11-*.spec.js`.

1. Add a project after `g04-stubbed`:
   ```js
   // G-06: Super Admin check fixes (Companies, People, Teams, Settings, Home, Go live, Activity log). Stubbed API, no backend needed
   {
     name: 'g06-stubbed',
     testMatch: 'e2e/G-06-*.spec.js',
     use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
   },
   ```
2. **New spec:** copy the pattern of `e2e/G-01-people-courses.spec.js`:
   - `import { test, expect } from './fixtures.js'`;
   - a `boot(page, opts)` that calls `stubAdmin(page, { routes })` from `e2e/adminStub.js`;
   - every case ends with `expect(consoleErrors).toEqual([])`.
3. **Stub facts:**
   - `stubAdmin` matches routes on `METHOD /path` **without the query string**. For a call whose query matters (`GET /admin/users?status=…`), register `page.route('**/api/admin/users?**', …)` **after** `stubAdmin`, as G-01 does for `access-options`. Use `route.fallback()` for the methods it does not handle.
   - `stubAdmin` returns `calls` (every non-GET, with `body`), so a case can assert what the page sent.
   - Answer errors in the real shape: `{ status: 409, json: { success: false, message: '…' } }`.
4. **Old specs:** at the top of `F-06`, `F-07`, `F-08`, `F-09`, `F-10` and `F-11`, add:
   `// G-06 (DD Dec 2026): in no Playwright project (signs in through the real API and writes data). Covered by e2e/G-06-super-admin-check.spec.js.`
   Do not delete them.

**Done when:** `npx playwright test --project=g06-stubbed` runs, with one case per task added as you go.

---

## T1 · Companies: Active switch (A1)
**File:** `frontend/src/pages/admin2/Companies.jsx`
- Add `const isOn = (c) => c.status !== 'disabled';`.
- `toggleActive` (line 184): `if (isOn(c))`.
- In both `setCompanies` maps, set `status: 'disabled'` or `status: 'active'` instead of `active`.
- Line 280: `const active = isOn(c);`.
- Comment out the old lines with the G-06 note.

**Test:** stub `GET /admin/companies` with a second company `{ id: ORG_B, name: 'Beta Co', status: 'disabled', users: 0, admins: [] }`.
- `getByRole('switch', { name: 'Beta Co active' })` has `aria-checked="false"`.
- Clicking it sends **no** confirm dialog, and `PATCH /admin/companies/<ORG_B>` with `{ status: 'active' }`.

## T2 · Companies: Courses column (A2)
**Change:** line 179:
```js
const getCoursesFor = (companyId) => products.filter((p) => p.companies?.some((x) => x.id === companyId));
```
**Test:** use the stub product with `companies: [{ ...ORG, owner: true }, { ...ORG_B, owner: false }]`. Beta Co's row shows a "Demo" pill.

## T3 · Companies: new company (A3)

**Backend:** `backend/src/services/users/users.service.js`, `createCompany`.
- After the transaction, send the invite email exactly as `createUser` does (lines ~207-222: `inviteTemplate`, `sendEmail`, try/catch, `inviteSent`), using the new admin's name, `cleanName` and the password.
- Return `{ company, adminEmail: email, temporaryPassword: password, inviteSent }`. The field is additive.

**Frontend:** `handleNewCompanyDone`, lines 213-229:
```js
const handleNewCompanyDone = ({ company, adminEmail, temporaryPassword, inviteSent }) => {
  reload(); // see T4
  setIssued({
    title: `${company.name} added`,
    text: inviteSent
      ? `We emailed ${adminEmail} an invitation as Company Admin. If it does not arrive, give them this one-time password.`
      : `Could not send the email. Give ${adminEmail} this one-time password.`,
    password: temporaryPassword,
  });
};
```

**Test:** `POST /admin/companies` → `{ company: { id: ORG_C, name: 'Gamma', slug: 'gamma', status: 'active' }, adminEmail: 'a@gamma.com', temporaryPassword: 'Temp-Pass-123', inviteSent: false }`.
- The panel shows `Temp-Pass-123` and `a@gamma.com`.
- The page shows no `undefined`.

## T4 · Companies: errors, refresh, counts (A4, A5, B7)
- `import api, { errorMessage } from '../../services/api.js'`.
  - Lines 38 and 98: `message.error(errorMessage(e))`.
  - Line 166: `setError(errorMessage(err))`.
  - Lines 196 and 207: `message.error(errorMessage(err))`.
- **Reload:** move `loadData` out of the effect into `const [reloadKey, setReloadKey] = useState(0); const reload = () => setReloadKey((k) => k + 1);`, and add `reloadKey` to the deps (the same pattern as `People.jsx:49-51`). Give a course: `onDone={reload}`.
- **Counts:**
  - Comment out the `/admin/users?orgId=all` call and `people` state.
  - Admins: `c.admins` (array, `.name`).
  - People: `c.users` (number).
  - `getAdminsFor` and `getPeopleCountFor` become `c.admins` and `c.users`.

**Test:**
- A 409 on `POST /admin/companies` with `message: 'A user with this email already exists.'` shows that text.
- After Give a course, `GET /admin/products` is called again.

## T5 · Companies: rename, take a course away (B6)
- **Rename:**
  - a "Rename" button (size `sm`) in the actions cell of every row;
  - an antd `Modal` with one `Field` ("Company name", 2–200 characters);
  - `PATCH /admin/companies/:id { name }`, then `reload()`.
- **Take a course away:**
  - in the Courses cell, each pill of a course the company does **not own** (`p.owner?.id !== c.id`) gets a small `×` button, `aria-label="Take {product} away from {company}"`;
  - it opens `modal.confirm({ title: 'Take {product} away from {company}?', content: 'Learners at {company} keep their progress, but the course closes for them.', okText: 'Take it away' })`;
  - then `PUT /admin/products/{p.id}/companies { organizationIds: p.companies.filter((x) => !x.owner && x.id !== c.id).map((x) => x.id) }` (the backend always keeps the owner: `companiesToAssign`, `productAdmin.service.js:59`), then `reload()`.
- `GoLiveView.jsx:362` "Change in Companies" is now true. No change there.

**Test:**
- the PUT body leaves Beta Co out;
- the rename PATCH body is `{ name: 'Beta Two' }`;
- the owner's pill has no `×`.

## T6 · People: Teams Members (A6)
**File:** `People.jsx:368`: `const memberCount = t.members?.length ?? 0;`. Managers are separate, in `t.managers`.

**Test:** a team with 2 members shows 2.

## T7 · People: real Stage (A7)
- `frontend/src/tq/data.js`: add
  ```js
  /** G-06: GET /admin/overview stage keys → StagePill keys (as AdminHome's PILL). */
  export const OVERVIEW_STAGE_PILL = { not_started: 'none', learning: 'learning', sales: 'sales', practise: 'practise', certification: 'cert', certified: 'certified' };
  ```
  Optionally, point `AdminHome.jsx:59` `PILL` at it.
- `People.jsx`: add a react-query call with **the same key as Home**, so the cache is shared:
  ```js
  const overviewQ = useQuery({
    queryKey: ['admin-overview', company === 'all' ? 'all' : company],
    queryFn: async () => (await api.get('/admin/overview', { params: company !== 'all' ? { orgId: company } : {} })).data,
    staleTime: 60_000,
  });
  const stageByUser = overviewQ.data?.stageByUser || {};
  ```
  The classic `pages/admin/UserAdmin.jsx:193-198` does the same.
- Line 312:
  ```jsx
  p.role === 'learner'
    ? (stageByUser[p.id] ? <StagePill stage={OVERVIEW_STAGE_PILL[stageByUser[p.id]]} /> : <span className="tq-muted">–</span>)
    : 'Not a learner'
  ```

**Test:** the overview stub's `stageByUser: { u2: 'practise' }` → Asha's row shows "Practise", and a learner not in the map shows "–".

## T8 · People: status and filters (A8)

**Backend:**
- `users.service.js`: add a pure helper and use it in `listUsers`, line 98 (comment out the old line):
  ```js
  /** G-06: the People status filter. "invited" and "signed_in" split active accounts by whether anyone signed in yet. */
  export function userStatusWhere(status) {
    if (!status) return {};
    if (status === 'invited') return { status: USER_STATUS.ACTIVE, last_login_at: null };
    if (status === 'signed_in') return { status: USER_STATUS.ACTIVE, last_login_at: { not: null } };
    return { status };
  }
  ```
- `routes/index.js:151`: add `'signed_in'` to the status enum.
- `active` keeps its meaning, because the classic `UserAdmin.jsx:296` filter uses it.
- Unit test: new `backend/src/tests/unit/peopleStatus.test.js`, with each value → `where`.

**Frontend (`People.jsx`):**
```js
/** G-06: the stored status first; "Invited" only for an active account nobody has signed in to yet. */
function shownStatus(p) {
  if (p.status === 'pending') return 'pending';
  if (p.status === 'disabled') return 'disabled';
  return p.last_login_at ? 'active' : 'invited';
}
```
- Line 220: `displayStatus: shownStatus(p)`.
- `STATUS_TONE` adds `pending: 'warn'`.
- `getDisplayStatus`: `pending` → "Waiting for approval".
- **Actions** (lines 323-337):

  | Status | Buttons |
  |---|---|
  | Invited | Send again |
  | Active | Reset password |
  | Every status | Turn off or Turn on (not for yourself) |

  So invited and pending people can be turned off; the backend allows pending → disabled.
- **Filter options:** Any status; Active (`signed_in`); Invited (`invited`); Waiting for approval (`pending`); Turned off (`disabled`).

**Test:** four users:
- pending, no sign-in → "Waiting for approval", Turn off;
- disabled, no sign-in → "Turned off", Turn on, no Send again;
- active, no sign-in → "Invited", Send again, Turn off;
- active, signed in → "Active", Reset password.

Choosing "Active" requests `status=signed_in`.

## T9 · People: errors and search (A10, B8)
- `import api, { errorMessage } from '../../services/api.js'`.
  - Line 86: `setError(errorMessage(err))`.
  - Lines 112, 139 and 169: `message.error(errorMessage(err))`.
- **Search:** keep the input bound to the `q` URL parameter (`search`), but load with a debounced copy:
  ```js
  const [q, setQ] = useState(search);
  useEffect(() => { const t = setTimeout(() => setQ(search), 300); return () => clearTimeout(t); }, [search]);
  const reqId = useRef(0);
  // in loadData: const mine = ++reqId.current; … after await: if (mine !== reqId.current) return;
  ```
  Use `q` (not `search`) in the request and in the effect's deps, and in `setOnOff`'s reload.

**Test:**
- typing "Asha" fast makes **one** `GET /admin/users` with `q=Asha`;
- a 403 with `message: 'This is the last active Super Admin; it cannot be removed.'` shows that text.

## T10 · Teams

**T10a · Make a team for given courses (A15)**
- **Backend** `users.service.js`:
  - add a helper used by both `createTeam` and `updateTeam`;
  - replace lines 406-409 (comment out the old lines):
  ```js
  /** G-06: a team's course may be a product the company owns or was given (as programsAvailableTo, policy.js:76). */
  async function assertTeamProduct(orgId, productId) {
    if (!productId) return;
    const product = await prisma.products.findFirst({
      where: { id: productId, OR: [{ organization_id: orgId }, { companies: { some: { organization_id: orgId } } }] },
      select: { id: true },
    });
    if (!product) throw new AppError('This company does not have that course.', 404);
  }
  ```
- **Frontend** `TeamDialog.jsx`:
  - build the course list from `productsRes.data.programs` (`courseOption`: `{ id, name, product_id, product_name, live }`), one option per `product_id`, labelled `product_name || name`, plus " (not live yet)" when `!live`;
  - comment out `setProducts(productsRes.data.products || [])`;
  - errors via `errorMessage(err)`;
  - for the Super Admin, start `company` at `userOrgId`, as `InviteDialog.jsx:14` does.

**Test:** access-options for Beta Co returns `products: []` and `programs: [{ id: C2, name: 'Beta sales training', product_id: PID2, product_name: 'Beta', live: true }]`. Make team → the `POST /admin/teams` body has `productId: PID2`.

**T10b · Edit and delete a team (B5)**
- **Backend** `updateTeam`:
  - `await assertTeamProduct(team.organization_id, input.productId)`;
  - `if (input.productId !== undefined) data.product_id = input.productId || null;`;
  - the route already accepts `productId` (`teamBody`, `routes/index.js:143`).
- **Frontend** `TeamDialog` takes an optional `team`:
  - title "Edit team" and button "Save";
  - prefill the name, product (`team.product_id`) and members (`team.members.map((m) => m.id)`);
  - the company is fixed (hide the select);
  - submit `PATCH /admin/teams/{team.id} { name, productId, memberIds }`;
  - leave `managerIds` out, so managers stay.
- **People Teams table:**
  - add an actions column (fix the empty row's `colSpan`) with **Edit** (opens `TeamDialog` with `team`) and **Delete**;
  - Delete asks `modal.confirm({ title: 'Delete the team {name}?', content: 'The people stay, with their courses and progress. Only the team goes.' })`, then `DELETE /admin/teams/{id}` and `reload()`.

**Test:** the Edit PATCH body; Delete calls `DELETE /admin/teams/<id>`; both reload the list.

## T11 · Public sign-up off (A9). Code stays, switched off
1. **Env files.** They hold secrets: do **not** open or print them. Flip only the one line:
   ```bash
   cd backend
   for f in .env.development .env.staging .env.production .env.example; do sed -i 's/^SC_SIGNUP_ENABLED=true$/SC_SIGNUP_ENABLED=false/' "$f"; done
   grep -h '^SC_SIGNUP_ENABLED=' .env.development .env.staging .env.production .env.example   # all false
   ```
   Only `.env.example` is in git. **Whoever deploys staging and production sets `SC_SIGNUP_ENABLED=false` on those servers too.**
2. **The database switch wins over env.** `app_settings.signup_enabled` (`signup.service.js:20-23`) overrides the env value when the row exists.
   - As a real Super Admin, open the classic Sign-up approvals page `/admin/classic/signups` (its switch is `SignupSettings`, `frontend/src/pages/admin/AdminPanels.jsx:247`), and turn public sign-up **off**.
   - Check with `GET /api/admin/settings/signup` → `enabled: false`.
   - Do it on **staging** (shared with dev: tell the team first) and on **production right after the 23 Dec deploy**.
3. **Home:** `backend/src/services/scoring/overview.service.js:147`. Sign-up items only while sign-up is on:
   ```js
   import { signupEnabled } from '../auth/signup.service.js';
   // G-06: no self sign-up (21 Dec); old pending sign-ups show only while the switch is on
   if (user.role !== ROLES.PRODUCT_MANAGER && (await signupEnabled())) {
   ```
   The overview is cached for 60 s.
4. **Home link:** `frontend/src/pages/admin2/AdminHome.jsx:46`. If a sign-up item ever shows, it opens the classic page, which can approve:
   ```js
   const to = a.kind === 'signup' ? '/admin/classic/signups' : !a.productId ? '/admin/people' : `/admin/products/${a.productId}?view=${kind.view}`;
   ```
5. Nothing to change on the login page: `LoginPage.jsx:71` already hides "Create an account" when `enabled` is false. `SignupPage.jsx:65` shows the closed message.

**Done when:** the login page on dev and staging has no "Create an account" link, and Home has no sign-up items.

## T12 · Settings: real values and sign-up row (A11, A12)

**File:** `frontend/src/pages/admin2/Settings.jsx`, `SuperAdminSettings`. Replace the `/admin/ai/usage` load with:
```js
const q = useQuery({ queryKey: ['settings-overview'], queryFn: async () => (await api.get('/admin/settings/overview')).data });
```
The API (`admin.controller.js:254-271`) returns:
```
{ ai: { dailyUsd, monthlyUsd },
  limits: { practiceRoleplaysPerDay, certificationRoleplaysPerDay, practicePersonasPerDay, assistantQuestionsPerDay, roleplayTurnCap, roleplaySessionHours },
  rules: { quizPassMark, strictOrder, overallPassMark, certRequired, practiceNeedsCourse, pilotCertificates },
  signupEnabled }
```

Show these rows; comment out the hard-coded ones and the `|| 5` and `|| 30` fallbacks:

| Card | Rows |
|---|---|
| AI limits | `ai.dailyUsd`, `ai.monthlyUsd` (`$x.xx`) |
| Each learner, each day | Practice calls `practiceRoleplaysPerDay`; Certification calls `certificationRoleplaysPerDay`; Questions about lessons `assistantQuestionsPerDay`; Messages in one call `roleplayTurnCap` (16) |
| Rules for new products | Quiz pass mark `quizPassMark%`; Modules open in order `strictOrder` On/Off; Readiness needed `overallPassMark%`; Minimum practice calls "None"; **Practise opens after the learning** `practiceNeedsCourse` On/Off (new row); Certification calls to pass `certRequired`; Scoring confirmed by a sales lead `pilotCertificates ? 'Off' : 'On'` |
| **Sign-up** (new card or row) | "Public sign-up": **Off** or **On** from `signupEnabled`. Detail: "People join only when an admin invites them." When it reads On, add a warn pill: "Should be off: see G-06 T11" |
| Beta areas | the `signup` entry text becomes: "Switched off: people join only when an admin invites them. The sign-up page and approvals stay in the code." |

- **Load error:** show "Could not load the settings." with a Try again button (`q.refetch()`), not a blank page.

**Test:** stub `GET /admin/settings/overview` with `roleplayTurnCap: 16`, `dailyUsd: 7`, `signupEnabled: false`. The page shows "16", "$7.00" and "Off".

## T13 · Go live: buyer warning (A13)
- `frontend/src/pages/admin2/product/course/queries.js`: add
  ```js
  /** G-06: what Go live is missing in AI buyers: an approved practice buyer, and certification buyers against the rule. */
  export function buyerShortfall(data, certRequired = 1) {
    const approved = (data?.personas || []).filter((p) => p.status === 'approved');
    const practice = approved.filter((p) => !p.is_certification).length;
    const cert = approved.filter((p) => p.is_certification).length;
    const problems = [];
    if (!practice) problems.push('No practice buyer is approved, so learners have nobody to practise with.');
    if (cert < certRequired) problems.push(`Certification needs ${certRequired} approved certification buyer${certRequired === 1 ? '' : 's'}; ${cert} ${cert === 1 ? 'is' : 'are'} approved.`);
    return { practice, cert, problems };
  }
  ```
- `GoLiveView.jsx`:
  - **before the early returns** (hooks order): `const buyers = useQuery(buyersQuery(productId));`;
  - `const short = buyers.isSuccess && form ? buyerShortfall(buyers.data, Number(form.certBuyers) || 1).problems : [];`. A failed buyers call shows **no** warning, never a false one.
  - When `short.length`, show a warn `Band` above the go-live bar, and also on a live product: "Learners cannot finish the course yet", the problems as a list, and a "Open AI buyers" button → `goTo('buyers')`.
  - In the `goLive` confirm `content`, add the problems after the existing text. The button stays "Go live": allowed by decision 4.
  - Line 164 copy: "Going live opens when every module is approved."
- `frontend/e2e/F-15-go-live.spec.js` has its own stub. Make it answer `GET /admin/products/<PID>/personas` with one approved practice buyer and one approved certification buyer, so its cases stay as they are.

**Test (G-06):**
- no personas → the warning shows both problems, and Go live is still clickable;
- one practice buyer and one certification buyer with `cert_required_personas: 1` → no warning;
- the personas call fails → no warning.

## T14 · Product overview route (A14)
- `routes/index.js:590` → `router.get('/admin/products/:productId/overview', ...inProduct, admin.getProductOverview);` (comment out the old line).
- `admin.controller.js:333-336`: read `req.params.productId`.
- No screen calls it yet.

**Check:** `GET /api/admin/products/<MeraWork id>/overview` as Super Admin on dev → 200.

## T15 · Activity log: company, filters, IST dates (B1, B2, B4)

**B1:** `admin.controller.js`:
```js
/** G-06: an update is logged under its product's company, not the admin's. */
async function updateOrgId(update) {
  return (await prisma.products.findUnique({ where: { id: update.product_id }, select: { organization_id: true } }))?.organization_id;
}
```
- `approveUpdate` (line 300): first argument `await updateOrgId(out.update)`.
- `rejectUpdate`: add `await capture(await updateOrgId(out.update), req.user.id, 'REJECT', 'CONTENT_UPDATE', out.update.id, out.update.summary || out.update.url, { status: 'pending' }, { status: 'rejected', revisions: out.rejectedRevisions });`.
- The classic `reviewContentUpdate` (line 238): the same capture, with `'APPROVE'` or `'REJECT'` from `req.body.decision`.

**B2:**
- `routes/index.js:572-573`:
  - resourceType enum adds `'LESSON', 'USER', 'COMPANY', 'BUYER', 'OBJECTION', 'CERTIFICATE'` (the last five are written in T16);
  - action enum adds `'REJECT'`.
- `ActivityLog.jsx`:
  - keep `RESOURCE_TYPES` as the **labels** for every type (old rows too), adding `LESSON` Lesson, `USER` Person, `COMPANY` Company, `BUYER` AI buyer, `OBJECTION` Objection, `CERTIFICATE` Certificate;
  - add `FILTER_TYPES` for the select, which **leaves out** `PROGRAM` and `ENROLLMENT` (nothing writes them);
  - `ACTIONS` adds `['REJECT', 'Rejected', 'bad']`.

**B4:** `activity-log.service.js`: export a pure helper and use it in `list()` (comment out lines 17-18):
```js
const IST = '+05:30';
const DAY = 86_400_000;
/** G-06: "from" and "to" are IST days, both included, as on the AI cost page (admin.controller.js usageInRange). */
export function istDayRange(from, to, now = new Date()) {
  const toDate = to ? new Date(new Date(`${to}T00:00:00${IST}`).getTime() + DAY - 1) : now;
  const fromDate = from ? new Date(`${from}T00:00:00${IST}`) : new Date(toDate.getTime() - 7 * DAY);
  return { fromDate, toDate };
}
```
**Unit test:** in `backend/src/tests/unit/productStatus.test.js`, next to the `capture` tests: `istDayRange('2026-12-14', '2026-12-21')` gives `2026-12-13T18:30:00.000Z` and `2026-12-21T18:29:59.999Z`.

## T16 · Activity log coverage (B3)
`capture(organizationId, userId, action, resourceType, resourceId, resourceName, before, after)` (`activity-log.service.js:60`).

**Rules:**
- call it **after** the change succeeded;
- it never throws (it returns null on failure), so no try/catch is needed;
- **never put a password or hash in the before or after state**;
- `organizationId` is the company the thing belongs to.

| # | Where | Action, type | Org, id, name | Before → after |
|---|---|---|---|---|
| 1 | `users.service.js createUser`, after the email | CREATE, USER | `org.id`, `user.id`, name | `null` → `{ email, role, courses: programIds.length, inviteSent }` |
| 2 | `updateUser`, after the transaction | UPDATE, USER | `target.organization_id`, `target.id`, name | `{ name, role, status }` → the same keys, plus `courses` (program ids) when sent |
| 3 | `resetPassword` | UPDATE, USER | as above | `null` → `{ event: 'password reset' }` |
| 4 | `resendInvite` | UPDATE, USER | as above | `null` → `{ event: 'invitation sent again', emailed: inviteSent }` |
| 5 | `createTeam`, `updateTeam`, `deleteTeam` | CREATE, UPDATE or DELETE, TEAM | the team's org, team id, team name | `{ name, product_id, members }` (count) |
| 6 | `createCompany` | CREATE, COMPANY | the **new** org id, its id, its name | `null` → `{ name, admin: email }` |
| 7 | `updateCompany` | UPDATE, COMPANY | org id, its id, its name | `{ name, status }` → `{ name, status }` |
| 8 | `productAdmin.service.js setProductCompanies` (read the current list first) | UPDATE, PRODUCT | `product.organization_id`, product id, product name | `{ companies: [names] }` → `{ companies: [names] }` |
| 9 | `admin.controller.js updateSignupSetting` (read the old value first) | UPDATE, SETTINGS | `req.user.organization_id` (`resource_id` must be a UUID), the same id, `'Public sign-up'` | `{ enabled }` → `{ enabled }` |
| 10 | `course.controller.js approveModule` (line 213) | APPROVE, MODULE | `module.organization_id`, id, title | `{ status }` → `{ status: 'published' }` |
| 11 | `persona.controller.js setPersonaStatus` (line 126) | APPROVE (approved) or UPDATE (retired), BUYER | `persona.organization_id`, id, `` `${persona.name} (${persona.role})` `` | `{ status }` → `{ status }` |
| 12 | `content.controller.js reviewObjections` (line 88): **one entry per batch**. Look up `ids[0]` for `organization_id`, `product_id` and the product name. | APPROVE or REJECT, OBJECTION | org, the **product id**, `'{n} objections · {product}'` | `null` → `{ decision, count }` |
| 13 | `scoring.controller.js revokeCertificate` (line 93). Certificates have **no** `organization_id`: read `programs.organization_id` by `cert.program_id`. | UPDATE, CERTIFICATE | that org, cert id, `` `${cert.code} · ${cert.title}` `` | `{ status: 'valid' }` → `{ status: 'revoked' }` (the stored values: `valid` \| `revoked`) |

**Test:**
- Playwright (G-06): the Activity log "What" select lists Person, Company, AI buyer, Objection, Certificate and Lesson, and not Course or Enrolment.
- Staging check in T18: one entry of each type under E2E Test Co.

## T17 · Product page fetches one product (B9)
- `backend/src/services/products/productAdmin.service.js:72`:
  - `listProducts(user, editableIds, { id } = {})`;
  - where: `{ AND: [...(id ? [{ id }] : []), { OR: [...existing...] }] }`.
- `controllers/products.controller.js`:
  ```js
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  /** G-06: one product, in the shape of an item of GET /admin/products (the product page). */
  export const getProduct = catchAsync(async (req, res) => {
    if (!UUID.test(req.params.productId)) throw new AppError('Product not found.', 404);
    const [product] = await admin.listProducts(req.user, await accessibleProductIds(req.user), { id: req.params.productId });
    if (!product) throw new AppError('Product not found.', 404);
    res.json({ success: true, product });
  });
  ```
- `routes/index.js`: right after `router.get('/admin/products', …)` (line 279), add `router.get('/admin/products/:productId', ...contentAdmins, products.getProduct);`.
  - Use **no `scopeTo`**. A Company Admin sees assigned products read only, and `listProducts` already filters.
- `frontend/src/pages/admin2/ProductPage.jsx:67`:
  ```js
  queryFn: async () => {
    try { return (await api.get(`/admin/products/${productId}`)).data.product; }
    catch (e) { if (e.response?.status === 404) return null; throw e; }
  },
  ```
  Keep the key `['product', productId]`, and comment out the old line.
- **Tests: this touches every stubbed product-page spec.**
  - `e2e/adminStub.js`: before the catch-all, answer `GET /admin/products/<id>` with `{ product }` from `state.products`, else 404.
  - The four specs with their own stub must answer it too: `F-14-approve-module`, `F-15-go-live`, `F-16-keep-up-to-date` and `F-17-tracks-pilot` (grep `page.route('**/api/**'`).
  - Run the whole stubbed suite after this task.

## T18 · Close
1. Run the four test commands at the top. All stubbed projects must pass.
2. **Staging check** as the E2E Super Admin, writing only inside E2E Test Co:
   - **Companies:** turn E2E Test Co off and on and reload: the switch holds, and its courses show.
   - **People:** the Teams count is right; Stage matches Home; make a team in E2E Test Co for a given course, edit it, delete it.
   - **Settings:** the values match `backend/src/config/index.js`; Public sign-up reads Off.
   - **Login page:** no "Create an account".
   - **Go live:** the F-19 throw-away product shows the buyer warning.
   - **Activity log:** these actions appear under E2E Test Co, with the right types.
3. **Docs:**
   - this doc's Results section (test counts, the staging check);
   - `FEATURES.md` G-06 set to Done (date);
   - a `docs/WORK_LOG.md` entry;
   - a README Heads-up entry: new route `GET /admin/products/:productId`, `signed_in` filter, the new activity types and `REJECT`, Settings reads `/admin/settings/overview`, the `createCompany` response gains `inviteSent`.

## Results
*(to fill in at close)*

## Known and out of scope
- "Sales Coach" in emails and on Companies: L-01 (trademark).
- Email delivery waits for the new email secret (G-05). Until then, invites fall back to the one-time password panel.
- A product added by the Super Admin is owned by the Super Admin's company and *given* to others. That is as designed, so not changed.
- Review, Go live and Keep up to date have had stub-only runs. G-05 covers the live run.
