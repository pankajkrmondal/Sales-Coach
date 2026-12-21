# G-07 · One Learning stage, drills and the role play chat in Practise

**Status:** Prototype done (approved by Sachin, 21 Dec 2026; built 21 Dec). Real app next, in its own plan · **Chat date:** 21 Dec 2026 · **Branch:** current branch (`harish-project-staging-v3`) · **Commit:** not committed

Proposal, design and approval: [WORK_LOG.md](../../WORK_LOG.md), "21 Dec 2026 · G-07 proposal". The design images are in [docs/g07-design/](../../g07-design/README.md).

## Progress

Updated as each step finishes. Status: Not started · In progress · Done · Blocked.

| # | Step | Status | Notes |
|---|---|---|---|
| 0 | Log the plan: this doc, FEATURES.md row, WORK_LOG.md entry | Done | 21 Dec |
| 1 | Three stages and the Learning group: selectors, menu, Home, wording, admin merged into Learning | Done | 21 Dec. `selectors.js` (`order`, `learn`, `stageKey`, `stageOf`), `ProtoShell.jsx` (group and sub-items), `tq.css`, `StageBoxes.jsx` (one Learning box; the old boxes commented out), `LearnerHome.jsx`, `LockedStage.jsx`, `data.js` (`STAGE_LABEL`, new `PART_LABEL`), `ui.jsx` `StagePill`, `AdminHome.jsx` (merged count), `ProtoChip.jsx`, `store.jsx` (log texts), and the wording in Settings, Go live, rules preview, Tracks, Start, Lesson, Quiz, Certification, Sales learning pages. Staging build passes |
| 2 | Topics have three steps; Try it leaves (commented out); See it points to the drill | Done | 21 Dec. `salesData.js` (`try` step commented out; each topic gets `drill.replies`; new `drillTitle`, `checkDrill`), `SalesSteps.jsx` (`TryIt` and `Feedback` commented out; new `StepChecks`, `ModelReply` for the drill), `SalesTopic.jsx` ("Try it out loud in Practise" note, See it goes to the quiz, an old `/try` link opens See it), `selectors.js` `salesView` (a done topic is Learn it + See it; old saved `try` left out), `store.jsx` (`SALES_STEP` try branch commented out), `SalesTraining.jsx` ("Hands-on practice is in Practise"), `SalesParts.jsx`, `data.js` demo seed, `Certification.jsx` certificate line. Staging build passes |
| 3 | Practise the basics: five drills, the drill chat and its feedback | Done | 21 Dec. New `pages/learner/Drill.jsx` (route `learn/practise/basics/:topicId`, locked until Practise opens) and `ChatParts.jsx` (buyer header, message, typing dots, reply box with the mic, shared with the role play). `salesData.js` (`drill.goal`, `lead`, `role`; `DRILL_MESSAGES`, `drillSteps`), `store.jsx` `DRILL_DONE` (keeps `learner.drills`, logs the drill and two AI calls, never touches readiness), `DATA_VERSION` 8 (and the seed's `version` in `data.js`), `data.js` (`drills` seed: two done at Practise, as on image 06), `Practise.jsx` "Practise the basics" list, `selectors.js` paths, `icons.jsx` `mic`, `tq.css`. Checked in a browser against images 06 to 08: a drill run saved 3 of 4 steps and left the skills unchanged. Staging build passes |
| 3a | Harish's check (21 Dec): the chevron on Learning in the menu did not collapse anything | Done | 21 Dec. `ProtoShell.jsx`: the chevron is now its own button ("Hide / Show the parts of Learning", `aria-expanded`) that hides and shows Product learning and Sales learning; while hidden, Learning is marked as the current page when one of its parts is. `NavItem` and `NavGroup` components; styles in `tq.css` |
| 4 | Practise by role: five role cards and the role play chat page (stages, sentiment, concerns) | Done | 21 Dec. New `roleplayData.js` (`ROLES`, scripts per buyer with stages and concerns, one hidden; `respond`, `concernReview`; the real app's stage help, tips, sentiment levels and 16-message cap) and `pages/learner/RoleplayRoom.jsx` (route `learn/practise/role/:roleId`: buyer header, four stage boxes, sentiment with "▲ That landed well / ▼ That cooled the buyer", concerns at the side, stage tip, pace tip at 4 messages left, like and dislike on the latest reply, End conversation with a confirm, scorecard with `CallResult` and the buyer concerns review; `CALL_DONE` as before). `data.js`: two new example buyers, Meera Iyer (CHRO) and Arjun Bhatia (COO). `Practise.jsx`: role cards with "Recommended for you", Certification card, new lead; "Recommended for you", "Other buyers" and the call pop-up commented out at the end of the file; an old `?buyer=` link opens the role page. `LearnerHome.jsx` and `ReviewView.jsx` link to the role page. `store.jsx` `BUYER_REPLY_RATED`. Image 09 shows "Kavita Rao" as the CFO; Kavita Rao is the company admin in the prototype, so the CFO is the existing buyer Nandita Kulkarni (same 60-person agency). Checked in a browser: a CFO conversation raised and settled all four concerns (one hidden), moved readiness 62% to 70% and logged the call and the rating. Staging build passes |
| 5 | Tests (F-18 update, new G-07 spec, builds), README, close the docs, Rohit handoff | Done | 21 Dec. F-18 spec: Try it left `takeSteps`, the new wording and counts (5 stage cards, 3 stages); each retired check stays as a "Retired by G-07" comment; the failed-quiz test gets `test.slow()`. New G-07 spec (7 tests) and Playwright project `g07-prototype`. Prototype `README.md` (stages, Sales learning, Practise, files). `ROHIT-HANDOFF.md` ask E. Results in section 11 |
| 6 | Harish's check (21 Dec): "there is no AI roleplay in prototype". The real Super Admin's AI buyers tab (F-25, G-03, G-04) in the prototype product page, look only: same screens, wording and example data; Save, Add, Approve, Retire and the AI runs only show a message | Done | 21 Dec. New `buyersData.js` (constants copied from the real `course/shared.js`, `buyers/setup.js` and the backend `productDefaults.js`; 15 example objections; `tabBuyers`: the five practice buyers from `BUYERS` with a mood, a short prompt and their role play concerns as hidden objections, plus three certification buyers for this tab only) and `pages/product/BuyersView.jsx` (Practise by role, AI buyers with Edit buyer and Add a buyer, Objections with search and category, What the AI builds buyers from). The "AI buyers" tab in `TrackStrip` (`TracksView.jsx`), `ProductPage.jsx` (`?view=buyers`, the real lead), "See every buyer on the AI buyers tab" in Review part 4. G-07 test 7. Checked in a browser: MeraWork (8 buyers, 211 objections) and the Example product (none yet); the prototype data is unchanged after every button; no console errors |

## 1. Goal

In the clickable prototype (`/prototype`), a learner has three stages instead of four:
- **Learning:** a menu group with Product learning and Sales learning.
- **Practise:** short AI chat drills ("Practise the basics") replace Try it. Practise by role uses five role cards and a full chat page.
- **Certification.**

Admins see the same three stages. This is the reference for the real app, which follows in its own plan.

## 2. Sources

- **Approved design:** canvas "G-07 · Learning and Practise: proposal for Sachin" (https://claude.ai/artifact/CsWuGyr32ZhLcn8YtdQQJQ), images 01 to 09 in `docs/g07-design/`.
- **Sachin's approval, 21 Dec (via Harish):** all six decisions as proposed, plus moving the role play concerns list to the side.
- **Harish's scope answers, 21 Dec:**
  - **Practise:** drills, plus the role play as the real app already has it, in the canvas look.
  - **Admin pages:** merged into Learning.
- **Prototype files:**
  - `selectors.js`: `stagesFor`, `stageOf`, `salesView`, `weekTiles`, `nextStepPath`, `recommendedBuyer`, `whyBuyer`.
  - `store.jsx`: `settle`, `SALES_STEP`, `SALES_QUIZ_SUBMIT`, `CALL_DONE`, `DEMO_STAGE`.
  - `salesData.js`: `TOPIC_STEPS`, `checkReply`, each topic's `tryIt`.
  - `data.js`: `STAGE_LABEL`, `BUYERS`.
  - `ProtoShell.jsx`, `ProtoChip.jsx`.
  - Learner pages: `LearnerHome`, `StageBoxes`, `LockedStage`, `SalesTraining`, `SalesTopic`, `SalesSteps`, `SalesParts`, `Practise`, `CallRoom`.
  - Admin pages: `AdminHome`, `TracksView`, `GoLiveView`, `RulesPreview`, `Settings`.
- **Real app, for the role play features:** `frontend/src/pages/learner/RoleplaySession.jsx`. Its stages and help text, the sentiment levels, the concerns strip and review, the pace tip, the mic and the 16-message cap (`config.limits.roleplayTurnCap`).
- **Backlog entry:** [FEATURES.md](../FEATURES.md)

## 3. Screens and states

### Menu (learner)
Home, then the **Learning** group, then Practise and Certification.
- **Learning:** links to the part the learner is on, ticked when both parts are done.
- **Product learning:** shown under Learning; left out when the learner has it switched off.
- **Sales learning:** shown under Learning; locked until Product learning is done; shows "3 of 5" while in progress; ticked when done.

### Stages
"Stage 1 of 3 · Learning", "Stage 2 of 3 · Practise", "Stage 3 of 3 · Certification". With Product learning switched off it is still 3 stages, and Learning holds only Sales learning.

The gates do not change:
- Sales learning opens after Product learning.
- Practise opens after both parts.
- Certification opens after the readiness target.

### Home
- Three stage boxes. The Learning box has two progress rows: Product learning (modules) and Sales learning (topics).
- The stage line, e.g. "You are in stage 1 of 3: Learning. Finish Sales learning to open Practise."

### Sales learning
- The same five topics and quizzes.
- "How a topic works" shows three steps (Learn it, See it, Quiz), with "Hands-on practice is in Practise".

### A topic
- **Steps:** Learn it, See it, Quiz. The quiz opens after See it.
- **See it:** ends with "Try it out loud in Practise". It links to the topic's drill when Practise is open; until then it says when the drill opens.
- **Old links:** the old Try it address goes to See it.

### Practise
1. **"Practise the basics"** (pills New and Warm-up): one row per topic. A row shows "Done · 3 of 4 steps" with Again, or Start. Drills can be done in any order.
2. **"Practise by role":** five role cards (CEO, CFO, CHRO, CIO/CTO, COO). The recommended one carries the "Recommended for you" pill and the why line.
3. **Your readiness, the calls table and the daily call limit:** as before.

The old "Recommended for you" card and "Other buyers" list are commented out.

### A drill (`/prototype/learn/practise/basics/:topicId`)
- **The chat:** the warm-up tag, "N of 6 messages", End drill, the chat, the topic's four steps and the Remember tip beside it, and the reply box with the mic.
- **The buyer:** opens with the topic's customer line and answers from a script. Its last reply ends the chat.
- **Feedback:** steps used (the word check `checkReply` stands in for the AI), the model reply, Try again and Next drill.
- **Readiness:** a drill never changes it.

### A role play chat (`/prototype/learn/practise/role/:roleId`)
A page, no longer a pop-up:
- **Header:** the buyer's name, role and company line, the Practice and mood tags, "N of 16 messages used" and End conversation (with a confirm).
- **The four stages:** each with the real app's help text.
- **Buyer sentiment:** shown with its change.
- **The chat:** like and dislike on buyer replies, and the reply box with the mic (shown only when the browser has speech-to-text).
- **Side panel:** the concerns and the stage tip.
- **Pace tip:** "N messages left: move to close", shown when 4 or fewer messages are left.

When the call ends:
- the scorecard;
- the "Buyer concerns review": settled, left open, or not uncovered, each with what would settle it;
- readiness and skills move, as with today's calls.

The prototype calls no AI, so the buyer follows a script and simple rules move the sentiment and the concerns.

### Locked and refused states
- **Practise locked:** "Practise opens when Learning is finished".
- **A drill or role play opened by its address while Practise is locked:** the locked page, and the attempt is logged.

### Admin (merged into Learning)
Stage labels say "Learning" for both parts:
- the Admin Home stage split (one Learning segment);
- the People stage pill;
- the Activity log.

Sales track and Go live texts say "Sales learning". The Prototype chip keeps two starting points, labelled "Learning: Product learning" and "Learning: Sales learning".

## 4. API
None. The prototype never calls the API.

## 5. Data changes
None in the database. Prototype state in localStorage:
- **New:** `learner.drills` (per topic: best, last, tries, when).
- **Unchanged:** `learner.sales.steps`. Old progress with `try` in it is read without harm.

## 6. Decisions
- **Sachin, 21 Dec:**
  - Learning is a menu group with two parts, and there are 3 stages.
  - Practise opens after both parts.
  - Try it becomes AI chat drills in Practise, chat only.
  - Drills are warm-ups that do not count towards readiness.
  - Try it leaves in the same release as the drills.
  - The role play concerns list moves to the side.
- **Harish, 21 Dec:**
  - Build in the prototype first.
  - Practise includes the role play as the real app has it, in the canvas look.
  - Admins see three stages.
- **Internal keys stay.** `learning` and `sales` stay as internal keys, and the URL `/prototype/learn/sales` stays: only what learners and admins see changes. This matches the plan for the real app, where the backend `sales` key and its gates stay.
- **The role play message cap is 16** (the real app's turn cap), not the prototype's old 12.
- **Certification calls keep the pop-up.** The canvas did not design them.

## 7. Agree with Rohit (learner side)
- **Prototype phase:** none. The prototype is not his code.
- **Real app:** the learner screens follow the G-07 prototype. This is added to [ROHIT-HANDOFF.md](../ROHIT-HANDOFF.md) at close.

## 8. Shared UI changes / heads-up
- **Prototype learner menu:** "Sales training" becomes "Sales learning", under a new "Learning" group.
- **Prototype admin stage names:** "Product learning" and "Sales training" merge into "Learning".
- **New prototype routes:** `learn/practise/basics/:topicId` and `learn/practise/role/:roleId`.

## 9. Acceptance criteria
- [x] The learner menu has the Learning group with Product learning and Sales learning, and every stage text says "of 3".
- [x] A topic has three steps, and its quiz opens after See it. Try it is gone from Learning and its code is commented out.
- [x] Practise stays locked until both parts of Learning are done, also when opened by address.
- [x] Practise shows Practise the basics, the five role cards, readiness and the calls table.
- [x] A drill runs to its feedback, is logged with an AI call, and leaves readiness unchanged.
- [x] A role play call raises and settles a concern, moves the sentiment, ends with the scorecard and the concerns review, and moves readiness.
- [x] Admin Home and People show Learning, Practise and Certification.
- [x] The production build has no prototype code, and the staging build passes.

## 10. Playwright scenarios
**Spec file:** `frontend/e2e/G-07-prototype-learning-practise.spec.js`. No backend: the prototype keeps its data in the browser. F-18 is updated to the new wording and three steps.

| # | Scenario |
|---|---|
| 1 | The menu group and "Stage 1 of 3" |
| 2 | A topic's quiz opens after See it |
| 3 | Practise is locked until both parts are done |
| 4 | A drill, from Start to feedback, with readiness unchanged |
| 5 | A role play: a concern raised and settled, the sentiment moving, the scorecard and review, readiness moving |
| 5b | A role play ended early: the pace tip, open and hidden concerns in the review, an old `?buyer=` link opening the role page |
| 6 | The admin stage split shows Learning, and an admin's preview drill saves nothing |
| 7 | Step 6: the AI buyers tab: the five roles, Rohan's Tough mood in Edit buyer, the look-only message on Save and Retire, the objection search and category, the eight presets built; the prototype data unchanged |

## 11. Test results (filled in at close)
| Check | Result |
|---|---|
| `backend npm run test:unit` | Not affected (prototype only) |
| `frontend npm run build` (no prototype code in `dist/`) | Pass. Built to a scratch folder, so `dist/` was not touched. The bundle has no prototype text: searched for "Practise the basics", `roleplayData`, "Hide the parts of Learning", "Nandita Kulkarni" |
| `frontend npm run build:staging` | Pass, after every step and at close |
| Playwright `g07-prototype` + `f18-prototype` | 15 of 15 pass (3.1 min, 2 workers), against the staging build served by `vite preview` |
| Playwright `smoke` + `f16-stubbed` | 12 of 12 pass, against the same build |
| Step 6 (AI buyers tab) | Playwright `f18-prototype` + `g07-prototype` (now 8 tests) + `smoke`: 21 of 21 pass (2.4 min, 2 workers) against the staging build. Staging and production builds pass; the production bundle has none of the tab's prototype text |
| Manual run-through (roles checked) | User (Asha) and Company Admin, in a browser, compared with images 03 to 09: the menu group folds; a drill saved 3 of 4 steps and left the skills unchanged; a CFO call settled four concerns (one hidden) and moved readiness 62% to 70%; Admin Home shows one Learning count. No console errors |

**How the tests were run (21 Dec).**
- **The machine was busy.** Two Vite dev servers of the V2 project (started 16 Dec, not this work) kept the CPU at about 80%.
- **On the Vite dev server**, pages often stayed blank or timed out while loading. These were timeouts, not wrong results. The specs were therefore run against the staging build: `vite build --mode staging`, then `vite preview` on port 5198, with `E2E_BASE_URL=http://localhost:5198 E2E_STUBBED=1`.
- **Why `E2E_STUBBED=1`:** without it, the sign-in setup loads `.env.e2e`, which sends the tests back to 5174 (see Left over).
- **Earlier runs on the same build:**
  - 14 of 15 twice. One run timed out F-18's failed-quiz test, which now has `test.slow()`.
  - The other run timed out G-07 test 6. Playwright's own 10-second wait there took 32 seconds, a sign that the runner itself was stalled. Repeated four times, test 6 passed 4 of 4.

## 12. Left over
- **The real app:**
  - the backend `drill` mode;
  - the Learning menu group;
  - three-step topics;
  - the Practise the basics band;
  - the role play concerns at the side.

  Its own plan comes after the prototype is reviewed.
- **AI buyers tab (step 6) is look only.** The learner side keeps its "Realistic buyer" tag; Rohan's Tough mood shows on the tab only. The three certification buyers (Devika Menon, Priya Nair, Imran Sheikh) are on the tab only: prototype certification calls still use the five practice buyers.
- **Certification calls** in the new chat look. Not designed yet. In the prototype they still open the call pop-up (`CallRoom.jsx`).
- **The CFO buyer's name.** Image 09 shows "Kavita Rao" as the CFO, but Kavita Rao is the company admin in the prototype. The prototype uses the existing buyer Nandita Kulkarni (the same 60-person agency). Change image 09 or the name, whichever Sachin prefers.
- **Test runs aimed at another port.** `e2e/auth.setup.js` loads `frontend/.env.e2e`, whose `E2E_BASE_URL` (5174) replaces the one given on the command line. A run with `E2E_BASE_URL` set therefore needs `E2E_STUBBED=1` (which skips the sign-in step) to reach its own server. Not changed here: it touches every live spec.
