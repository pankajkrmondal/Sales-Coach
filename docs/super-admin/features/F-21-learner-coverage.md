# F-21 · Everything a learner sees, set from the product page

**Status:** Done (19 Dec) · **Chat date:** 18 Dec 2026 · **Branch:** current branch (`harish-project-staging-v3`) · **Commit:** not committed

## Progress

Updated as each step finishes. Status: Not started · In progress · Done · Blocked.

| # | Step | Status | Notes |
|---|---|---|---|
| 0 | Log the plan: this doc, FEATURES.md row, WORK_LOG.md entry | Done | 18 Dec |
| 1 | Product facts ("What the AI knows") on Add and Edit product | Done | `ProductForm.jsx`: three optional fields under Advanced ("What the product is", "Pricing rule", "Top competitors"), checked against the API's limits; sent only when changed (on Add, only when typed). `addProduct.js` `saveFacts`: `PUT .../settings` with `{ facts }` only, after the product is saved and before the build starts; a failure is reported and the build still starts. `AddedView.jsx` passes `setup.settings.facts`. New `F-21-learner-coverage.spec.js` (project `f21-stubbed`): 5 of 5. Stubbed F-04 + F-05: 34 of 34 (unchanged) |
| 2 | Customers (buyer roles) in Review part 2 | Done | New `product/ReviewCustomers.jsx`: each customer with its kind (Role, Industry, Company size…), summary, status (Approved, Needs your review, Not written yet), "Show the profile" and Approve (`POST /admin/segments/:id/approve`, written drafts only, only when the product can be edited). The part's one button "Approve customers and objections" now approves the customers waiting too, after the objections ("Approve the customers" when only they wait); the checklist note counts them. The part's "done" rule is unchanged. `adminStub.js` answers `GET .../segments` and `.../certificates` (empty by default). Stubbed F-21: 10 of 10. F-19: 41 of 41 (a first run had the 5 Company Admin tests refused while F-22, in the same tree, briefly made product pages Super Admin only; F-22 then reopened them) |
| 3 | Add a buyer (Beta) in Edit course | Done | New `course/AddBuyer.jsx`, opened by "Add a buyer" (Beta tag) on the AI buyers card, for the Super Admin only and not when read only. Role required; Industry, Company size, Team setup, Main need offered only from approved customers (`options` of `GET .../personas`); optional employees (2 to 200,000), Certification switch, note to the AI (up to 1,000). Says it uses AI credit (about $0.12) and takes about a minute; 5-minute request limit. `POST /admin/products/:id/personas`; the draft then opens in the buyer editor to approve. A refusal (for example "The objection library needs at least 3 approved items first.") keeps what was typed. Cancel with something typed asks first. With no approved role, the form says to approve one in Review part 2. Fixed on the way: `BuyerEditor.jsx` list fields had no React `key` (console warning). Stubbed F-21: 17 of 17; F-19: 41 of 41 (3 lesson tests time out under load with 3 workers and pass on their own) |
| 4 | Practise and certificate switches on Go live | Done | **Changed from the plan:** the two switches are part of the certification rules (`goLive.service.js` `rulesSchema`, `RULE_KEYS`, `effectiveRules`: `practice_requires_course` default on, `scoring_confirmed` default off; same keys as `roleplay-settings`, which /admin/classic keeps using). So they save with "Save rules", or with Go live in the same request, Super Admin only, with an Activity log entry like the other rules, and a Company Admin reads them in Settings. With `roleplay-settings` they would have saved on their own, before Go live. `GoLiveView.jsx`: "Practise opens after the learning" (Practise group) and "Scoring confirmed by a sales lead" (Certification group). `RulesPreview.jsx` words them only when given ("It opens once the learning is finished." / "It is open from the start."; "It says “Pilot certificate” until a sales lead confirms the scoring."). `Settings.jsx` passes them. Backend `goLive.test.js` 8 of 8. Stubbed F-21 + F-15: 26 of 26 |
| 5 | Certificates card in Keep up to date | Done | 19 Dec (resumed after F-24). New `product/CertificatesCard.jsx`, at the end of `UpdateView.jsx`: learner and email, company, issued, score, Valid or Revoked (with date), Pilot, a Verify link (opens `/verify/<code>`), and Revoke on valid certificates when the product can be edited. Revoke asks first ("Revoke <name>'s certificate?"); a refusal is shown and the list reloads. Empty: "No certificates yet." Backend: `listCertificates` adds the learner's company (`user.organization.name`, additive; the classic admin ignores it). F-16's own stub answers `GET .../certificates`. Stubbed F-21 step 5: 5 of 5; F-16: 7 of 7 (a first run had 3 F-16 tests stop on the loading screen while Vite rebuilt; they pass alone) |
| 6 | Sales training made safe: slug match, read-only card, "Sales calls" label | Done | 19 Dec. **Slug:** read-only check first: one product only, "MeraWork" (slug `merawork`, internal company), so learners see no change. `merawork.js` gains `SLUG`; `salesContent.js` `salesContentFor(product)` matches `product.slug` (the name match is commented out with a RETIRED note); `progress.service.js` `assertProgramAccess` selects the slug; `salesTraining.service.js` passes the product. New `salesContent.test.js` 3 of 3; unit 206 of 206. **Sales track view:** new `product/SalesTrainingSee.jsx` ("What learners see in Sales training": each category with its topics, Required and pass mark, Beta tags, Preview as a learner, "Set in a data file for now; editing comes with Tracks.") from `GET /learn/programs/:id/sales`, shown in place of the Product learning card when the product has Sales training, with a note that learners do not see the Sales track modules. **"Sales calls":** the `?view=inputs` crumb, the Sales track button and the Keep up to date card (title and "Open Sales calls"). `adminStub.js` answers `GET /learn/programs/:id/sales` (none by default), as does F-17's stub. Stubbed F-21 step 6: 3 of 3; F-17: 6 of 6 |
| 7 | Buyers set up by the Super Admin only (learner-side backend; tell Rohit) | Done | 19 Dec. **Read-only MeraWork check first:** 5 approved roles (CEO, CFO, CHRO, CIO/CTO, COO); approved practice buyers for CFO, CHRO, CIO/CTO and COO; CEO has only a certification buyer and one buyer a learner built (`auto`). 1 learner made 19 practice calls with that CEO buyer, the last on 16 Dec. So **the CEO card leaves "Practise by role"** until a CEO practice buyer is approved (Add a buyer, Beta); that learner's calls stay in their history. **`roleplay.service.js`:** `createPracticePersona` refuses learners (403 "Buyers are set up by your admin."; admins previewing still can); `startSession` practice needs an `approved` buyer (`auto` no longer); the hub lists a learner's own buyers no more (admins: as before) and `roles` only those with a practice buyer (`practiseRoles`, new and pure). Replaced lines are commented out with RETIRED notes. New `roleplayBuyers.test.js` 3 of 3; unit 209 of 209. Live check on the local API as the E2E learner: building a buyer answers 403 with the message. No learner page change; "Other buyers" (the builder on the learner page) now shows that message, and its removal stays with Rohit (section 13) |
| 8 | Close: tests, builds, docs, heads-up log | Done | 19 Dec. Results in section 12 |

---

## 1. Goal

The Super Admin can set, from the product page, everything a learner learns and sees, except the parts listed in section 12. Learners only meet AI buyers that the Super Admin approved.

## 2. Sources

- Requirements: `docs/Sales-Coach-Design-Summary.md`; `FEATURES.md` with F-15, F-17 and F-19; `WORK_LOG.md` (decisions of 15 to 18 Dec); Road-Map doc 02 ("Configurable Customer Personas", "Admin defines 3–4+ buyer personas") and doc 11 (segments approved by the SuperAdmin).
- The learner pages (`frontend/src/pages/learner/*`) and the services they call (`services/learner`, `quiz`, `roleplay`, `scoring`).
- The old admin screens that already do parts of this: `ProductsPanel.jsx` (facts), `ContentReview.jsx` (segments), `PersonaReview.jsx` (build buyer, roleplay settings), `WebsiteUpdates.jsx` (certificates).
- Backlog entry: [FEATURES.md](../FEATURES.md)

## 3. Review: what the learner sees, and who sets it (18 Dec)

✅ Set on the product page · ⚠️ partly · ❌ not in the new Super Admin

| Learner page: what they see | Comes from | New Super Admin before F-21 | Gap |
|---|---|---|---|
| **Learn:** modules, order, lessons, lock order | `modules`, `lessons`, `strict_order` | ✅ Edit course, Tracks, Go live | none |
| Lesson links (demo, video, pricing) | picked automatically from sources (`moduleResources.js`) | ⚠️ through the sources only | minor |
| **Quiz** questions | `questions` | ✅ Edit course, Quiz | none |
| Quiz pass mark | `settings.pass_mark` | ⚠️ locked at 80 | Waits for Rohit (F-15). 80 is also hard-coded in `LearnerDashboard.jsx:16`, `CoursePage.jsx:95` and `CourseTree.jsx:47` |
| **Sales training** (stage 2 of 4): Sales basics, 5 topics × Learn it, See it, Try it, Quiz; Calling and Emails (Beta) | `prisma/data/sales-training/merawork.js`, matched by **product name** (`salesContent.js`) | ❌ | Renaming the product removes the stage. The admin's "Sales training" view (`?view=inputs`) is really sales calls for the AI buyers. While the file exists, Sales track modules are hidden from learners (`progress.service.js`) |
| Assistant answers, lesson and quiz writing, the AI buyer's knowledge, scoring | sources + product `facts` (summary, pricing rule, competitors) | ❌ facts | Only in the old admin. A new product has none |
| **Practise:** "Practise by role" cards and the brief | approved customer segments (`role`) | ❌ | Review's "Customers and objections" approves objections only |
| Buyer behind a role | approved buyer, else the AI builds one for the learner on the spot | ❌ | AI-written buyers reach learners unapproved |
| Approved buyers | `personas` | ⚠️ edit, approve, retire: yes. Add: no | The old admin can build one |
| Practise opens only after the course | `practice_requires_course` | ❌ | Old admin only |
| Minimum practice calls | `min_practice_calls` | ⚠️ saved, not enforced | Learner side, later |
| Six skills and their weights; call limits (16 messages, 10 and 3 calls a day) | seed and server config | ❌ / read only | Later |
| **Certification:** buyer, calls needed, pass mark, title | settings + `is_certification` | ✅ Go live, buyer editor | none |
| "Pilot certificate" line | `scoring_confirmed` | ❌ | Old admin only, so every certificate says "Pilot" |
| Certificates issued; revoke | `certificates` | ❌ | Old admin only |
| **Who learns it** | companies, enrolments | ✅ Go live, Companies | Stage on or off per team: not built (decided 17 Dec) |

## 4. Screens and states

**Step 1: Add a product and Edit product.** The Advanced section gets "What the AI knows": buyer summary, pricing rule, competitors (one per line). All optional.
- Saved with the rest of the form. On Add they are saved before the reading starts, so the first build uses them.
- Note: "The AI buyer and the scoring use this straight away. Lessons already written keep their text."
- Read only while the AI is working, like the rest of the form.

**Step 2: Review, part 2 "Customers and objections".** It also lists the customer profiles: role, industry, company size and the others, with status (Draft or Approved).
- Approve one, or approve all drafts.
- Empty state: "No customer profiles yet."
- A role card shows to learners only when its profile and a practice buyer of that role are both approved.
- The part's "done" rule is not changed.

**Step 3: Edit course → AI buyers: "Add a buyer" (Beta).**
- Role is required. Industry, company size, team and need are optional, chosen from the approved customer profiles. A short note is optional. Practice or Certification.
- Uses AI credit, and says so before the button.
- The new buyer opens as a draft in the buyer editor, to check and approve.
- Refusals (no approved roles, AI limit, AI error) show in the form and keep what was typed.

**Step 4: Go live, rules form (Super Admin).**
- Practise group: "Practise opens only after the course" (on by default).
- Certification group: "Scoring confirmed by a sales lead" (off by default; when on, new certificates no longer say "Pilot").
- Saved with "Save rules". The preview shows both.

**Step 5: Keep it up to date → Certificates card.** Each row: learner, company, issued date, Pilot or not, status.
- Revoke asks first.
- Empty state: "No certificates yet."

**Step 6: Sales track view.**
- Card "What learners see in Sales training": each category with its topics, "Preview as a learner", and the note "Set in a data file for now; editing comes with Tracks".
- A note that the Sales track modules are hidden from learners while the product has Sales training.
- The admin view `?view=inputs` is renamed "Sales calls" everywhere it shows: button, crumb, card.

**Step 7: learners (no learner page change).**
- "Practise by role" shows only roles with an approved practice buyer.
- A learner can no longer have a buyer built for them.
- Their old calls stay in their history.

## 5. API

| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|
| `GET /admin/products/:id/setup` | Existing | Super Admin, product admins | `settings.facts` for Step 1 |
| `PUT /admin/products/:id/settings` | Existing | Super Admin, product admins | Step 1 sends `{ facts }` only; `saveSettings` replaces only the parts it is given |
| `GET /admin/products/:id/segments`, `POST /admin/segments/:id/approve` | Existing | Super Admin, product admins | Step 2 |
| `GET /admin/products/:id/personas` | Existing | Super Admin, product admins | `options` for Step 3; `program.settings` for Step 4 |
| `POST /admin/products/:id/personas` | Existing | Super Admin, product admins | Step 3; AI call through `callAI` |
| `PATCH /admin/products/:id/roleplay-settings` | Existing | Super Admin only (since G-06, 28 Dec 2026) | Step 4: `practice_requires_course`, `scoring_confirmed` |
| `GET /admin/products/:id/certificates`, `POST /admin/certificates/:id/revoke` | Existing | Super Admin, product admins | Step 5 |
| `GET /learn/programs/:id/sales` | Existing | admins preview with no locks | Step 6 card |
| `POST /learn/programs/:id/roleplay/personas` | Existing, **now refuses** | learners | Step 7: 403 "Buyers are set up by your admin." |

## 6. Data changes

- No schema change.
- `prisma/data/sales-training/merawork.js` gains `export const SLUG = 'merawork'`.
- Settings keys used: `products.settings.facts`; `programs.settings.practice_requires_course` and `scoring_confirmed`.
- Database backup: not needed.

## 7. Decisions

1. **Scope: the admin-only gaps (Part A).** Harish, 18 Dec.
2. **Buyers** (Harish, 18 Dec):
   - Learners cannot create or choose a new buyer role. All buyer settings belong to the Super Admin.
   - "Add a buyer" is in the Super Admin with a Beta label.
   - For the December phase, learners practise only with the existing approved buyers.
3. **Sales training:** made safe now (slug match, read-only view); editing comes later with Tracks. Harish, 18 Dec.

## 8. Agree with Rohit (learner side)

- **Step 6:** `salesContent.js`, `progress.service.js` and `salesTraining.service.js` find the Sales training content by product slug instead of name. Learners see no change (one product has Sales training: MeraWork, slug `merawork`). Outcome: **done; Rohit not told yet** (Harish to tell him).
- **Step 7:** `roleplay.service.js`:
  - learners no longer build buyers;
  - practice needs an approved buyer;
  - "Practise by role" lists only roles with an approved buyer.

  His page keeps working unchanged. Two visible effects: MeraWork's CEO card leaves "Practise by role" (no approved CEO practice buyer), and "Other buyers" on his page now answers "Buyers are set up by your admin.". Outcome: **done; Rohit not told yet** (Harish to tell him).

## 9. Shared UI changes / heads-up

- Admin label "Sales training" (`?view=inputs`) becomes "Sales calls": crumb, Sales track button, Keep up to date card.
- Sales training content found by slug (`salesContentFor(product)`; `SLUG` in the data file).
- Learner buyers only from the admin: `POST /learn/programs/:id/roleplay/personas` refuses learners (403); practice needs an approved buyer; the hub's `roles` lists only roles with a practice buyer, and `myPracticePersonas` is empty for learners.
- `GET /admin/products/:id/certificates`: each `user` gains `organization.name` (additive).
- New admin cards: Certificates (Keep up to date), What learners see in Sales training (Sales track).

Copied into the README heads-up log at close (19 Dec). Told: not yet; listed in [ROHIT-HANDOFF.md](../ROHIT-HANDOFF.md), sent in one go.

## 10. Acceptance criteria

- [x] Facts typed on Add are saved before the reading starts; Edit shows them and saves a change; other settings parts are untouched.
- [x] Review part 2 shows the customer profiles and approves them; the part's done rule is unchanged.
- [x] Add a buyer (Beta) creates a draft buyer that opens in the editor; refusals keep what was typed.
- [x] Go live saves and shows "Practise opens only after the course" and "Scoring confirmed by a sales lead".
- [x] Certificates are listed, and Revoke asks first, then revokes.
- [x] Renaming MeraWork keeps its Sales training; the Sales track shows what learners see; the admin view is called "Sales calls".
- [x] A learner cannot build a buyer or start a practice call with an unapproved one; role cards show only roles with an approved buyer.
- [x] Unit tests, both builds and the stubbed Playwright suites pass.

## 11. Playwright scenarios

Spec file: `frontend/e2e/F-21-learner-coverage.spec.js` (stubbed API). Specs that write data stay inside the E2E test company.
1. Add a product with facts: the settings call carries only `facts`, before the reading starts.
2. Edit product shows the saved facts and saves a change.
3. Review part 2 lists customer profiles; Approve sends the approve call.
4. Add a buyer (Beta): form, request body, the draft opens in the editor; an error keeps the form.
5. Go live: both switches save with the certification rules (Save rules, or with Go live; changed from `roleplay-settings`, see step 4) and show in the preview.
6. Certificates card: list, Revoke asks first, then calls revoke.
7. Sales track: "What learners see in Sales training" lists the topics; the button and crumb say "Sales calls".

## 12. Test results (filled in at close)

| Check | Result |
|---|---|
| `backend npm run test:unit` | 209 of 209 (new: `salesContent.test.js` 3, `roleplayBuyers.test.js` 3) |
| `frontend npm run build` (no prototype code in `dist/`) | Pass; no prototype chunk |
| `frontend npm run build:staging` | Pass |
| `frontend npm run test:e2e` (this spec + the full suite) | All stubbed projects (F-04/05, 14, 15, 16, 17, 19, 21, 22, 23, 24): 157 of 157. F-21 spec: 28 tests. Not run: the live projects (F-01, F-02, `f19-live`, `f24-live`) |
| Manual run-through (roles checked) | Not done in the browser. Live API check as the E2E learner: building a buyer answers 403 "Buyers are set up by your admin." Read-only database checks of MeraWork (steps 6 and 7) |

## 13. Left over

- Part B, learner screens, needs Rohit:
  - unlock the quiz pass mark;
  - enforce `min_practice_calls`;
  - remove "Other buyers" (since step 7 it answers "Buyers are set up by your admin.").
- MeraWork has no approved CEO practice buyer, so the CEO card is gone from Practise by role. **Decided (Harish, 19 Dec): CEO stays in AI roleplay;** he adds a new CEO practice buyer himself with Add a buyer (Beta) in Edit course and approves it. No code change. The learner-built CEO buyer stays hidden in the admin. Since F-25 (19 Dec): on the product's **AI buyers** tab, "Add a CEO buyer" fills in the role; first approve at least 3 objections there (none of MeraWork's 211 are approved, and Add a buyer needs 3).
- Tell Rohit about steps 6 and 7 (section 8): listed in [ROHIT-HANDOFF.md](../ROHIT-HANDOFF.md).
- A Sales training editor and stage switches per team: their own feature, after the Tracks decisions (WORK_LOG, 17 Dec).
- Skill weights per product (Road-Map doc 02), course plan hints (target modules, suggested outline), and editing a customer profile.
