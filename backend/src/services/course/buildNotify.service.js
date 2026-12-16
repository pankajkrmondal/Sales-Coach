/**
 * F-13: the two emails of the build flow, sent to the person who started the build.
 *  - plan ready:   the outline is written and waits for approval (the one pause)
 *  - review ready: lessons and quiz are written and checked; only approvals are left
 * Sending is best effort: a missing mailbox or a mail error is logged and never fails the build.
 */
import prisma from '../../config/database.js';
import config from '../../config/index.js';
import logger from '../../config/logger.js';
import { sendEmail } from '../email/email.service.js';
import { planReadyTemplate, reviewReadyTemplate } from '../email/templates.js';

async function recipientAndProduct(programId, userId) {
  if (!userId) return null;
  const [user, program] = await Promise.all([
    prisma.users.findUnique({ where: { id: userId }, select: { email: true, status: true } }),
    prisma.programs.findUnique({
      where: { id: programId },
      select: { product: { select: { id: true, name: true, organization: { select: { name: true } } } } },
    }),
  ]);
  if (!user?.email || user.status === 'disabled' || !program?.product) return null;
  const { product } = program;
  return { to: user.email, productName: product.name, company: product.organization.name, appUrl: `${config.cors.frontendUrl}/admin/products/${product.id}` };
}

async function send(kind, template, { programId, userId }) {
  try {
    const target = await recipientAndProduct(programId, userId);
    if (!target) return { sent: false };
    const { subject, text } = template({ productName: target.productName, company: target.company, appUrl: target.appUrl });
    const r = await sendEmail({ to: target.to, subject, text });
    return { sent: true, ...r };
  } catch (err) {
    logger.warn(`Build email (${kind}) not sent`, { programId, error: err.message });
    return { sent: false, error: err.message };
  }
}

export const notifyPlanReady = (args) => send('plan ready', planReadyTemplate, args);
export const notifyReviewReady = (args) => send('review ready', reviewReadyTemplate, args);
