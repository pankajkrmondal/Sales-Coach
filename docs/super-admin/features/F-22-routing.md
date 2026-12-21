# F-22 · Routing fixes (Super Admin and learner first)

**Status:** Done · **Chat date:** 18–19 Dec 2026 · **Branch:** current branch (`harish-project-staging-v3`) · **Commit:** not committed

## Progress

Updated as each step finishes. Status: Not started · In progress · Done · Blocked.

| # | Step | Status | Notes |
|---|---|---|---|
| 0 | Log the plan: this doc, FEATURES.md row, WORK_LOG.md entry | Done | 18 Dec |
| 1 | Return to the requested page after sign-in (`state.from`, `?next=`, `safeNext`) | Done | `roles.js` `safeNext`; `App.jsx`, `LoginPage`, `ChangePasswordPage`, `api.js` |
| 2 | Admin shell user menu: Learner view, Change password, Log out; menu stays in place on scroll | Done | Fixed menu added on Harish's request (18 Dec). Theme picker tried, then hidden (see Decisions) |
| 3 | Old admin URLs redirect; unknown URLs show "This page is not here" | Done | `AdminRoutes.jsx` `MOVED`, new `NotHere.jsx`, `Refused.jsx` names the role |
| 4 | Companies is Super Admin only; "Preview as a learner" opens the product's course | Done | Products, product pages and Tracks stay open to a Company Admin (see Decisions) |
| 5 | Classic admin keeps its own base (`/admin/classic`) | Done | `base.js` `useAdminPath`, `withoutClassic` |
| 6 | Tests, builds, docs, heads-up log | Done | 19 Dec; results in section 11 |

## 1. Goal

Every Super Admin and learner URL opens the right page, survives sign-in, and has a way out.

## 2. Problems (confirmed by Harish, 18 Dec)

1. **Admin shell dead ends.** The new `/admin` shell has no Log out, no Change password and no way to the learner side.
2. **Deep links lose the page.** Signed out, or with an expired session, any URL goes to login and then to the role's home page, not to the page that was asked for. The forced change of password drops it too.
3. **Old URLs show "Permission denied".** `/admin/users`, `/teams`, `/signups`, `/ai-cost` and typos all show the refusal. Links in the classic admin (`/admin/classic`) jump into the new shell.
4. **Wrong course in preview.** "Preview as a learner" on Go live opens `/learn`, which shows the course viewed last. A Company Admin can open Products, Tracks and Companies by typing the URL.

## 3. Screens and states

- **Login:** after sign-in, goes to the page asked for if it is a path inside the app; otherwise to the role's home. A role that may not open that page still lands on its home (`RequireAuth`).
- **Admin user card:** a button that opens a menu: Learner view (Super Admin), Change password (pop-up), Log out.
- **Unknown admin URL:** "This page is not here" card, with a link to Home.
- **Refused:** "Only the Super Admin can open <page>", with a link to Home.
- **Old URLs:** `users` → `people`; `teams` → `people?tab=teams`; `activity` → `activity-log`; `signups`, `ai-cost` → the classic screens.

## 4. API

None. `learnerPrograms` already returns every course to a Super Admin.

## 5. Data changes

None.

## 6. Decisions

- Sign-up approvals and AI cost have no new screen yet, so their old URLs open the classic screens (18 Dec).
- **Only Companies is refused to a Company Admin**, not Products, product pages or Tracks. The plan guarded all four, but F-05, F-17 and F-19 let a Company Admin open their own company's product pages (read only where they may not edit, and edit lessons in F-19); their stubbed specs failed against the wider guard. The server already limits a Company Admin to their own company.
- **No theme picker in the admin** (Harish, 18 Dec). The existing picker (`components/ThemeToggle.jsx`, 8 Dec) was tried in the admin menu foot, then hidden at Harish's request: the TrainIQ admin screens (`tq.css`) do not follow the theme, so it changed nothing there. The learner portal keeps its Theme item, which works.
- **The admin menu stays in place** on screens wider than 800 px (sticky, full height, scrolls on its own); on small screens it stays above the page.
- `?next=` accepts only a path inside the app (`/…`, not `//…`), so a link cannot send people to another site after sign-in.

## 7. Agree with Rohit (learner side)

- Learner pages unchanged. Login returns to the page asked for. Tell Rohit.

## 8. Shared UI changes / heads-up

- New admin user menu (Learner view, Change password, Log out), no theme picker in the admin; the admin menu is fixed on wide screens; login `?next=`; old admin URL redirects; Companies is Super Admin only in the new shell; classic admin links stay under `/admin/classic`. Told: *(fill in)*.

## 9. Acceptance criteria

- [x] Signed out, an admin or learner URL returns to that page after sign-in.
- [x] `?next=//other.site` goes to home.
- [x] Admin user menu: Learner view, Change password, Log out work; no theme picker in the admin; the menu stays in place while the page scrolls.
- [x] Old URLs redirect; unknown URLs show "This page is not here".
- [x] Company Admin is refused Companies, and still opens their product pages.
- [x] "Preview as a learner" opens the product's course.
- [x] Classic admin links stay under `/admin/classic`.

## 10. Playwright scenarios

Spec file: `frontend/e2e/F-22-routing.spec.js` (stubbed API).

## 11. Test results (filled in at close)

| Check | Result |
|---|---|
| `frontend npm run build` (no prototype code in `dist/`) | Passes; no prototype code in `dist/` |
| `frontend npm run build:staging` | Passes (prototype chunk present, as intended) |
| `frontend npm run test:e2e` (this spec + the stubbed suites) | F-22: 21 of 21. All stubbed suites (smoke, F-04/05, F-14 to F-17, F-19, F-22): 122 of 122. In the full run 111 passed and 11 failed while another session's Playwright run used the same `test-results` folder and dev server (missing trace files, timeouts); the 11 passed alone afterwards, one worker, own output folder |
| Manual run-through (roles checked) | Not done by hand; the stubbed spec drives Super Admin, Company Admin and learner in Chrome |

## 12. Left over

- Logging refusals to the Activity log (needs a backend endpoint).
- New-shell screens for Sign-up approvals and AI cost.
- Theme support (dark and light palettes) for the TrainIQ admin screens.
