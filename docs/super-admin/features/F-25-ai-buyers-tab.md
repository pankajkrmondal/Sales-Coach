# F-25 · AI buyers and objections in their own tab on the product page

**Status:** Done (19 Dec) · **Chat date:** 19 Dec 2026 · **Branch:** current branch (`harish-project-staging-v3`) · **Commit:** not committed

## Progress

Updated as each step finishes. Status: Not started · In progress · Done · Blocked.

| # | Step | Status | Notes |
|---|---|---|---|
| 0 | Log the plan: this doc, FEATURES.md row, WORK_LOG.md entry | Done | 19 Dec |
| 1 | Components: `defaultShown` on both lists, `initialRole` on Add a buyer, search and category filter on the objections | Done | 19 Dec. `BuyerList` and `ObjectionList` `defaultShown`; `BuyerList` passes `editing.role` to `AddBuyer` `initialRole` (a role filled in for you does not count as unsaved). `ObjectionList`: search (objection, answer, competitor), category filter (categories present), "N objections match" / "No objection matches", `objectionMatches` exported. Replaced lines commented out with RETIRED notes |
| 2 | `BuyersView.jsx` (`?view=buyers`) with the Practise by role card | Done | 19 Dec. New `product/BuyersView.jsx` (read-only band, Practise by role, both lists open) and `product/course/queries.js` (`buyersQuery`, `objectionsQuery`, `roleCoverage`; same keys as the lists) |
| 3 | "AI buyers" tab in the track strip; ProductPage route, crumb and sub text | Done | 19 Dec. `TrackStrip` `productId` prop and tab with `buyersSummary` counts (not counting learner-built or retired buyers, or rejected objections); `ProductPage.jsx` `buyers` view, crumb, sub text. Stubs: `adminStub.js` answers personas and objections (empty), as do F-16's and F-17's own. New spec `e2e/F-25-ai-buyers-tab.spec.js` (`f25-stubbed`): 10 of 10 |
| 4 | Tests, builds, close (docs, README heads-up log) | Done | 19 Dec. Results in section 11 |

## 1. Goal

When a product is opened, the admin finds its AI buyers and objections in one tab, sees everything that exists, and edits any of it. The Super Admin sees which buyer roles learners can practise with, and adds a buyer for a role that has none.

## 2. Sources

- Harish, 19 Dec: "By default, where can I see this objection and AI buyer when a product is opened?", then: "I need to see some UI where I can see what are all exist in those sections, I can edit if I want to change something." He chose its own tab in the track strip.
- Today: in Edit course (bottom, folded shut: `course/ObjectionList.jsx`, `course/BuyerList.jsx`, F-19 step 3c) and Review parts 2 and 4. The prototype has no place for them after go live.
- F-21 decision (19 Dec): MeraWork's CEO practice buyer is added by Harish with Add a buyer; this tab is where.
- Backlog entry: [FEATURES.md](../FEATURES.md)

## 3. Screens and states

- **Track strip** (under the step bar, every view once there is a course plan): a third tab, "AI buyers", with counts ("5 buyers · 4 approved · 96 objections"; "Loading…" until known; "None yet" when empty). Opens `?view=buyers`.
- **`?view=buyers`**, crumb Products / <product> / AI buyers:
  1. **Practise by role:** "Learners can practise with: CFO, CHRO…" (approved roles with an approved practice buyer); each approved role with none: "CEO: no practice buyer, so learners do not see this role", with **Add a CEO buyer** (Super Admin, not read only), which opens Add a buyer with the role filled in. "Preview as a learner" opens `/learn/programs/:id/roleplay`. Empty: "No buyer roles are approved yet. Approve them in Review, part 2."
  2. **AI buyers:** the existing list, open: Edit, Approve, Retire, Approve all waiting, Add a buyer (Beta, Super Admin), show retired.
  3. **Objections:** the existing list, open, with a search box (what the buyer says, the answer, the competitor) and a category filter; "No objection matches" when filtered to nothing.
- Read only while the AI works or for someone who cannot edit the product (same as Edit course).
- Edit course and Review are unchanged; all three use the same queries, so they stay in step.

## 4. API

| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|
| `GET /admin/products/:id/personas` | Existing | Super Admin, product admins | personas (with `sessions`), `options.role` |
| `GET /admin/products/:id/objections` | Existing | Super Admin, product admins | |
| `POST /admin/personas/:id/status`, `PATCH /admin/personas/:id`, `POST /admin/products/:id/personas` | Existing | as today | Approve or retire, edit, Add a buyer |
| `POST /admin/objections/review`, objection edit | Existing | as today | |

## 5. Data changes

None. No backend change.

## 6. Decisions

- Its own tab in the track strip (Harish, 19 Dec).
- Edit course and Review keep their cards (shared components and queries), so F-19 and F-21 work as before.
- Learner-built buyers (`auto`) stay hidden, as in Edit course (F-21 decision: Harish adds a new CEO buyer).

## 7. Agree with Rohit (learner side)

None: admin only. "Preview as a learner" opens his existing roleplay page.

## 8. Shared UI changes / heads-up

- New product view `?view=buyers` and an "AI buyers" tab in the track strip.
- `BuyerList` and `ObjectionList` gain `defaultShown`; `AddBuyer` gains `initialRole` (G-04 will change Add a buyer later: keep the prop).
- The objection list gains search and a category filter, in Edit course too.

## 9. Acceptance criteria

- [x] Every product page with a course plan shows the AI buyers tab with counts; it opens the view with both lists open.
- [x] Buyers and objections can be edited, approved, retired or rejected there, as in Edit course.
- [x] Search and the category filter narrow the objections.
- [x] Practise by role shows the roles learners see and the roles with no practice buyer; Add a <role> buyer opens Add a buyer with the role filled in (Super Admin only).
- [x] Read only and Company Admin: no changes offered beyond what Edit course allows.
- [x] Unit tests, both builds and the stubbed Playwright suites pass.

## 10. Playwright scenarios

Spec file: `frontend/e2e/F-25-ai-buyers-tab.spec.js` (stubbed, project `f25-stubbed`).
- The tab, its counts, and the view with both lists open.
- Edit and approve a buyer; edit an objection; Approve all waiting.
- Search and category filter.
- Practise by role, and Add a CEO buyer with CEO filled in.
- Read only; Company Admin.

## 11. Test results (filled in at close)

| Check | Result |
|---|---|
| `backend npm run test:unit` | 212 of 212 (no backend change) |
| `frontend npm run build` (no prototype code in `dist/`) | Pass; no prototype chunk |
| `frontend npm run build:staging` | Pass |
| Stubbed Playwright (this spec + all stubbed projects) | f25-stubbed 10 of 10; all stubbed projects 167 of 167 (F-19 and F-21 unchanged with the shared lists). Two first runs stopped on the loading screen while Vite rebuilt; they pass on a warm server |
| Read-only look at MeraWork on the local dev server | As the E2E Super Admin, nothing clicked: tab "AI buyers 7 buyers · 211 objections"; Practise by role: CFO, CHRO, CIO/CTO, COO with their buyers, and CEO under "No practice buyer" with "Add a CEO buyer"; AI buyers 7 approved; Objections 211, **all waiting for approval** |

## 12. Left over

- **Before adding MeraWork's CEO buyer:** Add a buyer needs at least 3 approved objections (`persona.service.js`, admin builds use approved objections only), and all 211 of MeraWork's are waiting for approval. Approve some first on this tab (search "CEO" or filter by category), ideally ones a CEO would raise; otherwise Add a buyer answers "The objection library needs at least 3 approved items first."
- Editing a customer (buyer role) profile is still not built (F-21 section 13).
- Not committed.
