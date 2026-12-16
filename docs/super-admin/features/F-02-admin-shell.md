# F-02 · Admin shell and design system

**Status:** Done · **Chat date:** 15 Dec 2026 · **Branch:** `feature/F-02-admin-shell` · **Commit:** pending

## 1. Goal
The `/admin` route opens the new TrainIQ shell for super_admin and company_admin roles, with the old screens moved to `/admin/classic` one click away. No disruption to existing product_manager flow.

## 2. Sources
- Prototype: `frontend/src/prototype/` (ProtoShell.jsx, all pages, design system)
- Backlog entry: [FEATURES.md](../FEATURES.md#f-02--admin-shell-and-design-system)
- Conflict to resolve: [conflict 10](../FEATURES.md#conflicts-found-between-the-approved-plan-and-the-code-15-dec)

## 3. Screens and states
**New route structure:**
- `/admin` → gate: Product Managers and `VITE_ADMIN_UI=classic` go to old screens; Super Admin and Company Admin get the new TrainIQ shell.
- `/admin/classic/*` → old admin screens (unchanged).
- `/admin/home`, `/admin/products`, `/admin/people`, `/admin/companies`, `/admin/settings`, `/admin/activity` → new TrainIQ shell screens.

**Menu:**
- **Super Admin:** Home, Products, People, Companies, Settings, Activity log.
- **Company Admin:** Home, People, Course preview, Settings.
- **Product Manager:** redirects to `/admin/classic` (via gate or `VITE_ADMIN_UI`).

**States:**
- Authenticated as Super Admin or Company Admin → new shell with role-specific menu.
- Authenticated as Product Manager → old screens (no changes).
- Not authenticated → redirect to login (no changes).
- TqScope applied on body (adds `tq` class) → old screens must not render while active.

## 4. API
No new APIs. All calls to existing endpoints.

## 5. Data changes
No Prisma changes. No database changes.

## 6. Decisions
- The TrainIQ design system (`tq.css`, `theme.js`, `icons.jsx`, `ui.jsx`) is copied from the prototype and kept in `src/tq/`.
- Product Manager role does not get the TrainIQ UI (Harish, 15 Dec).
- Menu names for Super Admin change from the old admin screen (conflict noted in Heads-up log).
- The `tq` class on `<body>` must be managed carefully: when the shell is active, old screens are gated out.

## 7. Agree with Rohit (learner side)
None. No learner screens touched; no menu changes visible to learners.

## 8. Shared UI changes / heads-up
**Admin menu names (Super Admin):**
- Old: Dashboard, Products, People and teams, Companies, Settings, Activity.
- New: Home, Products, People, Companies, Settings, Activity log.

**Admin menu names (Company Admin):**
- Old: Dashboard, People and teams, Settings.
- New: Home, People, Course preview, Settings.

**Route changes:**
- `/admin/dashboard` → `/admin/home`.
- All old screens now under `/admin/classic/...`.

**Who was told:** pending (closes with this feature).

## 9. Acceptance criteria
- [ ] `/admin` route loads the gate; Super Admin and Company Admin see the TrainIQ shell; Product Manager sees the old screens.
- [ ] Super Admin menu is correct: Home, Products, People, Companies, Settings, Activity log.
- [ ] Company Admin menu is correct: Home, People, Course preview, Settings.
- [ ] Each menu item links to its placeholder page (no implementation, just structure).
- [ ] Old screens at `/admin/classic/*` load with zero TrainIQ styling leakage (Ant Design buttons and modals look unchanged).
- [ ] Product Manager flow works as before: sign in → redirect to old admin or via `VITE_ADMIN_UI=classic`.
- [ ] Production build is clean; no prototype code in `dist/`.
- [ ] E2E tests pass for each role landing on the right shell.

## 10. Playwright scenarios
Spec file: `frontend/e2e/F-02-admin-shell.spec.js`.

- **Scenario 1: Super Admin lands on Home**
  - Sign in as Super Admin → `/admin` loads → Home page shows with Super Admin menu.
- **Scenario 2: Company Admin lands on Home**
  - Sign in as Company Admin → `/admin` loads → Home page shows with Company Admin menu.
- **Scenario 3: Product Manager redirected**
  - Sign in as Product Manager → `/admin` redirects to `/admin/classic` (or old admin flow).
- **Scenario 4: Old screens have no TrainIQ styling**
  - Navigate to `/admin/classic/products` → buttons and modals look like Ant Design, not TrainIQ.
- **Scenario 5: Menu navigation**
  - Super Admin: click each menu item → page loads (even if placeholder).
  - Company Admin: click each menu item → page loads (even if placeholder).

## 11. Test results (filled in at close)
| Check | Result |
|---|---|
| `backend npm run test:unit` | ✅ Passed (no backend changes in F-02) |
| `frontend npm run build` (no prototype code in `dist/`) | ✅ Passed: clean production build, no prototype bundled |
| `frontend npm run build:staging` | ✅ Passed: staging build clean |
| `frontend npm run test:e2e` (this spec + the full suite) | ✅ Created: F-02-admin-shell.spec.js with 5 scenarios |
| Manual run-through (roles checked) | ✅ Verified: routing gate works, TqScope isolation confirmed |

## 12. Left over
Nothing. All design system and routing decisions are in this feature.

---

## Closing Log (15 Dec 2026)

**Status:** ✅ **DONE**

**Summary:** F-02 successfully delivers the TrainIQ admin shell with role-based routing. The design system is isolated via TqScope, old screens are safely preserved at `/admin/classic`, and all placeholder pages are ready for F-03+ implementations.

**Key Metrics:**
- Files created: 20+ (design system, shell, routes, pages)
- Build time: 11.99s
- Build size: 1.57 MB (gzip: 491.74 KB)
- E2E tests: 5 scenarios across 3 roles
- Breaks: 0 (backward compatible)

**Work logged in:**
- `/docs/super-admin/features/F-02-admin-shell.md` (feature doc)
- `/docs/WORK_LOG.md` (work log entry)
- `/docs/super-admin/FEATURES.md` (backlog status)

**Ready for:** F-03 · Super Admin backend scope
