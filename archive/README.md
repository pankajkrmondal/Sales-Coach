# Archive

Files that the app no longer uses. Nothing here is built, tested or shipped, and nothing was deleted.
Each file keeps its old path: `archive/frontend/src/x.jsx` was `frontend/src/x.jsx`. To bring a file back, move it to that path.

## 29 Dec 2026 (package 8B)

| File | Why it is here |
|---|---|
| `backend/src/services/admin/dashboard.service.js` | Served `GET /admin/dashboard`, retired on 19 Dec (F-23). Home uses `scoring/overview.service.js`. Its import in `admin.controller.js` is commented out. |
| `frontend/src/components/AapnaLogo.jsx` | No screen uses it. |
| `frontend/src/components/ThemeToggle.jsx` | No screen uses it. The admin has no theme picker (F-22). |
| `frontend/src/pages/admin2/product/BuyerTools.jsx` | No screen uses it. |
| `frontend/e2e/F-06` to `F-12` (7 browser tests) | They belonged to no Playwright project, so they never ran. F-10 also has a syntax error at line 190. |
| `frontend/test-results-g01`, `-g01-all`, `-g01-rerun` (39 files) | Old test output. |

Bringing a component back also needs its entry in `frontend/scripts/design-exceptions.json`:
`"components/AapnaLogo.jsx": { "colour": 1 }` and `"components/ThemeToggle.jsx": { "colour": 7, "button": 1 }`.

**Looked at and left in place:** `backend/src/ai/schemas/salesTry.js` (package 7C may use it) and `frontend/src/tq/brand.js` (used by `Companies.jsx`).

## 29 Dec 2026 (package 8A)

The old admin is switched off. Every `/admin/classic` address opens its new page (`frontend/src/pages/admin2/oldAddresses.js`).

| File | Why it is here |
|---|---|
| `frontend/src/pages/admin/` (19 files) and `frontend/src/layouts/AdminLayout.jsx` | The old admin screens. The new ones are in `frontend/src/pages/admin2/`. |
| `frontend/e2e/G-06-certification-rules-read-only.spec.js` | Tested a screen of the old admin. |

To bring the old admin back, move the files back and undo the lines marked "8A" in `App.jsx`, `AdminGate.jsx` and `AdminRoutes.jsx`.
