# G-03 · Default customer roles, objection groups and AI buyers for every product

**Status:** Done, 19 Dec 2026 (design approved by Harish, 19 Dec: "Go ahead with G-03"; decisions 1 to 6 as recommended). Live AI run: G-05 · **Chat date:** 19 Dec 2026 · **Branch:** current branch (`harish-project-staging-v3`) · **Commit:** not committed

Part of the plan "Super Admin: what is left besides F-24" (19 Dec), with G-01, G-02, G-04 and G-05.

## Progress

Updated as each step finishes. Status: Not started · In progress · Done · Blocked.

| # | Step | Status | Notes |
|---|---|---|---|
| 0 | Design (this doc) and approval | Done | 19 Dec: approved, decisions 1 to 6 as recommended |
| 1 | Log the plan: FEATURES.md row, WORK_LOG.md entry | Done | 19 Dec |
| 2 | Backend: the defaults (`productDefaults.js`) and the fallback in `productData.js` (origin `default`) | Done | 19 Dec. `products.test.js`: two retired assertions commented out |
| 3 | Backend: customer profiles and objection groups without a page (search the product's material) | Done | 19 Dec. `material.service.js`, prompt `segment_profile_material` v1, competitor groups from a template (`competitor_groups`) |
| 4 | Backend: buyer presets with their state, and new objections per buyer, in `GET .../personas` (`presets`, `newObjections`) | Done | 19 Dec. Also `readiness`, `build` and per buyer `replaces`; `presets.js`; Build refused with the reason when not ready |
| 5 | Frontend: three editors in the AI buyers tab (customers, objection groups, buyer presets) | Done | 19 Dec. `product/buyers/BuyerSetup.jsx`; `BuyersView` takes `setup` |
| 6 | Frontend: "Build the AI buyers" in Review part 4; "n new objections" and Build a fresh version on each buyer; Build view text | Done | 19 Dec. `buyers/BuildBuyers.jsx`, `buyers/FreshVersion.jsx`; the buyers list polls every 4 s while a build runs |
| 7 | Tests: unit, stubbed spec, earlier specs, both builds | Done | 19 Dec. Results in section 12 |
| 8 | Close: this doc, FEATURES.md, WORK_LOG.md, README heads-up log | Done | 19 Dec. Also ROHIT-HANDOFF.md item 5 |

## 1. Goal

**The idea (Harish, 19 Dec):** for any company, we give the roleplay datasets; it learns from them and asks the learners that version of the questions.

So a product added in the new admin gets, with no setup, the customer roles, objection groups and AI buyer presets MeraWork has, in a product-neutral form. The AI writes the customer profiles and the objections from that product's own datasets, and the buyers raise those objections. When new datasets arrive, the Super Admin sees which buyers are behind and builds fresh versions. Learners never set any of it.

### How each dataset reaches the buyers

| Dataset | Where it is given | What the AI makes of it | Status |
|---|---|---|---|
| Website, documents, pasted text | Add product, Edit product, Keep it up to date | Customer profiles and objections, by searching the material per role and per objection group | **G-03** (today only from listed web pages, so only MeraWork) |
| Sales calls: transcripts, recordings, questions and answers, notes | Sales calls (`?view=inputs`): typed, file, or another system through the product's API key | The buyers' objections and questions with good answers, personal details removed (`salesInputs.service.js`, group `input:<id>`) | Exists |
| Approved objections, from both rows above | Review part 2, AI buyers tab | Each buyer is built with hidden objections picked from them, and raises them in the call | Exists |
| New objections after a buyer is built | – | A buyer is a snapshot of the library when it was built: it does not pick up later datasets | **G-03:** "n new objections since this buyer was built" and **Build a fresh version** (section 4) |

## 2. Sources

- Backlog row G-03 and the decisions of 19 Dec ([WORK_LOG.md](../../WORK_LOG.md), "Plan to close the Super Admin path"): "MeraWork's existing objection groups and buyer presets become the default for every product. Only the admin changes them, never the learner."
- F-21 decision (18 Dec): all buyer settings belong to the Super Admin; learners practise only with approved buyers. F-21 step 7 (learners cannot build buyers) is done and is not repeated here.
- Code read on 19 Dec:
  - `services/products/productData.js` `loadProductData`: a setting comes from `products.settings`, else `prisma/data/<slug>.<name>.json`, else nothing. Only MeraWork has the files.
  - `services/products/onboarding.service.js`: `runSegments` writes a customer profile only from a **web page** (`source_url`); `runObjections` builds each group only from its **listed pages** (`urls`, `url_prefix`); `runPersonas` builds the presets.
  - `services/roleplay/persona.service.js` `buildPersona`: needs an approved profile for the buyer's role (and for any industry, size, team or need given), and at least 3 approved objections.
  - `routes/index.js` `settingsBody`: a segment needs a `url`; an objection group needs `urls` or `url_prefix`.
  - New admin: Review part 4 has no way to build buyers; with none, it can never be approved. The editors and "Build buyer personas" exist only in `/admin/classic` (`ProductsPanel.jsx`).
- MeraWork's data files: `prisma/data/merawork.segments.json` (5 roles, 6 industries, 3 needs, 3 teams, 2 sizes, each a mera.work page), `merawork.objection-groups.json` (3 competitors, trust, pricing, adoption, proof, plus the segment groups), `merawork.personas.json` (3 certification and 2 practice presets).
- Backlog entry: [FEATURES.md](../FEATURES.md)

### What a new product gets today

| Part | Today | Effect |
|---|---|---|
| Customer roles | None (MeraWork's come from its own web pages) | No profiles, so no buyer can be built and learners see no roles |
| Objection groups | None | The build writes no objections |
| Buyer presets | None | Nothing to build; Review part 4 cannot be approved |

## 3. The defaults

MeraWork's lists, made product-neutral. MeraWork's own pages cannot be used: another product's material does not contain them, so the build would find nothing to read.

**Customer roles** (dimension `role`, no page): CEO, CFO, CHRO, CIO/CTO, COO.

**Objection groups** (no pages: the build searches the product's material for each group's focus):

| Key | Label | Focus (what buyers object to) | How many |
|---|---|---|---|
| `competitor:<name>` | Competitor: <name> | One per top competitor in "What the AI knows" (F-21): "we already use <name>", price, features, what <name> does that we do not, switching effort | 10 to 14 |
| `trust` | Trust: privacy, security, compliance and data | "Is our data safe?", "Is it allowed for us?", "Where is our data stored?", who can see what, data retention, certifications, pushback from staff | 10 to 14 |
| `pricing` | Price, plans, trial and return on investment | MeraWork's text: "too expensive", "we only need part of it", cost for our team, trial, cancellation and refunds, support levels, ROI | 10 to 14 |
| `adoption` | Adoption, rollout and setup | "Hard to roll out", "our IT team has no time", setup effort, time to first results, user acceptance, integrations | 10 to 14 |
| `proof` | Proof: does it work for companies like ours? | MeraWork's text: sceptical buyers, results, companies like us | 10 to 16 |

The segment groups (one per dimension with web pages) stay as today.

**Buyer presets** (role and company size only; the AI picks an industry and team that fit):

| Key | Used for | Role | Employees |
|---|---|---|---|
| `practice-ceo` | Practice | CEO | 100 |
| `practice-cfo` | Practice | CFO | 60 |
| `practice-chro` | Practice | CHRO | 1,000 |
| `practice-cio-cto` | Practice | CIO/CTO | 1,200 |
| `practice-coo` | Practice | COO | 300 |
| `cert-ceo` | Certification | CEO | 100 |
| `cert-chro` | Certification | CHRO | 1,000 |
| `cert-coo` | Certification | COO | 300 |

MeraWork's three certification presets, plus one practice preset per role. MeraWork's file has practice presets for CFO and CIO/CTO only; with just those, learners would see only 2 of the 5 roles (F-21: a role shows only with an approved practice buyer). See decision 3.

**Where the defaults apply.** As a third fallback: the saved setting, else the data file, else the default. MeraWork keeps its files and sees no change. Every other product, including ones added before G-03, shows the defaults until the Super Admin saves a change. "Use the default again" clears the saved list. See decision 2.

**AI cost per new product** (estimates from `STEP_COST_PER_ITEM`): customer profiles 5 × $0.10 = $0.50 and objections (4 + up to 3 competitors) × $0.30 = $1.20 to $2.10, both inside the build; buyers 8 × $0.09 = $0.72, when the Super Admin builds them.

## 4. Screens and states

**Build** (`BuildView.jsx`): unchanged steps. A new product's build now also writes the customer profiles and the objections (the existing "Customers and their objections" line). The AI buyers line says: "Built after you approve the customers and objections in the review."

**Review, part 2** (unchanged code): the five role profiles and the objections arrive as drafts, approved with the part's existing button.

**Review, part 4 "AI buyers"** (`ReviewView.jsx`):
- No buyers yet: "No AI buyers yet. They are built from the approved customers and objections." Button **Build the AI buyers** with "8 buyers · about $0.72 of AI credit · a few minutes". Super Admin only, not while read only.
- Not ready: the button is off with the reason: "Approve at least 3 objections first (part 2)." or "Approve the customer roles first (part 2)." Presets whose role is not approved are listed as waiting and skipped.
- Running: "Building the AI buyers… This page updates when they are ready." (polls the product setup).
- Done: the buyers appear as drafts, as today. Failed presets are listed with the reason, with **Try again** (builds only what is missing).
- Some presets not built (for example one added later): **Build the missing buyers (n)**.

**AI buyers tab** (`BuyersView.jsx`, F-25), a new section under the lists: "What the AI builds buyers from". Three cards, folded shut, each with a pill **Default** / **Changed** / **From the data file** (MeraWork):
1. **Customers**: rows of kind (Role, Industry, Company size, Team setup, Main need), name, page (optional: "Left empty, the AI writes the profile from the product's material"). Add, remove. Button **Write the profiles** (only rows with no profile yet; shows the cost) runs the existing segments step.
2. **Objection groups**: label, what buyers object to, how many, pages (optional: "Left empty, the AI searches the product's material for this topic"). The competitor groups say "From the top competitors in What the AI knows". **Write the objections** runs the existing objections step (approved objections are never changed).
3. **Buyer presets**: label, Practice or Certification, role (from the customer roles), employees, and optional industry, size, team, need (from the customers). Each preset shows Built, Not built or "Waiting: approve the <role> profile". **Build the missing buyers** as in Review.
- Each card: **Save**, **Use the default again** (asks first), Cancel. A refusal from the server shows in the card and keeps what was typed. Saving a list does not delete anything already written: a removed role keeps its profile and buyers until they are retired.
- Read only (pills and rows, no buttons) for anyone but the Super Admin, and while the AI works on the product.

**Buyers learn from new datasets** (AI buyers list, in the AI buyers tab and Review part 4):
- A buyer built before newer objections were approved says "6 new objections since this buyer was built", with **Build a fresh version** (Super Admin, about $0.09). It sends the buyer's own role, segments and use to the existing `POST .../personas`.
- The fresh version opens as a draft in the buyer editor. Approving it and retiring the old buyer work as today; the draft says "Replaces <name>" until the old one is retired.
- Learners keep meeting the approved buyer until then, so a certification call stays the same for every learner.

`/admin/classic` keeps its own forms. Its segment form still asks for a page on every row (it is retired in January, L-02).

## 5. API

| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|
| `GET /admin/products/:id/setup` | Existing | Super Admin, product admins | `settings.segments`, `objection_groups`, `personas` now fall back to the defaults; `origin` gains `default` |
| `PUT /admin/products/:id/settings` | Existing, **relaxed** | as today | A segment's `url` is optional; an objection group may have no pages. `null` clears a part (back to the default) |
| `POST /admin/products/:id/onboarding/:step` | Existing | as today | `segments`, `objections`, `personas` from the new cards and Review. `personas` answers 409 with `readiness.reason` when nothing can be built (fewer than 3 approved objections, roles not approved, or every preset built) |
| `GET /admin/products/:id/personas` | Existing, **adds `presets`, `readiness`, `build`** and, per buyer, **`newObjections`** and **`replaces`** | as today | Each preset with `state`: `built` (with `persona`), `todo` or `waiting` (with `reason`). `readiness`: `{ ready, reason, todo, waiting, built }`. `build`: the last personas run, `busy` while it runs. `newObjections`: objections approved after the buyer was built. `replaces`: on a draft, the earlier approved buyer with the same combination and use. Additive; the classic admin ignores them |
| `POST /admin/products/:id/personas` | Existing | as today (the new admin offers it to the Super Admin) | Build a fresh version: the old buyer's spec and use |

## 6. Data changes

- No schema change. `product_segments.source_url` is already optional.
- Settings keys used: `products.settings.segments`, `objection_groups`, `personas` (unchanged shapes; `url` and `urls` become optional). `objection_groups` may hold `competitor_groups: { focus, target, max }`, a template with `{{competitor}}`: one group per top competitor (the defaults use it; MeraWork's file does not).
- New file `backend/src/services/products/productDefaults.js` (the lists in section 3, pure).
- New file `backend/src/services/products/material.service.js`: the passages of a product's material (draft and published) that best match a customer or a group, grouped by page or document (one embedding call each).
- New file `backend/src/services/roleplay/presets.js`: preset states, readiness, new objections and replaced buyers (shared by the list, the personas step and its refusal).
- New prompt `backend/src/ai/prompts/segment_profile_material.v1.md`: the profile of one customer from passages of the product's material instead of one page. Product claims only from the passages; what the role cares about may come from general knowledge of the role.
- Code changes, besides the above:
  - `productData.js`: `loadProductData` and `effectiveSettings` fall back to the defaults for `segments`, `objection-groups`, `personas` (objects only; scripts that pass a slug keep files only).
  - `segmentRegistry.js` `registerSegments`: a row without a page.
  - `onboarding.service.js`: `runSegments` writes rows without a page from a search of the material (`hybridSearch`, draft and published passages); the segment objection groups only for dimensions that have pages; `runObjections` passes the competitor list.
  - `objectionLibrary.service.js` `websiteGroupSources`: a group with no pages takes the top passages for its focus.
  - `persona.controller.js` `listPersonas`: `presets`, `readiness`, `build`, `newObjections`, `replaces`.
  - `productAdmin.service.js`: the objections estimate counts the competitor groups; `startStep('personas')` refuses with the reason.
  - `routes/index.js` `settingsBody`: `url` optional, no "Give pages or a URL prefix" rule, `competitor_groups`.
- Replaced lines are commented out with "G-03 (date): … RETIRED" notes, not deleted.
- Database backup: not needed.

## 7. Decisions (confirmed by Harish, 19 Dec: all as recommended)

1. **Product-neutral copies of MeraWork's lists**, with no pages; the AI searches each product's own material. Recommended: MeraWork's pages would give a new product nothing to read.
2. **The defaults are a fallback** (saved, else data file, else default), so products added before G-03 get them too, and a later change to a default reaches every product that kept it. Recommended. The alternative is to copy them into each product when it is added: new products only, and later changes to the defaults reach nobody.
3. **Buyer presets: one practice buyer per role plus MeraWork's 3 certification buyers (8).** Recommended, so learners see all five roles. MeraWork's file exactly (5) would show only CFO and CIO/CTO.
4. **The build writes the customer profiles and objections**; the buyers are built from Review once those are approved. Recommended: part 2 needs them, and buyers need approved ones.
5. **Super Admin only** for the three editors and Build the AI buyers, as for Add a buyer (F-21 decision 2). Others read.
6. **Buyers learn from new datasets through fresh versions the Super Admin approves**, not by changing themselves during calls. Recommended: nothing unapproved reaches learners, every learner meets the same certification buyer, and no learner code changes. The alternative (a buyer draws from the newest objections at each call) changes Rohit's `roleplay.service.js` and lets unapproved changes reach learners.

## 8. Agree with Rohit (learner side)

None in code: no learner page or service changes. Effect only: learners of a new product see "Practise by role" cards once its buyers are approved, through the existing code.

**Told:** added to [ROHIT-HANDOFF.md](../ROHIT-HANDOFF.md), item 5 (information only), 19 Dec. Not sent yet.

## 9. Shared UI changes / heads-up

- `PUT /admin/products/:id/settings`: segment `url` and objection group pages optional.
- `GET /admin/products/:id/setup`: `origin` can be `default`; new products show default customers, objection groups and presets.
- `GET /admin/products/:id/personas`: new `presets`.
- A new product's build costs about $2 more (profiles and objections).
- AI buyers tab: new section "What the AI builds buyers from". Review part 4: Build the AI buyers.

## 10. Acceptance criteria

- [x] A product with no saved setting and no data file shows the default customers, objection groups and presets (origin `default`); MeraWork is unchanged (origin `file`). Unit-tested.
- [x] The build of a new product writes the five role profiles and the default objection groups from its own material. Unit-tested without the AI: the build now includes the `segments` and `objections` steps, the groups and the passages are right. The AI calls themselves run live in G-05.
- [x] A group or customer with no page is written from the top passages of the product's material; one with pages works as before (the page code is unchanged; the passages are unit-tested). Live in G-05.
- [x] Review part 4 builds the presets whose role is approved, says why when it cannot, and builds only what is missing on a second run. Unit (states, readiness) and stubbed Playwright.
- [x] The three editors save, return to the default, and refuse with the server's message; read only for others. Stubbed Playwright.
- [x] A buyer built before newer approved objections shows how many, and Build a fresh version creates a draft with the same role and use. Unit (count, replaces) and stubbed Playwright.
- [x] Unit tests, both builds and the stubbed Playwright suites pass.

## 11. Playwright scenarios

Spec file: `frontend/e2e/G-03-default-buyers.spec.js` (stubbed API, project `g03-stubbed`).
1. Review part 4 with no buyers: Build the AI buyers sends `POST .../onboarding/personas`; the running state; the buyers appear.
2. Not ready: the button is off with "Approve at least 3 objections first".
3. Failed presets are listed; Try again.
4. AI buyers tab: the Customers card shows Default; add a role with no page; the PUT body; the pill says Changed; Use the default again sends `null`.
5. Objection groups and Buyer presets: edit and save; a server refusal keeps the form.
6. Company Admin: the cards are read only, no Build button.
7. A buyer with new objections since it was built: the count, Build a fresh version sends the buyer's spec, the draft opens.

## 12. Test results (filled in at close)

| Check | Result |
|---|---|
| `backend npm run test:unit` | 224 of 224 (12 new in `defaultBuyers.test.js`; `products.test.js`: two assertions retired and replaced) |
| `frontend npm run build` (no prototype code in `dist/`) | Pass; no prototype chunk |
| `frontend npm run build:staging` | Pass |
| Stubbed Playwright (this spec + all stubbed projects) | `g03-stubbed` 9 of 9; repeated 3 times: 27 of 27 with 3 workers (with 6 workers, 1 of 27 stalled on a stubbed POST under load). All 13 stubbed projects with 3 workers: 182 of 182 (10.4 minutes). Run with `E2E_STUBBED=1`: the live sign-in in the global setup failed during this session |
| Live AI run | Not possible yet: OpenRouter credit is below the $10 floor. Moves to G-05 |

## 13. Left over

- The live run of the build and Build the AI buyers: G-05.
- A mood and a short prompt for a buyer, and Add a buyer out of Beta: G-04.
- Removing a role does not retire its profile or buyers (the admin retires the buyers).
- `/admin/classic` labels a default list "Default (not saved here yet)" (one line in `ProductsPanel.jsx`). Its segment form still asks for a page on every row (L-02).
- "Write the profiles" writes only customers with no profile. Writing one again needs `POST .../onboarding/segments` with `{ "force": true }`; no screen offers it yet.
