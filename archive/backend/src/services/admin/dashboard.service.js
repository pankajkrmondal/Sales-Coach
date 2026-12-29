/**
 * RETIRED in F-23 (19 Dec 2026): no longer called. Its route (GET /admin/dashboard) and controller
 * (getDashboard) are commented out in routes/index.js and admin.controller.js.
 * Why: it had no "all companies" for the Super Admin, only four learner stages, a fixed 80 pass
 * mark, and it flagged every learner without a certificate as needing help.
 * Replaced by: GET /admin/overview (services/scoring/overview.service.js, adminOverview).
 * Kept for reference; see docs/super-admin/features/F-23-admin-home.md.
 *
 * Dashboard calculations: learner stages, help reasons, action items.
 * Set-based queries (no per-learner loops) to avoid N+1 performance issues.
 * Implements 60s cache layer.
 */

import prisma from '../../config/database.js';
import { STATUS_SELECT, withStatusFields } from './productStatus.service.js';

// In-memory cache: map of "orgId" -> { data, timestamp }
const cache = new Map();
const CACHE_TTL = 60 * 1000; // 60 seconds

function getCached(orgId) {
  const entry = cache.get(orgId);
  if (entry && Date.now() - entry.timestamp < CACHE_TTL) {
    return entry.data;
  }
  cache.delete(orgId);
  return null;
}

function setCached(orgId, data) {
  cache.set(orgId, { data, timestamp: Date.now() });
}

/**
 * Categorize learners into stages: learning, sales (Sales training started), practicing, certified
 * Uses set-based queries: one query per data type, group by learner
 */
export async function learnerStage(enrollments) {
  if (!enrollments || enrollments.length === 0) {
    return { learning: 0, sales: 0, practicing: 0, certified: 0 };
  }

  const learnerIds = [...new Set(enrollments.map((e) => e.user_id))];

  // Query: lesson progress for all learners (set-based)
  const lessonProgress = await prisma.lesson_progress.findMany({
    where: { user_id: { in: learnerIds } },
    select: { user_id: true, lesson_id: true },
  });

  // Query: quiz attempts (set-based)
  const quizAttempts = await prisma.quiz_attempts.findMany({
    where: { user_id: { in: learnerIds } },
    select: { user_id: true, score: true },
  });

  // Query: certificates (set-based)
  const certificates = await prisma.certificates.findMany({
    where: { user_id: { in: learnerIds } },
    select: { user_id: true },
  });

  // Query: roleplay sessions (practice)
  const roleplaySessions = await prisma.roleplay_sessions.findMany({
    where: { user_id: { in: learnerIds } },
    select: { user_id: true },
  });

  // Query: Sales training progress (any saved topic step)
  const salesRows = await prisma.sales_topic_progress.findMany({
    where: { user_id: { in: learnerIds } },
    select: { user_id: true },
    distinct: ['user_id'],
  });

  // Group data by learner
  const learnerData = {};
  learnerIds.forEach((id) => {
    learnerData[id] = {
      lessonsCompleted: 0,
      quizzesPassed: 0,
      hasCertificate: false,
      practiceSessionCount: 0,
      salesStarted: false,
    };
  });

  // Count lessons completed per learner
  // A lesson_progress row means the lesson is finished
  lessonProgress.forEach((lp) => {
    learnerData[lp.user_id].lessonsCompleted += 1;
  });

  // Count quizzes passed per learner (pass mark = 80)
  quizAttempts.forEach((qa) => {
    if (qa.score >= 80) {
      learnerData[qa.user_id].quizzesPassed += 1;
    }
  });

  // Check certificates
  certificates.forEach((cert) => {
    learnerData[cert.user_id].hasCertificate = true;
  });

  // Count practice sessions
  roleplaySessions.forEach((rs) => {
    learnerData[rs.user_id].practiceSessionCount += 1;
  });

  salesRows.forEach((s) => {
    learnerData[s.user_id].salesStarted = true;
  });

  // Categorize: learning (lessons/quizzes), sales (Sales training started), practicing (practice sessions), certified (has cert)
  let learning = 0;
  let sales = 0;
  let practicing = 0;
  let certified = 0;

  Object.values(learnerData).forEach((data) => {
    if (data.hasCertificate) {
      certified += 1;
    } else if (data.practiceSessionCount > 0) {
      practicing += 1;
    } else if (data.salesStarted) {
      sales += 1;
    } else if (data.lessonsCompleted > 0 || data.quizzesPassed > 0) {
      learning += 1;
    }
  });

  return { learning, sales, practicing, certified };
}

/**
 * Identify learners who may need help
 * Returns array of learners with their issues
 */
export async function helpReasons(enrollments) {
  if (!enrollments || enrollments.length === 0) {
    return [];
  }

  const learnerIds = [...new Set(enrollments.map((e) => e.user_id))];
  const users = await prisma.users.findMany({
    where: { id: { in: learnerIds } },
    select: { id: true, name: true, email: true },
  });

  // Query: quiz attempts
  const quizAttempts = await prisma.quiz_attempts.findMany({
    where: { user_id: { in: learnerIds } },
    select: { user_id: true, score: true },
  });

  // Query: roleplay sessions
  const roleplaySessions = await prisma.roleplay_sessions.findMany({
    where: { user_id: { in: learnerIds } },
    select: { user_id: true },
  });

  // Query: certificates
  const certificates = await prisma.certificates.findMany({
    where: { user_id: { in: learnerIds } },
    select: { user_id: true },
  });

  // Categorize by reason
  const needsHelp = [];

  users.forEach((user) => {
    const reasons = [];
    const userQuizzes = quizAttempts.filter((qa) => qa.user_id === user.id);
    const userPracticeSessions = roleplaySessions.filter((rs) => rs.user_id === user.id);
    const userHasCert = certificates.some((c) => c.user_id === user.id);

    if (userQuizzes.some((q) => q.score < 80)) {
      reasons.push('Quiz score below 80%');
    }
    if (userPracticeSessions.length === 0) {
      reasons.push('No practice calls');
    }
    if (!userHasCert) {
      reasons.push('No certification yet');
    }

    if (reasons.length > 0) {
      needsHelp.push({
        user: user,
        reasons,
      });
    }
  });

  return needsHelp;
}

/**
 * Calculate action items: pending sign-ups, pending updates, products waiting
 */
export async function actionItems(products, organizationId) {
  const items = [];

  // Count pending sign-ups per org
  const pendingSignups = await prisma.users.count({
    where: { organization_id: organizationId, status: 'pending' },
  });
  if (pendingSignups > 0) {
    items.push({
      type: 'pending-signups',
      title: `${pendingSignups} pending sign-up${pendingSignups === 1 ? '' : 's'}`,
      action: 'Review and approve',
    });
  }

  // Count pending updates per org's products
  if (products && products.length > 0) {
    const productIds = products.map((p) => p.id);
    const pendingUpdates = await prisma.content_updates.count({
      where: { product_id: { in: productIds }, status: 'pending' },
    });
    if (pendingUpdates > 0) {
      items.push({
        type: 'pending-updates',
        title: `${pendingUpdates} proposed update${pendingUpdates === 1 ? '' : 's'}`,
        action: 'Review and decide',
      });
    }
  }

  // Products waiting for action (in review stage)
  const productsWaiting = products?.filter((p) => p.step === 'review') || [];
  if (productsWaiting.length > 0) {
    items.push({
      type: 'products-waiting',
      title: `${productsWaiting.length} product${productsWaiting.length === 1 ? '' : 's'} in review`,
      action: 'Approve modules and go live',
      products: productsWaiting.map((p) => ({ id: p.id, name: p.name })),
    });
  }

  return items;
}

/**
 * Get full dashboard data for an organization
 * Includes caching at 60s
 */
export async function getDashboardData(organizationId) {
  // Check cache
  const cached = getCached(organizationId);
  if (cached) {
    return cached;
  }

  // Query enrollments for the organization
  const enrollments = await prisma.enrollments.findMany({
    where: { user: { organization_id: organizationId } },
    select: { user_id: true },
  });

  // Query products for the organization
  const products = (await prisma.products.findMany({
    where: { organization_id: organizationId },
    select: { id: true, name: true, ...STATUS_SELECT },
  })).map(withStatusFields);

  // Calculate dashboard components
  const learnersByStage = await learnerStage(enrollments);
  const whoNeedsHelp = await helpReasons(enrollments);
  const items = await actionItems(products, organizationId);

  const data = {
    learnersByStage,
    whoNeedsHelp,
    actionItems: items,
  };

  // Cache it
  setCached(organizationId, data);

  return data;
}
