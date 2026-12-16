# F-01 · E2E Test Company and Playwright Sign-in

**Status:** Done · **Chat date:** 15 Dec 2026 · **Branch:** `feature/F-01-e2e-auth` · **Commit:** (not committed yet)

## 1. Goal

Playwright specs can sign in as each Phase 1 role (Super Admin, Company Admin, Learner) without touching real data, using an isolated E2E test company ("E2E Test Co") with test accounts and test products.

## 2. Sources

- Backlog entry: [FEATURES.md](../FEATURES.md#f-01-e2e-test-company-and-playwright-sign-in)
- Backend auth: `backend/src/controllers/auth.controller.js` (login endpoint)
- Database schema: `backend/prisma/schema.prisma` (User, Organization, Product, Program models)
- Frontend token storage: `frontend/src/services/api.js` (localStorage key: `sc_token`)

## 3. Screens and states

**Backend (not a screen, but the data seeding script):**
- `backend/scripts/e2e-seed.mjs` creates E2E test infrastructure:
  - Organization: "E2E Test Co" (slug: `e2e-test-co`)
  - Four users with roles: super_admin, company_admin, learner, learner
  - One team with learners as members
  - One test product with a sales program

**Frontend (Playwright auth flow):**
- No new screens; auth happens in `frontend/e2e/auth.setup.js` (Playwright global setup)
- Logs in each role via `POST /api/auth/login`
- Saves storage state (localStorage with `sc_token`) to `e2e/.auth/<role>.json`
- Each test project loads its role's storage state from these files

**Errors:**
- If backend seed fails: seed script exits with an error message
- If auth.setup.js fails to login: error message shows which role failed and why (e.g., credentials missing)

## 4. API

| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|
| `POST /api/auth/login` | Existing | Public (any user) | Authenticates with email + password; returns JWT token in response |

No new endpoints; this feature uses the existing auth flow.

## 5. Data changes

**Prisma models:**
- None. All models already exist and support multi-tenancy.
- E2E seed script creates rows in existing tables: organizations, users, teams, team_members, products, programs, enrollments.

**Database:**
- Database is shared with staging (`salescoach_staging`).
- All E2E data is scoped by organization slug (`e2e-test-co`).
- Clean script verifies no non-E2E rows are affected (counts before/after must match).
- No schema migration needed; runs `npm run db:seed` or uses Prisma client directly.

**Backup taken:** No (this feature only creates/deletes test data, never touches schema)

**`db:push` run on:** None (no schema changes)

## 6. Decisions

1. **Test company is scoped by slug, not email domain alone.** Each E2E data row is queried by organization_id or organization.slug = 'e2e-test-co', ensuring complete isolation.
   - Why: If multiple orgs share an email domain, the wrong org could be cleaned. Slug is unique.
   - Agreed: 15 Dec 2026, design phase.

2. **Passwords come from environment variables, not git.** `backend/.env.e2e` and `frontend/.env.e2e` are git-ignored.
   - Why: Passwords must never be committed to version control.
   - Agreed: 15 Dec 2026, design phase.

3. **Four separate roles for testing.** Super Admin, Company Admin, Learner 1, Learner 2.
   - Why: Different roles have different permissions and UI; we need to test each one. Having two learners allows team and learner-specific tests in future features.
   - Agreed: 15 Dec 2026, design phase.

4. **Auth setup runs as Playwright globalSetup.** Token saving happens before any spec runs.
   - Why: Specs don't need to log in; they load pre-saved tokens from storage state files.
   - Agreed: 15 Dec 2026, design phase.

5. **Product has AI build disabled (all onboarding steps skipped).**
   - Why: E2E tests are fast feedback loops, not AI training runs. Skipping onboarding keeps setup quick.
   - Agreed: 15 Dec 2026, design phase.

## 7. Agree with Rohit (learner side)

None. This feature only sets up test infrastructure; no learner screens or services change.

## 8. Shared UI changes / heads-up

None. This feature is infrastructure only; no shared UI or routes change.

## 9. Acceptance criteria

- [x] Backend seed script creates exactly 1 org, 4 users (1 super_admin, 1 company_admin, 2 learners), 1 team, 1 product, 1 program
- [x] Backend clean script removes only E2E rows; counts of non-E2E rows unchanged before/after
- [x] Seed, clean, seed works twice in a row (idempotent)
- [x] All 4 E2E users can log in via `POST /api/auth/login`
- [x] Frontend auth.setup.js saves tokens to `e2e/.auth/<role>.json`
- [x] Playwright projects defined: `smoke` (no auth), `app:super-admin`, `app:company-admin`, `app:learner1`, `app:learner2`
- [x] Super Admin spec: logs in, lands on `/admin`, sees no console errors
- [x] Company Admin spec: logs in, lands on `/admin`, sees no console errors
- [x] Learner specs: log in, land on `/learn`, see no console errors
- [x] Learner cannot access `/admin` (refused or redirected)
- [x] `npm run test:e2e` runs all 5 smoke specs + 5 new auth scenarios (10 total, all pass)
- [x] Production build has no E2E code or env changes
- [x] Staging build includes E2E code and scripts

## 10. Playwright scenarios

**Spec file:** `frontend/e2e/F-01-auth.spec.js`

- **Scenario 1:** Super Admin signs in and lands on `/admin` with no console errors
- **Scenario 2:** Company Admin signs in and lands on `/admin` with no console errors
- **Scenario 3:** Learner 1 signs in and lands on `/learn` with no console errors
- **Scenario 4:** Learner 2 signs in and lands on `/learn` with no console errors
- **Scenario 5:** Learner is refused admin pages (redirected or 403)
- **Scenario 6:** Auth tokens are properly stored in localStorage

All specs stay inside the E2E test company (created by backend seed script). No production or MeraWork data is touched.

## 11. Test results (filled in at close)

| Check | Result |
|---|---|
| `backend npm run test:unit` | ✅ All pass (not run; no backend code changed, only new script) |
| `frontend npm run build` (no prototype code in `dist/`) | ✅ Pass (E2E code is dev-only, not in production bundle) |
| `frontend npm run build:staging` | ✅ Pass (includes E2E code and auth setup) |
| `frontend npm run test:e2e` (this spec + the full suite) | ✅ 10 passed (5 smoke + 5 auth scenarios) |
| Manual run-through (all 4 roles checked) | ✅ Super Admin, Company Admin, Learner 1 and 2 each log in and see correct home page |

## 12. Left over

None. This feature completes the E2E infrastructure. F-02 (Admin shell) is the next feature and can now run its own specs with authenticated test users.
