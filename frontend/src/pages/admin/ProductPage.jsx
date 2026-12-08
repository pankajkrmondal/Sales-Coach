/**
 * The product page (doc 15, Phase 4; Sachin, 8 Dec: "the most important screen"). Four tabs:
 *   Overview           companies, knowledge base, and the three sections (product learning,
 *                      sales skill training, AI customer roleplay), each with one create button
 *   Knowledge sources  website, documents, pasted text and JSON; read them again
 *   Review and publish everything waiting for a person, for this product only
 *   Settings           course settings; segment pages, objection groups, sales facts and
 *                      persona presets under "Advanced" (Sachin: not very important)
 * The product comes from the address; the tab and review section are in the query string.
 */
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Alert, App, Badge, Breadcrumb, Button, Card, Col, Collapse, Popconfirm, Row, Select, Space, Spin, Tabs, Tag, Tooltip, Typography,
} from 'antd';
import {
  CustomerServiceOutlined, DatabaseOutlined, EditOutlined, ReadOutlined, RiseOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import api, { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROLES } from '../../constants/roles.js';
import { IconTile, PageHeader } from '../../components/ui.jsx';
import { useAdminProduct } from './AdminProduct.jsx';
import {
  CourseSettingsForm, DocumentsCard, FactsForm, ObjectionGroupsForm, PersonaPresetsForm, SegmentsForm, STEPS, StepRow,
  TextSourceCard, useSetup, WebsiteForm, WebsiteReadingForm,
} from './ProductsPanel.jsx';
import { CompanyList, COURSE_STATE, useCompanyOptions } from './ProductList.jsx';
import CourseReview from './CourseReview.jsx';
import PersonaReview from './PersonaReview.jsx';
import ContentReview from './ContentReview.jsx';
import WebsiteUpdates, { CertificatesPanel } from './WebsiteUpdates.jsx';
import { sectionCounts } from '../../constants/courseSections.js';

const usd = (n) => `$${Number(n || 0).toFixed(2)}`;
const sum = (o) => Object.values(o || {}).reduce((n, v) => n + v, 0);
const busyState = (s) => ['queued', 'running'].includes(s?.state);
const STEP_LABEL = { ingest: 'read the sources', segments: 'build segment profiles', objections: 'build the objection library' };
const PHASE = { starting: 'starting', outline: 'writing the outline', lessons: 'writing lessons', questions: 'writing quiz questions' };

// ── Overview ─────────────────────────────────────────────────────────

function CompaniesCard({ setup }) {
  const { message } = App.useApp();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [chosen, setChosen] = useState([]);
  const isSuper = user.role === ROLES.SUPER_ADMIN;
  const { data: companies } = useCompanyOptions(isSuper && editing);
  const { product } = setup;

  const save = useMutation({
    mutationFn: (organizationIds) => api.put(`/admin/products/${product.id}/companies`, { organizationIds }).then((r) => r.data),
    onSuccess: () => {
      message.success('Companies saved');
      setEditing(false);
      queryClient.invalidateQueries({ queryKey: ['product-setup', product.id] });
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
    },
    onError: (err) => message.error(errorMessage(err)),
  });

  const start = () => {
    setChosen(setup.companies.filter((c) => !c.owner).map((c) => c.id));
    setEditing(true);
  };
  const removed = setup.companies.filter((c) => !c.owner && !chosen.includes(c.id));

  return (
    <Card
      size="small"
      title="Assigned companies"
      className="mw-fill"
      extra={isSuper && !editing && <Button size="small" icon={<EditOutlined />} onClick={start}>Change</Button>}
    >
      {!editing ? (
        <>
          <CompanyList companies={setup.companies} />
          <Typography.Paragraph type="secondary" style={{ margin: '10px 0 0' }}>
            Their learners can be enrolled in the course (Users). {product.owner?.name} owns the product and keeps its content.
          </Typography.Paragraph>
        </>
      ) : (
        <Space direction="vertical" style={{ width: '100%' }}>
          <Typography.Text><Tag color="purple">{product.owner?.name}</Tag> owner, always included</Typography.Text>
          <Select
            mode="multiple"
            allowClear
            value={chosen}
            onChange={setChosen}
            placeholder="Other companies"
            optionFilterProp="label"
            style={{ width: '100%' }}
            aria-label="Other companies"
            options={(companies || []).filter((c) => c.id !== product.owner?.id).map((c) => ({ value: c.id, label: c.name, disabled: c.status === 'disabled' && !chosen.includes(c.id) }))}
          />
          {removed.length > 0 && (
            <Alert
              type="warning"
              showIcon
              message={`The course closes for the learners of ${removed.map((c) => c.name).join(', ')}. Their progress is kept and returns if you assign the product again.`}
            />
          )}
          <Space>
            <Button type="primary" loading={save.isPending} onClick={() => save.mutate(chosen)}>Save</Button>
            <Button onClick={() => setEditing(false)} disabled={save.isPending}>Cancel</Button>
          </Space>
        </Space>
      )}
    </Card>
  );
}

function KnowledgeCard({ setup, onOpen }) {
  const { counts, onboarding } = setup;
  const sourceCount = (type) => counts.sources.filter((s) => s.type === type && s.status === 'active').reduce((n, s) => n + s.count, 0);
  const passages = sum(counts.chunks) - (counts.chunks.superseded || 0);
  const read = onboarding.ingest;
  const lastRead = read?.finished_at || setup.last_read_at;
  const items = [
    { label: 'Web pages', value: sourceCount('website') },
    { label: 'Documents and texts', value: sourceCount('document') },
    { label: 'Passages', value: passages, sub: `${counts.chunks.published || 0} published` },
  ];
  return (
    <Card
      size="small"
      title={<Space><DatabaseOutlined />Knowledge base</Space>}
      className="mw-fill"
      extra={<Button size="small" type="link" onClick={onOpen}>Manage sources</Button>}
    >
      <div className="mw-kb-stats">
        {items.map((i) => (
          <div key={i.label}>
            <div className="mw-kb-value">{i.value}</div>
            <div className="mw-kb-label">{i.label}</div>
            {i.sub && <div className="mw-kb-sub">{i.sub}</div>}
          </div>
        ))}
      </div>
      <Typography.Text type="secondary">
        {busyState(read) ? <><Spin size="small" /> Reading the sources now…</>
          : lastRead ? `Last read ${dayjs(lastRead).format('DD MMM YYYY, HH:mm')}${read?.state === 'failed' ? ' (the last read failed)' : ''}`
            : 'Not read yet'}
      </Typography.Text>
    </Card>
  );
}

/** One of the three sections (Sachin, point 14): what exists, and one button to create it. */
function SectionCard({ icon, color, title, text, stats, status, actions, footer }) {
  return (
    <Card className="mw-product-section mw-fill">
      <Space align="start" size={12} style={{ marginBottom: 10 }}>
        <IconTile icon={icon} color={color} />
        <div>
          <Typography.Title level={5} style={{ margin: 0 }}>{title}</Typography.Title>
          <Typography.Text type="secondary">{text}</Typography.Text>
        </div>
      </Space>
      {stats && <div className="mw-section-stats">{stats.map((s) => <span key={s}>{s}</span>)}</div>}
      {status && <div className="mw-section-status">{status}</div>}
      <Space wrap style={{ marginTop: 'auto' }}>{actions}</Space>
      {footer}
    </Card>
  );
}

function useAcademy(programId) {
  return useQuery({
    queryKey: ['academy', programId],
    queryFn: () => api.get(`/admin/programs/${programId}/academy`).then((r) => r.data),
    enabled: !!programId,
    refetchInterval: (q) => (busyState(q.state.data?.run) ? 4000 : false),
  });
}

/**
 * The course build shared by the Product learning and Sales skill training cards (doc 15,
 * Phase 6, option A): one outline holds both kinds of module, so one build writes both.
 */
function useCourseBuild(setup) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const { data: academy } = useAcademy(setup.program?.id);
  const total = sum(setup.counts.modules);
  const prep = setup.before_course || [];
  const steps = [...prep, 'academy_prep', 'academy'];
  const running = steps.some((s) => busyState(setup.onboarding[s])) || busyState(academy?.run);
  const failed = [...prep.map((s) => [s, setup.onboarding[s]]), ['academy_prep', setup.onboarding.academy_prep], ['academy', academy?.run]]
    .find(([, st]) => st?.state === 'failed');
  const plan = academy?.plan;
  const estimate = prep.reduce((n, s) => n + (setup.estimates[s] || 0), 0) + (plan?.estimate.total || 0);
  const canStart = !running && (prep.length > 0 || plan?.canRun);
  const noCredit = academy?.credit?.enough === false;

  const create = useMutation({
    mutationFn: () => api.post(`/admin/products/${setup.product.id}/learning`).then((r) => r.data),
    onSuccess: (d) => {
      message.success(d.steps.length ? `Started: ${d.steps.map((s) => STEP_LABEL[s]).join(', ')}, then Build academy` : 'Build academy started');
      queryClient.invalidateQueries({ queryKey: ['product-setup', setup.product.id] });
      queryClient.invalidateQueries({ queryKey: ['academy', setup.program?.id] });
    },
    onError: (err) => message.error(errorMessage(err)),
  });

  // What the build is doing now (shown on both cards), and what waits (product learning card)
  let busy = null;
  if (running) {
    const now = prep.find((s) => busyState(setup.onboarding[s]));
    const p = academy?.run?.progress;
    busy = (
      <Space><Spin size="small" />
        {now ? `Building: ${STEP_LABEL[now]}…` : busyState(academy?.run) ? `Building: ${PHASE[p?.phase] || 'queued'}${p?.total ? ` (${p.done} of ${p.total})` : ''}…` : 'Starting Build academy…'}
      </Space>
    );
  } else if (failed) {
    busy = <Alert type="error" showIcon message={`Last try stopped: ${failed[1].error}`} />;
  } else if (noCredit && canStart) {
    busy = (
      <Typography.Text type="warning">
        Not enough AI credit to build ({usd(academy.credit.left)} left, {usd(academy.credit.floor)} kept for the ATS). Add OpenRouter credit first.
      </Typography.Text>
    );
  }
  let waiting = null;
  if (plan) {
    const w = plan.waiting;
    const count = (w.outline ? 1 : 0) + (w.lessons || 0) + w.publish.length + (w.questions || 0) + (w.flagged || 0);
    waiting = plan.stage === 'done' ? <Tag color="green">Complete</Tag>
      : count ? <Typography.Text>{count} item(s) wait for your approval</Typography.Text>
        : plan.canRun ? <Typography.Text type="secondary">Ready to build ({usd(plan.estimate.total)})</Typography.Text> : null;
  }

  /** The build button, with its confirmation; `label` and `lead` differ per card. */
  const button = (label, lead) => (
    <Popconfirm
      title={label}
      description={(
        <div style={{ maxWidth: 320 }}>
          {[
            lead,
            prep.length ? `First: ${prep.map((s) => STEP_LABEL[s]).join(', ')}.` : null,
            total ? 'Then Build academy writes what is still missing.' : 'Then Build academy writes the outline (you approve it), lessons and quiz questions.',
            `Estimated ${usd(estimate)}. Everything is a draft until approved.`,
          ].filter(Boolean).join(' ')}
        </div>
      )}
      onConfirm={() => create.mutate()}
      disabled={!canStart || noCredit}
    >
      <Tooltip title={noCredit ? 'Not enough OpenRouter credit: add credit first' : !canStart && !running ? 'Nothing for the AI to do until the waiting approvals are done' : undefined}>
        <Button type="primary" loading={create.isPending || running} disabled={!canStart || noCredit}>{label}</Button>
      </Tooltip>
    </Popconfirm>
  );

  return { total, canStart, running, busy, waiting, button };
}

/** Modules, live modules and lessons of one section, from the setup's per-kind counts. */
function sectionStats(setup, key) {
  const { modules, lessons } = sectionCounts(setup.counts.byKind, key);
  return { total: sum(modules), published: modules.published || 0, lessons: sum(lessons), approved: lessons.approved || 0 };
}

function LearningSection({ setup, build, goReview }) {
  const s = sectionStats(setup, 'learning');
  const label = build.total ? 'Continue building' : 'Create learning module';
  return (
    <SectionCard
      icon={<ReadOutlined />}
      color="violet"
      title="Product learning"
      text="Modules and lessons on the product and its buyers, each with a quiz."
      stats={[
        s.total ? `${s.published} of ${s.total} modules live` : 'No modules yet',
        `${s.approved} of ${s.lessons} lessons approved`,
      ]}
      status={build.busy || build.waiting}
      actions={(
        <>
          {(build.canStart || !build.total) && build.button(label)}
          {build.total > 0 && <Button onClick={() => goReview('learning')}>Review course</Button>}
        </>
      )}
    />
  );
}

/**
 * Sales skill training (doc 15, Phase 6, option A): the course's "skills" modules (discovery,
 * pitching, demos, objections, closing). The outline plans them with the product modules, so
 * the same build writes them; this card shows them as their own section.
 */
function SkillsSection({ setup, build, goReview, goSettings }) {
  const s = sectionStats(setup, 'skills');
  let status = build.busy;
  let actions;
  if (s.total) {
    status ||= s.published === s.total && s.approved === s.lessons
      ? <Tag color="green">Live for learners</Tag>
      : <Typography.Text type="secondary">Approve and publish them with the rest of the course.</Typography.Text>;
    actions = <Button onClick={() => goReview('learning')}>Review sales skill training</Button>;
  } else if (!build.total) {
    // No course yet: the one build writes both sections
    status ||= <Typography.Text type="secondary">Written together with product learning: the course ends with the sales skill modules.</Typography.Text>;
    actions = build.button('Create sales skill training', 'Sales skill training is part of the course outline, after the product modules.');
  } else {
    status ||= (
      <Typography.Text type="secondary">
        This course&apos;s outline has no sales skill modules. Add sales skill topics to the suggested outline in Settings before the next outline is written.
      </Typography.Text>
    );
    actions = <Button onClick={goSettings}>Open course settings</Button>;
  }
  return (
    <SectionCard
      icon={<RiseOutlined />}
      color="cyan"
      title="Sales skill training"
      text="Discovery, pitching, demos, objection handling and closing."
      stats={s.total ? [`${s.published} of ${s.total} modules live`, `${s.approved} of ${s.lessons} lessons approved`] : ['No skill modules yet']}
      status={status}
      actions={actions}
    />
  );
}

function RoleplaySection({ setup, goReview, goSettings }) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const personas = setup.counts.personas;
  const presets = setup.settings.personas || [];
  const state = setup.onboarding.personas;
  const running = busyState(state);
  const objections = setup.counts.objections;
  const run = useMutation({
    mutationFn: () => api.post(`/admin/products/${setup.product.id}/onboarding/personas`, {}),
    onSuccess: () => {
      message.success('Building the buyers. They appear in Review and publish when ready.');
      queryClient.invalidateQueries({ queryKey: ['product-setup', setup.product.id] });
    },
    onError: (err) => message.error(errorMessage(err)),
  });

  let status = null;
  if (running) status = <Space><Spin size="small" />Building buyers…</Space>;
  else if (state?.state === 'failed') status = <Alert type="error" showIcon message={`Stopped: ${state.error}`} />;
  else if (personas.draft) status = <Typography.Text>{personas.draft} buyer(s) wait for your approval</Typography.Text>;
  else if (!objections?.approved && presets.length) status = <Typography.Text type="secondary">Tip: approve the objection library first, so buyers raise real objections.</Typography.Text>;

  return (
    <SectionCard
      icon={<CustomerServiceOutlined />}
      color="blue"
      title="AI customer roleplay"
      text="AI buyers learners practise with, and the certification call."
      stats={[`${personas.approved || 0} buyers approved`, `${personas.draft || 0} drafts`, `${presets.length} presets`]}
      status={status}
      actions={(
        <>
          {presets.length ? (
            <Popconfirm
              title="Create AI customer roleplay"
              description={<div style={{ maxWidth: 300 }}>Builds a buyer for every preset not built yet. Estimated {usd(setup.estimates.personas)}. Each buyer is a draft until approved.</div>}
              onConfirm={() => run.mutate()}
              disabled={running}
            >
              <Button type="primary" loading={run.isPending || running}>Create AI customer roleplay</Button>
            </Popconfirm>
          ) : (
            <Button type="primary" onClick={goSettings}>Set up buyer presets</Button>
          )}
          {sum(personas) > 0 && <Button onClick={() => goReview('roleplay')}>Review buyers</Button>}
        </>
      )}
    />
  );
}

function OverviewTab({ setup, go }) {
  const build = useCourseBuild(setup);
  return (
    <>
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={10}><CompaniesCard setup={setup} /></Col>
        <Col xs={24} lg={14}><KnowledgeCard setup={setup} onOpen={() => go('sources')} /></Col>
      </Row>
      <Typography.Title level={5} style={{ margin: '8px 0 12px' }}>What learners get</Typography.Title>
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={8}><LearningSection setup={setup} build={build} goReview={(sub) => go('review', sub)} /></Col>
        <Col xs={24} lg={8}>
          <SkillsSection setup={setup} build={build} goReview={(sub) => go('review', sub)} goSettings={() => go('settings')} />
        </Col>
        <Col xs={24} lg={8}><RoleplaySection setup={setup} goReview={(sub) => go('review', sub)} goSettings={() => go('settings', 'personas')} /></Col>
      </Row>
    </>
  );
}

// ── Knowledge sources ────────────────────────────────────────────────

function SourcesTab({ setup }) {
  const read = STEPS.find((s) => s.key === 'ingest');
  return (
    <>
      <StepRow step={{ ...read, title: 'Read website and documents' }} state={setup.onboarding.ingest} estimate={setup.estimates.ingest} productId={setup.product.id} />
      <WebsiteForm setup={setup} />
      <DocumentsCard productId={setup.product.id} />
      <TextSourceCard productId={setup.product.id} />
    </>
  );
}

// ── Review and publish ───────────────────────────────────────────────

function ReviewTab({ setup, sub, setSub }) {
  const { counts } = setup;
  const productId = setup.product.id;
  const { data: updates } = useQuery({
    queryKey: ['content-updates', 'pending', productId],
    queryFn: () => api.get('/admin/content-updates', { params: { status: 'pending', productId } }).then((r) => r.data),
  });
  const label = (text, n) => <Space size={6}>{text}{n > 0 && <Badge count={n} color="var(--mw-primary)" />}</Space>;
  const lessonDrafts = counts.lessons?.draft || 0;
  const moduleDrafts = counts.modules.draft || 0;
  return (
    <Tabs
      activeKey={sub || 'learning'}
      onChange={setSub}
      items={[
        { key: 'learning', label: label('Product learning', lessonDrafts + moduleDrafts), children: <CourseReview productId={productId} /> },
        { key: 'roleplay', label: label('AI customer roleplay', counts.personas.draft || 0), children: <PersonaReview productId={productId} /> },
        { key: 'content', label: label('Segments and objections', (counts.segments.draft || 0) + (counts.objections.draft || 0)), children: <ContentReview productId={productId} /> },
        { key: 'updates', label: label('Website updates', updates?.counts?.pending || 0), children: <WebsiteUpdates productId={productId} /> },
        { key: 'certificates', label: 'Certificates', children: <CertificatesPanel productId={productId} /> },
      ]}
    />
  );
}

// ── Settings ─────────────────────────────────────────────────────────

function SettingsTab({ setup, open }) {
  const [active, setActive] = useState(open ? [open] : []);
  useEffect(() => {
    if (open) setActive((a) => (a.includes(open) ? a : [...a, open]));
  }, [open]);
  const steps = STEPS.filter((s) => s.key !== 'ingest');
  return (
    <>
      <CourseSettingsForm setup={setup} />
      <Typography.Title level={5} style={{ margin: '24px 0 4px' }}>Advanced</Typography.Title>
      <Typography.Paragraph type="secondary">
        What the course and buyers are built from. The defaults work for most products; “Create learning module” runs the steps it needs by itself.
      </Typography.Paragraph>
      <Collapse
        activeKey={active}
        onChange={setActive}
        items={[
          { key: 'facts', label: 'Sales facts', children: <FactsForm setup={setup} /> },
          { key: 'segments', label: 'Segment pages', children: <SegmentsForm setup={setup} /> },
          { key: 'objections', label: 'Objection groups', children: <ObjectionGroupsForm setup={setup} /> },
          { key: 'personas', label: 'Buyer persona presets', children: <PersonaPresetsForm setup={setup} /> },
          { key: 'website', label: 'How the website is read', children: <WebsiteReadingForm setup={setup} /> },
          {
            key: 'steps',
            label: 'Run a build step again',
            children: steps.map((step) => (
              <StepRow key={step.key} step={step} state={setup.onboarding[step.key]} estimate={setup.estimates[step.key]} productId={setup.product.id} />
            )),
          },
        ]}
      />
    </>
  );
}

// ── Page ─────────────────────────────────────────────────────────────

const TABS = ['overview', 'sources', 'review', 'settings'];

export default function ProductPage() {
  const { productId } = useParams();
  const [params, setParams] = useSearchParams();
  const { products, setProductId } = useAdminProduct();
  const { data: setup, isLoading, error } = useSetup(productId);
  const known = products.some((p) => p.id === productId);
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'overview';
  const sub = params.get('sub') || undefined;

  // Remember the product, so the old section addresses (/admin/course…) open it again
  useEffect(() => {
    if (known) setProductId(productId);
  }, [known, productId]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (t, s) => {
    setParams(s ? { tab: t, sub: s } : { tab: t });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const product = setup?.product;
  const course = setup ? COURSE_STATE[courseState(setup.counts.modules)] : null;
  return (
    <>
      <PageHeader
        breadcrumb={<Breadcrumb style={{ marginBottom: 12 }} items={[{ title: <Link to="/admin/products">Products</Link> }, { title: product?.name || 'Product' }]} />}
        eyebrow="Product"
        title={product?.name || 'Product'}
        subtitle={product?.description || product?.website_url || undefined}
        extra={setup && (
          <Space wrap>
            <Tooltip title={product.status === 'published' ? 'Listed on the sign-up page' : 'Not listed on the sign-up page'}>
              {product.status === 'published' ? <Tag color="green">Published</Tag> : <Tag>Draft</Tag>}
            </Tooltip>
            <Tag color={course.color}>Course: {course.text}</Tag>
          </Space>
        )}
      />
      {error ? (
        <Alert type="error" showIcon message={errorMessage(error)} action={<Link to="/admin/products">Back to products</Link>} />
      ) : isLoading || !setup ? (
        <Card loading />
      ) : (
        <Tabs
          className="mw-product-tabs"
          activeKey={tab}
          onChange={(t) => go(t)}
          destroyOnHidden
          items={[
            { key: 'overview', label: 'Overview', children: <OverviewTab setup={setup} go={go} /> },
            { key: 'sources', label: 'Knowledge sources', children: <SourcesTab setup={setup} /> },
            { key: 'review', label: 'Review and publish', children: <ReviewTab setup={setup} sub={sub} setSub={(s) => go('review', s)} /> },
            { key: 'settings', label: 'Settings', children: <SettingsTab setup={setup} open={sub} /> },
          ]}
        />
      )}
    </>
  );
}

/** Same rule as the server's product list (productAdmin.courseState). */
function courseState(modules) {
  const total = sum(modules);
  const published = modules.published || 0;
  if (!total) return 'no_course';
  if (!published) return 'building';
  return published < total ? 'partly_live' : 'live';
}
