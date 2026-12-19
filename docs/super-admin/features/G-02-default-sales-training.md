# G-02 · Default Sales training for every product

**Status:** Done, 19 Dec 2026 (design approved by Harish, 19 Dec: "G-02 Approved"; decisions 1 to 5 as recommended) · **Chat date:** 19 Dec 2026 · **Branch:** current branch (`harish-project-staging-v3`) · **Commit:** not committed

Part of the plan "Super Admin: what is left besides F-24" (19 Dec), with G-01, G-03, G-04 and G-05. F-21 step 6 already did the slug match, the read-only card on the Sales track and the "Sales calls" label. G-02 is only the default content.

## Progress

Updated as each step finishes. Status: Not started · In progress · Done · Blocked.

| # | Step | Status | Notes |
|---|---|---|---|
| 0 | Design (this doc) and approval | Done | 19 Dec: approved, decisions 1 to 5 as recommended |
| 1 | Log the plan: FEATURES.md row, WORK_LOG.md entry | Done | 19 Dec |
| 2 | Backend: the default content (`prisma/data/sales-training/default.js`) and the fallback in `salesContent.js` | Done | 19 Dec. Old `salesContentFor` commented out; `salesContent.test.js`: two retired assertions commented out and replaced; new `defaultSalesTraining.test.js` |
| 3 | Backend: `origin` in `GET /learn/programs/:id/sales` | Done | 19 Dec. `salesOrigin()` in `salesContent.js` |
| 4 | Frontend: the Sales track card says Default; the two learner lines name the product's sales team | Done | 19 Dec. `SalesTrainingSee.jsx` (pill and note by `origin`; a stub without `origin` reads as `file`); `salesTeam()` in `useSales.js`, used by `SalesHome.jsx` and `SalesMore.jsx`. Old lines commented out |
| 5 | Tests: unit, stubbed spec, earlier specs, both builds, read-only live check | Done | 19 Dec. Results in section 12 |
| 6 | Close: this doc, FEATURES.md, WORK_LOG.md, README heads-up log, ROHIT-HANDOFF.md | Done | 19 Dec. ROHIT-HANDOFF item 6 |

## 1. Goal

Every product gets the Sales training stage (stage 2 of 4) with no setup: product-neutral Sales basics with the product's name. MeraWork keeps its own content. The Super Admin sees on the Sales track which one a product has.

## 2. Sources

- Decision (Harish, 19 Dec, [WORK_LOG.md](../../WORK_LOG.md) "Plan to close the Super Admin path"): "Sales training: one product-neutral default for every product now. AI-written Sales training per product comes later."
- Code read on 19 Dec:
  - `services/learner/salesContent.js` `salesContentFor(product)`: the content whose `SLUG` matches the product, else `null`. Only `prisma/data/sales-training/merawork.js` exists.
  - With content, `progress.service.js` `programView` hides the Sales track modules (`kind: skills`) from learners and adds `sales` (topics passed). `roleplay.service.js` `roleplayGates`, `certificate.service.js` and `scoring/overview.service.js` then wait for Sales training before Practise, Certification and the learner's stage.
  - Learner pages (`pages/learner/sales/*`) read only `GET /learn/programs/:id/sales`. Two lines are written for MeraWork: `SalesHome.jsx:163` ("The final list comes from the MeraWork sales team.") and `SalesMore.jsx:72` ("…with input from the MeraWork sales team.").
  - Admin: `product/SalesTrainingSee.jsx` (F-21) shows the topics, "Preview as a learner" and "Set in a data file for now; editing comes with Tracks."
- Read-only look at the shared database (19 Dec): 8 products. Only MeraWork is live with learners (8 enrolled). The others are drafts: "QA Website Reader Check" (1 learner, 1 product module), "E2E Test Product" (2 learners, no live module) and 5 with no learners. So the default reaches nobody in the middle of a course.
- Backlog entry: [FEATURES.md](../FEATURES.md)

## 3. The default content

MeraWork's Sales basics teaches general sales skills, so its lessons and quizzes stay almost word for word. What is written for MeraWork (timesheets, payroll, billing, "Asha from MeraWork") is rewritten so it fits any product, with the product's name put in.

| Part | Default |
|---|---|
| Five topics, same order and ids | The words salespeople use · The steps of a sale · Asking good questions · Answering an objection · Agreeing the next step |
| Learn it | MeraWork's text. Topic 3's examples become "How does your team handle this today?" and "Do you use a tool for this?" (were about timesheets) |
| See it | Same customer lines where they are general ("Just show me the product."). The rest speak of a general benefit, because we do not know what each product does: time back from routine work, fewer mistakes, a clear picture |
| Try it | Same customer lines and three replies to pick from. The word lists that check a reply drop MeraWork's words (payroll, timesheets) and use general ones (save, time, fewer, faster, by hand). "Say who you are" and "Wait with the pitch" use the product's name |
| Quiz | MeraWork's 25 questions; topic 3's first question loses timesheets and Pune |
| Pass mark, steps, order rules | Unchanged: 80%, Learn it → See it → Try it → Quiz, topics in order |
| Calling and Emails (Beta) | The same previews, with a general example call ("This is Asha from <product>…") and an example email with placeholders ("[the problem they named]") |

Examples, for a product called Acme:
- Topic 1, See it, the customer: "What does Acme do for a team like mine?" Good reply: "Acme takes routine work off your team, so they get hours back every week. What takes your team the most time today?"
- Topic 2, Try it, the first reply to pick: "Thank you. This is Asha from Acme. We help teams like yours save time on routine work. How does your team handle it today?"

Every model reply uses all the steps its Try it checks. A unit test holds this, and also that the default has no "MeraWork", "timesheet" or "payroll" in it.

## 4. Screens and states

**Learners of every product other than MeraWork** (no new screens; Rohit's pages read the same API):
- A Sales training stage between Product learning and Practise: "Stage 2 of 4", the five topics, about an hour in all.
- Practise and Certification open only after Sales training, as for MeraWork today (`practice_requires_course` off still opens Practise early).
- The Sales track modules leave Product learning. Admins still see them in the Sales track.
- The Beta line names the product's own sales team: "The final list comes from the Acme sales team." MeraWork's learners see the same text as today.

**Super Admin, Sales track** (`?view=tracks&track=sales`, `SalesTrainingSee.jsx`):
- The card "What learners see in Sales training" now shows for every product, with a pill: **Default** or **Own content**.
- Default: "Every product gets this Sales training, with its name. Editing comes with Tracks." Own content (MeraWork): today's "Set in a data file for now; editing comes with Tracks."
- The band "Learners do not see these modules while the product has Sales training…" now shows for every product (no code change).

No change to Build, Review, Go live, Keep up to date or the prototype.

## 5. API

| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|
| `GET /learn/programs/:id/sales` | Existing, **adds `origin`** | learners (enrolled), admins preview | `available` is now true for every product. `origin`: `file` (its own content) or `default`. Additive |
| `GET /learn/programs/:id` | Existing | as today | `sales` is now set for every product; Sales track modules are left out for every product |

## 6. Data changes

- No schema change, no settings key, no AI call.
- New file `backend/prisma/data/sales-training/default.js`: `defaultSalesTraining(product)` builds the content in section 3 for one product's name, in the shape of `merawork.js` (`TOPIC_STEPS`, `SALES_CATEGORIES`, `BASICS`, `BETA_CATEGORIES`, `checkReply`), with `SLUG: null` and `ORIGIN: 'default'`.
- `salesContent.js` `salesContentFor(product)`: the product's own file by slug, else the default for that product. No product: still `null`. The old function is commented out with a "G-02 (19 Dec 2026) … RETIRED" note.
- `salesTraining.service.js` `salesView`: `origin`.
- Database backup: not needed.

## 7. Decisions (confirmed by Harish, 19 Dec: all as recommended)

1. **Every product without its own file gets it, including products added before G-02.** It is a fallback, like the G-03 defaults. Recommended: today it reaches no learner in the middle of a course (section 2). The alternative, only products added from now on, needs a saved flag per product.
2. **Content: MeraWork's Sales basics with the examples made product-neutral and the product's name put in** (section 3). Recommended. The alternative uses the product's "What the AI knows" in the examples, but it is often empty and is not checked; AI-written Sales training per product comes later (Harish, 19 Dec).
3. **The AI build is unchanged.** It still plans the Sales track's "skills" modules (about 2 per product), which are reviewed and approved like the others and stay hidden from learners, as agreed on 19 Dec ("Sales track modules hidden for every product"). Recommended: no build change just before G-05. The alternative tells the course plan to leave them out when the product has Sales training: less AI credit and review, but a new prompt version.
4. **The two learner lines name the product's sales team** instead of MeraWork's. Recommended: otherwise every other product's learners read "MeraWork sales team". Two lines in Rohit's pages; MeraWork's text is unchanged.
5. **No switch to turn Sales training off per product in G-02.** The per-team and per-person switches come with Tracks (17 Dec decision).

## 8. Agree with Rohit (learner side)

- `salesContent.js` and `salesTraining.service.js` (learner services): every product gets Sales training; `origin` in `GET /learn/programs/:id/sales`.
- `SalesHome.jsx` and `SalesMore.jsx`: one line each, the product's name in place of "MeraWork".
- Effect: learners of every product other than MeraWork get stage 2 before Practise, and lose the Sales track modules from Product learning.

**Told:** added to [ROHIT-HANDOFF.md](../ROHIT-HANDOFF.md), item 6, 19 Dec. Not sent yet; Harish sends it in one go.

## 9. Shared UI changes / heads-up

- `GET /learn/programs/:id/sales`: `available` for every product; new `origin`.
- Every product has four learner stages; Sales track modules are hidden from learners for every product.
- Sales track card: Default or Own content.
- `e2e/adminStub.js`: no change (its default stays `available: false`).

## 10. Acceptance criteria

- [x] A product with no file of its own gets the five topics and the Beta previews with its name, and no MeraWork words; MeraWork gets its file, also after a rename. Unit-tested.
- [x] Each default topic's model reply uses all its Try it steps; the first reply to pick uses more steps than the other two. Unit-tested.
- [x] `GET /learn/programs/:id/sales` gives `origin` `default` or `file`. Unit-tested.
- [x] The Sales track card shows Default with its note, or Own content with today's note. Stubbed Playwright.
- [x] The learner's Sales training page and a Beta preview name the product's sales team. Stubbed Playwright.
- [x] Read-only live check: the E2E Super Admin reads E2E Test Product's Sales training: available, `origin` `default`, its name in the text.
- [x] Unit tests, both builds and the stubbed Playwright suites pass.

## 11. Playwright scenarios

Spec file: `frontend/e2e/G-02-default-sales-training.spec.js` (stubbed API, project `g02-stubbed`).
1. Sales track of a product with the default: the card lists the five topics, the pill says Default, the note says "Every product gets this Sales training, with its name."
2. Sales track of MeraWork (`origin` `file`): Own content and today's note.
3. Learner Sales training page for a product called Acme: "The final list comes from the Acme sales team."
4. Learner Beta preview (Calling): "…with input from the Acme sales team."

## 12. Test results (filled in at close)

| Check | Result |
|---|---|
| `backend npm run test:unit` | 237 of 237 (new `defaultSalesTraining.test.js` 5; `salesContent.test.js` 5, two retired assertions commented out and replaced) |
| `frontend npm run build` (no prototype code in `dist/`) | Pass; no prototype code (built to a separate folder, not `dist/`, because another chat was building at the same time) |
| `frontend npm run build:staging` | Pass |
| Stubbed Playwright (this spec + all stubbed projects) | `g02-stubbed` 4 of 4. All stubbed projects except `g04-stubbed` (G-04 in progress in another chat), 3 workers: 183 passed, 8 failed in 21.3 minutes while the other chat ran Playwright on the same dev server. The 8 (F-17 3, F-21 2, F-23 1, G-03 2) passed alone with 1 worker: 8 of 8. None touches what G-02 changed |
| Read-only live check | The real `salesView` and `programView` on the shared database, as the E2E Super Admin. E2E Test Product: `origin` `default`, the five topics, "What does E2E Test Product do for a team like mine?", "Asha from E2E Test Product" in Calling, no MeraWork text, no quiz answers or model replies sent, no Sales track module in Product learning. MeraWork: `origin` `file`, unchanged |

## 13. Left over

- AI-written Sales training per product (Harish, 19 Dec: later).
- Editing Sales training, and the per-team and per-person stage switches: with Tracks.
- The course plan still writes Sales track modules that learners do not see (decision 3).
