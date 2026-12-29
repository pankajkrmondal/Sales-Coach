/**
 * Admin → Products (G2): add a product with its website, edit its setup, and run
 * the onboarding steps from the screen instead of CLI scripts.
 */
import prisma from '../../config/database.js';
import { ROLES } from '../../config/roles.js';
import { defaultProgramSettings, RUBRIC } from '../../config/programDefaults.js';
import { QUEUES } from '../../queues/index.js';
import { enqueue } from '../../queues/enqueue.js';
import AppError from '../../utils/AppError.js';
import { isOrgAdmin, slugify, orgWhere } from '../users/policy.js';
import { targetOrganization } from '../users/users.service.js';
import { assertCanEnrol, enrolCompanies, queueLiveEmails } from './goLive.service.js';
import { effectiveSettings, loadProductData, SETTINGS_KEYS } from './productData.js';
import { capture } from '../activity-log/activity-log.service.js';
import { isExcluded } from '../ingestion/sitemap.js';
import { siteHost } from '../sync/websiteSync.service.js';
import * as productStatus from '../admin/productStatus.service.js';
import { waitingFor } from '../admin/waiting.service.js';
import { deleteStates } from './deleteProduct.service.js';
import { loadPresetStates } from '../roleplay/presets.js';
import {
  courseReadiness, isStepBusy, objectionGroupsFor, ONBOARDING_STEPS, setStepState, STEP_COST_PER_ITEM, stepsBeforeCourse,
} from './onboarding.service.js';

/** "https://Example.com/x" → "https://example.com/sitemap.xml" */
export function defaultSitemap(websiteUrl) {
  if (!websiteUrl) return null;
  const u = new URL(websiteUrl);
  return `${u.origin}/sitemap.xml`;
}

/** Path prefixes as the sync expects them: "/blog/" (leading and trailing slash, no duplicates). */
export function normalizePaths(paths = []) {
  const out = [];
  for (const raw of paths) {
    let p = String(raw || '').trim();
    if (!p) continue;
    if (/^https?:\/\//i.test(p)) p = new URL(p).pathname;
    if (!p.startsWith('/')) p = `/${p}`;
    if (!p.endsWith('/')) p = `${p}/`;
    if (!out.includes(p)) out.push(p);
  }
  return out;
}

async function uniqueSlug(orgId, name) {
  const base = slugify(name) || 'product';
  for (let i = 1; i < 100; i += 1) {
    const slug = i === 1 ? base : `${base}-${i}`;
    const taken = await prisma.products.findUnique({ where: { organization_id_slug: { organization_id: orgId, slug } }, select: { id: true } });
    if (!taken) return slug;
  }
  throw new AppError('Could not find a free short name for this product.', 409);
}

/**
 * Companies a product is assigned to, besides its owner (doc 15, Phase 3). Only a super
 * admin assigns a product to other companies; anyone else gets their own company only.
 */
export async function companiesToAssign(actor, ownerId, organizationIds = []) {
  if (actor.role !== ROLES.SUPER_ADMIN) return [ownerId];
  const ids = [...new Set([ownerId, ...organizationIds])];
  const found = await prisma.organizations.count({ where: { id: { in: ids } } });
  if (found !== ids.length) throw new AppError('One of the companies was not found.', 400);
  return ids;
}

/**
 * The product list (doc 15, Phase 3; Sachin: product, assigned companies, date assigned).
 * Admins see the products they administer (canEdit), and organisation admins also the
 * products assigned to their company by another (read only: the owner keeps the content).
 * id: only this product, for its page (G-06).
 */
export async function listProducts(user, editableIds, { id } = {}) {
  const assigned = isOrgAdmin(user) ? { companies: { some: orgWhere(user) } } : null;
  const products = await prisma.products.findMany({
    where: { AND: [...(id ? [{ id }] : []), { OR: [{ id: { in: editableIds } }, ...(assigned ? [assigned] : [])] }] },
    select: {
      id: true, organization_id: true, name: true, slug: true, description: true, website_url: true, sitemap_url: true, status: true, created_at: true,
      organization: { select: { id: true, name: true } },
      companies: { select: { assigned_at: true, organization: { select: { id: true, name: true } } }, orderBy: { assigned_at: 'asc' } },
      ...productStatus.STATUS_SELECT,
      programs: { ...productStatus.STATUS_SELECT.programs, select: { ...productStatus.STATUS_SELECT.programs.select, name: true } },
    },
    orderBy: { name: 'asc' },
  });
  const editable = new Set(editableIds);
  const withStatus = products.map((loaded) => productStatus.withStatusFields(loaded));
  const waiting = await waitingFor(withStatus.filter((p) => editable.has(p.id)));
  const items = withStatus.map((status) => {
    const p = { ...status, todo: waiting.get(status.id) };
    const program = p.programs[0] ? { id: p.programs[0].id, name: p.programs[0].name } : null;
    const total = p.modules?.length || 0;
    const published = p.modules?.filter((m) => m.status === 'live').length || 0;
    const stepInfo = productStatus.productStepInfo(p);
    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      description: p.description,
      website_url: p.website_url,
      sitemap_url: p.sitemap_url,
      status: p.status,
      created_at: p.created_at,
      owner: p.organization,
      // The owner first, then the others in the order they were assigned
      companies: [...p.companies]
        .sort((a, b) => (a.organization.id === p.organization_id ? -1 : b.organization.id === p.organization_id ? 1 : 0))
        .map((c) => ({ id: c.organization.id, name: c.organization.name, assigned_at: c.assigned_at, owner: c.organization.id === p.organization_id })),
      program,
      course: { modules: total, published, state: courseState(total, published) },
      step: stepInfo,
      // For the product page: the step as a key (add | build | review | ready | live), the build
      // stage (reading | plan_ready | writing) and the proposed updates
      stepKey: p.step,
      stage: p.stage,
      updates: p.updates.map((u) => ({ id: u.id, status: u.status })),
      canEdit: editable.has(p.id),
    };
  });
  // F-24: Delete, for the Super Admin, on drafts nobody has learned from (deleteNote says why not)
  const deletable = await deleteStates(user, items.map((p) => ({ id: p.id, status: p.status, canEdit: p.canEdit, busy: p.step.busy })));
  return items.map((p) => ({ ...p, ...deletable.get(p.id) }));
}

/** no_course | building (an outline, nothing published) | partly_live | live */
export function courseState(total, published) {
  if (!total) return 'no_course';
  if (!published) return 'building';
  return published < total ? 'partly_live' : 'live';
}

/** Replaces the product's company list inside a transaction (also used by go live). */
export async function assignCompanies(tx, productId, ids, actorId) {
  await tx.product_companies.deleteMany({ where: { product_id: productId, organization_id: { notIn: ids } } });
  await tx.product_companies.createMany({
    data: ids.map((orgId) => ({ product_id: productId, organization_id: orgId, assigned_by: actorId })),
    skipDuplicates: true,
  });
}

/**
 * Sets the companies a product is assigned to (super admin). The owner always stays.
 * Learners of a company taken off keep their progress, but the course closes for them.
 * P5: with a live course, `enrolOrganizationIds` names the companies whose learners are enrolled now and told by email.
 * Returns { companies, enrolled, invited }.
 */
export async function setProductCompanies(actor, productId, organizationIds, enrolOrganizationIds = []) {
  const product = await prisma.products.findUniqueOrThrow({ where: { id: productId }, select: { id: true, name: true, organization_id: true } });
  const ids = await companiesToAssign(actor, product.organization_id, organizationIds);
  const program = enrolOrganizationIds.length ? await assertCanEnrol(product.id, enrolOrganizationIds, ids) : null;
  const assigned = () => prisma.product_companies.findMany({
    where: { product_id: product.id },
    select: { assigned_at: true, organization: { select: { id: true, name: true } } },
    orderBy: { assigned_at: 'asc' },
  });
  const before = await assigned();
  const { toEnrol, toNotify } = await prisma.$transaction(async (tx) => {
    await assignCompanies(tx, product.id, ids, actor.id);
    return program ? enrolCompanies(tx, program, enrolOrganizationIds) : { toEnrol: [], toNotify: [] };
  }, { timeout: 60_000, maxWait: 10_000 });
  const after = await assigned();
  const names = (rows) => ({ companies: rows.map((r) => r.organization.name) });
  await capture(product.organization_id, actor.id, 'UPDATE', 'PRODUCT', product.id, product.name, names(before), { ...names(after), ...(program ? { enrolled: toEnrol.length } : {}) });
  const invited = await queueLiveEmails(product.id, toNotify);
  return { companies: after, enrolled: toEnrol.length, invited };
}

/** Creates the product and its sales program with the six readiness dimensions. */
export async function createProduct(actor, body) {
  const org = await targetOrganization(actor, body.organizationId);
  if (org.status === 'disabled') throw new AppError('This company is disabled.', 409);
  const name = body.name.trim();
  const clash = await prisma.products.findFirst({ where: { organization_id: org.id, name: { equals: name, mode: 'insensitive' } }, select: { id: true } });
  if (clash) throw new AppError(`A product called "${name}" already exists.`, 409);
  const companyIds = await companiesToAssign(actor, org.id, body.organizationIds);

  const slug = await uniqueSlug(org.id, name);
  const websiteUrl = body.website_url || null;
  const { product, program } = await prisma.$transaction(async (tx) => {
    const product = await tx.products.create({
      data: {
        organization_id: org.id,
        name,
        slug,
        description: body.description?.trim() || null,
        website_url: websiteUrl,
        sitemap_url: body.sitemap_url || defaultSitemap(websiteUrl),
        exclude_paths: normalizePaths(body.exclude_paths),
        status: 'draft',
        // G2c: new products read JavaScript pages in a browser when needed
        settings: { website: { fetch_mode: 'auto', max_pages: 300 } },
      },
    });
    const program = await tx.programs.create({
      data: {
        organization_id: org.id,
        product_id: product.id,
        type: 'sales',
        name: `${name} Learning Path`,
        counterpart: 'buyer',
        settings: defaultProgramSettings(name),
      },
    });
    await tx.rubric_dimensions.createMany({
      data: RUBRIC.map((d, i) => ({ program_id: program.id, key: d.key, name: d.name, weight: 1, sort_order: i, anchors: d.anchors })),
    });
    await tx.product_companies.createMany({
      data: companyIds.map((orgId) => ({ product_id: product.id, organization_id: orgId, assigned_by: actor.id })),
    });
    // A product manager who adds a product could not see it otherwise (only org admins create, but keep it safe)
    if (actor.role === ROLES.PRODUCT_MANAGER) {
      await tx.product_assignments.create({ data: { organization_id: org.id, user_id: actor.id, product_id: product.id } });
    }
    return { product, program };
  });

  // Capture activity
  await capture(org.id, actor.id, 'CREATE', 'PRODUCT', product.id, product.name, null, product);

  return { product, program };
}

/**
 * The web pages read for a product that no longer belong to it: another website, or a path now left out.
 * Pure; `product` has the new website_url, sitemap_url and exclude_paths.
 */
export function pagesToDrop(pages, product) {
  const home = product.website_url || product.sitemap_url;
  return pages.filter((p) => !home || siteHost(p.url) !== siteHost(home) || isExcluded(p.url, product.exclude_paths || []));
}

/** Name, website, sitemap and excluded paths. */
export async function updateProduct(productId, body, actor) {
  const product = await prisma.products.findUniqueOrThrow({ where: { id: productId } });
  const before = { ...product };
  const data = {};
  if (body.name !== undefined) {
    const name = body.name.trim();
    const clash = await prisma.products.findFirst({
      where: { organization_id: product.organization_id, id: { not: product.id }, name: { equals: name, mode: 'insensitive' } },
      select: { id: true },
    });
    if (clash) throw new AppError(`A product called "${name}" already exists.`, 409);
    data.name = name;
  }
  if (body.description !== undefined) data.description = body.description?.trim() || null;
  if (body.website_url !== undefined) data.website_url = body.website_url || null;
  if (body.sitemap_url !== undefined) data.sitemap_url = body.sitemap_url || null;
  if (body.exclude_paths !== undefined) data.exclude_paths = normalizePaths(body.exclude_paths);
  const updated = await prisma.products.update({ where: { id: product.id }, data });

  // Before there is a course, pages of the old website must not end up in its plan. Once there is one,
  // lessons cite these pages, so changes go through the sync and its approval instead.
  if (['website_url', 'sitemap_url', 'exclude_paths'].some((k) => k in data) && !(await prisma.modules.count({ where: { program: { product_id: product.id } } }))) {
    const pages = await prisma.kb_sources.findMany({ where: { product_id: product.id, source_type: 'website' }, select: { id: true, url: true } });
    const ids = pagesToDrop(pages, updated).map((s) => s.id);
    if (ids.length) {
      await prisma.$transaction([
        prisma.kb_chunks.deleteMany({ where: { source_id: { in: ids } } }),
        prisma.kb_sources.deleteMany({ where: { id: { in: ids } } }),
      ]);
    }
  }

  // Capture activity if any fields changed
  if (Object.keys(data).length > 0 && actor) {
    await capture(product.organization_id, actor.id, 'UPDATE', 'PRODUCT', product.id, updated.name, before, updated);
  }

  return updated;
}

/**
 * Saves parts of the setup. A part set to null is cleared, so the data file
 * (if any) applies again.
 */
export async function saveSettings(productId, parts, actor) {
  const product = await prisma.products.findUniqueOrThrow({ where: { id: productId } });
  const settings = { ...(product.settings || {}) };
  const allowed = Object.values(SETTINGS_KEYS);
  for (const [key, value] of Object.entries(parts)) {
    if (!allowed.includes(key)) continue;
    if (value === null) delete settings[key];
    else settings[key] = key === 'course' ? { ...value, exclude_paths: normalizePaths(value.exclude_paths || []) } : value;
  }
  const updated = await prisma.products.update({ where: { id: product.id }, data: { settings } });
  // Only the parts that were sent: the whole settings can be large
  const sent = (from) => Object.fromEntries(Object.keys(parts).filter((k) => allowed.includes(k)).map((k) => [k, from?.[k] ?? null]));
  await capture(product.organization_id, actor.id, 'UPDATE', 'SETTINGS', product.id, `${product.name}: settings`, sent(product.settings), sent(settings));
  return effectiveSettings(updated);
}

/**
 * Module and lesson counts by status, per module kind:
 * { skills: { modules: { published: 2 }, lessons: { approved: 10 } }, … }
 */
export function countByKind(modules) {
  const out = {};
  for (const m of modules) {
    const k = (out[m.kind || 'product'] ||= { modules: {}, lessons: {} });
    k.modules[m.status] = (k.modules[m.status] || 0) + 1;
    for (const l of m.lessons || []) k.lessons[l.status] = (k.lessons[l.status] || 0) + 1;
  }
  return out;
}

/** Everything the Products screen shows for one product. */
export async function productSetup(productId) {
  const product = await prisma.products.findUniqueOrThrow({
    where: { id: productId },
    include: {
      programs: { where: { type: 'sales' }, select: { id: true, name: true, status: true } },
      organization: { select: { id: true, name: true } },
      companies: { select: { assigned_at: true, organization: { select: { id: true, name: true } } }, orderBy: { assigned_at: 'asc' } },
    },
  });
  const program = product.programs[0] || null;
  const [sources, chunks, segments, objections, personas, modules, lessons, readiness, lastRead, courseModules] = await Promise.all([
    prisma.kb_sources.groupBy({ by: ['source_type', 'status'], where: { product_id: product.id }, _count: { _all: true } }),
    prisma.kb_chunks.groupBy({ by: ['status'], where: { product_id: product.id }, _count: { _all: true } }),
    prisma.product_segments.groupBy({ by: ['status'], where: { product_id: product.id }, _count: { _all: true } }),
    prisma.objections.groupBy({ by: ['status'], where: { product_id: product.id }, _count: { _all: true } }),
    program ? prisma.personas.groupBy({ by: ['status'], where: { program_id: program.id }, _count: { _all: true } }) : [],
    program ? prisma.modules.groupBy({ by: ['status'], where: { program_id: program.id }, _count: { _all: true } }) : [],
    program ? prisma.lessons.groupBy({ by: ['status'], where: { module: { program_id: program.id } }, _count: { _all: true } }) : [],
    courseReadiness(product),
    // Products read by the CLI scripts have no "ingest" run on record: the newest source tells when
    prisma.kb_sources.aggregate({ where: { product_id: product.id, status: 'active' }, _max: { fetched_at: true } }),
    program
      ? prisma.modules.findMany({ where: { program_id: program.id }, select: { kind: true, status: true, lessons: { select: { status: true } } } })
      : [],
  ]);
  const byStatus = (rows) => Object.fromEntries(rows.map((r) => [r.status, r._count._all]));
  const { settings, origin } = effectiveSettings(product);

  const segmentCount = (settings.segments || []).length;
  // G-03 (19 Dec 2026): RETIRED, segment groups only for dimensions with pages; competitor groups from the facts
  // const dimensions = [...new Set((settings.segments || []).map((s) => s.dimension))];
  const dimensions = [...new Set((settings.segments || []).filter((s) => s.url).map((s) => s.dimension))];
  const competitors = settings.facts?.top_competitors || [];
  const estimates = {
    ingest: 0.05,
    segments: round(segmentCount * STEP_COST_PER_ITEM.segments),
    // G-03 (19 Dec 2026): RETIRED, objections: round(objectionGroupsFor(settings.objection_groups, dimensions).length * STEP_COST_PER_ITEM.objections),
    objections: round(objectionGroupsFor(settings.objection_groups, dimensions, { competitors }).length * STEP_COST_PER_ITEM.objections),
    personas: round((settings.personas || []).length * STEP_COST_PER_ITEM.personas),
  };

  return {
    product: {
      id: product.id,
      organization_id: product.organization_id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      website_url: product.website_url,
      sitemap_url: product.sitemap_url,
      exclude_paths: product.exclude_paths || [],
      status: product.status,
      created_at: product.created_at,
      owner: product.organization,
    },
    companies: product.companies.map((c) => ({
      id: c.organization.id, name: c.organization.name, assigned_at: c.assigned_at, owner: c.organization.id === product.organization_id,
    })),
    program,
    settings,
    origin,
    onboarding: product.onboarding || {},
    estimates,
    counts: {
      sources: sources.map((s) => ({ type: s.source_type, status: s.status, count: s._count._all })),
      chunks: byStatus(chunks),
      segments: byStatus(segments),
      objections: byStatus(objections),
      personas: byStatus(personas),
      modules: byStatus(modules),
      lessons: byStatus(lessons),
      // Per module kind (product | segment | skills), for the product page's sections (doc 15, Phase 6)
      byKind: countByKind(courseModules),
    },
    // Steps "Create learning module" runs before Build academy (doc 15, Phase 4)
    before_course: stepsBeforeCourse(readiness),
    last_read_at: lastRead._max.fetched_at,
  };
}

/**
 * "Create learning module" (doc 15, Phase 4; Sachin, point 14): runs the onboarding steps the
 * outline still needs, in order, then Build academy, as one background job. With nothing
 * missing it starts Build academy straight away. Everything it writes is a draft.
 */
export async function createLearning(user, productId) {
  const product = await prisma.products.findUniqueOrThrow({ where: { id: productId } });
  const program = await prisma.programs.findFirst({ where: { product_id: product.id, type: 'sales' } });
  if (!program) throw new AppError('This product has no sales program.', 409);
  const busy = ['academy', 'academy_prep', ...ONBOARDING_STEPS].find((s) => isStepBusy(product.onboarding?.[s]));
  if (busy) throw new AppError('A build step is already running for this product. Wait for it to finish.', 409);
  if (!product.website_url && !product.sitemap_url) {
    const docs = await prisma.kb_sources.count({ where: { product_id: product.id, source_type: 'document', status: 'active' } });
    if (!docs) throw new AppError('Add a website, a document or pasted text first (Knowledge sources).', 409);
  }

  const steps = stepsBeforeCourse(await courseReadiness(product));
  if (!steps.length) {
    const { startAcademy } = await import('../course/academy.service.js');
    const { jobId } = await startAcademy({ program, user });
    return { steps, jobId };
  }
  const jobId = await enqueue(
    QUEUES.ONBOARDING,
    'onboard-chain',
    { productId: product.id, steps, then: 'academy', userId: user.id },
    { jobId: `onboard-chain-${product.id}-${Date.now()}`, attempts: 1 },
  );
  const queuedAt = new Date().toISOString();
  for (const step of [...steps, 'academy_prep']) {
    await setStepState(product.id, step, { state: 'queued', job_id: jobId, queued_at: queuedAt, started_at: null, finished_at: null, error: null, by: user.id });
  }
  return { steps, jobId };
}

/** Queues one onboarding step. Refuses while the same step is still queued or running. */
export async function startStep(user, productId, step, { force = false } = {}) {
  if (!ONBOARDING_STEPS.includes(step)) throw new AppError('Unknown step.', 404);
  if (step === 'personas' && user.role !== ROLES.SUPER_ADMIN) throw new AppError('Only a Super Admin can build AI buyers.', 403);
  const product = await prisma.products.findUniqueOrThrow({ where: { id: productId } });
  const state = product.onboarding?.[step];
  if (isStepBusy(state)) throw new AppError('This step is already running. Wait for it to finish.', 409);
  if (step === 'ingest' && !product.sitemap_url && !product.website_url) {
    const docs = await prisma.kb_sources.count({ where: { product_id: product.id, source_type: 'document', status: 'active' } });
    if (!docs) throw new AppError('Add a website or upload a document first.', 409);
  }
  // G-03 (19 Dec 2026): RETIRED, replaced by the preset readiness below (objections and customer roles approved)
  // if (step === 'personas' && !(loadProductData(product, 'personas', []) || []).length) {
  //   throw new AppError('Add persona presets and save them first.', 409);
  // }
  if (step === 'personas') {
    if (!(loadProductData(product, 'personas', []) || []).length) throw new AppError('Add persona presets and save them first.', 409);
    const program = await prisma.programs.findFirst({ where: { product_id: product.id, type: 'sales' }, select: { id: true } });
    if (!program) throw new AppError('This product has no sales program.', 409);
    const { readiness } = await loadPresetStates(product, program.id);
    if (!readiness.ready) throw new AppError(readiness.reason, 409);
  }
  const jobId = await enqueue(
    QUEUES.ONBOARDING,
    `onboard-${step}`,
    { productId: product.id, step, userId: user.id, force },
    { jobId: `onboard-${step}-${product.id}-${Date.now()}`, attempts: 1 },
  );
  await setStepState(product.id, step, {
    state: 'queued',
    job_id: jobId,
    queued_at: new Date().toISOString(),
    started_at: null,
    finished_at: null,
    error: null,
    by: user.id,
  });
  return { jobId };
}

function round(n) {
  return Math.round(n * 100) / 100;
}
