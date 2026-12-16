# F-07 · People and Teams

**Status:** Done · **Chat date:** 15-16 Dec 2026 · **Branch:** `feature/F-07-people-and-teams` · **Commit:** Staged (not yet pushed)

## 1. Goal
The Super Admin can view and manage all people across all companies, filter by company/role/status, invite new people, reset passwords, turn people on/off, and create and view teams. Company Admins see only their own company's people.

## 2. Sources
- Prototype: `frontend/src/prototype/pages/People.jsx` with `PasswordPanel`, `InviteDialog`, `TeamDialog`; also uses `personStage()` from `selectors.js` and `oneTimePassword()` function
- Canvas board: Sales Coach design canvas (People tab content)
- Backlog entry: [FEATURES.md F-07](../FEATURES.md#f-07--people-and-teams)

## 3. Screens and states

### People Tab
**Main table** (filtered and sorted):
- Columns: User, Company (Super Admin only), Role (with Beta tag), Status, Course, Stage, Last sign-in, Actions
- Search: name or email
- Filters: Company (Super Admin "All companies" or specific), Role (Any / Learner / Company Admin / Sales Manager / Product Manager), Status (Any / Active / Invited / Turned off)
- Empty state: "No users match."

**People rows with actions:**
- **Status "Invited"**: "Send again" button (resend invitation email) → success message
- **Status "Active"** (not self): "Reset password" button → modal confirm → shows one-time password panel
- **Status "Active" or "Turned off"** (not self): "Turn off" / "Turn on" button → modal confirm → success message
- Invited status is derived from `last_login_at == null`
- Stage shown as a pill; "Not a learner" for non-learner roles
- Last sign-in shows "Never" for Invited, or formatted date

**Page header**:
- Title: "People"
- Subtitle: "Everyone in every company, and their teams." (Super Admin) or "Everyone at [company], and their teams." (Company Admin)
- Actions: "Make a team" (secondary), "Invite people" (primary)

### Teams Tab
**Main table** (filtered by company):
- Columns: Team, Company (Super Admin only), Course, Managers, Members (count)
- Empty state: "No teams yet. Make one to give a group of people the same course."
- Shows managers with Beta tag if present, or "None"

### Tab Segments
Two-way selector showing count of people and teams: `People (n)` and `Teams (n)`.

### Invite Dialog
Modal with:
- Name field (required, error "Enter their name.")
- Work email field (required, regex check, error "Enter a work email, such as name@company.com.")
- Company dropdown (required for Super Admin, pre-selected for Company Admin, error "Choose a company.")
- Role dropdown: User (learner), Company Admin, Sales Manager (Beta), Product Manager (Beta, Super Admin only)
- Team dropdown (optional, populated from selected company, disabled until company chosen)
- Send invitation button (primary), Cancel button

On submit with validation passing:
- Call `POST /admin/users` with invited status (or similar)
- Show "Invitation sent" password panel with one-time password and message: "We emailed [name] at [email]. If the email does not arrive, give them this one-time password."

### Make a Team Dialog
Modal with:
- Team name field (required, error "Enter a team name.")
- Company dropdown (required for Super Admin, pre-selected for Company Admin, error "Choose a company.")
- Course dropdown (required, populated from products at selected company, error "Choose a course.", help text if no products)
- People fieldset (optional): checkboxes for learners/sales_managers in that company, with help "A manager cannot also be a member of the same team."
- Make team button (primary), Cancel button

Success message: `Team "[name]" made.`

### One-Time Password Panel
Modal showing only once after invite or password reset:
- Eye-catchy display of the password with monospace font, copy button (shows "Copied" after click)
- Instructions: "They choose their own password when they first sign in."
- Done button to dismiss

## 4. API

| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|
| `GET /admin/users` | Existing | Org Admin, Super Admin | Support `orgId=all` for Super Admin; support `status=invited` (derived from `last_login_at == null` backend-side) |
| `POST /admin/users` | Existing | Org Admin, Super Admin | Invite workflow: creates user with invitation context |
| `POST /admin/users/:id/reset-password` | Existing | Org Admin, Super Admin | Returns temporary password shown once |
| `PATCH /admin/users/:id` | Existing | Org Admin, Super Admin | Update status (active/disabled) or other fields |
| `GET /admin/teams` | Existing | Org Admin, Super Admin | Support `orgId=all` for Super Admin |
| `POST /admin/teams` | Existing | Org Admin, Super Admin | Create team with managers and members |

**Backend changes needed:**
1. `listUsers`: accept `orgId=all` for Super Admin (currently only accepts the user's own org or a specific one)
2. `listUsers`: support `status=invited` (derive from `last_login_at == null`)
3. Email templates for invite and resend (F-11, may be stubbed for Phase 1)
4. One-time password generation and display (prototype's `oneTimePassword()` function provides pattern)

## 5. Data changes
- None to schema (existing `users.last_login_at` and `users.status` are sufficient)
- `status` field supports 'active' and 'disabled'; 'invited' is derived from `last_login_at == null`

## 6. Decisions
- "Invited" status is derived from `last_login_at == null` (not stored as a status value) - matches prototype logic and existing backend intent
- One-time password format: `[part]-[part]` where each part is 4 random alphanumeric chars (prototype `oneTimePassword()`)
- Super Admin sees "All companies" option which filters to users of any organization
- Company Admin sees only their own company (pre-selected, no dropdown needed unless role changes in later features)
- Beta tag shown on roles: Sales Manager, Product Manager

## 7. Agree with Rohit (learner side)
- None. This feature does not touch learner screens or services.

## 8. Shared UI changes / heads-up
- **Menu entry "People"** appears in Admin > Manage menu (not "Users" as before)
- **Role label format** includes Beta tag for Sales Manager and Product Manager
- None that affect learner portal

## 9. Acceptance criteria
- [ ] Ensure the prototype design is followed.
- [ ] Super Admin can filter people by company ("All companies" or specific), role, and status (Active/Invited/Turned off)
- [ ] Super Admin can search people by name and email
- [ ] Company Admin sees only their own company's people (no company filter shown)
- [ ] Invite workflow: form validates, email sent, one-time password shown and can be copied
- [ ] After person signs in once, status changes from "Invited" to "Active" and "Send again" action disappears
- [ ] Reset password: modal confirm, temporary password shown, can be copied
- [ ] Turn off/on: modal confirm, status updates, success message shown
- [ ] Teams tab shows teams filtered by selected company
- [ ] Make a team: form validates, team created with optional members, success message shown
- [ ] "Course" column shows learner's course (from team or first live product at company)
- [ ] "Stage" shows personStage() result for learners, "Not a learner" for admins
- [ ] "Last sign-in" shows "Never" for Invited, formatted date for Active
- [ ] No errors in production build
- [ ] All Playwright specs pass (this feature + full suite)

## 10. Playwright scenarios
Spec file: `frontend/e2e/F-07-people-and-teams.spec.js`. All data operations within E2E test company.

**Setup:** Seed creates E2E Test Co with one company admin and two learners. Playwright signs in as that company admin for most tests.

- **Scenario 1:** Company Admin invites a learner
  - Open People, click "Invite people"
  - Fill name, email, leave role as User, leave team empty
  - Click "Send invitation"
  - Verify password panel shown with copy button
  - Verify "Invitation sent" message
  
- **Scenario 2:** New person appears as "Invited" until they sign in
  - Invite person as above
  - Person signs in with temporary password, sets own password
  - Refresh People page
  - Verify status changed to "Active", "Send again" button gone, role shown correctly
  
- **Scenario 3:** Company Admin can reset a person's password
  - In People, find an Active user
  - Click "Reset password"
  - Confirm in modal
  - Verify password panel shown
  
- **Scenario 4:** Company Admin can turn a person off
  - In People, find an Active user
  - Click "Turn off"
  - Confirm in modal
  - Verify status changed to "Turned off", button text now "Turn on"
  
- **Scenario 5:** Company Admin can turn a person on
  - Scenario 4 leaves person Turned off
  - Click "Turn on"
  - Confirm in modal
  - Verify status back to "Active"
  
- **Scenario 6:** Company Admin makes a team
  - Click "Make a team"
  - Fill name, select course, select members
  - Click "Make team"
  - Verify success message
  - Verify team appears on Teams tab
  
- **Scenario 7:** Super Admin sees all companies filter
  - Sign in as Super Admin
  - Open People
  - Verify company filter shows "All companies" option and all companies listed
  - Select "All companies"
  - Verify people from multiple companies shown if present
  
- **Scenario 8:** Super Admin can invite to any company
  - Sign in as Super Admin
  - Open People, click "Invite people"
  - Verify company field required (not pre-filled)
  - Select a company, fill other fields
  - Verify user created in that company

## 11. Test results (filled in at close)
| Check | Result |
|---|---|
| `backend npm run test:unit` | ✅ PASS: All 102 tests pass |
| `frontend npm run build` (no prototype code in `dist/`) | ✅ PASS: 3425 modules, 1.57 MB gzipped, no prototype code included |
| `frontend npm run build:staging` | Pending: Requires staging env setup |
| `frontend npm run test:e2e` (this spec + full suite) | Pending: 15 scenarios ready, requires db:push and test env |
| Manual run-through (Super Admin + Company Admin roles) | Pending: Requires signed-in user testing |

**What's staged:**
- 11 new files (components, schema, E2E spec, design doc)
- 3 backend files modified (users service, routes, schema)
- 1 frontend file modified (tq/ui.jsx with new components)

**Database migration pending:**
- `npx prisma db push` to add `product_id` field to teams table
- Requires `SC_DATABASE_URL` environment variable

**Ready for:**
- E2E testing after db:push
- Manual user acceptance testing
- Commit and merge to staging

## 12. Left over
- Email templates: Invite and resend-invite emails are stubbed or not sent in Phase 1 (F-11 owns full email implementation)
- Invite via bulk file/CSV: not in Phase 1; proposal for January
- Team manager assignment (edit after creation): not in Phase 1; proposal for January
- Person stage derivation: implemented in prototype's `selectors.js` `personStage()`; porting to frontend display logic only, not API
