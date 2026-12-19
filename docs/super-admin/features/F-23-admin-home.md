# F-23 · Super Admin Home: match the prototype board, on real data

**Status:** Done · **Chat date:** 19 Dec 2026 · **Branch:** `feature/F-23-admin-home` · **Commit:** not committed

## 1. Goal
The Super Admin's Home shows the prototype board (V2AdminHome) on real data, with a company filter that works:
- what needs them, per product and oldest first;
- learners in the six stages, with this week's figures;
- who may need help, and why;
- AI cost, including per active learner;
- where each product stands.

A Company Admin sees the same page for their own company only, with no AI cost.

## 2. Sources
- Prototype: `frontend/src/prototype/pages/AdminHome.jsx`; `selectors.js` `adminActions`, `stageCounts`, `helpList`, `productInfo`.
- Canvas board: V2AdminHome.
- Backend reused: `backend/src/services/scoring/overview.service.js` `adminOverview` (`GET /admin/overview`), already used by the classic dashboard and the classic People list.
- Replaces F-12's Home data: [F-12-dashboard-service-and-home-v2.md](F-12-dashboard-service-and-home-v2.md).
- Backlog entry: [FEATURES.md](../FEATURES.md).

## 3. Screens and states
Home at `/admin`. These were the gaps against the board, found 18 Dec:

| Card | Before F-23 | After F-23 |
|---|---|---|
| Company filter | Never sent to the API. "All companies" showed only the Super Admin's own company. Only the products table changed. | Sends `orgId`. Every card follows it. "All companies" covers every company. |
| Needs your action | 3 summary rows | One row per item and product, oldest first: Approve plan, Review module, Fix questions, See updates, Go live, sign-ups. Each shows "waiting N days" and links to the right view. |
| Learners by stage | 4 stages | 6 stages: Not started, Learning, Sales training, Practise, Certification, Certified. The stage comes from the learner side's own rule (`stageOf`). Adds a split bar and this week's stats: active, lessons finished, quizzes passed first time, practice calls per learner. |
| Who may need help | Everyone without a certificate, with a fixed 80% | Has not signed in; a quiz not passed after 2 tries; no lesson for 7 days; not started after 3 days. Each row has a stage pill, plus the company in "All companies". |
| AI cost | Today and this month | Adds per active learner this month (for the chosen company) and "See AI usage". |
| Products | Live / Draft | The step and its detail (for example "13 of 15 live"), and the number of learners. |

**States:**
- Each card has its own loading state, and its own "Could not load" with Try again.
- The empty texts stay as they are.
- A Company Admin gets no filter and no AI cost; the backend forces their own company.

## 4. API
| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|
| `GET /admin/overview?orgId=` | Existing, extended | Super Admin, Company Admin, Product Manager | Adds: `go_live` action items; products a chosen company owns as well as those assigned to it; `ai: { monthUsd, perActiveLearnerUsd }` (Super Admin only); `learnersByProduct`. Responses are cached for 60 s per user and scope. |
| `GET /admin/dashboard` | Retired | – | Commented out with notes, code kept (F-12). |
| `GET /admin/products`, `/admin/companies`, `/admin/ai/usage` | Existing | as before | Unchanged. |

## 5. Data changes
None. No Prisma change.

## 6. Decisions
- **The Home uses `/admin/overview`, not F-12's `/admin/dashboard`** (Harish, 18 Dec).
  - Why: the overview already has the right scope, the six stages from the learner rule, per-product actions and real help reasons.
  - Known limit: readiness is worked out one learner at a time. A 60 s cache softens it, which is fine for pilot sizes.
- **Retired code is commented out with notes, not deleted** (Harish, 18 Dec).
- **"See AI usage"** goes to the classic AI cost page (`/admin/classic/ai-cost`). It is the only page with the breakdown.

## 7. Agree with Rohit (learner side)
None. The Home only reads learner progress. No learner screen or service changes.

## 8. Shared UI changes / heads-up
- `GET /admin/dashboard` is retired (commented out; `dashboard.service.js` kept with a note).
- `GET /admin/overview` gains fields. The classic dashboard and the classic People list still work, because the new fields are additive.
- `tq/data.js` `STAGE_LABEL` gains `sales`, `practise` and `cert`.
- Told: *(fill in)*.

## 9. Acceptance criteria
- [x] "All companies" counts every company. Choosing a company changes every card.
- [x] Needs your action lists items per product, oldest first, each linking to the right product view.
- [x] Six stages, the split bar and this week's stats.
- [x] The help list gives real reasons with a stage pill.
- [x] The AI cost card shows the cost per active learner and links to the AI usage page.
- [x] The products table shows the step detail and the learner count.
- [x] A Company Admin sees their own company only, with no filter and no AI cost.
- [x] One card failing does not blank the page.
- [x] No learner-visible change.

## 10. Playwright scenarios
Spec file: `frontend/e2e/F-23-admin-home.spec.js`, project `f23-stubbed` (API stubbed, writes no data).
- "All companies" sends no `orgId`; choosing a company sends it and the cards change.
- Actions are oldest first, with the right links.
- Six stages, the split bar, and the stats (with "–" when there is no figure).
- The help list has a stage pill, plus the company in "All companies".
- AI cost per learner, and the "See AI usage" link.
- The products table shows the step detail and learners.
- A Company Admin: no filter, no AI cost, no `orgId` sent.
- Empty states.
- An overview failure shows the card error, and Try again works.
- No console errors.

## 11. Test results (filled in at close)
| Check | Result |
|---|---|
| `backend npm run test:unit` | 203 of 203 (adminOverview 6 of 6, 4 new) |
| `frontend npm run build` (no prototype code in `dist/`) | Passes; no prototype code in `dist/` |
| `frontend npm run build:staging` | Passes |
| Stubbed Playwright (`f23-stubbed`, plus `f04-f05`, `f22`, `f21`) | f23-stubbed 5 of 5. All four projects together: 71 of 80 on the first run; the 9 that failed (F-05, F-22, F-21) passed 11 of 11 when run again with 2 workers. They failed from load with many parallel workers, not from F-23 |
| Live check against staging (E2E Super Admin, read only; compared with the classic dashboard) | Passes. All companies: 12 learners (11 not started, 1 learning), 1 action (MeraWork, 23 questions to fix), 6 help rows across 4 companies, $3.35 AI per active learner. E2E Test Co: 2 learners, help and products for that company only. Same numbers as the classic dashboard, which still renders. `/admin/dashboard` answers 404. No console errors. First load 3.5–4.9 s, cached 76–151 ms |

## 12. Left over
- Readiness one learner at a time: set-based later, if learner numbers grow.
- Review does not open a given module (`ReviewView` does not read `module`).
- Pending sign-ups in "All companies" stay at the Super Admin's own company, as before.
- The first load of the overview takes 3.5–4.9 s on staging with 12 learners (readiness one learner at a time); then 60 s cached. Make readiness set-based before the learner count grows.
- A stopped build ("The build has stopped") is not listed in Needs your action; the products table shows it. Add it if Harish wants it.
- "Today" and "This month" are for every company, as the caps are; only the per-learner figure follows the chosen company.
- The stubbed suites time out under many parallel workers (9 of 80 on 19 Dec); run them with `--workers=2`.

---

## Progress

| # | Step | Status |
|---|---|---|
| 0 | Log the plan (this doc, FEATURES.md, WORK_LOG, note in F-12) | Done |
| 1 | Extend `adminOverview` | Done (unit: adminOverview 6 of 6) |
| 2 | Retire `/admin/dashboard` (commented out, with notes) | Done |
| 3 | Rewrite Home | Done (production build passes; after the live check: practice calls show the week's total when nobody is in Practise; a note that Today and This month cover every company when one is chosen) |
| 4 | Unit and stubbed Playwright tests | Done (unit: adminOverview 6 of 6, all 203 of 203; f23-stubbed 5 of 5; F-12 spec kept with a retired note; F-09 spec: Status → Step) |
| 5 | Builds, live check, docs | Done |
