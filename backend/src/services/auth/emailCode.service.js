/**
 * One-time codes by email: 6 digits, kept only as a hash, 15 minutes, 5 attempts, one new code per minute.
 * Each code has a purpose, so a sign-up code can never reset a password. Moved here from signup.service.js (G-08).
 */
import crypto from 'node:crypto';
import prisma from '../../config/database.js';
import config from '../../config/index.js';
import { sha256 } from '../../utils/hash.js';

export const PURPOSE = { SIGNUP: 'signup', PASSWORD_RESET: 'password_reset' };
const RESEND_COOLDOWN_MS = 60_000;

const codeHash = (userId, code) => sha256(`${userId}:${code}`);

/** Creates a code and ends the earlier ones of this purpose. Null within a minute of the last one: send nothing then. */
export async function createCode(userId, purpose) {
  const last = await prisma.email_verifications.findFirst({ where: { user_id: userId, purpose }, orderBy: { created_at: 'desc' } });
  if (last && Date.now() - last.created_at.getTime() < RESEND_COOLDOWN_MS) return null;
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await prisma.$transaction([
    prisma.email_verifications.updateMany({ where: { user_id: userId, purpose, used_at: null }, data: { used_at: new Date() } }),
    prisma.email_verifications.create({
      data: {
        user_id: userId,
        purpose,
        code_hash: codeHash(userId, code),
        expires_at: new Date(Date.now() + config.signup.otpTtlMinutes * 60_000),
      },
    }),
  ]);
  return code;
}

/**
 * The id of the open code when `code` is right, otherwise null. The attempt is counted before the comparison,
 * in one statement, so many requests at once do not get more than 5 attempts.
 */
export async function checkCode(userId, purpose, code) {
  const row = await prisma.email_verifications.findFirst({ where: { user_id: userId, purpose, used_at: null }, orderBy: { created_at: 'desc' } });
  if (!row) return null;
  const { count } = await prisma.email_verifications.updateMany({
    where: { id: row.id, used_at: null, expires_at: { gt: new Date() }, attempts: { lt: config.signup.otpMaxAttempts } },
    data: { attempts: { increment: 1 } },
  });
  if (!count) return null;
  const expected = Buffer.from(row.code_hash);
  const given = Buffer.from(codeHash(userId, String(code).trim()));
  return expected.length === given.length && crypto.timingSafeEqual(expected, given) ? row.id : null;
}

/** Uses the code up. False when another request was faster. Call it in the transaction of the change it allows. */
export async function useUpCode(id, db = prisma) {
  const { count } = await db.email_verifications.updateMany({ where: { id, used_at: null }, data: { used_at: new Date() } });
  return count === 1;
}
