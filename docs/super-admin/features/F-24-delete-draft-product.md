# F-24 · Delete a draft product

**Status:** Done (19 Dec) · **Chat date:** 18 Dec 2026 · **Branch:** current branch (`harish-project-staging-v3`) · **Commit:** not committed

## Progress

Updated as each step finishes. Status: Not started · In progress · Done · Blocked.

| # | Step | Status | Notes |
|---|---|---|---|
| 0 | Log the plan: this doc, FEATURES.md row, WORK_LOG.md entry | Done | 19 Dec |
| 1 | Backend: `DELETE /admin/products/:productId`, the refusal rules, the list's `canDelete`, unit tests | Done | 19 Dec. `services/products/deleteProduct.service.js` (new), `listProducts` adds `canDelete`/`deleteNote`, controller `deleteProduct`, route (Super Admin). "Learners" also counts people with a learner or sales manager role who used the course after being taken off it. Also refused while a website check is running. `deleteProduct.test.js` 9 of 9; full `npm run test:unit` 203 of 203. |
| 2 | Frontend: "Delete" on the Products list rows and on Edit product, with a dialog where the name is typed | Done | 19 Dec. `pages/admin2/DeleteProductDialog.jsx` (new: dialog, `nameMatches`, `forgetProduct` drops the product's cached queries), Delete beside Open in `Products.jsx`, "Delete this product" card in `product/AddedView.jsx` (hidden when the server sends neither `canDelete` nor `deleteNote`), red `danger` / `danger-outline` buttons in `tq.css`. |
| 3 | Tests: stubbed spec, live run in E2E Test Co on a throw-away product, builds | Done | 19 Dec. Stubbed `e2e/F-24-delete-product.spec.js` (`f24-stubbed`) 7 of 7; all stubbed suites 149 of 149. Live `e2e/F-24-delete-product-live.spec.js` (`f24-live`) 5 of 5, with the read-only `backend/scripts/e2e-f24-check.mjs`. Both builds pass. |
| 4 | Close: this doc, FEATURES.md, README heads-up log, WORK_LOG.md | Done | 19 Dec |

## 1. Goal

The Super Admin deletes a product that was added by mistake or is no longer wanted, as long as it is not live and has no learners. Everything that belongs only to that product goes with it.

## 2. Sources

- Harish, 18 Dec: "add a delete button to the products page". Then chose **drafts only** and **both places** (list rows and Edit product).
- Nothing deletes a product today (no API, not in /admin/classic). The F-19 live run removes its own product with `backend/scripts/e2e-f19-fixture.mjs remove`.
- Backlog entry: [FEATURES.md](../FEATURES.md)

## 3. Screens and states

- **Products list** (`Products.jsx`): a "Delete" button beside "Open" on each row the server marks `canDelete`. A live product, one with learners, or one the AI is working on shows no Delete.
- **Edit product** (`?view=added`, `AddedView.jsx`): a "Delete this product" card below the form, apart from Save. It explains what goes, and shows Delete when allowed. Otherwise it says why not (live, learners enrolled, the AI is working).
- **Dialog** (both places): "Delete <name>?" lists what goes and what is kept, then asks for the product's name to be typed. "Delete product" (red) is enabled only when the typed name matches exactly. A refusal from the server is shown in the dialog and nothing changes.
- **After delete:** the Products list, with "<name> is deleted." From Edit product, the page goes to the Products list.
- **Who:** the Super Admin only. A Company Admin sees no Delete, and the server refuses them (403).

## 4. API

| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|
| `DELETE /admin/products/:productId` | New | Super Admin | Body `{ name }`: must be the product's name. 409 when live, when learners are enrolled or have certificates, or when the AI is working on it. Answers what was removed. |
| `GET /admin/products` | Existing | Content admins | Each product gains `canDelete` (Super Admin only) and `deleteNote` (why not, or null) |

## 5. Data changes

No schema change. One transaction removes, for the product:
- its course: programs, modules, lessons, lesson revisions, quiz questions and attempts, module passages, rubric, AI buyers and their calls (admin previews, with turns and scores), lesson progress, Sales training progress and assistant messages of admin previews;
- what was read: sources and passages (`kb_sources`, `kb_chunks`);
- customer profiles, objections, sales calls (recording files removed after the commit), API keys, website check runs and proposed updates;
- its company assignments and product assignments.

Kept: the AI cost log (`ai_usage_log` has no link on purpose: "a log row must outlive a deleted product"), the activity log, with a new "Removed product" entry, and teams (their link to the product is cleared).

## 6. Decisions

- Drafts only: not live, no learners (Harish, 18 Dec). "No learners" is no enrolment and no certificate in its course, whatever the product's status.
- Both places: Products list rows and Edit product (Harish, 18 Dec).
- Typing the product's name confirms. The server checks it too.
- Not while the AI is working on it (a running step would write to a product that is gone). A step that stopped part-way no longer counts as working, so a stuck build can still be deleted.

## 7. Agree with Rohit (learner side)

None: a product with learners cannot be deleted, so no learner loses anything. Only admin preview rows in learner tables (lesson progress, Sales training progress, assistant messages) go with the product.

## 8. Shared UI changes / heads-up

- New: `DELETE /admin/products/:productId` (Super Admin). "Delete" on the Products list and on Edit product.
- `GET /admin/products` items gain `canDelete` and `deleteNote` (additive).
- New shared dialog `pages/admin2/DeleteProductDialog.jsx`; new button kinds `danger` and `danger-outline` in `tq/tq.css`.
- The Products list's last column is now labelled "Actions" for screen readers (was "Open").

## 9. Acceptance criteria

- [x] A draft product with no learners is deleted from the list or from Edit product after its name is typed; it is gone from the list.
- [x] A live product, one with learners, or one the AI is working on shows no Delete, and the server refuses it (409) with the reason.
- [x] A wrong name is refused (400) and nothing changes.
- [x] A Company Admin sees no Delete; the server answers 403.
- [x] Nothing of the product is left in the database (live run), and nothing of any other product is touched.

## 10. Playwright scenarios

Spec files: `frontend/e2e/F-24-delete-product.spec.js` (stubbed, `f24-stubbed`) and `frontend/e2e/F-24-delete-product-live.spec.js` (`f24-live`: the F-19 throw-away product in E2E Test Co; needs `npm run dev` and `frontend/.env.e2e`). The live run must not run at the same time as `f19-live`: both use that product.
- Delete from the list: the dialog, the name typed, the request, the row gone, the message.
- Delete from Edit product: the card, then the Products list.
- No Delete on a live product, or one with learners; Edit product says why.
- A refusal from the server is shown in the dialog.
- Company Admin: no Delete.

## 11. Test results (filled in at close)

| Check | Result |
|---|---|
| `backend npm run test:unit` | 203 of 203 (`deleteProduct.test.js` 9 of 9) |
| `frontend npm run build` (no prototype code in `dist/`) | Pass; no prototype chunk |
| `frontend npm run build:staging` | Pass |
| Stubbed Playwright (this spec + products list and page specs) | f24-stubbed 7 of 7; all stubbed projects (F-04/05, 14, 15, 16, 17, 19, 21, 22, 23, 24) 149 of 149 |
| Live run in E2E Test Co | f24-live 5 of 5: Delete on the list, wrong name 400, Company Admin 403 and no Delete, deleted from Edit product, no row of the product left in 18 tables, other E2E Test Co products unchanged, one activity log entry |

## 12. Left over

- Not run: the live specs F-01 and F-02 and `f19-live` (unchanged by this work).
- Not committed.
