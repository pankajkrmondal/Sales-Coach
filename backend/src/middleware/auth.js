import jwt from 'jsonwebtoken';
import config from '../config/index.js';
import prisma from '../config/database.js';
import { normalizeRole, ROLES, USER_STATUS } from '../config/roles.js';
import { assignedProductIds } from '../services/users/access.service.js';
import AppError from '../utils/AppError.js';

/** The only signed-in routes open while a user must still change their password. */
const PASSWORD_CHANGE_PATHS = ['/auth/me', '/auth/change-password'];

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, org: user.organization_id }, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });
}

const bearerToken = (req) => {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
};

/** The user id in a genuine token, or null. Only for counting requests: it does not check the account. */
export function tokenUserId(req) {
  try {
    return jwt.verify(bearerToken(req), config.jwt.secret).sub || null;
  } catch {
    return null;
  }
}

/**
 * Requires a valid Bearer token; loads the user so status and role are always current.
 * A sign-in from before the last password change, a disabled user, or any user of a disabled company, is refused. Product managers get
 * `productIds` (their assigned products) for the product-scope checks.
 */
export async function authenticate(req, res, next) {
  try {
    const token = bearerToken(req);
    if (!token) throw new AppError('Please log in.', 401);

    let payload;
    try {
      payload = jwt.verify(token, config.jwt.secret);
    } catch {
      throw new AppError('Your session has expired. Please log in again.', 401);
    }

    const user = await prisma.users.findUnique({
      where: { id: payload.sub },
      include: { organization: { select: { name: true, status: true } } },
    });
    if (!user || user.status === USER_STATUS.DISABLED || user.organization?.status === 'disabled') {
      throw new AppError('Account not available.', 401);
    }
    // `iat` is in whole seconds, so the date is compared in whole seconds too
    if (user.password_changed_at && payload.iat < Math.floor(user.password_changed_at.getTime() / 1000)) {
      throw new AppError('Your password was changed. Please log in again.', 401);
    }
    user.role = normalizeRole(user.role);
    // An admin-created account (or a reset password) must choose its own password before anything else
    const path = req.originalUrl.split('?')[0];
    if (user.must_change_password && !PASSWORD_CHANGE_PATHS.some((p) => path.endsWith(p))) {
      throw new AppError('Please choose a new password first.', 403);
    }
    if (user.role === ROLES.PRODUCT_MANAGER) user.productIds = await assignedProductIds(user.id);
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

/** Allows only the given roles. */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError('You do not have access to this.', 403));
    }
    return next();
  };
}

/**
 * Blocks pending accounts. Put on every route that can call the AI, so
 * self-registered users cannot spend the budget before a SuperAdmin approves them.
 */
export function requireActive(req, res, next) {
  if (req.user?.status !== USER_STATUS.ACTIVE) {
    return next(new AppError('Your account is waiting for approval. You can use this once an admin approves it.', 403));
  }
  return next();
}
