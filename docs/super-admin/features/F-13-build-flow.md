# F-13 · Build flow: one pause, emails, quiz before live

**Status:** Parked: testing pending (built and live-checked; AI question build and email delivery untested) · **Chat date:** 16 Dec 2026 · **Branch:** not created · **Commit:** not committed

## 1. Goal
For a **new** product, the Super Admin pauses once, to approve the course plan. After that the build carries on by itself: lessons, then quiz questions written and checked, then the module waits in Review. The person who started the build gets an email when the plan is ready and when the review is ready. MeraWork's flow does not change.

## 2. Sources
- Backlog entry: [FEATURES.md](../FEATURES.md#f-13--build-flow-one-pause-emails-quiz-before-live), conflicts 2 and 3
- Code: `services/course/academy.service.js`, `services/quiz/questionPool.service.js`, `controllers/course.controller.js`, `services/email/templates.js` (F-11)

## 3. Screens and states
No new screen. `BuildView` (F-05) already polls the academy, so after "Approve course plan" it shows "Writing" with no extra click. Not yet checked in a browser.

## 4. API
| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|
| `POST /admin/programs/:id/outline/approve` | Existing, changed | Admins of the program | Response gains `academy: { started, jobId?, estimate?, reason? }`. It starts the academy only when the program has `questions_before_live`. A failed start (budget, credit, queue) never undoes the approval. |
| `POST /admin/modules/:id/questions/build` | Existing, changed | same | No longer needs the module published when the flag is on |
| `POST /admin/modules/:id/questions/approve` | Existing, changed | same | Same |
| `POST /admin/questions/:id/status` | Existing, changed | same | `verified` no longer needs the module published when the flag is on |
| `PATCH` lesson content | Existing, changed | same | A changed text sends the lesson's `checked` and `verified` questions back to `unverified`, and checks them again at once; the answer has `recheck` (G-06, 28 Dec 2026; before that, only `checked` ones, for the next build) |

## 5. Data changes
No schema change. New program setting `questions_before_live: true`, set by `defaultProgramSettings` (new products only). Programs without the key (MeraWork, the E2E seed) behave as before. Backup: not needed.

## 6. Decisions
- **The flag lives in `programs.settings`.** One place, set at creation, so existing products are untouched.
- **Questions are written from lessons that have text,** not only approved ones (conflict 2). `lessonContext`, `buildModulePool`, `approvePool`, `setQuestionStatus` and the controller's `buildQuestions` each allow this when the flag is on and the module is not yet published.
- **Verified before published is safe:** learners only see published modules.
- **A run that writes lessons plans again** before the question step (`runAcademyJob`), because the first plan could not know which lessons would have text.
- **Auto-start is limited to the flag.** Approving the plan on MeraWork or a classic-flow product spends nothing.
- **Emails go to the person who started the build,** best effort. A mail error is logged and never fails the build. New `buildNotify.service.js`; the F-11 stub templates are used. Plan ready is sent when the outline is written. Review ready is sent when a run ends with only approvals left and no failures.
- **Brand in the emails is still "Sales Coach"** (L-01 is parked).
- **Conflict 3 (objections and AI buyers for new products) is not part of this feature.** It stays with F-05 and is not changed here.

## 7. Agree with Rohit (learner side)
None. No learner screen or service changes.

## 8. Shared UI changes / heads-up
None.

## 9. Acceptance criteria
- [x] `defaultProgramSettings` sets the flag; programs without it do not read as on.
- [x] Planner, flag on: pools are planned for lessons with text before the module is published; stages go lessons → questions → review.
- [x] Planner, flag off: unchanged (existing tests still pass).
- [x] Both email templates carry product, company and link.
- [x] Approving the plan starts the academy (flag on). 
- [ ] The AI writes and checks the questions before publish, and the module reaches Review. Blocked by the OpenRouter credit floor.
- [x] Flag off: approving a plan starts nothing.
- [ ] Plan-ready and review-ready emails arrive. Blocked by the expired Microsoft client secret.

## 10. Playwright scenarios
No Playwright spec: F-13 changes no screen. The API checks are in `backend/scripts/f13-live-check.mjs`. Still to look at in a browser: after "Approve course plan", the Build card shows "Writing" without another click.

## 11. Test results (16 Dec)
| Check | Result |
|---|---|
| `backend npm run test:unit` | 116 pass, 0 fail (7 new F-13 tests in `academy.test.js`) |
| Live check, `backend/scripts/f13-live-check.mjs`, inside E2E Test Co, throw-away products deleted afterwards | **6 of 6 run checks pass.** New program has the flag; approving the plan starts the academy (estimate $0.10); approving questions before publish works; a lesson edit sends checked questions back to unverified; with the flag off, approving the plan starts nothing and building questions before publish is refused (409). |
| AI writing questions before publish (the real build) | **Not tested.** The run was refused by the OpenRouter credit guard: $8.69 left, the job needs $0.10 plus the $10 floor. Questions were put in by hand for the approve and edit checks. |
| Emails, `backend/scripts/f13-email-check.mjs` | **Not delivered.** The code path runs and fails safely (warning in the log, build unaffected; no recipient gives `sent: false`). Microsoft rejects the mail app: its client secret has expired (AADSTS7000222). Needs a new secret in Azure. |
| `frontend npm run build` / `build:staging` | Not run: no frontend change |
| `frontend npm run test:e2e` (whole suite) | 16 pass, 28 fail. All 28 are in `F-01-auth` and `F-02-*` specs (F-01 runs under all four role projects, so most of its failures are the wrong role; the F-02 ones time out waiting for page elements). No F-13 code touches the frontend, and I did not investigate them. No F-13 Playwright spec: F-13 has no screen change. |

**Found while testing (not caused by F-13)**
- The `activity_log` table (F-10) does not exist in this database, so `POST /admin/products` returns 500 after it has already created the product. F-10 is marked Done but its schema was never pushed here. Needs `db:push` (additive, backup first) on the shared staging database.
- `products.controller.js` had a duplicate `goLive` name that stopped the API starting. I renamed the import alias to `goLiveSvc` (no change in behaviour). F-15 is also working in that file, so check it still matches.
- The database ran out of connection slots at one point, from the many dev processes sharing it.

## 12. Left over
- Run the acceptance items above once `products.controller.js` starts again.
- F-14 replaces the separate approvals with one call. Until then a reviewer approves lessons, questions and the module separately.
- Done with G-06 (28 Dec 2026): after an edit, the lesson's verified questions are checked again too.
