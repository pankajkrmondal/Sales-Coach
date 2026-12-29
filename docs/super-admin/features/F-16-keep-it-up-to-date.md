# F-16 · Keep it up to date

**Status:** Done (stubbed checks; live run pending) · **Chat date:** 16 Dec 2026 · **Branch:** `feature/F-16-keep-it-up-to-date` · **Commit:** not committed

## 1. Goal
The Super Admin (and Company Admin / Product Manager for their products) handles every proposed change to a live product in one place: from the nightly website read or from a replaced document. They can have the AI draft new lesson text (with four presets), edit it, and approve or reject. Learners keep the current text until approval.

## 2. Sources
- Prototype: `frontend/src/prototype/` Keep it up to date view
- Backlog entry: [FEATURES.md](../FEATURES.md#f-16--keep-it-up-to-date) (conflict 7)
- Reuses: `lessonRevision.service.js`, `syncChanges.service.js`, the `lesson-revision` worker job

## 3. Screens and states
Product page, step "Keep up to date" (`?view=update`):
- **Your sources:** website pages checked nightly, last check, documents, link to Add (where a document is replaced).
- **Proposed updates:** per change: what changed (removed and added lines), lessons and questions it touches. Presets Shorter / Simpler words / Add a sales example / Match the website, plus a free note, start an AI rewrite of each flagged lesson. Each new text can be edited (Save changes) and left out (tick box). Approve, Reject, and Approve all.
- **Decided:** approved and rejected changes.
- States: loading, error, "Up to date" when nothing waits, "Writing…" while the AI works (polls every 4 s; approval is blocked meanwhile), "AI failed: edit by hand".
- G-06, package 3A (28 Dec): each document has its own Replace button, which asks first. "Approve all" and "Approve" publish only the lesson texts with a tick; the drafts without one are rejected with the decision. While the AI still writes one of them, the change cannot be approved. "Change text yourself" starts from the text that waits, and does not overwrite a text that changed meanwhile without saying so.
- Differences from the prototype: "Approve all" approves each change with its finished drafts, one by one; a failure is shown and the rest continue.

## 4. API
| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|
| `GET /admin/products/:productId/updates` | New | Content admins, scoped to the product | `{ sources, updates }`, newest first; each update carries its revisions |
| `POST /admin/content-updates/:id/revisions` | New | Content admins | `{ preset?, note?, lessonIds? }`; starts an AI revision per flagged lesson (202). Only an admin action starts it |
| `POST /admin/content-updates/:id/approve` | New | Content admins | `{ revisionIds }`; checks every revision first (all or nothing), approves them and the change, then rechecks the questions |
| `POST /admin/content-updates/:id/reject` | New | Content admins | Rejects the change and its draft revisions |
| `POST /admin/products/:id/documents` with `replaceId` | Existing, changed | Content admins | Keeps the document `url`; queues a `document-change` job instead of indexing |
| `POST /admin/content-updates/:id/review`, lesson-revision routes | Existing | unchanged | Old screens still use them |

## 5. Data changes
None. No Prisma change. `reviewContentUpdate` now takes a null organisation for a Super Admin (any company).

## 6. Decisions
- Presets are notes added to today's AI rewrite (as the backlog says): no new prompt, no new AI route.
- Approval is all or nothing: one blocked revision (for example a discount amount) stops the whole approval, so nothing is half done.
- The recheck runs inline after approval (about $0.001 per lesson). If it fails the approval stands and the response names the lessons (`recheckFailed`). Since G-06 (28 Dec 2026) all lessons are checked at the same time, for at most 40 seconds, and `recheck` says how many questions passed, need a look or still wait.
- A replaced document is proposed, not indexed: its chunks change only on approval. The `document-change` job reuses `queuePageChange`, the same path as a changed web page.

## 7. Agree with Rohit (learner side)
- After an approval, the revised lessons' questions are "unverified" and out of the quiz pool until rechecked; the pool can be smaller for a short time. Not yet discussed with Rohit.
- Since G-06 (28 Dec 2026): with fewer than 5 approved questions, learners read that the quiz is being updated, and the module is not complete until its quiz is passed. Before, a module without approved questions counted as finished.

## 8. Shared UI changes / heads-up
- A replaced document keeps its `doc://` reference (it used to take the new file name). No learner screen shows it.
- Told: *(fill in)*.

## 9. Acceptance criteria
- [x] One list of proposed and decided changes, newest first
- [x] AI revisions start only on an admin action, with four presets
- [x] Approve takes revision ids, approves change and revisions together, rechecks the questions
- [x] Replacing a document keeps its url and creates a proposed change
- [ ] Run against the real API, worker and AI (not done)

## 10. Playwright scenarios
Spec file: `frontend/e2e/F-16-keep-up-to-date.spec.js` (API stubbed, writes no data).
1. Sources, a proposed change and an empty Decided list
2. A preset and a note start the rewrite (request body checked)
3. A running rewrite blocks approval
4. Approve sends the id of the finished revision
5. Approve all approves each of two changes
6. Decided changes are listed

## 11. Test results
| Check | Result |
|---|---|
| `backend npm run test:unit` | 123 pass, 0 fail (7 new in `keepUpToDate.test.js`) |
| `frontend npm run build` (no prototype code in `dist/`) | Pass; no prototype file in `dist/assets` |
| `frontend npm run build:staging` | Pass |
| `frontend npm run test:e2e` (this spec + the full suite) | This spec: 6 of 6 pass (`E2E_STUBBED=1`, one worker). Full suite: not run (API not running) |
| Manual run-through (roles checked) | Not done |

## 12. Left over
- Live run: draft, edit, approve and recheck against a real product and worker; replace a document and see the change arrive.
- Full Playwright suite and a run against the real API.
- The Rohit item in section 7.
