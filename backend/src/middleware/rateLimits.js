import net from 'node:net';
import rateLimit from 'express-rate-limit';
import { tokenUserId } from './auth.js';

const MINUTE = 60 * 1000;

/**
 * The caller's address as a key. One IPv6 connection owns a whole /64 network, so that counts as one address.
 */
export function addressKey(ip) {
  const address = String(ip || 'unknown').toLowerCase().split('%')[0];
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return mapped[1];
  if (!net.isIPv6(address)) return address;
  const [head, tail] = address.split('::').map((s) => s.split(':').filter(Boolean));
  const groups = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  const network = groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16));
  // Special addresses (IPv4 written as IPv6, this computer) are not in a network of their own
  return network.every((g) => g === '0') ? address : `${network.join(':')}::/64`;
}

const byAddress = (req) => addressKey(req.ip);
/** After sign-in only: people in one office share an address, not a limit. */
const byUser = (req) => `user:${req.user.id}`;
const byAddressAndEmail = (req) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 255) : '';
  return `${addressKey(req.ip)}|${email}`;
};

const limiter = ({ windowMs, limit, key = byAddress, text }) => rateLimit({
  windowMs,
  limit,
  keyGenerator: key,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: text },
});

/** Per person first, so that a person who is stopped does not use up the tries of the whole office. */
const perPersonAndAddress = (text) => [
  limiter({ windowMs: 15 * MINUTE, limit: 20, key: byAddressAndEmail, text }),
  limiter({ windowMs: 15 * MINUTE, limit: 100, text }), // one address cannot try endless emails
];

/** General API limit: per user with a genuine token, otherwise per address. */
export const apiLimiter = limiter({
  windowMs: MINUTE,
  limit: 300,
  key: (req) => {
    const userId = tokenUserId(req);
    return userId ? `user:${userId}` : byAddress(req);
  },
  text: 'Too many requests. Please slow down.',
});

/** Sign-in attempts per address and email. */
export const loginLimiter = perPersonAndAddress('Too many login attempts. Please try again in 15 minutes.');

/** Email-code checks per address and email: enough for typos, too few to guess a 6-digit code. */
export const verifyLimiter = perPersonAndAddress('Too many attempts. Please try again in 15 minutes.');

/** "Forgot password?" emails (G-08): nobody can fill a mailbox, and one office can still help itself. */
export const forgotPasswordLimiter = [
  limiter({ windowMs: 60 * MINUTE, limit: 5, key: byAddressAndEmail, text: 'Too many codes for this email. Please try again in an hour.' }),
  limiter({ windowMs: 60 * MINUTE, limit: 50, text: 'Too many codes from this network. Please try again later.' }),
];

/** Password changes per user: the current password cannot be guessed. */
export const passwordChangeLimiter = limiter({ windowMs: 15 * MINUTE, limit: 20, key: byUser, text: 'Too many attempts. Please try again in 15 minutes.' });

/** Public certificate checks per address (QR page): plenty for people, too few to scan codes. */
export const certificateLookupLimiter = limiter({ windowMs: 15 * MINUTE, limit: 60, text: 'Too many checks. Please try again in 15 minutes.' });

/** Learning Assistant bursts per user (the daily per-learner limit is applied in the service). */
export const assistantLimiter = limiter({ windowMs: MINUTE, limit: 10, key: byUser, text: 'You are asking very quickly. Please wait a moment.' });

/** Roleplay messages per user (the turn cap and daily session limits are applied in the service). */
export const roleplayLimiter = limiter({ windowMs: MINUTE, limit: 15, key: byUser, text: 'You are sending messages very quickly. Please wait a moment.' });

/** Public sign-up per address (doc 09, step 3.3). */
export const signupLimiter = limiter({ windowMs: 60 * MINUTE, limit: 5, text: 'Too many sign-ups from this network. Please try again later.' });
