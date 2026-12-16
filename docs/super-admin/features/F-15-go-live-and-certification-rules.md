# F-15 · Go live and certification rules

**Status:** Built, live run pending (not closed) · **Chat date:** 16 Dec 2026 · **Branch:** `feature/F-15-go-live` · **Commit:** not committed

## 1. Goal
A Super Admin sets the certification rules of a product, chooses which companies learn it, and clicks "Go live and send invitations". Company Admins see the rules read-only in Settings. Today "published" only lists a product on the sign-up page (conflict 4); go live makes the course reachable, enrolled and announced in one safe step.

## 2. Sources
- Prototype: `frontend/src/prototype/pages/product/GoLiveView.jsx` and `RulesPreview.jsx` (already ported to `pages/admin2/product/RulesPreview.jsx`); `selectors.js` rules; `store.jsx` `GO_LIVE`, `SETTINGS_SAVE`.
- Canvas boards: AdminGoLive, V2Rules.
- Backlog entry: [FEATURES.md](../FEATURES.md#f-15--go-live-and-certification-rules)
- Conflicts affected: 1 (hard-coded pass mark), 4 (published means little).

## 3. Screens and states
**Go live view** (replaces the placeholder at `ProductPage.jsx` `view === 'golive'`):
- Step is `build` or `review`: a band "Going live opens when all 4 parts of the review are approved" with a link to Review.
- Step is `ready`: rules form grouped by stage (Learning, Practise, Certification), rules preview card, "Who learns it" (companies chips, "Invite now" team picker), invitation email preview, and "Go live and send invitations" with a confirm modal.
- Step is `live`: same rules form with "Save rules" and the note "Changes apply from now on. A learner who has already finished a stage keeps it." Companies are changed in Companies. No go-live button.
- After go live: "{product} is live" card with "Keep it up to date" and "Preview as a learner".
- Errors: inline field errors; a failed go-live shows a plain message and nothing is changed (single transaction). Email failures show "Live. N invitations could not be sent: Send again from People."

**Differences from the prototype**
- Prototype "Readiness needed" is stored as `overall_pass_mark` (50–100). Prototype "Quiz pass mark" accepts 50–100 but the backlog restricts the quiz pass mark to 60, 80 or 100 (quiz size is 5, so any other value behaves like the next step up). The field is a 3-option select, not free text.
- "Certification calls to pass" is limited to 1–5 (`cert_required_personas`), the prototype uses the number of buyers.

**Settings (Company Admin):** read-only rules per live product (F-09 already shows a read-only list; it is wired to the real settings here).

## 4. API
| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|
| `PATCH /admin/products/:id/program-settings` | New | Super Admin | Zod: `pass_mark` in 60/80/100, `overall_pass_mark` 50–100, `strict_order` bool, `certificate_title` 1–200 chars, `min_practice_calls` 1–50 or null, `cert_required_personas` 1–5. Partial update merged into `programs.settings`. Writes an activity-log row (F-10). |
| `GET /admin/products/:id/program-settings` | New | Super Admin, Company Admin of an assigned company (read-only) | Returns the settings with today's defaults filled in. |
| `POST /admin/products/:id/go-live` | New | Super Admin | Body `{ organizationIds, inviteTeamIds?, settings? }`. One transaction: save settings, publish, `product_companies` (reusing `setProductCompanies` logic via a tx-aware helper), enrol learners of the chosen companies/teams (`enrollments.createMany skipDuplicates`). After commit: queue go-live and invite emails. Idempotent: a second call changes nothing and re-sends no email to anyone already notified. |
| Existing `PUT /admin/products/:id/companies` | Existing | Super Admin | Used by Companies (F-08); unchanged. |

"Published" definition for go live: the product `status = published` and every module `published` (F-14 will make this one call; until then Review's approvals produce the published modules).

## 5. Data changes
- No schema change. `programs.settings` JSON gains `min_practice_calls`. Defaults in `programDefaults.js` stay as today (80 / 80 / strict / 1 buyer).
- Notified-tracking for idempotency: `programs.settings.go_live = { at, by, notified_user_ids: [] }`, to avoid a new table. If the list grows large we move it to a table in January.
- Database backup: not needed (no schema change).

## 6. Decisions
- Pass mark: `quiz.service.js` reads `program.settings.pass_mark` (default 80) instead of the constant; `quizOverview`, `startAttempt` and `submitAttempt` already know the program. `QUIZ_PASS_MARK` stays as the fallback. (Needs Rohit.)
- `strict_order` is already read in `progress.service.js:111`; no code change, only the screen.
- `min_practice_calls` is stored and shown. Enforcement in `roleplayGates` is a small change in `roleplay.service.js` and is **proposed**, see section 7.
- Emails reuse F-11's `goLiveTemplate` (currently a stub) and `inviteTemplate`; go live fills in the template and wires the job.

## 7. Agree with Rohit (learner side) — blocking
1. `quiz.service.js` reads the pass mark from the program (backend, invisible except the mark itself).
2. The fixed 80 in the learner screens (`LearnerDashboard.jsx:16`, `RoleplayHub.jsx:190`, `:229`) should read the value the API returns (`passMark` is already in `quizOverview`).
3. Enforce `min_practice_calls` in `roleplayGates`? Yes / no.
4. Confirm `strict_order: false` is acceptable to show learners all modules open.

Until Rohit agrees, ship the Super Admin side and the backend settings, but keep the pass-mark select **read-only at 80** in the form (a "Coming soon" hint) so a saved value never disagrees with what learners see.

## 8. Shared UI changes / heads-up
- No menu or label changes. Learner screens change only after item 7 is agreed. Heads-up entry to add when closing: "Quiz pass mark now read from the program".
- Told: *(fill in)*.

## 9. Acceptance criteria
- [ ] `PATCH program-settings` rejects out-of-range values with a plain message and changes nothing; accepts valid ones and logs the change.
- [ ] Company Admin gets a 403 on PATCH and sees rules read-only in Settings.
- [ ] Go live on the E2E product: product published, owner + chosen companies assigned, E2E learners enrolled, go-live emails queued (redirected on staging).
- [ ] Running go live twice creates no duplicate enrolments and no second email.
- [ ] A failing step rolls everything back.
- [ ] Rules form validates inline; the preview matches the saved values.
- [ ] MeraWork's existing behaviour is unchanged (defaults).

## 10. Playwright scenarios
Spec file: `frontend/e2e/F-15-go-live.spec.js`. Writes stay inside the E2E test company.
1. Step `build`: Go live shows the band and link to Review.
2. Step `ready` (seeded): bad pass-mark / readiness / buyers / title show inline errors.
3. Save valid rules, reload: values persist.
4. Go live with the E2E company: confirm modal, "is live" card, E2E learner can open the course.
5. Second go live (API) is a no-op.
6. Company Admin: Settings shows the rules read-only; PATCH returns 403.
7. Live product: Save rules works; companies are changed in Companies.

Backend unit tests (`goLive.test.js`): rules validation table; idempotent go live (pure planner of enrolments and notifications); `quiz.service` uses the program pass mark.

## 11. Test results (filled in at close)
| Check | Result |
|---|---|
| `backend npm run test:unit` | 116 pass, 0 fail (new: `goLive.test.js`, 7 tests: rules table, defaults, merge, body, planner, quiz pass mark) |
| `frontend npm run build` (no prototype code in `dist/`) | Pass; no `PrototypeApp` chunk in `dist/` |
| `frontend npm run build:staging` | Pass |
| `frontend npm run test:e2e` (this spec + the full suite) | This spec: 6 of 6 pass with `E2E_STUBBED=1 npx playwright test --project=f15-stubbed --workers=1` (API stubbed, writes nothing). With parallel workers a cold Vite start left 3 specs on the spinner, so use one worker. The full suite was **not run**: it needs the API on the shared staging database. |
| Manual run-through (roles checked) | **Not done.** Still to check against the real API: Company Admin 403 on PATCH, go live on the E2E product, second go live a no-op, rollback. |

## 12. Left over
- **What was built:** `goLive.service.js` (rules schema, defaults, merge, pure planner, go live in one transaction); routes `GET`/`PATCH /admin/products/:id/program-settings` and `POST /admin/products/:id/go-live`; `programPassMark()` in `quiz.service.js` (80 when unset); `product/GoLiveView.jsx`; Company Admin Settings reads the real rules.
- **Differences from the design:** emails are sent in the request right after the commit, not through a queue (there is no email queue yet; failures are counted and shown as "N invitations could not be sent"). Only the members of the chosen invite team are emailed; every active learner of the chosen companies is enrolled. The quiz pass-mark select is disabled (shows the saved value); the form never sends `pass_mark` until Rohit agrees item 7.
- **Rohit (item 7), still open:** `quiz.service.js` now reads the program pass mark; learner screens still show a fixed 80; `min_practice_calls` is stored and shown but not enforced.
- F-11 is still Parked (email testing pending). Go live works without email (it reports "invitations not sent") but the full acceptance needs F-11 verified first.
- Bulk CSV invitations and a "re-send go-live to a new company" flow: January.
