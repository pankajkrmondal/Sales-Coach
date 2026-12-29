# G-08 · "Forgot password?" by email

**Status:** Built, waits for the database addition · **Chat date:** 28 Dec 2026 · **Package:** 6D of the closing plan · **Commit:** not committed

## 1. Goal
A person who forgot their password sets a new one with a code from an email, without an admin.

## 2. Sources
- Brief: `handover/backend.md`, part 2 (P4)

## 3. Screens and states
- **Sign-in:** "Forgot password?" under the form. When email is not set up: "Forgot your password? Ask your admin to reset your password."
- **`/forgot-password`, first part:** the work email, taken over from the sign-in form.
- **Second part:** the code, the new password twice, "Send a new code". A success signs the person in, on the page that was asked for before sign-in.
- **Refused:** a wrong, an expired and a used code, and an unknown email, all read "The code is not correct or has expired."

## 4. API
| Method and path | New or existing | Who may call it | Notes |
|---|---|---|---|
| POST `/auth/forgot-password` `{ email }` | New | Public | Same answer for every email, sent before the lookup. 503 when email is not set up. 5 per hour for an address and email, 50 per hour for an address |
| POST `/auth/reset-password` `{ email, code, newPassword }` | New | Public | Answers like a sign-in: `token`, `user`. `verifyLimiter` |
| GET `/auth/signup-status` | Existing | Public | New field `passwordReset`: true when email is set up |

## 5. Data changes
`email_verifications.purpose`, `VARCHAR(20) NOT NULL DEFAULT 'signup'` (`signup` or `password_reset`). In `schema.prisma`; **not applied yet**, waits for approval. It must be in the database before this version of the server starts there: without it, password reset sends nothing and sign-up codes fail. `db:push` run on: nowhere.

## 6. Decisions
- Codes: 15 minutes, 5 attempts, one new code per minute, stored as a hash. Shared with sign-up in `services/auth/emailCode.service.js`. An attempt is counted before the comparison, so requests at the same moment get no extra attempts.
- Only active people of an active company get a code. Checked again when the code is used.
- A reset clears "must change password", ends older sign-ins and is in the activity log.
- The code is not in the subject of the email, because the server log keeps subjects.

## 7. Agree with Rohit (learner side)
None. The sign-in screen has one new link.

## 8. Shared UI changes / heads-up
New public route `/forgot-password`. `PasswordForm.jsx` exports its rules for a new password.

## 9. Acceptance criteria
- [x] The happy path, a wrong code, an expired code, an unknown email with the same answer
- [ ] A real email arrives and its code works (package 9A)

## 10. Playwright scenarios
`frontend/e2e/G-08-password-reset.spec.js`, project `g08-stubbed`: 5 tests.

## 11. Test results
See the log in `handover/PROGRESS.md`, package 6D.

## 12. Left over
The live check with a real mailbox: package 9A. It needs the new Microsoft mail secret.
