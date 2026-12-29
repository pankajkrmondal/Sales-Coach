/**
 * "Forgot password?" by email (G-08):
 *  - the answer is the same for every email, and it does not wait for the lookup or the mail server
 *  - only active people of an active company get a code
 *  - a reset ends every older sign-in (authenticate compares password_changed_at)
 */
import bcrypt from 'bcryptjs';
import prisma from '../../config/database.js';
import config from '../../config/index.js';
import logger from '../../config/logger.js';
import { USER_STATUS } from '../../config/roles.js';
import AppError from '../../utils/AppError.js';
import { capture } from '../activity-log/activity-log.service.js';
import { emailConfigured, sendEmail } from '../email/email.service.js';
import { passwordResetTemplate } from '../email/templates.js';
import { passwordProblem } from '../users/policy.js';
import { checkCode, createCode, PURPOSE, useUpCode } from './emailCode.service.js';

export const RESET_MESSAGE = 'If this email has an account, we have sent it a 6-digit code.';

/** The person with this email, if they may sign in (the same rules as `login`). */
async function personFor(email) {
  const user = await prisma.users.findUnique({
    where: { email: email.trim().toLowerCase() },
    include: { organization: { select: { name: true, status: true } } },
  });
  const allowed = user?.status === USER_STATUS.ACTIVE
    && user.organization?.status === 'active'
    && !(user.source === 'self_signup' && !user.email_verified_at);
  return allowed ? user : null;
}

export async function sendResetCode(email) {
  const user = await personFor(email);
  const code = user && (await createCode(user.id, PURPOSE.PASSWORD_RESET));
  if (code) await sendEmail({ to: user.email, ...passwordResetTemplate({ name: user.name, code, minutes: config.signup.otpTtlMinutes }) });
}

export function requestReset({ email }) {
  if (!emailConfigured()) throw new AppError('Ask your admin to reset your password.', 503);
  // In the background: the time that the answer takes must not tell whether the account exists
  sendResetCode(email).catch((err) => logger.error('Password reset email not sent', { error: err.message }));
  return { message: RESET_MESSAGE };
}

/** Sets the new password and returns the id of the person. Every refusal of the code reads the same. */
export async function resetWithCode({ email, code, newPassword }) {
  const problem = passwordProblem(newPassword);
  if (problem) throw new AppError(problem, 400);
  const fail = () => new AppError('The code is not correct or has expired. Send a new code and try again.', 400);

  const user = await personFor(email);
  const codeId = user && (await checkCode(user.id, PURPOSE.PASSWORD_RESET, code));
  if (!codeId) throw fail();
  // Only somebody with the right code gets here, and the code stays open for another try
  if (await bcrypt.compare(newPassword, user.password_hash)) throw new AppError('Choose a password different from the current one.', 400);

  const password_hash = await bcrypt.hash(newPassword, 12);
  await prisma.$transaction(async (tx) => {
    if (!(await useUpCode(codeId, tx))) throw fail();
    await tx.users.update({
      where: { id: user.id },
      data: { password_hash, must_change_password: false, password_changed_at: new Date(), last_login_at: new Date() },
    });
  });
  await capture(user.organization_id, user.id, 'UPDATE', 'USER', user.id, user.name, null, { event: 'password reset with a code by email' });
  return user.id;
}
