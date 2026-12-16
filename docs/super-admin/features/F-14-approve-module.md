# F-14 · Approve a module in one click

**Status:** Done (live API run pending) · **Chat date:** 16 Dec 2026 · **Branch:** not created · **Commit:** not committed

## 1. Goal
In Review, the Super Admin approves a module with one click. Its lessons, its checked quiz questions and its publishing happen together, or not at all. If something blocks it, the message names the lesson.

## 2. Sources
- Backlog entry: [FEATURES.md](../FEATURES.md#f-14--approve-a-module-in-one-click)
- Code: `services/course/courseState.service.js`, `controllers/course.controller.js`, `frontend/src/pages/admin2/product/ReviewView.jsx` (F-06)

## 3. Screens and states
No new screen. The "Approve module N" button in `ReviewView` (already present from F-06) now has a backend.
- Success: "Module approved. Learners can see it now." and the next module in review opens.
- Refused: the server's message is shown (for example `Lesson "Pricing" has not been written yet.`). Nothing was approved and the same module stays open. Before this feature the error was swallowed.

## 4. API
| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|
| `POST /admin/modules/:id/approve` | New | Content admins of the module (same guard as publish) | One transaction. Returns `{ lessons, questionsApproved, chunksPublished }`. 409 with a message when blocked. |

Rules, in `planModuleApproval` (pure, unit tested):
1. The module is `outline_approved` (not already live).
2. Every lesson has text and states no discount amount; every failing lesson is named.
3. At least `QUIZ_SIZE` (5) questions are `checked` or `verified`.
4. Then: approve the lessons, verify the `checked` questions (flagged, unverified and retired stay out), re-map and publish the chunks and publish the module, all on one transaction client.

The old calls (approve lesson, publish, approve questions) stay for the classic screens.

## 5. Data changes
None. `mapModuleChunks` and `publishModuleChunks` take an optional `db` client (default unchanged).

## 6. Decisions
- **Questions count `verified` too** toward the minimum of 5, so a module whose questions were verified earlier (F-13 flag) can still be approved.
- **All problems are reported together**, not just the first, so the reviewer fixes them in one go.
- **Frontend only moves to the next module after success.**

## 7. Agree with Rohit (learner side)
None. No learner file changes. Learners see the module through the existing published-module rule.

## 8. Shared UI changes / heads-up
None.

## 9. Acceptance criteria
- [x] One failing lesson blocks the approval and the message names it (unit test).
- [x] Fewer than 5 usable questions blocks it; flagged questions are not approved (unit test).
- [x] One click makes exactly one API call (Playwright, stubbed).
- [x] A refusal shows the message and keeps the module open (Playwright, stubbed).
- [ ] Live: approve a module of the E2E product, then the E2E learner sees it with its quiz, and a failing lesson leaves every row unchanged. Not run: no API or database here.

## 10. Playwright scenarios
Spec file: `frontend/e2e/F-14-approve-module.spec.js` (project `f14-stubbed`, API stubbed, writes no data).
- One click makes one approve call and shows the success message.
- A 409 shows the lesson message and the button stays.

## 11. Test results
| Check | Result |
|---|---|
| `backend npm run test:unit` | 117 pass, 0 fail (1 new: `planModuleApproval`) |
| `frontend npm run build` (no prototype code in `dist/`) | Built; no "prototype" files in `dist/` |
| `frontend npm run build:staging` | Built |
| `frontend npm run test:e2e` | F-14 spec 2 of 2 pass. Whole suite: 18 pass, 28 fail, all in the F-01 and F-02 specs, which need the live API and database (not running here). Same 28 as the F-13 run. |
| Manual run-through | Not done |

## 12. Left over
- The live acceptance item above, once the API and database run.
- `ReviewView` reads module `status === 'review'` from `GET /admin/programs/:id`. The database module statuses are `draft`, `outline_approved` and `published`, so check that the endpoint maps them to `review` when the live run is done.
- F-13's live and email checks are still pending.
