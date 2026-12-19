# G-04 · Add a buyer out of Beta, with a mood and a short prompt set by the admin

**Status:** Done, 20 Dec 2026 (design approved by Harish, 19 Dec 2026; answers 1 to 4 as recommended). Live AI run: G-05 · **Chat date:** 19 to 20 Dec 2026 · **Branch:** current branch (`harish-project-staging-v3`) · **Commit:** not committed

Part of the plan "Super Admin: what is left besides F-24" (19 Dec), with G-01, G-02, G-03 and G-05.

## Progress

Updated as each step finishes. Status: Not started · In progress · Done · Blocked.

| # | Step | Status | Notes |
|---|---|---|---|
| 0 | Design and approval | Done | 19 Dec: answers 1 to 4 as recommended |
| 1 | Log the plan: this doc, FEATURES.md row, WORK_LOG.md entry | Done | 19 Dec |
| 2 | Backend: `adminPromptNote`, `storedCardSchema` mood and prompt, `buildPersona` mood and prompt, `personaBuild` route, `sessionDifficulty` in `startSession`, `publicPersona.mood`, `replacedBuyers` | Done | 19 Dec. `buyer.js` (`adminPromptNote`, `ADMIN_PROMPT_MAX`), `persona.service.js` (`cleanAdminPrompt`, `specText` exported; a prompt naming a discount amount is refused), `persona.controller.js` (edit keeps the prompt trimmed, drops it when empty), `routes/index.js`, `roleplay.service.js` `sessionDifficulty`, `ai/schemas/persona.js`, `presets.js`. Unit 230 of 230 (6 new in `buyerMoodPrompt.test.js`) |
| 3 | Frontend: Add a buyer without Beta, with Mood and Short prompt; Edit buyer "How the buyer plays"; mood in the buyer rows; Build a fresh version carries both | Done | 19 Dec. `course/shared.js` (`BUYER_MOODS`, `moodText` and the texts), `AddBuyer.jsx`, `BuyerEditor.jsx`, `BuyerList.jsx`, `buyers/FreshVersion.jsx` |
| 4 | Tests: unit, new stubbed spec (`g04-stubbed`), F-21 spec update, all stubbed projects, both builds | Done | 20 Dec. `e2e/G-04-buyer-mood-prompt.spec.js` (11 tests); F-21 step 3: Beta assertions and "Note to the AI" retired, bodies with `mood` and `prompt`. Results in section 11 |
| 5 | Close: this doc, FEATURES.md, WORK_LOG.md, README heads-up log, ROHIT-HANDOFF | Done | 20 Dec. ROHIT-HANDOFF item 7 and ask D (G-02 took item 6) |

## 1. Goal

The Super Admin adds an AI buyer as a normal feature, not Beta, and sets how the buyer plays:
- a **mood** (Easy, Realistic or Tough), used in every practice call with that buyer instead of the learner's pick;
- a **short prompt**, used when the AI writes the buyer and followed by the buyer in every call.

Both can be changed later in Edit buyer.

## 2. Sources

- Decisions of 19 Dec ([WORK_LOG.md](../../WORK_LOG.md), "Plan to close the Super Admin path"): "Add a buyer comes out of Beta, with a mood and a short prompt". Agree with Rohit: "the admin's mood replacing the learner's picker".
- 17 Dec scrum (WORK_LOG): "Admins can create buyer roles with a mood and a short prompt."
- F-21 step 3 (Add a buyer, Beta) and F-25 (AI buyers tab, `initialRole`).
- Code read on 19 Dec:
  - `frontend/.../course/AddBuyer.jsx`: Beta; optional "Note to the AI", sent as `note`, used once in the build (`persona.service.js` `specText`, "Reviewer note"), not stored.
  - `backend/src/services/roleplay/buyer.js`: `DIFFICULTIES` easy, realistic, tough; `difficultyNote()` adds "# Your mood today".
  - `backend/src/services/roleplay/roleplay.service.js` `startSession`: the learner's pick (`difficulty`) goes into the opener turn's meta; certification is always Realistic. `sendTurn` adds `difficultyNote(opener.difficulty)`.
  - `frontend/src/pages/learner/RoleplayHub.jsx` (Rohit's): the Easy / Realistic / Tough picker. `RoleplaySession.jsx` shows "Easy buyer", "Realistic buyer" or "Tough buyer" from the session's `difficulty`.
- Backlog entry: [FEATURES.md](../FEATURES.md)

## 3. Screens and states

**Add a buyer** (`course/AddBuyer.jsx`, on the AI buyers tab and in Edit course):
- No Beta tag on the button or the form.
- New **Mood** select: Easy, Realistic (default), Tough, with a line of help for the chosen one:
  - Easy: "Open and friendly; raises only the main concerns."
  - Realistic: "Like a real busy buyer."
  - Tough: "Rushed and sceptical; pushes back and asks for proof."
- While "Certification buyer" is on, the mood is hidden: "Certification calls are always Realistic, so every learner meets the same test."
- **Short prompt** (optional, up to 500 characters) replaces "Note to the AI". Help: "The AI uses it to write the buyer, and the buyer follows it in every call. For example: sceptical about employee privacy; asks twice where the data is stored."
- Everything else as today (refusals keep what was typed; the draft opens in the editor).

**Edit buyer** (`course/BuyerEditor.jsx`): a new section "How the buyer plays" with the Mood select and the Short prompt.
- A buyer built before G-04 has no mood: the select also offers "Not set: learners choose".
- Hidden mood for certification buyers, with the same note.
- A change takes the buyer out of practice until approved again, as for any edit. Read only shows both.

**Buyer rows** (`course/BuyerList.jsx`): a practice buyer with a mood shows "Easy mood", "Realistic mood" or "Tough mood" in its detail line.

**Build a fresh version** (`buyers/FreshVersion.jsx`): sends the buyer's mood and short prompt too, so the fresh version plays the same way.

`/admin/classic` is unchanged; it still sends `note`.

## 4. API

| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|
| `POST /admin/products/:id/personas` | Existing, **adds `mood` and `prompt`** | as today (the new admin offers it to the Super Admin) | `mood`: easy, realistic or tough (ignored for certification); `prompt`: up to 500 characters, refused when it names a discount amount. Both stored in `card`. `note` is still accepted |
| `PATCH /admin/personas/:id` | Existing | as today | `card.mood` and `card.prompt` are kept and checked (`storedCardSchema`) |
| `GET /admin/products/:id/personas` | Existing | as today | `card.mood` and `card.prompt` in each buyer; `replaces` also needs the same mood and prompt |
| `POST /learn/roleplay/sessions` | Existing, **changed** | learners | A practice call with a buyer that has a mood uses that mood; the learner's `difficulty` is used only when the buyer has none. Certification stays Realistic |
| `GET /learn/programs/:id/roleplay`, sessions | Existing, **additive** | learners | Each buyer (`publicPersona`) gains `mood` (or `null`) |

## 5. Data changes

- No schema change. `personas.card` (JSON) gains the optional keys `mood` and `prompt`. The AI's output schema (`personaCardSchema`) is unchanged; the stored schema (`storedCardSchema`) accepts them.
- The buyer prompt file (`roleplay_buyer` v4) is unchanged: the short prompt is added in code (`adminPromptNote`), like the mood note.
- Database backup: not needed.

## 6. Decisions (Harish, 19 Dec: all as recommended)

1. **Short prompt:** stored with the buyer, used in the build and in every call, editable in Edit buyer; replaces "Note to the AI".
2. **Moods:** the engine's three (Easy, Realistic, Tough), so the learner's chat label needs no change.
3. **The buyer's mood wins** over the learner's pick. A buyer with no mood (built before G-04, or from a preset) keeps the learner's pick. Rohit is asked to remove the picker.
4. **Certification stays Realistic.** The mood is for practice; the short prompt applies to both.

## 7. Agree with Rohit (learner side)

- `roleplay.service.js` `startSession` (learner-side backend): the buyer's mood wins over the learner's pick in practice. His page keeps working: the picker is still there but does not change a buyer that has a mood; the chat label shows the buyer's real mood.
- Ask: remove the picker from `RoleplayHub.jsx` and show the buyer's mood (`mood` on each buyer) on the card or the brief.
- Outcome: **done; Rohit not told yet.** Listed in [ROHIT-HANDOFF.md](../ROHIT-HANDOFF.md) as item 7 (the change) and ask D (the picker), 20 Dec. Harish sends them in one go.

## 8. Shared UI changes / heads-up

- `POST /admin/products/:id/personas` takes `mood` and `prompt`; `card.mood` and `card.prompt` are stored.
- `publicPersona` gains `mood`.
- `startSession`: the buyer's mood wins.
- Add a buyer is no longer Beta; "Note to the AI" is now "Short prompt".
- New Playwright project `g04-stubbed`.

Copied into the README heads-up log at close (20 Dec). Told: not yet; the learner-side part is in [ROHIT-HANDOFF.md](../ROHIT-HANDOFF.md).

## 9. Acceptance criteria

- [x] Add a buyer shows no Beta tag; Mood defaults to Realistic; the POST body carries `mood` and `prompt`; a certification buyer hides the mood and sends none. Stubbed Playwright; seen on MeraWork read only.
- [x] The built buyer stores `card.mood` (practice only) and `card.prompt`; the AI is given both when it writes the card. Unit (`specText`, the stored schema); the AI call itself runs live in G-05.
- [x] Edit buyer changes the mood and the short prompt; a buyer without a mood shows "Not set: learners choose". Stubbed Playwright.
- [x] In a practice call, the buyer's mood is used whatever the learner picked; without one, the learner's pick; certification is always Realistic. Unit-tested (`sessionDifficulty`).
- [x] The buyer follows the short prompt in every call (in the system prompt). Unit-tested (`adminPromptNote`, `buyerSystemPrompt`).
- [x] Build a fresh version keeps the mood and the prompt; a draft with a different mood does not say "Replaces". Stubbed Playwright and unit (`replacedBuyers`).
- [x] Unit tests, both builds and the stubbed Playwright suites pass.

## 10. Playwright scenarios

Spec file: `frontend/e2e/G-04-buyer-mood-prompt.spec.js` (stubbed API, project `g04-stubbed`).
1. Add a buyer: no Beta; Mood defaults to Realistic; Tough and a short prompt; the POST body; the draft opens with both.
2. Certification: the mood is hidden, the note says why, and no mood is sent.
3. Changing only the mood counts as a change (Cancel asks first).
4. The rows show "Tough mood" for a practice buyer only.
5. Edit buyer: an old buyer shows "Not set"; setting the mood and the prompt puts them in the PATCH card.
6. Edit buyer: clearing the prompt removes it from the card; the mood stays.
7. Edit buyer: a certification buyer shows the note, not the mood.
8. Build a fresh version sends the mood and the prompt (no mood for a certification buyer).
9. Read only: both show, disabled; no Add a buyer.
10. Company Admin: no Add a buyer.
11. Phone: the add form fits the screen.

## 11. Test results (filled in at close)

| Check | Result |
|---|---|
| `backend npm run test:unit` | 237 of 237 (6 new in `buyerMoodPrompt.test.js`; the total includes G-02's tests, built at the same time) |
| `frontend npm run build` (no prototype code in `dist/`) | Pass; no prototype file or text in `dist/` |
| `frontend npm run build:staging` | Pass |
| Stubbed Playwright | `g04-stubbed` 11 of 11. With G-02's `g02-stubbed`: 15 of 15. All other stubbed projects (14, without `g02-stubbed`, which the G-02 chat was still building) with 3 workers: 185 passed, 8 failed in 22.6 minutes, while the G-02 chat ran Playwright on the same dev server. The 8 (F-05 1, F-22 2, F-17 1, F-19 1, F-21 step 2 1, F-24 2) passed alone with 1 worker: 8 of 8. None is on the buyer screens. An earlier run of the buyer specs (G-04, F-21, F-25, G-03: 55 of 58) had 3 stop on the loading screen under load; they passed alone, 3 of 3 |
| Read-only look at MeraWork | Local dev server and API, E2E Super Admin, every non-GET request blocked (none was tried): AI buyers tab with 7 buyers, none showing a mood; "Add a buyer" without Beta; the form has Mood (Realistic) and Short prompt, no "Note to the AI"; no console errors. Only Add a buyer and Cancel were clicked |
| Live AI run | Not possible yet: OpenRouter credit is below the $10 floor. Moves to G-05 |

## 12. Left over

- Mood and short prompt on G-03's buyer presets (Build the AI buyers): buyers built from presets have no mood, so learners keep their pick.
- MeraWork's 7 buyers have no mood, so its learners keep their pick until the Super Admin sets one in Edit buyer (an edit needs approval again).
- Rohit: remove the picker and show the buyer's mood (ROHIT-HANDOFF ask D).
- The live run (a buyer built with a mood and a prompt, and a call with it): G-05.
- Not committed.
