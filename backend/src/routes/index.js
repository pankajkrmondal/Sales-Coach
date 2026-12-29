import { Router } from 'express';
import { z } from 'zod';
import prisma from '../config/database.js';
import config from '../config/index.js';
import { pingRedis, withRedisTimeout } from '../config/redis.js';
import { countWorkers } from '../queues/index.js';
import { authenticate, requireActive, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { assistantLimiter, certificateLookupLimiter, loginLimiter, passwordChangeLimiter, roleplayLimiter, forgotPasswordLimiter, signupLimiter, verifyLimiter } from '../middleware/rateLimits.js';
import * as learner from '../controllers/learner.controller.js';
import { ALL_ROLES, REVIEW_ROLES, ROLES } from '../config/roles.js';
import { scopeObjectionIds, scopeTo } from '../middleware/scope.js';
import { checkIds } from '../middleware/ids.js';
import * as auth from '../controllers/auth.controller.js';
import * as admin from '../controllers/admin.controller.js';
import * as users from '../controllers/users.controller.js';
import * as content from '../controllers/content.controller.js';
import * as products from '../controllers/products.controller.js';
import * as salesInputs from '../controllers/salesInputs.controller.js';
import { SEGMENT_DIMENSIONS } from '../services/segments/segmentRegistry.js';
import * as course from '../controllers/course.controller.js';
import * as personas from '../controllers/persona.controller.js';
import * as roleplay from '../controllers/roleplay.controller.js';
import * as drills from '../controllers/drills.controller.js';
import * as scoring from '../controllers/scoring.controller.js';
import * as activityLog from '../controllers/activity-log.controller.js';
import { isPublicWebUrl, PRIVATE_ADDRESS } from '../services/ingestion/addressCheck.js';
import { goLiveSchema, rulesPatchSchema } from '../services/products/goLive.service.js';
import { OBJECTION_CATEGORIES } from '../ai/schemas/objectionLibrary.js';
import { verifyCertificate } from '../controllers/verify.controller.js';

const router = Router();
checkIds(router);

// ── Health ────────────────────────────────────────────────────────────
// "ok" only when the database, Redis and at least one worker are up. HTTP 503 only
// when the database is down (nothing works then); without Redis or a worker, pages
// still load but background jobs do not run, so that is "degraded" with HTTP 200.
router.get('/health', async (req, res) => {
  const database = await prisma.$queryRaw`SELECT 1`.then(() => 'ok', () => 'error');
  let redis = 'error';
  let workers = null;
  try {
    await pingRedis();
    redis = 'ok';
    workers = await withRedisTimeout(countWorkers());
  } catch {
    // reported as redis: 'error' or workers: null
  }
  const healthy = database === 'ok' && redis === 'ok' && workers > 0;
  res.status(database === 'ok' ? 200 : 503).json({ status: healthy ? 'ok' : 'degraded', database, redis, workers, env: config.env });
});

// ── Auth ──────────────────────────────────────────────────────────────
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
router.post('/auth/login', loginLimiter, validate(loginSchema), auth.login);
router.get('/auth/me', authenticate, auth.me);
// Public sign-up (doc 09 step 3.3): rate-limited per IP
const registerSchema = z.object({
  name: z.string().trim().min(2).max(200),
  email: z.string().trim().email().max(255),
  password: z.string().min(8, 'Use at least 8 characters').max(200),
  productId: z.string().uuid(),
});
const verifySchema = z.object({ email: z.string().trim().email(), code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code') });
const resendSchema = z.object({ email: z.string().trim().email() });
router.get('/auth/signup-status', auth.signupStatus);
router.post('/auth/register', signupLimiter, validate(registerSchema), auth.register);
router.post('/auth/resend-code', signupLimiter, validate(resendSchema), auth.resendCode);
router.post('/auth/verify-email', verifyLimiter, validate(verifySchema), auth.verifyEmail);
// "Forgot password?" by email (G-08)
router.post('/auth/forgot-password', forgotPasswordLimiter, validate(resendSchema), auth.forgotPassword);
router.post('/auth/reset-password', verifyLimiter, validate(verifySchema.extend({
  newPassword: z.string().min(8, 'Use at least 8 characters').max(200),
})), auth.resetPassword);

// ── Public certificate verification (QR code) ─────────────────────────
router.get('/verify/:code', certificateLookupLimiter, verifyCertificate);

router.post('/auth/change-password', authenticate, passwordChangeLimiter, validate(z.object({
  currentPassword: z.string().min(1, 'Enter your current password').max(200),
  newPassword: z.string().min(8, 'Use at least 8 characters').max(200),
})), auth.changePassword);

// ── Admin access (G1, doc 13 section 6.6) ─────────────────────────────
// superAdmin:    platform settings, AI cost, companies
// orgAdmins:     users, teams, sign-up approvals (company admins: their own company)
// contentAdmins: content, course, personas, website updates, certificates; every route
//                that names a product item is also scoped to it (scopeTo), so product
//                managers reach only their assigned products
const signedIn = [authenticate, requireActive];
const superAdmin = [...signedIn, requireRole(ROLES.SUPER_ADMIN)];
const orgAdmins = [...signedIn, requireRole(ROLES.COMPANY_ADMIN, ROLES.SUPER_ADMIN)];
const contentAdmins = [...signedIn, requireRole(ROLES.PRODUCT_MANAGER, ROLES.COMPANY_ADMIN, ROLES.SUPER_ADMIN)];
const inProduct = [...contentAdmins, scopeTo('product', 'productId')];

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
router.get('/admin/overview', ...contentAdmins, validate(z.object({ orgId: z.string().uuid().optional() }), 'query'), admin.overview);
router.get('/admin/ai/usage', ...superAdmin, validate(z.object({ from: isoDay.optional(), to: isoDay.optional() }), 'query'), admin.aiUsage);
// moved_from: the old address of a website that moved (F-19 step 4), so its pages are renamed, not added again
const syncNowSchema = z.object({ moved_from: z.string().trim().url().max(2000).optional() }).default({});
router.post('/admin/products/:productId/sync', ...inProduct, validate(syncNowSchema), admin.runSyncNow);
router.get('/admin/users/pending', ...orgAdmins, admin.pendingUsers);
router.post('/admin/users/:userId/approve', ...orgAdmins, admin.approveUser);
router.get('/admin/content-updates', ...contentAdmins, validate(z.object({ status: z.enum(['pending', 'approved', 'rejected', 'superseded']).optional(), productId: z.string().uuid().optional() }), 'query'), admin.contentUpdates);
const updateDraft = z.object({
  preset: z.enum(['shorter', 'simpler', 'sales_example', 'match_website']).optional(),
  note: z.string().trim().max(2000).optional(),
  lessonIds: z.array(z.string().uuid()).max(100).optional(),
});
router.get('/admin/products/:productId/updates', ...inProduct, admin.productUpdates);
router.post('/admin/content-updates/:id/revisions', ...contentAdmins, scopeTo('contentUpdate'), validate(updateDraft), admin.draftUpdateRevisions);
router.post('/admin/content-updates/:id/approve', ...contentAdmins, scopeTo('contentUpdate'), validate(z.object({ revisionIds: z.array(z.string().uuid()).max(100).default([]) })), admin.approveUpdate);
router.post('/admin/content-updates/:id/reject', ...contentAdmins, scopeTo('contentUpdate'), admin.rejectUpdate);
router.post('/admin/content-updates/:id/review', ...contentAdmins, scopeTo('contentUpdate'), validate(z.object({ decision: z.enum(['approved', 'rejected']) })), admin.reviewContentUpdate);
router.get('/admin/settings/overview', ...superAdmin, admin.settingsOverview);
router.get('/admin/settings/signup', ...superAdmin, admin.signupSettings);
router.put('/admin/settings/signup', ...superAdmin, validate(z.object({ enabled: z.boolean() })), admin.updateSignupSetting);
// 8A (29 Dec 2026): only back to draft. A product goes live through /go-live, which checks the modules and enrols the learners
router.patch('/admin/products/:productId/status', ...superAdmin, scopeTo('product', 'productId'), validate(z.object({ status: z.enum(['draft']) })), admin.updateProductStatus);

// Users, teams and companies (G1)
const orgQuery = z.object({ orgId: z.string().uuid().optional() });
// People and teams lists: a Super Admin may also ask for 'all' companies (others always get their own)
const orgOrAllQuery = z.object({ orgId: z.union([z.string().uuid(), z.literal('all')]).optional() });
const idList = z.array(z.string().uuid()).max(200);
const roleEnum = z.enum([...ALL_ROLES]);
const userCreate = z.object({
  organizationId: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(200),
  email: z.string().trim().email().max(255),
  role: roleEnum,
  password: z.string().min(8, 'Use at least 8 characters').max(200).optional(),
  programIds: idList.optional(),
  productIds: idList.optional(),
  teamIds: idList.optional(),
  sendInvite: z.boolean().default(false),
});
const userUpdate = z
  .object({
    name: z.string().trim().min(2).max(200),
    role: roleEnum,
    status: z.enum(['active', 'disabled']),
    programIds: idList,
    productIds: idList,
    teamIds: idList,
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
const teamBody = {
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).nullish(),
  productId: z.string().uuid().optional(),
  managerIds: idList,
  memberIds: idList,
};
router.get('/admin/access-options', ...orgAdmins, validate(orgQuery, 'query'), users.accessOptions);
router.get('/admin/users', ...orgAdmins, validate(orgOrAllQuery.extend({
  q: z.string().trim().max(100).optional(),
  role: roleEnum.optional(),
  status: z.enum(['pending', 'active', 'disabled', 'invited', 'signed_in']).optional(),
}), 'query'), users.listUsers);
router.post('/admin/users', ...orgAdmins, validate(userCreate), users.createUser);
router.patch('/admin/users/:userId', ...orgAdmins, validate(userUpdate), users.updateUser);
router.post('/admin/users/:userId/reset-password', ...orgAdmins, users.resetPassword);
router.post('/admin/users/:userId/resend-invite', ...orgAdmins, users.resendInvite);
router.get('/admin/teams', ...orgAdmins, validate(orgOrAllQuery, 'query'), users.listTeams);
router.post('/admin/teams', ...orgAdmins, validate(z.object({
  organizationId: z.string().uuid().optional(),
  ...teamBody,
  managerIds: idList.default([]),
  memberIds: idList.default([]),
})), users.createTeam);
router.patch('/admin/teams/:teamId', ...orgAdmins, validate(z.object(teamBody).partial().refine((v) => Object.keys(v).length > 0, 'Nothing to update')), users.updateTeam);
router.delete('/admin/teams/:teamId', ...orgAdmins, users.deleteTeam);
router.get('/admin/companies', ...superAdmin, users.listCompanies);
router.post('/admin/companies', ...superAdmin, validate(z.object({
  name: z.string().trim().min(2).max(200),
  admin: z.object({
    name: z.string().trim().min(2).max(200),
    email: z.string().trim().email().max(255),
    password: z.string().min(8, 'Use at least 8 characters').max(200).optional(),
  }),
})), users.createCompany);
router.patch('/admin/companies/:orgId', ...superAdmin, validate(z.object({
  name: z.string().trim().min(2).max(200),
  status: z.enum(['active', 'disabled']),
}).partial().refine((v) => Object.keys(v).length > 0, 'Nothing to update')), users.updateCompany);

// Products: setup, onboarding steps and documents (G2)
const webUrl = z.string().trim().max(500).regex(/^https?:\/\/[^\s]+$/i, 'Use a full web address starting with https://')
  .refine(isPublicWebUrl, PRIVATE_ADDRESS);
const sourceRef = z.string().trim().max(500).regex(/^(https?|doc):\/\/[^\s]+$/i, 'Use a web address (https://…) or a document reference (doc://…)')
  .refine((v) => /^doc:/i.test(v) || isPublicWebUrl(v), PRIVATE_ADDRESS);
const shortText = (max) => z.string().trim().max(max);
const pathList = z.array(shortText(200)).max(100);
const productBody = {
  name: z.string().trim().min(2).max(200),
  description: z.string().trim().max(1000).nullish(),
  website_url: webUrl.nullish(),
  sitemap_url: webUrl.nullish(),
  exclude_paths: pathList.optional(),
};
const settingsBody = z.object({
  facts: z.object({
    buyer_summary: shortText(2000).default(''),
    pricing_rule: shortText(3000).default(''),
    top_competitors: z.array(shortText(100).min(1)).max(20).default([]),
  }).nullable(),
  course: z.object({
    target_modules: shortText(20).default('10 to 15'),
    lessons_per_module: shortText(20).default('3 to 5'),
    exclude_paths: pathList.default([]),
    comparison_path: shortText(200).nullish(),
    suggested_outline: z.array(shortText(300).min(1)).max(30).default([]),
  }).nullable(),
  segments: z.array(z.object({
    dimension: z.enum([...SEGMENT_DIMENSIONS]),
    name: shortText(100).min(1),
    // G-03 (19 Dec 2026): RETIRED, url: sourceRef,
    // A customer without a page is written from the product's material
    url: sourceRef.nullish(),
  })).max(100)
    .refine((list) => new Set(list.map((s) => `${s.dimension}|${s.name.toLowerCase()}`)).size === list.length, 'Each segment name must be unique within its dimension')
    .nullable(),
  objection_groups: z.object({
    groups: z.array(z.object({
      key: z.string().trim().min(2).max(50).regex(/^[a-z0-9:_-]+$/, 'Use lower-case letters, digits, "-", "_" or ":"'),
      label: shortText(200).min(2),
      focus: shortText(2000).min(5),
      urls: z.array(sourceRef).max(50).default([]),
      url_prefix: sourceRef.nullish(),
      target: shortText(20).default('10 to 14'),
    // G-03 (19 Dec 2026): RETIRED, a group without pages is written from the product's material
    // }).refine((g) => g.urls.length || g.url_prefix, 'Give pages or a URL prefix')).max(30)
    })).max(30)
      .refine((list) => new Set(list.map((g) => g.key)).size === list.length, 'Group keys must be unique'),
    segment_groups: z.object({ focus: shortText(2000).min(5), target: shortText(20) }).optional(),
    // G-03: one group per top competitor in "What the AI knows", from this template ({{competitor}})
    competitor_groups: z.object({
      focus: shortText(2000).min(5),
      target: shortText(20).default('10 to 14'),
      max: z.number().int().min(0).max(10).default(3),
    }).optional(),
  }).nullable(),
  personas: z.array(z.object({
    key: z.string().trim().min(2).max(60).regex(/^[a-z0-9_-]+$/, 'Use lower-case letters, digits, "-" or "_"'),
    label: shortText(200).default(''),
    role: shortText(100).min(1),
    industry: shortText(100).nullish(),
    size: shortText(100).nullish(),
    team: shortText(100).nullish(),
    need: shortText(100).nullish(),
    employees: z.number().int().min(2).max(200000).nullish(),
    is_certification: z.boolean().default(false),
  })).max(30)
    .refine((list) => new Set(list.map((p) => p.key)).size === list.length, 'Preset keys must be unique')
    .nullable(),
  // G2c: how the website is read
  website: z.object({
    fetch_mode: z.enum(['auto', 'http', 'browser']).default('auto'),
    max_pages: z.number().int().min(1).max(2000).default(300),
  }).nullable(),
}).partial().refine((v) => Object.keys(v).length > 0, 'Nothing to save');

// organizationIds: the other companies the product is assigned to (super admin only; doc 15, Phase 3)
router.post('/admin/products', ...orgAdmins, validate(z.object({ organizationId: z.string().uuid().optional(), organizationIds: idList.optional(), ...productBody })), products.createProduct);
router.put('/admin/products/:productId/companies', ...superAdmin, scopeTo('product', 'productId'), validate(z.object({ organizationIds: idList, enrolOrganizationIds: idList.optional() })), products.setCompanies);
router.post('/admin/products/:productId/text-sources', ...inProduct, validate(z.object({
  title: z.string().trim().max(200).optional(),
  format: z.enum(['text', 'json']),
  content: z.string().min(1, 'Paste the text').max(1_000_000),
  deferIndex: z.boolean().optional(),
})), products.addTextSource);
router.get('/admin/products/:productId/setup', ...inProduct, products.getSetup);
// F-15: certification rules and go live (a Company Admin reads the rules of a product assigned to
// their company, a Product Manager those of their own products: getProgramSettings checks both)
router.get('/admin/products/:productId/program-settings', ...contentAdmins, products.getProgramSettings);
router.patch('/admin/products/:productId/program-settings', ...superAdmin, scopeTo('product', 'productId'), validate(rulesPatchSchema), products.updateProgramSettings);
router.post('/admin/products/:productId/go-live', ...superAdmin, scopeTo('product', 'productId'), validate(goLiveSchema), products.goLiveNow);
router.patch('/admin/products/:productId', ...inProduct, validate(z.object(productBody).partial().refine((v) => Object.keys(v).length > 0, 'Nothing to update')), products.updateProduct);
// F-24: delete a draft product: Super Admin only; refused when live, once learners used it, or while the AI works on it
router.delete('/admin/products/:productId', ...superAdmin, scopeTo('product', 'productId'), validate(z.object({ name: z.string().trim().min(1, 'Type the product\'s name.').max(200) })), products.deleteProduct);
router.put('/admin/products/:productId/settings', ...inProduct, validate(settingsBody), products.saveSettings);
router.post('/admin/products/:productId/learning', ...inProduct, products.createLearning);
router.post('/admin/products/:productId/onboarding/:step',...inProduct, validate(z.object({ force: z.boolean().optional() }).default({})), products.startStep);
router.get('/admin/products/:productId/documents', ...inProduct, products.listDocuments);
router.post('/admin/products/:productId/documents', ...inProduct, products.receiveFile, products.uploadDocument);
router.delete('/admin/documents/:sourceId', ...contentAdmins, scopeTo('source', 'sourceId'), products.removeDocument);

// Content review: segment profiles and the objection library
router.get('/admin/products', ...contentAdmins, products.listProducts);
// No scopeTo: a Company Admin also reads a product that another company assigned to them; listProducts filters
router.get('/admin/products/:productId', ...contentAdmins, products.getProduct);
router.get('/admin/products/:productId/segments', ...inProduct, content.listSegments);
router.post('/admin/segments/:id/approve', ...contentAdmins, scopeTo('segment'), content.approveSegment);
// 6F: a customer profile is edited, or written again by the AI
const profileLines = z.array(z.string().trim().min(1).max(2000)).max(30);
const profileEdit = z
  .object({
    summary: z.string().trim().min(3, 'Write a summary.').max(2000),
    pains: profileLines,
    goals: profileLines,
    measures: profileLines,
    proof_points: profileLines,
    objections: z.array(z.object({ objection: z.string().trim().min(1).max(2000), supported_answer: z.string().trim().max(3000) })).max(30),
    faqs: z.array(z.object({ question: z.string().trim().min(1).max(2000), answer: z.string().trim().max(3000) })).max(30),
  });
router.patch('/admin/segments/:id', ...contentAdmins, scopeTo('segment'), validate(profileEdit), content.updateSegment);
router.post('/admin/segments/:id/regenerate', ...contentAdmins, scopeTo('segment'), content.regenerateSegment);

const objectionFilter = z.object({
  status: z.enum(['draft', 'approved', 'rejected']).optional(),
  category: z.enum(OBJECTION_CATEGORIES).optional(),
  group: z.string().max(50).optional(),
});
const objectionEdit = z
  .object({
    category: z.enum(OBJECTION_CATEGORIES),
    objection: z.string().trim().min(3).max(1000),
    response: z.string().trim().min(3).max(3000),
    proof_point: z.string().trim().max(2000).nullable(),
    competitor: z.string().trim().max(100).nullable(),
    segment_tags: z.array(z.string().max(100)).max(30),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
const objectionReview = z.object({
  ids: z.array(z.string().uuid()).min(1).max(500),
  decision: z.enum(['approved', 'rejected']),
});
// Sales training input: call transcripts, recordings, Q&A and notes that train the AI buyers
const salesInputKind = z.enum(['transcript', 'recording', 'qa', 'notes']);
const salesInputBody = z.object({
  kind: salesInputKind,
  title: z.string().trim().max(200).optional(),
  text: z.string().max(200000).optional(),
  // A JSON string when sent as a multipart form
  qa: z.union([z.array(z.object({ question: z.string().max(4000), answer: z.string().max(8000).optional() })).max(200), z.string().max(400000)]).optional(),
  externalId: z.string().max(200).optional(),
});
router.get('/admin/products/:productId/sales-inputs', ...inProduct, salesInputs.list);
router.post('/admin/products/:productId/sales-inputs', ...inProduct, salesInputs.receiveFile, validate(salesInputBody), salesInputs.create);
router.get('/admin/sales-inputs/:id', ...contentAdmins, scopeTo('salesInput'), salesInputs.get);
router.put('/admin/sales-inputs/:id/transcript', ...contentAdmins, scopeTo('salesInput'), validate(z.object({ text: z.string().min(1).max(200000) })), salesInputs.transcript);
router.post('/admin/sales-inputs/:id/retry', ...contentAdmins, scopeTo('salesInput'), salesInputs.retry);
router.delete('/admin/sales-inputs/:id', ...contentAdmins, scopeTo('salesInput'), salesInputs.remove);
router.get('/admin/products/:productId/api-keys', ...inProduct, salesInputs.listKeys);
router.post('/admin/products/:productId/api-keys', ...inProduct, validate(z.object({ name: z.string().trim().min(2).max(100) })), salesInputs.createKey);
router.delete('/admin/api-keys/:id', ...contentAdmins, scopeTo('apiKey'), salesInputs.revokeKey);
// Another system sends material with a product's API key (no user sign-in)
router.post('/integrations/v1/sales-inputs', salesInputs.apiKeyAuth, salesInputs.receiveFile, validate(salesInputBody), salesInputs.receiveFromApi);

router.get('/admin/products/:productId/objections', ...inProduct, validate(objectionFilter, 'query'), content.listObjections);
router.patch('/admin/objections/:id', ...contentAdmins, scopeTo('objection'), validate(objectionEdit), content.updateObjection);
router.post('/admin/objections/review', ...contentAdmins, validate(objectionReview), scopeObjectionIds, content.reviewObjections);

// Course: outline, lessons, publishing (doc 09 phase 2)
const moduleEdit = z
  .object({
    title: z.string().trim().min(2).max(200),
    summary: z.string().trim().max(2000),
    objectives: z.array(z.string().trim().min(2).max(500)).max(10),
    concepts: z.array(z.object({
      id: z.string().max(20).optional(),
      name: z.string().trim().min(2).max(200),
      description: z.string().trim().max(1000),
    })).min(1).max(12),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
const lessonEdit = z
  .object({
    title: z.string().trim().min(2).max(200),
    focus: z.string().trim().max(2000),
    source_urls: z.array(z.string().url()).max(30),
    content_md: z.string().trim().min(20).max(60000),
    key_points: z.array(z.string().trim().min(2).max(500)).max(10),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
const reviewBody = z.object({ note: z.string().trim().max(2000).optional() });
const regenerateBody = z.object({ note: z.string().trim().max(2000).optional() });

const inProgram = [...contentAdmins, scopeTo('program', 'programId')];
const inModule = [...contentAdmins, scopeTo('module')];
const inLesson = [...contentAdmins, scopeTo('lesson')];
router.get('/admin/products/:productId/course', ...inProduct, course.getCourse);
router.post('/admin/programs/:programId/outline/generate', ...inProgram, course.generateOutline);
router.post('/admin/programs/:programId/outline/approve', ...inProgram, course.approveOutline);
router.get('/admin/programs/:programId/academy', ...inProgram, course.getAcademy);
router.post('/admin/programs/:programId/academy', ...inProgram, course.startAcademy);
router.post('/admin/programs/:programId/academy/stop', ...inProgram, course.stopAcademy);
router.patch('/admin/modules/:id', ...inModule, validate(moduleEdit), course.updateModule);
router.post('/admin/modules/:id/outline/review', ...inModule, validate(reviewBody), course.reviewOutline);
router.post('/admin/modules/:id/ask-for-changes', ...inModule, validate(z.object({
  note: z.string().trim().min(3, 'Write what should change.').max(2000),
  lessonIds: z.array(z.string().uuid()).min(1, 'Choose a lesson.').max(50),
})), course.askForChanges);
router.delete('/admin/modules/:id', ...inModule, course.deleteModule);
router.post('/admin/modules/:id/write-lessons', ...inModule, course.writeModuleLessons);
router.post('/admin/modules/:id/publish', ...inModule, course.publishModule);
router.post('/admin/modules/:id/approve', ...inModule, course.approveModule);
// F-17 tracks pilot: Super Admin only (a Company Admin cannot add or move modules)
const inProgramSuper = [...superAdmin, scopeTo('program', 'programId')];
const inModuleSuper = [...superAdmin, scopeTo('module')];
router.get('/admin/programs/:programId/tracks', ...inProgram, course.listTracks);
router.post('/admin/programs/:programId/modules', ...inProgramSuper, validate(z.object({
  title: z.string().trim().min(3).max(200),
  kind: z.enum(['skills', 'product']).default('skills'),
  how: z.enum(['ai', 'hand']),
  brief: z.string().trim().max(2000).default(''),
})), course.addTrackModule);
router.post('/admin/modules/:id/move', ...inModuleSuper, validate(z.object({ direction: z.enum(['up', 'down']) })), course.moveTrackModule);
router.patch('/admin/lessons/:id', ...inLesson, validate(lessonEdit), course.updateLesson);
// F-19: lesson structure, for the same people who edit lessons
router.post('/admin/modules/:id/lessons', ...inModule, validate(z.object({
  title: z.string().trim().min(2).max(200),
  focus: z.string().trim().max(2000).default(''),
  content_md: z.string().trim().min(20).max(60000).optional(),
  key_points: z.array(z.string().trim().min(2).max(500)).max(10).default([]),
})), course.addLesson);
router.delete('/admin/lessons/:id', ...inLesson, course.deleteLesson);
router.post('/admin/lessons/:id/move', ...inLesson, validate(z.object({ direction: z.enum(['up', 'down']) })), course.moveLesson);
router.post('/admin/lessons/:id/regenerate', ...inLesson, validate(regenerateBody), course.regenerateLesson);
router.post('/admin/lessons/:id/approve', ...inLesson, course.approveLesson);
router.get('/admin/jobs/:jobId', ...contentAdmins, course.getJob);

// Lesson revisions: changing a lesson of a published module (live text stays until approved)
const revisionStart = z.object({
  origin: z.enum(['copy', 'ai']).default('copy'),
  note: z.string().trim().max(2000).optional(),
  contentUpdateId: z.string().uuid().optional(),
});
const revisionEdit = z
  .object({
    content_md: z.string().trim().min(20).max(60000),
    key_points: z.array(z.string().trim().min(2).max(500)).max(10),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
const inRevision = [...contentAdmins, scopeTo('revision')];
router.post('/admin/lessons/:id/revisions', ...inLesson, validate(revisionStart), course.startRevision);
router.post('/admin/lessons/:id/questions/recheck', ...inLesson, course.recheckLessonQuestions);
router.patch('/admin/lesson-revisions/:id', ...inRevision, validate(revisionEdit), course.editRevision);
router.post('/admin/lesson-revisions/:id/approve', ...inRevision, course.approveRevision);
router.post('/admin/lesson-revisions/:id/reject', ...inRevision, course.rejectRevision);

// Question pool review (doc 09 steps 4.1–4.2)
const questionStatusFilter = z.object({ status: z.enum(['unverified', 'checked', 'flagged', 'verified', 'retired']).optional() });
const questionEdit = z
  .object({
    concept_id: z.string().max(50),
    difficulty: z.enum(['easy', 'medium', 'hard']),
    stem: z.string().trim().min(15).max(2000),
    options: z.array(z.string().trim().min(1).max(500)).min(2).max(4),
    correct_option_text: z.string().trim().min(1).max(500),
    explanation: z.string().trim().min(5).max(2000),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
const questionSuggest = z.object({
  stem: z.string().trim().min(15).max(2000),
  correct_answer: z.string().trim().max(500).optional(),
  lesson_id: z.string().uuid().optional(),
});
const questionAdd = z.object({
  concept_id: z.string().max(50),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  stem: z.string().trim().min(15).max(2000),
  options: z.array(z.string().trim().min(1).max(500)).length(4),
  correct_option_text: z.string().trim().min(1).max(500),
  explanation: z.string().trim().min(5).max(2000),
  lesson_id: z.string().uuid().optional(),
});
const inQuestion = [...contentAdmins, scopeTo('question')];
router.get('/admin/modules/:id/questions', ...inModule, validate(questionStatusFilter, 'query'), course.listQuestions);
router.post('/admin/modules/:id/questions/suggest', ...inModule, validate(questionSuggest), course.suggestQuestion);
router.post('/admin/modules/:id/questions', ...inModule, validate(questionAdd), course.addQuestion);
router.post('/admin/modules/:id/questions/build', ...inModule, course.buildQuestions);
router.post('/admin/modules/:id/questions/approve', ...inModule, course.approveQuestions);
router.patch('/admin/questions/:id', ...inQuestion, validate(questionEdit), course.updateQuestion);
router.post('/admin/questions/:id/status', ...inQuestion, validate(z.object({ status: z.enum(['verified', 'retired']) })), course.setQuestionStatus);

// Personas and roleplay review (doc 09 step 5.1)
const adminSegment = z.string().trim().min(1).max(100);
const personaBuild = z.object({
  role: adminSegment,
  industry: adminSegment.nullish(),
  size: adminSegment.nullish(),
  team: adminSegment.nullish(),
  need: adminSegment.nullish(),
  employees: z.number().int().min(2).max(200000).nullish(),
  is_certification: z.boolean().default(false),
  note: z.string().trim().max(1000).nullish(),
  // G-04 (19 Dec 2026): how the buyer plays, set by the admin; stored in the card (mood: practice only)
  mood: z.enum(['easy', 'realistic', 'tough']).nullish(),
  prompt: z.string().trim().max(500, 'Keep the short prompt under 500 characters').nullish(),
  // BUYER-MOODS (23 Dec 2026): the buyer's mood from real calls (buyer.js BUYER_SENTIMENTS); practice only
  sentiment: z.enum(['interested', 'busy', 'needs_approval', 'has_a_tool', 'price_focused', 'sceptical', 'not_interested', 'annoyed']).nullish(),
});
const personaEdit = z
  .object({ card: z.record(z.string(), z.unknown()), is_certification: z.boolean() })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
const roleplaySettings = z
  .object({
    cert_required_personas: z.number().int().min(1).max(5),
    practice_requires_course: z.boolean(),
    // A sales lead confirmed the scoring: new certificates are no longer marked "Pilot" (doc 10 B14)
    scoring_confirmed: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
const inPersona = [...contentAdmins, scopeTo('persona')];
router.get('/admin/products/:productId/personas', ...inProduct, personas.listPersonas);
// 8A (29 Dec 2026): building a buyer costs AI money, so Super Admins only (the user's decision)
router.post('/admin/products/:productId/personas', ...superAdmin, scopeTo('product', 'productId'), validate(personaBuild), personas.buildPersonaNow);
// Certification rules: Super Admins only, as on the Go live page
router.patch('/admin/products/:productId/roleplay-settings', ...superAdmin, scopeTo('product', 'productId'), validate(roleplaySettings), personas.updateRoleplaySettings);
router.get('/admin/products/:productId/roleplay-sessions', ...inProduct, personas.listSessions);
router.patch('/admin/personas/:id', ...inPersona, validate(personaEdit), personas.updatePersona);
router.post('/admin/personas/:id/status', ...inPersona, validate(z.object({ status: z.enum(['approved', 'retired']) })), personas.setPersonaStatus);

// Certificates (doc 09 step 6.3): list and revoke
router.get('/admin/products/:productId/certificates', ...inProduct, scoring.listCertificates);
router.post('/admin/certificates/:certificateId/revoke', ...contentAdmins, scopeTo('certificate', 'certificateId'), scoring.revokeCertificate);

// ── Manager view (doc 09 step 6.4; G1 scope: teams for sales managers, products for product managers) ──
const reviewers = [...signedIn, requireRole(...REVIEW_ROLES)];
router.get('/manager/programs', ...reviewers, scoring.programs);
router.get('/manager/teams', ...reviewers, users.myTeams);
router.get('/manager/programs/:programId/team', ...reviewers, validate(z.object({ teamId: z.string().uuid().optional() }), 'query'), scoring.team);
router.get('/manager/programs/:programId/learners/:userId', ...reviewers, scoring.learner);

// ── Learner portal (doc 09 phase 3) ───────────────────────────────────
// authenticate + requireActive: pending sign-ups cannot open lessons or use the AI
const learnerAuth = [authenticate, requireActive];
const askSchema = z.object({
  programId: z.string().uuid(),
  moduleId: z.string().uuid().nullish(),
  threadId: z.string().uuid().nullish(),
  question: z.string().trim().min(2, 'Type a question').max(1000, 'Keep the question under 1,000 characters'),
});
const feedbackSchema = z.object({
  target_type: z.enum(['answer', 'roleplay_turn']),
  target_id: z.string().uuid(),
  rating: z.union([z.literal(1), z.literal(-1)]),
  comment: z.string().trim().max(1000).optional(),
});
router.get('/learn/programs', ...learnerAuth, learner.listPrograms);
router.get('/learn/programs/:programId', ...learnerAuth, learner.getProgram);
router.get('/learn/lessons/:lessonId', ...learnerAuth, learner.getLesson);
router.post('/learn/lessons/:lessonId/complete', ...learnerAuth, learner.completeLesson);
router.get('/learn/assistant/status', ...learnerAuth, learner.assistantStatus);
router.post('/learn/assistant/ask', ...learnerAuth, assistantLimiter, validate(askSchema), learner.ask);
router.post('/feedback', ...learnerAuth, validate(feedbackSchema), learner.feedback);

// Module quiz (doc 09 step 4.3): no AI at runtime
const submitSchema = z.object({ answers: z.record(z.string().uuid(), z.number().int().min(0).max(3).nullable()) });
router.get('/learn/modules/:moduleId/quiz', ...learnerAuth, learner.quizOverview);
router.post('/learn/modules/:moduleId/quiz/attempts', ...learnerAuth, learner.startQuiz);
router.post('/learn/quiz/attempts/:attemptId/submit', ...learnerAuth, validate(submitSchema), learner.submitQuiz);

// Sales training (stage 2 of 4): Learn it, See it, Try it and a quiz per topic; no AI
const salesTrySchema = z.object({
  choice: z.number().int().min(0).max(5).optional(),
  reply: z.string().trim().max(1200, 'Keep your reply under 1,200 characters').optional(),
}).refine((b) => b.choice !== undefined || (b.reply && b.reply.length >= 3), { message: 'Pick a reply or write your own' });
const salesQuizSchema = z.object({ answers: z.array(z.number().int().min(0).max(5).nullable()).min(1).max(20) });
router.get('/learn/programs/:programId/sales', ...learnerAuth, learner.salesView);
const salesStepSchema = z.object({ step: z.enum(['learn', 'see']) });
router.post('/learn/programs/:programId/sales/topics/:topicId/step', ...learnerAuth, validate(salesStepSchema), learner.salesStep);
router.post('/learn/programs/:programId/sales/topics/:topicId/try', ...learnerAuth, validate(salesTrySchema), learner.salesTry);
router.post('/learn/programs/:programId/sales/topics/:topicId/quiz', ...learnerAuth, validate(salesQuizSchema), learner.salesQuiz);

// Practise the basics (P9): a short chat per Sales topic with an AI customer, then feedback. `turns` is for an
// admin's preview, which is not saved; a learner's chat is always read from the database
const drillRef = {
  drillId: z.string().uuid().nullish(),
  turns: z.array(z.object({ from: z.enum(['customer', 'learner']), text: z.string().min(1).max(2000) })).max(6).optional(),
};
const drillMessageSchema = z.object({ text: z.string().trim().min(1, 'Type your message').max(1200, 'Keep your message under 1,200 characters'), ...drillRef });
router.get('/learn/programs/:programId/drills', ...learnerAuth, drills.list);
router.post('/learn/programs/:programId/drills/:topicId/messages', ...learnerAuth, roleplayLimiter, validate(drillMessageSchema), drills.send);
router.post('/learn/programs/:programId/drills/:topicId/end', ...learnerAuth, roleplayLimiter, validate(z.object(drillRef)), drills.end);

// AI buyer roleplay (doc 09 phase 5): practice on Tier 1, certification on Tier 2
const segmentName = z.string().trim().min(1).max(100);
const personaSpec = z.object({
  role: segmentName,
  industry: segmentName.nullish(),
  size: segmentName.nullish(),
  team: segmentName.nullish(),
  need: segmentName.nullish(),
});
const startRoleplaySchema = z.object({
  personaId: z.string().uuid(),
  mode: z.enum(['practice', 'certification']),
  difficulty: z.enum(['easy', 'realistic', 'tough']).default('realistic'),
});
const turnSchema = z.object({ text: z.string().trim().min(1, 'Type your message').max(2000, 'Keep each message under 2,000 characters') });
router.get('/learn/programs/:programId/roleplay', ...learnerAuth, roleplay.hub);
router.post('/learn/programs/:programId/roleplay/personas', ...learnerAuth, assistantLimiter, validate(personaSpec), roleplay.createPersona);
router.post('/learn/roleplay/sessions', ...learnerAuth, validate(startRoleplaySchema), roleplay.startSession);
router.get('/learn/roleplay/sessions/:sessionId', ...learnerAuth, roleplay.getSession);
router.post('/learn/roleplay/sessions/:sessionId/turns', ...learnerAuth, roleplayLimiter, validate(turnSchema), roleplay.sendTurn);
router.post('/learn/roleplay/sessions/:sessionId/finish', ...learnerAuth, roleplay.finishSession);

// Scorecards, readiness and certificates (doc 09 phase 6)
router.get('/learn/roleplay/sessions/:sessionId/evaluation', ...learnerAuth, roleplay.getEvaluation);
router.post('/learn/roleplay/sessions/:sessionId/evaluation', ...learnerAuth, roleplayLimiter, roleplay.rescore);
router.get('/learn/programs/:programId/readiness', ...learnerAuth, scoring.myReadiness);
router.get('/learn/certificates/:certificateId/pdf', ...learnerAuth, scoring.certificateFile);

// Activity Log (F-10)
const activityLogQuery = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').optional(),
  resourceType: z.enum(['PRODUCT', 'PROGRAM', 'MODULE', 'LESSON', 'DOCUMENT', 'CONTENT_UPDATE', 'OBJECTION', 'CUSTOMER', 'BUYER', 'USER', 'TEAM', 'COMPANY', 'CERTIFICATE', 'ENROLLMENT', 'SETTINGS']).optional(),
  action: z.enum(['CREATE', 'UPDATE', 'DELETE', 'APPROVE', 'REJECT']).optional(),
  userId: z.string().uuid().optional(),
  organizationId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});
router.get('/admin/activity-log', ...orgAdmins, validate(activityLogQuery, 'query'), activityLog.list);
router.get('/admin/activity-log/:id', ...orgAdmins, activityLog.getDetail);

// F-12: Dashboard and product overview
// Retired in F-23 (19 Dec 2026): the admin Home uses GET /admin/overview (services/scoring/overview.service.js),
// which has every company, the six learner stages and real help reasons. Kept for reference;
// see docs/super-admin/features/F-23-admin-home.md.
// const dashboardQuery = z.object({
//   companyId: z.string().uuid().optional(),
// });
// router.get('/admin/dashboard', ...orgAdmins, validate(dashboardQuery, 'query'), admin.getDashboard);
// G-06 (28 Dec 2026): inProduct reads :productId; with :id it always answered 404
router.get('/admin/products/:productId/overview', ...inProduct, admin.getProductOverview);

export default router;
