# F-11 · Invitations by Email

**Status:** Parked: testing pending · **Chat date:** 16 Dec 2026 · **Branch:** `feature/F-11-invitations-email` · **Commit:** staged (not yet pushed)

## 1. Goal
Admin can send invitation emails to new people. When invited, they receive an email with a temporary password and sign-in link. Admins can resend invitations. Email templates are ready for F-13 and F-15 events (plan ready, review ready, go live).

## 2. Sources
- Backlog entry: [FEATURES.md F-11](../FEATURES.md#f-11--invitations-by-email)
- Backend infrastructure: `backend/src/services/email/email.service.js` (Microsoft Graph)
- F-07 frontend: `frontend/src/pages/admin2/People.jsx` with invite and resend dialogs (stubbed; now activated)

## 3. Screens and states

### F-07 Invite Dialog (Now Sends Email)
**On "Send invitation":**
- Call `POST /admin/users` with `{ name, email, role, company, teamIds, sendInvite: true }`
- Response includes `temporaryPassword` and `inviteSent: true`
- Show one-time password panel: "We emailed [name] at [email]. If the email does not arrive, give them this one-time password."
- Copy button on password

### F-07 "Send again" Button (New Behavior)
**On "Send again" (for Invited people):**
- Call `POST /admin/users/:userId/resend-invite`
- Response includes new `temporaryPassword` and `inviteSent: true`
- Show one-time password panel again
- Success message: "Invitation sent again to [email]."

### Email Received
**Subject:** "Join Sales Coach at [Company Name]"
**Content:**
- Greeting: "Hi [Name],"
- Body: "You're invited to join [Company Name] on Sales Coach. Use this link to sign in: [sign-in link] or enter this temporary password: [password]"
- Footer: "If you have any questions, contact your company admin."
- Brand: "AAPNA AI TrainIQ" (once trademark check passes; currently "Sales Coach")

## 4. API

| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|
| `POST /admin/users` | Existing | Org Admin, Super Admin | Add `sendInvite` boolean param (default false) |
| `POST /admin/users/:userId/resend-invite` | **New** | Org Admin, Super Admin | Generates new temporary password, sends invite email |

**POST /admin/users response (unchanged but new field):**
```json
{
  "success": true,
  "user": { ... },
  "temporaryPassword": "XXXX-XXXX",
  "inviteSent": true
}
```

**POST /admin/users/:userId/resend-invite response:**
```json
{
  "success": true,
  "temporaryPassword": "XXXX-XXXX",
  "inviteSent": true
}
```

## 5. Data changes
- None (no schema changes; reuses existing `users.last_login_at` and `users.status`)

## 6. Decisions
- Email templates use Microsoft Graph API (existing, production-ready)
- `SC_EMAIL_REDIRECT_TO` on staging intercepts all emails to test address
- If email sending fails: logged but doesn't block user creation (admin can retry via "Send again")
- Email templates for F-13 and F-15 are stubbed but ready (placeholder functions)

## 7. Agree with Rohit (learner side)
- None. This feature does not touch learner screens or services.

## 8. Shared UI changes / heads-up
- Invite and resend flows now send emails (activate F-07's placeholder UI)
- No menu or label changes (already done in F-02)

## 9. Acceptance criteria
- [ ] Email templates created and return correct subject and text
- [ ] `createUser` with `sendInvite: true` sends invite email after transaction commits
- [ ] `POST /admin/users` response includes `inviteSent: boolean`
- [ ] `POST /admin/users/:userId/resend-invite` endpoint exists and sends resend email
- [ ] "Send again" button on People page calls resend endpoint and shows password panel
- [ ] Invite dialog shows password panel after invite sent (from F-07, now activated)
- [ ] Staging email redirect works: all emails go to `SC_EMAIL_REDIRECT_TO` address
- [ ] No errors if email sending fails; user is created and admin can retry
- [ ] Playwright specs pass: invite → email/redirect → password panel → one-time password works
- [ ] No errors in production build
- [ ] All Playwright specs pass (this feature + full suite)

## 10. Playwright scenarios
Spec file: `frontend/e2e/F-11-invitations-email.spec.js`. All data operations within E2E test company.

**Setup:** Seed creates E2E Test Co. Playwright signs in as Super Admin.

- **Scenario 1:** Invite a learner → email sent, password panel shown
  - Open People, click "Invite people"
  - Fill name, email, leave role as User
  - Click "Send invitation"
  - Verify "Invitation sent" password panel shown
  - Verify one-time password displayed and can be copied

- **Scenario 2:** New person appears as "Invited" until they sign in
  - Invite person as above
  - Person signs in with temporary password, sets own password
  - Refresh People page
  - Verify status changed to "Active", "Send again" button gone

- **Scenario 3:** Admin can resend invitation
  - In People, find an Invited person
  - Click "Send again"
  - Verify "Invitation sent again" message
  - Verify new one-time password shown and different from first one

- **Scenario 4:** Company Admin can only invite to their own company
  - Sign in as Company Admin
  - Open People, click "Invite people"
  - Verify company field not shown (pre-selected)
  - Invite person
  - Verify user created in that company only

- **Scenario 5:** Super Admin can invite to any company
  - Sign in as Super Admin
  - Open People, click "Invite people"
  - Verify company field required
  - Select another company, invite person
  - Verify user created in selected company

- **Scenario 6:** Staging email redirect catches all emails
  - On staging with `SC_EMAIL_REDIRECT_TO` set
  - Invite person
  - Verify email logged or intercepted to redirect address (check server logs or test inbox)

## 11. Test results (filled in at close)
| Check | Result |
|---|---|
| `backend npm run test:unit` | Pending |
| `frontend npm run build` (no prototype code in `dist/`) | Pending |
| `frontend npm run build:staging` | Pending |
| `frontend npm run test:e2e` (this spec + full suite) | Pending |
| Manual run-through (Super Admin + Company Admin roles) | Pending |

## 12. Left over
- Email templates for F-13 (plan-ready, review-ready) are stubbed; F-13 will implement
- Email template for F-15 (go-live) is stubbed; F-15 will implement
- Bulk email invitations (CSV upload) deferred to January
- Password reset email (from `/admin/users/:userId/reset-password`) deferred to Phase 2 pending user research
