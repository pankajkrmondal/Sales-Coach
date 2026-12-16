# F-xx · <Feature name>

**Status:** In progress | Done · **Chat date:** <date> · **Branch:** `feature/F-xx-<short-name>` · **Commit:** <hash or "not committed">

## 1. Goal
One or two sentences: what the Super Admin (or Company Admin) can do when this is done.

## 2. Sources
- Prototype: `frontend/src/prototype/...` (files and functions this feature ports)
- Canvas board(s):
- Backlog entry: [FEATURES.md](../FEATURES.md#)

## 3. Screens and states
What is shown, every action, and the empty, loading, error and refused states. List any difference from the prototype and why.

## 4. API
| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|

## 5. Data changes
Prisma changes (additive only). Settings keys. Database backup taken (yes/no). `db:push` run on: local / staging.

## 6. Decisions
- Decision, and why (who agreed, when).

## 7. Agree with Rohit (learner side)
- Item, and the outcome. Write "None" if nothing touches learner screens or services.

## 8. Shared UI changes / heads-up
Menu names, labels, routes, brand or shared files that other developers will see. Copy each one into the Heads-up log in [README.md](../README.md#heads-up-log) when the feature closes.
- Change, and who was told.

## 9. Acceptance criteria
- [ ] ...

## 10. Playwright scenarios
Spec file: `frontend/e2e/F-xx-<short-name>.spec.js`. Specs that write data stay inside the E2E test company.
- Scenario 1: ...

## 11. Test results (filled in at close)
| Check | Result |
|---|---|
| `backend npm run test:unit` | |
| `frontend npm run build` (no prototype code in `dist/`) | |
| `frontend npm run build:staging` | |
| `frontend npm run test:e2e` (this spec + the full suite) | |
| Manual run-through (roles checked) | |

## 12. Left over
Anything moved to a later feature, and where it is now recorded.
