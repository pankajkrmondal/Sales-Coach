# F-04 · Products list and Add a product

**Status:** In progress · **Chat date:** 15 Dec 2026 · **Branch:** `feature/F-04-products-list` · **Commit:** not committed

## 1. Goal

The Super Admin can see all companies' products in a searchable table with status, then click to open one or add a new product. Each new product goes through a web form (name, website, documents) and starts the AI build.

## 2. Sources

- Prototype: `frontend/src/prototype/pages/Products.jsx`, `AddProduct.jsx`, `selectors.js` `productInfo` and `productLastChange`
- Current (old admin): `frontend/src/pages/admin/ProductList.jsx` (NewProductDrawer, add sequence)
- Design system: `frontend/src/tq/` (ui.jsx, icons.jsx, theme.js, TqScope.jsx)
- Canvas board: "Sales Coach design: existing vs proposed" / AdminProducts and AdminAdd

## 3. Screens and states

### Products list (`/admin/products`)

**Shown to:** Super Admin, Company Admin.

**What is shown:**
- Page head: "Products" title, subtitle about workflow, "Add a product" button (primary)
- Search field: searches product names and company names (case-insensitive)
- Table with columns:
  - Product: product name as link (blue), website or "Documents only" as detail (muted)
  - Step: Pill with tone and label (Add, Build, Review, Go live, Live)
  - Waiting for: text (e.g., "Your review", "The AI · a few minutes")
  - Companies: tags with company name, "(owner)" label for owner company
  - Last change: date (e.g., "15 Dec 2026")
  - Open: link (icon, screen reader text "Open")
- Empty state: "No products yet" (if none), "No product matches" (if search yields no results)

**Company Admin sees:**
- Only their own company's products (backend filter: `organization_id = user.organization_id`)
- Same columns and search

**Product step derivation (from real API data):**
- Uses `productInfo(p)` logic from prototype, adapted to real product schema:
  - `p.step` and `p.stage` from database
  - Count of modules by status (reading, review, approved, live)
  - `p.updates` for pending count
  - `p.planReadyAt` and module `readyAt` for dates
- Computed in frontend: `admin2/derive/productStep.js` → exported function `productStepInfo(product)`

**Differences from prototype:**
- Real data: modules, updates, settings come from API, not from proto store
- Super Admin sees all companies; Company Admin sees only their own
- Table uses native `<table>` (not Ant Design)

**States:**
- **Loading:** table shows skeleton or spinner
- **Error:** "Could not load products" message, retry button
- **Empty:** "No products yet" or search yields nothing
- **Normal:** products listed, sorted by step (or no sort, as prototype)

### Add product form (`/admin/products/new`)

**Shown to:** Super Admin, Company Admin. Product Managers go to old screens.

**What is shown:**
- Page head: breadcrumbs (Products / Add a product), title, lead text
- Form in a card (flex: 3 1 520px), layout: flex gap 20
- Fields:
  - **Product name** (required): text input, labeled, focus on page load
  - **Website** (optional): URL input, placeholder "https://", help text, error message on bad URL
  - **Documents** (optional): drag-and-drop zone or file picker, shows file names, multi-file, max per file determined by backend timeout (180s)
  - **Advanced** (collapsible section):
    - **Sitemap URL** (optional): URL input
    - **Pages to leave out** (optional): text area
    - **Pasted text** (optional): text area
    - **Companies** (Super Admin only): multi-select, choose which companies own this product (always includes the Super Admin's own company)
- Buttons: "Build the training →" (primary)
- Validation messages shown below each field
- During submit: show progress (e.g., "Uploading doc.pdf (2 of 5)", "Reading the website and documents")

**Validation:**
- **Name:** required, error "Enter the product name."
- **Website:** if provided, must be https:// or http://, error "Enter a full address, starting with https://"
- **Sources:** at least one of website, documents, or pasted text, error "Add the website, a document or pasted text, so the AI has something to read."
- Form does not submit until all required fields are valid

**Success flow:**
1. Form submitted
2. `addProduct()` service called with payload
3. Progress shown: "Adding the product" → "Uploading {filename} (n of m)" → "Adding pasted text" → "Starting 'Read website and documents'"
4. On success: message "Product added. Reading its sources now." (if sources), or "Product added" (if no sources)
5. Navigate to `/admin/products/{id}` (product page, F-05)
6. If problems during upload: message "Product added, with problems: {errors}" (warning, 10s duration)

**Error state:**
- If creating the product fails: show error, form stays open, no navigation
- If ingest fails: product created, but show "Reading failed: {error}", user can retry from product page

**Unlike prototype:**
- Form now saves `sitemap_url` and `exclude_paths` to the database (were local/proto only)
- Super Admin can assign companies at add time, not after
- Uses real API calls, not proto actions

**Differences from old admin drawer:**
- Full page form, not drawer
- More readable layout
- Advanced section collapsed by default
- Same validation and error handling
- Same API sequence

## 4. API

| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|
| `GET /admin/products` | Existing | Super Admin, Company Admin | Returns list; Company Admin filtered by their org. Must include `modules[]`, `updates[]`, `step`, `stage` for productInfo. |
| `POST /admin/products` | Existing | Super Admin, Company Admin | Creates product. Payload: `name`, `description` (optional), `website_url` (optional), `sitemap_url` (optional), `organizationIds[]` (Super Admin only). Returns `{ product }`. |
| `POST /admin/products/:id/documents` | Existing | Super Admin, Company Admin | Uploads document. Payload: FormData with `file` and `deferIndex=1`. |
| `POST /admin/products/:id/text-sources` | Existing | Super Admin, Company Admin | Adds text source. Payload: `{ title, content, deferIndex: true }`. |
| `POST /admin/products/:id/onboarding/ingest` | Existing | Super Admin, Company Admin | Starts reading. No payload. Returns job status. |
| `POST /admin/products/:id/learning` | Existing | Super Admin, Company Admin | Creates the program (course). No payload. Returns `{ program }`. |

**Notes:**
- All endpoints require F-03 (Super Admin cross-company) so Super Admin can access products from any company.
- `GET /admin/products` response may need enhancement to include `step` and `stage` data for productInfo calculation. If not present, frontend computes from `modules[]` and `updates[]`.

## 5. Data changes

**Prisma schema changes:**
- Add `sitemap_url` (String, optional) to `Product` model
- Add `exclude_paths` (String, optional) to `Product` model (or JSON array; design to be confirmed)
- Existing: `name`, `description`, `website_url` already on Product

**Database:**
- Backup taken: No (additive only)
- `db:push` run on: local and staging (after schema changes)

**No other changes:**
- `products` table gets two new optional columns
- No migration of existing data needed

## 6. Decisions

1. **Product step is calculated in the frontend for F-04–F-11.** Moves to backend in F-12 (dashboard service).
   - Why: Faster to ship; avoids backend service complexity during feature sprint.
   - Agreed: 15 Dec 2026, design phase.

2. **Sitemap and exclude_paths are now saved.** Prototype only stored locally.
   - Why: Super Admin may edit them on the product page (F-05, F-16).
   - Agreed: 15 Dec 2026, design phase.

3. **Super Admin can assign companies at add time.** (Not post-creation.)
   - Why: Simpler flow; avoids a second edit step.
   - Agreed: 15 Dec 2026, design phase.

4. **Add sequence extracted to `services/addProduct.js`.** Old admin ProductList reuses it.
   - Why: Both old and new screens do the same 5 steps. DRY and testability.
   - Agreed: 15 Dec 2026, design phase.

5. **`deferIndex=1` on all document and text uploads.** Ingest reads all at once.
   - Why: Existing pattern; avoids N indexing jobs.
   - Agreed: 15 Dec 2026, design phase.

## 7. Agree with Rohit (learner side)

None. Products list and add are admin-only; learners see products as courses on signup and Learn. No learner screens or services touched.

## 8. Shared UI changes / heads-up

None. Products and add are new pages in the new admin. The old admin ProductList stays in `/admin/classic`, unchanged (but refactored to use `addProduct.js`).

## 9. Acceptance criteria

- [ ] Products table shows with correct step (Add/Build/Review/Go live/Live)
- [ ] Search works by product name and company name
- [ ] Add form validates all fields
- [ ] Website-only product: form submit → product created, ingest started, page opens
- [ ] Document-only product: multi-file upload works, product created
- [ ] Advanced fields (sitemap, exclude_paths, companies): saved to database
- [ ] Empty form and bad URL: show plain error messages
- [ ] No TrainIQ styling leaks into `/admin/classic` (old screens look unchanged)
- [ ] All Playwright specs pass
- [ ] Backend unit tests pass
- [ ] Production build: no prototype code

## 10. Playwright scenarios

Spec file: `frontend/e2e/F-04-products.spec.js`. All tests run against E2E test company (from F-01).

1. **Products table loads and links work**
   - Sign in as Super Admin
   - Navigate to `/admin/products`
   - Verify table shows existing products (from E2E seed)
   - Search by product name: filtered
   - Search by company name: filtered
   - Click product name: opens product page (exists, 404 if not)

2. **Add a website-only product**
   - Click "Add a product"
   - Enter name, website URL
   - Submit
   - Verify product created in database
   - Verify ingest job started (can be stubbed/mocked)
   - Verify navigate to product page

3. **Add a document-only product**
   - Click "Add a product"
   - Upload document (PDF, Word, or test file)
   - Submit
   - Verify product created
   - Verify document stored
   - Verify ingest started

4. **Add with advanced fields**
   - Click "Add a product"
   - Enter all fields: name, website, documents, sitemap, exclude_paths, pasted text
   - Verify all saved to database
   - Company selection (Super Admin): select another company
   - Verify company assigned to product

5. **Form validation**
   - Empty name: error shown, form does not submit
   - Bad URL: error shown, form does not submit
   - No sources (no website, no documents, no pasted text): error shown
   - After fixing error: form submits successfully

6. **Company Admin sees only their company's products**
   - Sign in as Company Admin (E2E test company)
   - Navigate to `/admin/products`
   - Verify only their company's products shown
   - Add a product: `organizationIds` not in form, product assigned to company only

## 11. Test results (filled in at close)

| Check | Result |
|---|---|
| `backend npm run test:unit` | |
| `frontend npm run build` (no prototype code in `dist/`) | |
| `frontend npm run build:staging` | |
| `frontend npm run test:e2e` (this spec + the full suite) | |
| Manual: sign in and add a product | |

## 12. Left over

None. All planned work in scope.
