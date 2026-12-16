# F-08 · Companies and Give a course

**Status:** ✓ Built (16 Dec 2026)  
**Depends on:** F-03 (Super Admin across companies) ✓ Done  
**Demo target:** 18 Dec  
**Live target:** 31 Dec

---

## Overview

Enable Super Admins to manage all companies using the platform and assign courses to them. This feature replaces prototype `pages/Companies.jsx` with a production implementation.

## Feature scope

### Companies table (read & manage)
- **Columns:** Company name (marked "yours" for their own), Company Admins, People count, Courses list, Date added, Active toggle, Give a course action
- **Filters & search:** Search by company name
- **Active toggle:** Disabled for the Super Admin's own company; asks for confirmation before turning a company off
- **Give a course action:** Opens a modal to assign an available course to the company

### Create new company
- Modal: Company name, Company Admin name, Company Admin work email
- Validation: Duplicate company name check, email format
- Outcome: Company created, Company Admin invited by email (F-11), one-time password shown

### Give a course to a company
- Modal: Dropdown of courses not yet assigned to this company
- Shows "(not live yet)" for courses in build
- Success message on completion
- Uses `PUT /admin/products/:id/companies`

---

## Backend APIs (all pre-existing)

✓ `GET /admin/companies` — list all companies (super admin only)  
✓ `POST /admin/companies` — create company with its first admin  
✓ `PATCH /admin/companies/:orgId` — update status (active/disabled)  
✓ `PUT /admin/products/:id/companies` — assign companies to a product  
✓ `GET /admin/users` with `orgId=all` — list all users across companies (from F-07)  
✓ `GET /admin/products` — list products (read-only, no filters needed here)

## Frontend build tasks

- [ ] Create `pages/admin2/Companies.jsx` from prototype
  - Import real data fetching instead of prototype state
  - Use real API endpoints
  - Handle loading and error states
  - Company admins: fetch from `/admin/users` filtered by role and company
  - Courses: fetch from `/admin/products` and filter by company membership
- [ ] Extract `NewCompany` modal into `Companies/NewCompanyModal.jsx`
- [ ] Extract `GiveCourse` modal into `Companies/GiveCourseModal.jsx`
- [ ] Add Companies route to `AdminRoutes.jsx` and nav in `nav.js`
- [ ] E2E test: Create company → see it in table with confirmation → Turn off → Confirm dialog → Give a course
- [ ] Wire up "Give a course" action to use real `PUT /admin/products/:id/companies` API

## Test scenarios

### Unit / E2E tests
1. **Create company** → appears in table with Company Admin invited and one-time password shown
2. **Turn off company** → shows confirmation modal → company marked inactive → people cannot sign in
3. **Turn on company** → company active again
4. **Give a course** → course appears in company's courses column
5. **Turn off own company** → Active toggle is disabled (cannot turn off)

### Manual testing
1. Create a new company and verify the Company Admin invitation email is sent
2. Verify only courses not yet assigned show in the "Give a course" dropdown
3. Verify the table displays counts correctly
4. Test on mobile (table responsiveness)

---

## Conflicts & dependencies

**Conflict 5 (from FEATURES.md):** A Super Admin was limited to their own company in `policy.js`, `access.service.js`, and other places. ✓ **Fixed in F-03**.

**F-11 dependency:** "Give a course" and "New company" flows use the email system. If F-11 is not complete, emails will be stubbed/logged but the UI can proceed.

**E2E test company:** Use `e2e-test-co` for E2E tests. Verify `listCompanies` returns it without filtering to current user's org.

---

## Success criteria

- [ ] Companies table loads and displays all companies (including "yours" pill for E2E test co's own company)
- [ ] Creating a new company works; Company Admin email is sent; one-time password is shown
- [ ] "Give a course" modal shows only courses not yet assigned; selection works
- [ ] Turning a company off shows a confirmation; turning it on works again
- [ ] Own company's Active toggle is disabled
- [ ] E2E test passes (create, give course, turn off/on)
- [ ] No console errors; network tab shows expected API calls

