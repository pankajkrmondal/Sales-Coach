import prisma from '../../config/database.js';
import logger from '../../config/logger.js';
import { AccessDenied } from '../../utils/errors.js';

export async function list(user, filters) {
  const { from, to, resourceType, action, userId, organizationId, limit = 50, offset = 0 } = filters;

  // Access control: Company Admin sees only their company; Super Admin sees every company (or one, if asked)
  if (user.role !== 'super_admin' && organizationId && organizationId !== user.organization_id) {
    throw new AccessDenied('You can only view activity logs for your organization');
  }
  const where = user.role === 'super_admin'
    ? (organizationId ? { organization_id: organizationId } : {})
    : { organization_id: user.organization_id };

  // Date range filter (default: last 7 days). "to" is a day, so it includes the whole of that day.
  const toDate = to ? new Date(`${to}T23:59:59.999`) : new Date();
  const fromDate = from ? new Date(`${from}T00:00:00`) : new Date(toDate.getTime() - 7 * 24 * 60 * 60 * 1000);

  where.created_at = { gte: fromDate, lte: toDate };

  if (resourceType) where.resource_type = resourceType;
  if (action) where.action = action;
  if (userId) where.user_id = userId;

  const [activities, total] = await Promise.all([
    prisma.activity_log.findMany({
      where,
      include: { user: { select: { id: true, name: true, email: true } }, organization: { select: { id: true, name: true } } },
      orderBy: { created_at: 'desc' },
      take: parseInt(limit),
      skip: parseInt(offset),
    }),
    prisma.activity_log.count({ where }),
  ]);

  return { activities, total, limit: parseInt(limit), offset: parseInt(offset) };
}

export async function getDetail(user, id) {
  const activity = await prisma.activity_log.findUnique({
    where: { id },
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  if (!activity) return { activity: null };

  // Access control: User can only view activities from their organization (unless Super Admin)
  if (user.role !== 'super_admin' && activity.organization_id !== user.organization_id) {
    throw new AccessDenied('You can only view activity logs for your organization');
  }

  return { activity };
}

/**
 * Writes one entry. The action it records has already happened, so a failed write is logged
 * on the server and never fails that action (returns null).
 */
export async function capture(organizationId, userId, action, resourceType, resourceId, resourceName, beforeState, afterState, db = prisma) {
  try {
    const changesSummary = beforeState && afterState ? summarizeChanges(beforeState, afterState) : null;
    return await db.activity_log.create({
      data: {
        organization_id: organizationId,
        user_id: userId,
        action,
        resource_type: resourceType,
        resource_id: resourceId,
        resource_name: resourceName,
        before_state: beforeState,
        after_state: afterState,
        changes_summary: changesSummary,
      },
    });
  } catch (err) {
    logger.warn('Activity log entry not written', { action, resourceType, resourceId, error: err.message });
    return null;
  }
}

function summarizeChanges(before, after) {
  const changes = [];
  const beforeObj = typeof before === 'string' ? JSON.parse(before) : before;
  const afterObj = typeof after === 'string' ? JSON.parse(after) : after;

  for (const key of Object.keys(afterObj)) {
    if (JSON.stringify(beforeObj[key]) !== JSON.stringify(afterObj[key])) {
      changes.push(key);
    }
  }

  return changes.length > 0 ? changes.join(', ') : null;
}
