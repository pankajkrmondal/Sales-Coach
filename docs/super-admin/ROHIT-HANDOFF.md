# For Rohit: learner-side changes to tell him in one go

Harish tells Rohit everything below in one message. Until then, each item stays here. When he has been told, add the date under "Sent" and set each feature doc's "Told" line.

**Status:** not sent yet (as of 19 Dec 2026).

## Changes already made (he needs to know)

| # | Feature | What changed on the learner side | What learners see | Files |
|---|---|---|---|---|
| 1 | F-19 | A module added at the end of a live course now also covers **Product knowledge** (before: Sales modules only). Modules open in order, so learners who had finished get one more to do. | One more module at the end, when an admin adds one | admin course routes (see [F-19](features/F-19-edit-course.md)) |
| 2 | F-22 | Sign-in returns to the page that was asked for (`state.from`, `/login?next=`); `safeNext()` accepts only paths inside the app. | After sign-in they land on the page they opened, not the home page | `RequireAuth`, `constants/roles.js` (see [F-22](features/F-22-routing.md)) |
| 3 | F-21 step 6 | **Sales training is found by product slug**, not by name: `salesContentFor(product)` matches `SLUG` in the data file (`merawork`). Renaming the product keeps the stage. | No change (MeraWork is the only product with Sales training) | `services/learner/salesContent.js`, `progress.service.js`, `salesTraining.service.js`, `prisma/data/sales-training/merawork.js` |
| 4 | F-21 step 7 | **Buyers only from the admin.** `POST /learn/programs/:id/roleplay/personas` answers 403 "Buyers are set up by your admin." to learners (admins previewing still can). A practice call needs an `approved` buyer (`auto` no longer). The roleplay hub's `roles` lists only roles with a practice buyer; `myPracticePersonas` is empty for learners. | "Practise by role" shows only roles with an approved buyer. "Other buyers" on his page now shows "Buyers are set up by your admin." Old calls stay in history. | `services/roleplay/roleplay.service.js` (see [F-21](features/F-21-learner-coverage.md), section 8) |
| 5 | G-03 | **No learner code change; information only.** Every product now gets five default customer roles (CEO, CFO, CHRO, CIO/CTO, COO), objection groups and 8 buyer presets. The admin builds and approves the buyers, and builds fresh versions when new objections are approved; learners keep the approved buyer until then. | Learners of a new product see the five "Practise by role" cards once its practice buyers are approved, through the existing code | none on the learner side (see [G-03](features/G-03-default-buyers.md), section 8) |
| 6 | G-02 | **Every product has Sales training.** `salesContentFor(product)` gives the product's own file by slug, else a default built for it (`prisma/data/sales-training/default.js`: MeraWork's Sales basics with product-neutral examples and the product's name; same topic ids, steps and pass mark). `GET /learn/programs/:id/sales` gains `origin` (`file` or `default`). Two lines on his pages name the product's sales team instead of MeraWork's (`salesTeam()` in `useSales.js`). | Learners of every product other than MeraWork get stage 2 (Sales training) before Practise and Certification, and the Sales track modules leave Product learning. "The final list comes from the Acme sales team." MeraWork's learners see no change. On 19 Dec no product other than MeraWork was live with learners. | `services/learner/salesContent.js`, `salesTraining.service.js`, `prisma/data/sales-training/default.js`, `pages/learner/sales/SalesHome.jsx`, `SalesMore.jsx`, `useSales.js` (see [G-02](features/G-02-default-sales-training.md), section 8) |
| 7 | G-04 | **The buyer's mood is the admin's.** The Super Admin sets a mood (Easy, Realistic or Tough) on a practice buyer (`card.mood`). `startSession` now uses it in every practice call, whatever the learner picked (`sessionDifficulty()`); a buyer with no mood (all of MeraWork's today, and buyers built from presets) keeps the learner's pick as before. Certification stays Realistic. The admin's **short prompt** (`card.prompt`) is added to the buyer's system prompt in every call, practice and certification (`buyer.js` `adminPromptNote`, through `buyerSystemPrompt`). `publicPersona` gains `mood` (`null` when the learner picks, and for certification buyers); the short prompt is never sent to learners. | With a buyer that has a mood, the Easy / Realistic / Tough picker on his Practise page does not change the call; the chat's label ("Tough buyer") shows the buyer's real mood. With MeraWork's buyers (no mood) nothing changes | `services/roleplay/roleplay.service.js`, `services/roleplay/buyer.js`, `ai/schemas/persona.js` (see [G-04](features/G-04-buyer-mood-prompt.md), section 7) |

## Asks for him (learner screens, his to build)

| # | Ask | Why | From |
|---|---|---|---|
| A | Remove "Other buyers" (the buyer builder) from the learner's roleplay page | Since F-21 step 7 the server refuses it | F-21 |
| B | Unlock the quiz pass mark: read it from the program instead of 80 (`LearnerDashboard.jsx:16`, `CoursePage.jsx:95`, `CourseTree.jsx:47`) | The admin form keeps it locked at 80 until he agrees | F-15, F-21 |
| C | Enforce `min_practice_calls` | Saved by the admin, not enforced yet | F-21 |
| D | Remove the Easy / Realistic / Tough picker from the Practise page (`RoleplayHub.jsx`), and show each buyer's mood (`mood` on each buyer) on the role card or the brief | Since G-04 the admin sets the mood and it wins; the picker still changes buyers without a mood (built before G-04, or from presets) | G-04 |

## Sent

- *(date, and anything he answered)*
