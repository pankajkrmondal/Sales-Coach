# F-20 · Review, Go live and Keep up to date in the prototype's look

**Status:** Built; real-data check pending · **Chat date:** 17 Dec 2026 · **Branch:** none (not a git repository here) · **Commit:** not committed

## 1. Goal
The real Super Admin's Review, Go live and Keep up to date views look like the prototype's. They keep the real API and behaviour; nothing new is sent to the server.

## 2. Sources
- Prototype: `frontend/src/prototype/pages/product/ReviewView.jsx`, `GoLiveView.jsx`, `RulesPreview.jsx`, `UpdateView.jsx`
- Real app: `frontend/src/pages/admin2/product/ReviewView.jsx`, `GoLiveView.jsx`, `RulesPreview.jsx`, `UpdateView.jsx`
- Found by a side-by-side Playwright screenshot run, prototype next to the real admin with the API stubbed (WORK_LOG, 17 Dec).

## 3. Screens and states
**Review**
- Uses the shared `Pill`, `Button`, `TextLink`, `Bar` and `Avatar`. Today it uses its own copies, with classes that are not in `tq.css` (`tq-pill-good`, `tq-btn-primary`, `tq-progress`…), so pills have no colour, buttons are unstyled and links look like plain text.
- The green check icon instead of a green dot; "Approve module N and make it live" on a live product, as in the prototype.
- "All 4 parts are approved" becomes the prototype's band with "Go to Go live". During the build, the prototype's band with "See the build".
- Not ported: "Ask for changes" and "Try in a test call". There is no API for them yet.

**Go live**
- The card head with the award tile and the "Super Admin only" pill. Each stage has its icon tile. "Optional" is a pill.
- The preview card: the "Preview" eyebrow, the stages with their icon tiles, and the info box.
- "Who learns it" has its sub line. "Change in Companies" is a text link.
- The real app keeps 3 stages: Learning, Practise, Certification. The prototype's "Sales training" stage has no rule in the API yet. The quiz pass mark stays read-only (F-15, item 7) but looks like the other inputs.

**Keep up to date**
- Two columns at the top:
  - "Your sources": a website box with the globe icon, a documents box with the document icon, and "Go to Add".
  - "Change text yourself": opens Edit course. That is where lesson text is edited in the real app (F-19).
- One "Proposed updates" card:
  - The header reads "Proposed updates: N waiting for you", with "Approve all N" as the primary button.
  - Each update is a compact row: a pill (Website changed / Document changed), the headline, and Reject and Approve on the right.
  - The source change is shown side by side: what the page said before, and what it says now.
  - "Rewrite with the AI" opens the presets and the note, so they are not shown for every update.
  - New lesson text, when drafted, shows as today.
- The note at the end ("When you approve…").
- "Decided" is a card with a list and pills.

## 4. API
None new. The same calls as F-06, F-14, F-15 and F-16.

## 5. Data changes
None.

## 6. Decisions
- Frontend only: no action the API cannot do (user, 17 Dec: "match Keep up to date, Go live and Review").

## 7. Agree with Rohit (learner side)
None.

## 8. Shared UI changes / heads-up
- `admin2/product/RulesPreview.jsx` gains icon tiles. Company Admin Settings uses it too, if it imports this file.

## 9. Acceptance criteria
- [x] The three views match the prototype in the screenshot run, apart from the differences listed in section 3.
- [x] F-06, F-14, F-15 and F-16 specs pass (updated where only wording or layout changed).

## 10. Playwright scenarios
The existing specs F-06, F-14, F-15 and F-16. The screenshot script (prototype next to the real admin) is in the session scratchpad.

## Progress
| Step | What | Status |
|---|---|---|
| 1 | Plan logged (this doc, FEATURES.md, WORK_LOG) | Done |
| 2 | Review on the shared components | Done |
| 3 | Go live and RulesPreview | Done |
| 4 | Keep up to date layout | Done |
| 5 | Specs updated and passing; screenshots compared | Done |

## 11. Test results (filled in at close)
| Check | Result |
|---|---|
| `frontend npm run build` | Passed (17 Dec) |
| Stubbed specs F-04, F-05, F-14 to F-17, F-19 | 76 of 76 passed (17 Dec). F-16 updated for the new wording, the confirm on Approve all and the AI tools behind a button |
| Manual run-through with real data | Pending |

## 12. Left over
- "Ask for changes" on a module, "Try in a test call" from Review, and "Check the website now" need an API first.
