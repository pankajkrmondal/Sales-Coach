# G-01 · People in Internal get their course

**Status:** Done · **Chat date:** 19 Dec 2026 · **Branch:** current branch (`harish-project-staging-v3`) · **Commit:** not committed

Part of the plan "Super Admin: what is left besides F-24" (19 Dec), with G-02 to G-05. The scope is the Super Admin path in the default company Internal: add users, add a product and let the AI build the course, Sales training by default, AI role play by default.

## Progress

| # | Step | Status | Notes |
|---|---|---|---|
| 0 | Log the plan: this doc, FEATURES.md rows G-01 to G-05, WORK_LOG.md entry | Done | 19 Dec |
| 1 | Backend: `GET /admin/access-options` marks each course `live` (its product is published) | Done | `users.service.js`: pure `courseOption` (id, name, product_id, product_name, live); the old select is commented out with a RETIRED note. The old admin reads only id and name. New `peopleCourses.test.js` 3 of 3 |
| 2 | Invite: company preselected to your own, a "Courses" field | Done | `InviteDialog.jsx` + new `peopleOptions.jsx` (`useAccessOptions`, `CheckList`, `courseItem`). One course is ticked for you; a company change clears the ticks. **Fixed:** the tq `Button` has no `loading` prop, so it reached the DOM (React warning); the button now says "Sending…" and is disabled |
| 3 | People: "Edit" on a row (name, role, courses, teams), and the course column lists every course | Done | New `PersonDialog.jsx` (pure `personPatch` builds the body; a refusal shows in the dialog, "Nothing was changed."). `People.jsx`: Edit on rows you may manage and on your own (name only); the lists reload in place (`reloadKey`) after an invite, an edit or a new team. **Fixed:** the 2-second page reload after an invitation closed the one-time password panel |
| 4 | Tests: stubbed spec, earlier People spec, builds, unit tests | Done | See section 11. F-07's People spec runs only against the live API (no stubbed project), so it was not run |
| 5 | Close: this doc, FEATURES.md, WORK_LOG.md | Done | 19 Dec |

## 1. Goal

The Super Admin invites people to Internal (or any company) with their course, and changes a person's courses later. A learner invited after Go live can learn the course.

## 2. Sources

- Old admin: `frontend/src/pages/admin/UserAdmin.jsx` `UserModal`, which adds and edits a user with a Courses field (`programIds`). It picks the course for you when the company has exactly one.
- Backend, already there: `users.service.js` `createUser` and `updateUser` → `validateLinks`, `setLinks` (enrolments); `accessOptions`.
- Why it matters: Go live enrols only the learners who exist at that moment (`goLive.service.js` `planGoLive`). Anyone invited later had no course and got "You are not enrolled in this course" (`learner/progress.service.js`).
- Backlog entry: [FEATURES.md](../FEATURES.md)

## 3. Screens and states

**Invite people** (`InviteDialog.jsx`)
- The company starts as your own (Internal for the Super Admin) instead of "Choose a company". A Company Admin sees no company field, as today.
- **Courses** (new, optional): one tick box per course the company can learn (`GET /admin/access-options?orgId=`). A course whose product is not live says "not live yet". When the company has exactly one course, it is ticked for you. Changing the company reloads the list and clears the ticks.
- States: "Loading courses…"; "This company has no course yet."; a load error shows "Could not load the courses" and the invite still works without a course.
- Help: "They can start once the course is live. You can change this later with Edit."

**People** (`People.jsx`)
- **Edit** on each row you may manage (`canManage`), and on your own row (name only).
- Edit dialog (`PersonDialog.jsx`, new): name; role (the roles you may give, from `access-options`); courses (tick boxes as above); teams (learners and sales managers only); products (Product Managers only, at least one, Beta).
- Your own row: name only, with "Ask another admin to change your role or access."
- Saved: "<name> is updated." and the list refreshes. A refusal from the server shows in the dialog, and nothing changes.
- The **Course** column lists every course, not only the first.
- After an invitation, the list refreshes in place. **Fixed:** before, the page reloaded after 2 seconds, which closed the one-time password panel before it could be copied.

## 4. API

| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|
| `GET /admin/access-options?orgId=` | Existing, **adds `live`** to each course | Super Admin, Company Admin | `live` = the course's product is published |
| `POST /admin/users` | Existing | Super Admin, Company Admin | Now sent with `programIds` |
| `PATCH /admin/users/:id` | Existing | Super Admin, Company Admin | `name`, `role`, `programIds`, `teamIds`, `productIds` |

## 5. Data changes

None. No schema change.

## 6. Decisions

- Port the old admin's user form, no new backend (Harish, 19 Dec, plan approval). The `live` flag is a read-only addition to label the courses.
- Any course the company can learn may be given, live or not. Giving it before Go live is harmless: the learner sees it once modules are published, and Go live does not enrol them twice.

## 7. Agree with Rohit (learner side)

None. Enrolments are written by the existing admin API; no learner page or service changes.

## 8. Shared UI changes / heads-up

- People: "Edit" action on a row; Invite has a Courses field and starts with your own company.

## 9. Acceptance criteria

- [x] Invite starts with your own company; with one course it is ticked; the request carries `programIds`.
- [x] Changing the company reloads its courses and clears the ticks.
- [x] Edit saves name, role, courses and teams through `PATCH /admin/users/:id`; your own row changes only the name.
- [x] The one-time password stays on screen after an invitation until Done.
- [x] A Company Admin sees only their own company, with no company field.
- [x] Unit tests, both builds and the stubbed People specs pass.

## 10. Playwright scenarios

Spec file: `frontend/e2e/G-01-people-courses.spec.js` (stubbed API).
1. Invite: own company preselected, the single course ticked, request body with `programIds`, the password panel stays.
2. Invite: changing the company loads its courses; a "not live yet" course is labelled.
3. Edit: courses and teams changed, the PATCH body, the row updated.
4. Edit own row: only the name.
5. Company Admin: no company field; Edit on a learner.

## 11. Test results (filled in at close)

| Check | Result |
|---|---|
| `backend npm run test:unit` | 212 of 212 (3 new in `peopleCourses.test.js`) |
| `frontend npm run build` (no prototype code in `dist/`) | Pass; no prototype code |
| `frontend npm run build:staging` | Pass |
| Stubbed Playwright: `g01-stubbed` | 6 of 6 |
| Stubbed Playwright: every stubbed suite (f04-f05, f14 to f17, f19, f21 to f24, g01), 3 workers | 151 passed, 12 failed under load (14.5 min). The 12 (F-17, F-19, F-21, F-22, F-24; none on People or Invite apart from F-22's `/admin/users` redirect) passed alone with 1 worker: 15 of 15 |
| Manual run-through (roles checked) | Not done: no live run in this feature. Super Admin and Company Admin are covered by the stubbed spec; a real invite in Internal is part of G-05 |

## 12. Left over

- `TeamDialog.jsx` ("Make a team") passes the same unsupported `loading` prop to the tq `Button`; not touched here.
- A real invite with a course, then the learner signing in and opening it, is part of the G-05 live run.
