# F-17 · Tracks pilot (Product knowledge × Sales)

**Status:** Built and tested with a stubbed API (16 Dec); live run and Rohit's answer pending · **Chat date:** 16 Dec 2026 · **Branch:** `feature/F-17-tracks-pilot` (not created) · **Commit:** not committed

## 1. Goal
A Super Admin sees a product as two tracks (Product knowledge and Sales), can add a Sales module (by hand or drafted by AI), and can move Sales modules up or down. Product knowledge stays read-only.

## 2. Sources
- Prototype: `frontend/src/prototype/pages/product/TracksView.jsx` (`TracksView`, `TrackStrip`), `pages/ProductPage.jsx` (`?track=` and crumbs), `data.js` (`TRACK_PURPOSES`, `pilotTracks()`), `selectors.js` `trackOf`, `pages/learner/CoursePanel.jsx` ("What learners see").
- Canvas board(s): Tracks (see [Sales-Coach-Design-Summary.md](../../Sales-Coach-Design-Summary.md))
- Backlog entry: [FEATURES.md](../FEATURES.md#f-17--tracks-pilot-product-knowledge--sales)

## 3. Screens and states
- **Track strip** on the product page: Product knowledge and Sales, with module counts.
- **Track view:** stages, modules table, Add and Move (Sales only), "What learners see".
- **Add a module:** title, kind, "AI drafts it" or "I'll write it", brief. AI path shows a busy state, polled through the job status.
- **January items:** "Add a track" and "From a template" are shown disabled, labelled January.
- **Refused:** Company Admin does not see Add or Move. Product knowledge shows no Add or Move.
- **Empty:** a Sales track with no modules shows an empty state and Add.
- **Pre-check first:** `SELECT kind, count(*) FROM modules GROUP BY kind` on MeraWork. Product knowledge = kinds `product` and `segment`; Sales = kind `skills`. Kinds come from AI outlines (`ai/schemas/courseOutline.js:4`), not from seed data.

## 4. API
| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|
| `POST /admin/programs/:id/modules` | New | Super Admin | `{ title, kind, how: 'ai'\|'hand', brief }`. Appends at max `sort_order` + 1. `ai` queues a `module-draft` job and returns 202 `{jobId}`. Starts as `draft`. Writes the activity log. |
| `POST /admin/modules/:id/move` | New | Super Admin | `{ direction: 'up'\|'down' }`. Swaps with the neighbour in one transaction. Sales track only. Writes the activity log. |
| `GET /admin/jobs/:jobId` | Existing | Admin roles | Polled for the AI draft. |

Backend pieces: a `module-draft` case in `workers/index.js` `runGenerateJob`; route `module_draft` in `config/aiRoutes.js`; prompt `ai/prompts/module_draft.v1.md`; a zod schema in `ai/schemas/`; every call through `callAI`. Copy the pattern of `outline.service.js` `composeReview` and `lesson.service.js` `composeLesson`.

## 5. Data changes
None to the schema. `@@unique([program_id, sort_order])` means a swap uses a temporary negative `sort_order` inside the transaction. Database backup: not needed. `db:push`: not needed.

## 6. Decisions
- Design only in this chat (Harish, 16 Dec), because F-14 (and F-13's remaining parts) are not Done.
- New modules start as `draft` and reach learners only after approval (F-14 `approveModule`).

## 7. Agree with Rohit (learner side) — blocking
`computeModuleStates` (`learner/progress.service.js:26-38`) locks every module after the first incomplete one. Appending only locks the new module. Inserting or swapping re-locks learners who finished later modules (their progress is kept).
- **Option A (proposed for the pilot):** append only, and Move allowed only before the module has learner progress. No learner code change.
- **Option B:** a completed module stays unlocked. Changes `computeModuleStates`; extend `learner.test.js`.
- Learners see groups in Learn (option A, agreed 15 Dec).
- Outcome: **Not answered yet.** Built to **Option A** (append only; a live module is never moved), so no learner code changed. If Rohit picks B, only the move rule and `computeModuleStates` change.

## 8. Shared UI changes / heads-up
None expected. If Option B is chosen, note the learner change in the README Heads-up log.
- Told: *(fill in)*

## 9. Acceptance criteria
- [x] F-14 is Done (`POST /admin/modules/:id/approve` exists).
- [ ] Rohit has answered the lock question. (Built to Option A meanwhile.)
- [ ] Track strip matches the module kinds for MeraWork and for the E2E product. Not run: needs the database (`SELECT kind, count(*) FROM modules GROUP BY kind`).
- [x] Add by hand creates a draft Sales module at the end (Playwright, stubbed). The AI path (`module-draft` job) is built but not run: no live API here.
- [x] Move up and down works and never breaks `sort_order` uniqueness.
- [x] Product knowledge has no Add or Move; Company Admin cannot call either endpoint.
- [x] Both endpoints write to the activity log.

## 10. Playwright scenarios
Spec file: `frontend/e2e/F-17-tracks-pilot.spec.js` (import from `e2e/fixtures.js`; E2E test company only; AI stubbed).
1. The track strip shows both tracks.
2. Add a Sales module by hand.
3. Move a Sales module up and down.
4. Product knowledge shows no Add or Move controls.
5. A Company Admin has no access to Add or Move.
6. "Add a track" and "From a template" are disabled.

Backend: `backend/src/tests/unit/tracks.test.js` (kind-to-track mapping, append position, swap including the unique key, permissions in the style of `roles.test.js`).

## 11. Test results (filled in at close)
| Check | Result |
|---|---|
| `backend npm run test:unit` | 128 pass, 0 fail (5 new in `tracks.test.js`) |
| `frontend npm run build` (no prototype code in `dist/`) | Built; only `Object.prototype` matches, no prototype files |
| `frontend npm run build:staging` | Built |
| `frontend npm run test:e2e` (this spec + the full suite) | F-17 spec 6 of 6 pass (project `f17-stubbed`). Whole suite: 30 pass, 28 fail, all in the F-01 and F-02 specs (same 28 as the F-14 run). |
| Manual run-through (roles checked) | Not done |

## 12. Left over
- Built: `services/course/tracks.service.js`, routes `GET /admin/programs/:programId/tracks` (extra, feeds the strip), `POST /admin/programs/:programId/modules`, `POST /admin/modules/:id/move` (Super Admin only), `module-draft` worker case, route `module_draft`, prompt `module_draft.v1.md`, schema `moduleDraft.js`; frontend `admin2/product/TracksView.jsx` and the strip in `ProductPage.jsx` (`?view=tracks&track=`).
- Not run live: the AI draft job, the kind counts for MeraWork, the activity-log rows, a manual role check.
- A module added by hand starts with one planned lesson named after the module; the AI draft replaces the lessons with 3 to 5 planned ones. Both then follow Approve plan, write lessons, Review (F-14).
- Move is refused for a live (published) module: that is Option A.
- "Add a track" and "From a template": January.
- Timeline: due 31 Dec; anything not done moves to January.
