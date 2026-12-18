> Approved on 17 Dec 2026. Progress is tracked in [FEATURES.md](./FEATURES.md) and [WORK_LOG.md](../WORK_LOG.md).

# Super Admin: put the prototype's screens on yesterday's features (Phase 1: Add a product)

## Context

You want the real Super Admin to look like the prototype, and its core to work: add a product, its two default tracks (product knowledge and Sales), AI-built training, role play. Products go to AAPNA automatically. All existing screens are in scope, one phase per chat. **I read "MW" as the product knowledge (MeraWork) track.**

## Your two comments

**1. Can we use the prototype's frontend? Yes, and the plan now does.**
- Each real page starts from the prototype's page file. Only the lines that read example data are swapped for API calls; in `AddProduct.jsx` that is about 5 of 274 lines.
- The prototype's `ui.jsx` already has everything the real one has, plus 9 more parts. Its `tq.css` has all the real styles plus the newer ones. Both can replace the real copies.
- We copy rather than link, because the prototype runs on instant example data (no loading, no errors) and is left out of production builds.

**2. Yesterday's features compared with this plan.** The backlog has F-00 to F-17 (18 features) plus 2 parked items. They are all in V3 (your commit `cbd9312`). **This plan does not rebuild them.** It keeps the backend, swaps the page layouts, and fixes the joins.

| Yesterday | State in the code | In this plan |
|---|---|---|
| F-00 to F-03 Setup, sign-in, menu, all companies | Built | Keep. Menu look in Phase 4 |
| F-04 Products, Add a product | Built, but the form cannot submit | **Fix, Phase 1** |
| F-05 Product page, Build | Built, but does not read the real API | **Fix, Phase 1** |
| F-12 Product steps (backend) | Built; loses the step between reading and plan | **Fix, Phase 1**. Home in Phase 4 |
| F-13 One pause, then the AI carries on | Built; live run blocked by AI credit | Keep. Live AI run parked |
| F-06, F-14 Review, approve a module | Built | Keep the API, new layout in Phase 2 |
| F-15, F-16, F-17 Go live, updates, tracks | Built, tested on a fake API only | Keep the API, new layout in Phase 3 |
| F-07, F-08, F-09, F-11 People, Companies, Settings, invites | Built; People and Companies are already close to the prototype | Small layout changes in Phase 4 |
| F-10 Activity log | Built; its table was missing in the database on 16 Dec | Table check in Phase 1, new layout in Phase 5 |
| Not in yesterday's list | Default objections and AI buyers for **new** products. Without them there is no role play | **New, Phase 2** |

**Why this was not caught:** the test files for F-04 to F-12 are not listed in `playwright.config.js`, so they never run. The F-14 to F-17 tests use a fake API whose data does not match the real one.

## What is broken in Add (from reading the code; not run)

1. Every submit is refused. "Pages to leave out" is sent as `null` or text, but the API accepts only a list (`AddProduct.jsx`, `routes/index.js:181`).
2. The build stops after reading. The form queues "read", then "create learning", which is refused while "read" is running (`services/addProduct.js`).
3. If the activity log write fails, the API returns an error although the product was created.
4. The product page expects `program_id`, a text `step` and `setup.modules`. The API sends `program.id`, a step object and counts, so there is no progress and no "approve plan".

## Phases (one chat each)

| Phase | Covers |
|---|---|
| **1. This plan** | Shared styles, Products, Add a product, product page header and steps, Added and Build views |
| 2 | Review screens, and the default objections and AI buyers for new products. Built with sample content; **real AI writing is parked** |
| 3 | Go live, Tracks (two tracks), Keep it up to date |
| 4 | Home, People, Companies, Settings, menu |
| 5 | Activity log, with Details and the AI calls tab |

Not included: Tracks library, other tracks, team and person switches, mood for AI buyers. The real app keeps its three learner stages.

## Phase 1 changes

**Shared look** (`frontend/src/tq/`)
- Replace `tq.css`, `ui.jsx` and `icons.jsx` with the prototype's. `ui.jsx` keeps taking names and stage labels from `tq/`, with no import from the prototype.
- Pages not yet converted must still look right, so I compare them before and after.

**Pages** (`frontend/src/pages/admin2/`), each from its prototype file
- `Products.jsx`, `AddProduct.jsx`, `ProductPage.jsx`, `product/BuildView.jsx`, and `AddedView.jsx` (inside the prototype's `ProductPage.jsx`).
- Delete `AddProduct.css` and `Products.css`. Their rules leak into other pages. `ProductPage.css` stays until Phase 3, because Review, Go live and Updates still use it.
- Differences from the prototype:
  - the two tracks are ticked and fixed, with no library;
  - the company is a line of text, not a picker;
  - file types match what the server reads (no old .doc or .ppt);
  - added: upload progress, loading and error messages, and a reason with "Try again" when a build step fails;
  - real counts instead of fixed ones such as "5 buyers";
  - no "Ask a colleague" card, because it has no backend.

**Joins**
- `services/addProduct.js`: send pages to leave out as a list, or not at all. Drop the separate "read" call, because `/learning` already reads first and then writes the plan.
- `ProductPage.jsx`: turn the real API data into what the views need, in one place. The plan's modules come from `GET /admin/products/:id/course`.

**Backend** (`backend/src/services`)
- `activity-log/activity-log.service.js` `capture()`: a failed write is logged as a warning and no longer fails the action.
- `admin/productStatus.service.js`: stay on "Build" until the plan is ready, report failed steps, and return a plain step key and stage. Existing fields stay.

**Tests and docs**
- Rewrite `F-04` and `F-05` specs on a fake API with the real shapes, and add them to `playwright.config.js`. Correct the shapes in F-14 to F-17.
- Unit tests for the step rules and the failed log write.
- Reopen F-04 and F-05 in `FEATURES.md`, add the phases, and add a `WORK_LOG.md` entry.

## Safety

- **Correction:** the work log plan said V3 is not under git. `Sales-Coach` is, on `harish-project-staging-v3`. The 17 Dec prototype work was committed (`f581425`) before Phase 1 started. Phase 1 changes are committed only when asked.
- Not touched: learner screens, the old admin (`/admin/classic`) and MeraWork's data.
- **Database:** I check read-only whether `activity_log` exists. If it is missing, I show what `db:push` would change and **ask before any backup or push**.

## Testing without AI credit

**The real AI build is parked.** Only the AI writing steps need OpenRouter credit. Reading the website and documents uses the Gemini key instead and costs cents.

| Step | How it is tested now |
|---|---|
| Form, upload, product saved, company and tracks set | For real, as often as needed |
| Reading the website and documents | For real, cents on the Gemini key |
| AI writes the course plan | **Parked.** The page must show "not enough AI credit" and "Try again" |
| Approving the plan, Build progress | For real, on sample modules a script adds to the test product |
| AI writes lessons, quizzes, objections, AI buyers | **Parked.** Screens are checked with sample content |

- **No credit can be spent by accident:** for these tests I set the local app's credit floor (`SC_ATS_BALANCE_FLOOR_USD`) very high, only in the test session, so every AI writing step is refused before it starts.
- The live test uses a throw-away product inside E2E Test Co on the shared staging database, and deletes it afterwards. **Approving this plan covers that.** It needs the test sign-in file (`.env.e2e`), which is only in V2; I would use it from there.

**Can we only test the AI once or twice?** A full course, yes. From the cost figures in the code (estimates, not measured here):

| Run | Estimated cost |
|---|---|
| Full course, 30 to 75 lessons | about $6 to $15, over more than one day because of the $5 daily cap |
| Small test: 2 modules, 6 lessons | about $1.60, plus about $0.75 for one set of objections and 5 AI buyers |

So when credit is back, I suggest **one small test first**, then one full course. The app also keeps a $10 floor, so the small test needs roughly $12.50 in the account. I will ask before either run.

## Checks

1. Backend unit tests; production and staging builds, with no prototype code in production.
2. F-04 and F-05 specs on a fake API: website only, document only, pasted text, pages to leave out, one build started, every build state, approving the plan, and a server error shown in plain words.
3. F-14 to F-17 and `smoke` again, with a separate config.
4. Screenshots of each Phase 1 page beside the prototype, at 1440 px and 390 px.
5. The live test above, without AI writing.

## Needed from you

- **Nothing to start Phase 1.** If the `activity_log` table is missing, I will need your OK for the backup and `db:push`.
- **Later, for the parked AI build:** OpenRouter credit ($8.69 left on 16 Dec), and a new Microsoft mail secret for the "plan ready" emails (expired on 16 Dec).
- **Demo, 18 to 21 Dec:** with the AI build parked, a new product stops after reading in the real app. Show the full AI story in `/prototype`.
