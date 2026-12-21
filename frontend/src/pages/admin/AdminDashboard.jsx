import { useState } from 'react';
import { Alert, App, Button, Card, Empty, Select, Skeleton, Tag } from 'antd';
import {
  ArrowRightOutlined, CheckSquareOutlined, DollarOutlined, FlagOutlined, InfoCircleOutlined,
  ProfileOutlined, ShoppingOutlined, SyncOutlined, TeamOutlined, UserAddOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROLES } from '../../constants/roles.js';
import { PageHeader } from '../../components/ui.jsx';
import { useAdminProduct } from './AdminProduct.jsx';
import { usd } from './AdminPanels.jsx';
import { productStep } from './ProductList.jsx';
import { STAGE_META, STAGES, StageTag } from './stages.jsx';
import { useAdminPath } from './base.js';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning,' : h < 17 ? 'Good afternoon,' : 'Good evening,';
}

function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
}

function waiting(days) {
  if (days === null || days === undefined) return '';
  return days === 0 ? 'since today' : `waiting ${days} day${days === 1 ? '' : 's'}`;
}

const ACTION_KIND = {
  module_review: { icon: <CheckSquareOutlined />, tone: 'violet', cta: 'Review module', sub: 'learning' },
  plan_approval: { icon: <ProfileOutlined />, tone: 'ink', cta: 'Approve plan', sub: 'learning' },
  questions: { icon: <FlagOutlined />, tone: 'amber', cta: 'Fix questions', sub: 'learning' },
  updates: { icon: <SyncOutlined />, tone: 'blue', cta: 'See updates', sub: 'updates' },
  signup: { icon: <UserAddOutlined />, tone: 'violet', cta: 'Approve' },
};

function CardHead({ icon, title, sub, extra }) {
  return (
    <div className="mw-panel-head">
      <span className="mw-panel-icon">{icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <h3>{title}</h3>
        {sub && <div className="sub">{sub}</div>}
      </div>
      {extra}
    </div>
  );
}

function ActionList({ items }) {
  const navigate = useNavigate();
  const at = useAdminPath();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const approve = useMutation({
    mutationFn: (id) => api.post(`/admin/users/${id}/approve`),
    onSuccess: () => {
      message.success('Approved. They can sign in now.');
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['pending-users'] });
    },
    onError: (e) => message.error(errorMessage(e)),
  });

  if (!items.length) {
    return <div className="mw-panel-empty">Nothing is waiting for you. New reviews, updates and sign-ups appear here.</div>;
  }
  return (
    <div className="mw-action-list">
      {items.map((a, i) => {
        const k = ACTION_KIND[a.kind] || ACTION_KIND.module_review;
        const go = () => (a.kind === 'signup'
          ? approve.mutate(a.userId)
          : navigate(at(`/admin/products/${a.productId}?tab=review&sub=${k.sub}`)));
        return (
          <div key={`${a.kind}-${i}`} className="mw-action">
            <span className={`mw-action-icon ${k.tone}`}>{k.icon}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              {a.product && <div className="mw-action-eyebrow">{a.product}</div>}
              <div className="mw-action-title">{a.title}</div>
              <div className="mw-action-text">{[a.text, waiting(a.waitingDays)].filter(Boolean).join(' · ')}</div>
            </div>
            <Button
              shape="round"
              onClick={go}
              loading={a.kind === 'signup' && approve.isPending && approve.variables === a.userId}
            >
              {k.cta}
            </Button>
          </div>
        );
      })}
    </div>
  );
}

function CostCard({ activeMonth }) {
  const at = useAdminPath();
  const { data, isLoading } = useQuery({
    queryKey: ['ai-usage'],
    queryFn: () => api.get('/admin/ai/usage').then((r) => r.data),
  });
  const row = (label, p) => {
    const total = data?.[p]?.totalUsd || 0;
    const cap = data?.[p]?.capUsd || 0;
    return (
      <div className="mw-cost-row">
        <div className="line"><span>{label}</span><span><b>{usd(total)}</b> of {usd(cap)} {p === 'day' ? 'daily cap' : 'budget'}</span></div>
        <div className="track"><i style={{ width: `${cap ? Math.min(100, (total / cap) * 100) : 0}%` }} /></div>
      </div>
    );
  };
  return (
    <Card className="mw-panel" style={{ height: '100%' }} styles={{ body: { display: 'flex', flexDirection: 'column', height: '100%' } }}>
      <CardHead icon={<DollarOutlined />} title="AI cost" extra={<Tag className="mw-pill-tag">Super Admin only</Tag>} />
      {isLoading ? <Skeleton active /> : (
        <>
          {row('Today', 'day')}
          {row('This month', 'month')}
          <div className="mw-cost-per">
            <span>Per active learner this month</span>
            <b>{activeMonth ? usd((data?.month?.totalUsd || 0) / activeMonth) : '–'}</b>
          </div>
        </>
      )}
      <div style={{ flex: 1 }} />
      <Link to={at('/admin/ai-cost')} className="mw-link-arrow">See AI usage <ArrowRightOutlined /></Link>
    </Card>
  );
}

function StagesCard({ stages, week, scopeLabel, isOrgAdmin }) {
  const at = useAdminPath();
  const total = stages.total || 0;
  return (
    <Card className="mw-panel">
      <CardHead
        icon={<TeamOutlined />}
        title="Learners by stage"
        sub={`${scopeLabel} · ${total} learner${total === 1 ? '' : 's'}`}
        extra={isOrgAdmin && <Link to={at('/admin/users')} className="mw-link-arrow">All learners <ArrowRightOutlined /></Link>}
      />
      <div className="mw-stage-bar">
        {STAGES.map((s) => (stages.counts[s] ? (
          <i key={s} style={{ flex: stages.counts[s], background: STAGE_META[s].bar }} title={`${STAGE_META[s].label}: ${stages.counts[s]}`} />
        ) : null))}
        {!total && <i style={{ flex: 1, background: 'var(--mw-border)' }} />}
      </div>
      <div className="mw-stage-grid">
        {STAGES.map((s) => (
          <div key={s} className="mw-stage-cell">
            <StageTag stage={s} />
            <b>{stages.counts[s] || 0}</b>
            <span>{STAGE_META[s].text}</span>
          </div>
        ))}
      </div>
      <div className="mw-week mw-week-4">
        <div className="mw-week-stat"><span className="mw-eyebrow">Active this week</span><b>{week.active} of {week.invited}</b><span>learners signed in</span></div>
        <div className="mw-week-stat"><span className="mw-eyebrow">Lessons finished</span><b>{week.lessons}</b><span>this week</span></div>
        <div className="mw-week-stat">
          <span className="mw-eyebrow">Quizzes passed first time</span>
          <b>{week.quizFirstPass === null ? '–' : `${week.quizFirstPass}%`}</b>
          <span>{week.quizFirstTries ? `of ${week.quizFirstTries} first tries this week` : 'no first tries this week'}</span>
        </div>
        <div className="mw-week-stat">
          <span className="mw-eyebrow">Practice conversations</span>
          <b>{week.practiceCallsPerLearner ?? week.practiceCalls}</b>
          <span>{week.practiceCallsPerLearner === null ? 'this week, in all' : 'per learner in Practise, this week'}</span>
        </div>
      </div>
    </Card>
  );
}

function HelpCard({ help, scopeLabel }) {
  return (
    <Card className="mw-panel" style={{ height: '100%' }}>
      <CardHead icon={<TeamOutlined />} title="Who may need help" sub={`${scopeLabel} · longest waiting first`} />
      {!help.length ? <div className="mw-panel-empty">Everyone is moving. Learners who stall or fail a quiz twice appear here.</div> : (
        <div className="mw-action-list">
          {help.map((h) => (
            <div key={h.id} className="mw-action">
              <span className="mw-help-avatar">{initials(h.name)}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="mw-action-title">{h.name} <StageTag stage={h.stage} /></div>
                <div className="mw-action-text warn">{h.reason}</div>
              </div>
              {h.sameCompany && h.programId && (
                <Link to={`/manager?program=${h.programId}&learner=${h.id}`}><Button shape="round">View progress</Button></Link>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function ProductsCard({ products, loading, single }) {
  const at = useAdminPath();
  return (
    <Card className="mw-panel" style={{ height: '100%' }}>
      <CardHead
        icon={<ShoppingOutlined />}
        title={single ? 'Your course' : 'Products'}
        extra={<Link to={at('/admin/products')} className="mw-link-arrow">{single ? 'Open' : 'All products'} <ArrowRightOutlined /></Link>}
      />
      {loading ? <Skeleton active /> : !products.length ? <Empty description="No products yet" /> : (
        <table className="mw-home-table">
          <thead><tr><th>Product</th><th>Step</th><th style={{ textAlign: 'right' }}>Companies</th></tr></thead>
          <tbody>
            {products.map((p) => {
              const step = productStep(p);
              return (
                <tr key={p.id}>
                  <td><Link to={at(`/admin/products/${p.id}`)}>{p.name}</Link></td>
                  <td><Tag color={step.color}>{step.tag}</Tag> <span className="muted">{step.text}</span></td>
                  <td style={{ textAlign: 'right' }}>{p.companies?.length || 1}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Card>
  );
}

/** Admin Panel home: what needs you, learners by stage, who may need help, products and AI cost. */
export default function AdminDashboard() {
  const { user } = useAuth();
  const isSuper = user.role === ROLES.SUPER_ADMIN;
  const isOrgAdmin = isSuper || user.role === ROLES.COMPANY_ADMIN;
  const [orgId, setOrgId] = useState(null);
  const { products, isLoading: loadingProducts } = useAdminProduct();

  const companies = useQuery({
    queryKey: ['admin-companies'],
    queryFn: () => api.get('/admin/companies').then((r) => r.data.companies),
    enabled: isSuper,
  });
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-overview', orgId],
    queryFn: () => api.get('/admin/overview', { params: orgId ? { orgId } : {} }).then((r) => r.data),
    placeholderData: (prev) => prev,
  });

  const orgName = user.organization?.name || user.organizationName || 'your company';
  const chosen = companies.data?.find((c) => c.id === orgId);
  const scopeLabel = isSuper ? (chosen?.name || 'All companies') : orgName;
  const roleLabel = isSuper ? 'Super Admin' : user.role === ROLES.COMPANY_ADMIN ? 'Company Admin' : 'Product Manager';
  const shownProducts = orgId ? products.filter((p) => p.companies?.some((c) => c.id === orgId)) : products;

  return (
    <>
      <div className="mw-admin-head">
        <PageHeader
          eyebrow={`${roleLabel} · ${scopeLabel}`}
          title={greeting()}
          accent={(user.name || '').split(' ')[0]}
          subtitle={isSuper
            ? 'What needs you, where each product stands, how learners move through the three stages, and what the AI costs.'
            : `What needs you, where ${scopeLabel}'s course stands, and how your learners move through the three stages.`}
        />
        {isSuper && (
          <div className="mw-admin-filter">
            <label htmlFor="mw-company">Company</label>
            <Select
              id="mw-company"
              value={orgId || 'all'}
              onChange={(v) => setOrgId(v === 'all' ? null : v)}
              style={{ width: 220 }}
              loading={companies.isLoading}
              options={[{ value: 'all', label: 'All companies' }, ...(companies.data || []).map((c) => ({ value: c.id, label: c.name }))]}
            />
          </div>
        )}
      </div>

      {error && <Alert type="error" showIcon message={errorMessage(error)} style={{ marginBottom: 16 }} />}

      {isSuper && (
        <div className="mw-admin-note"><InfoCircleOutlined /> A Company Admin sees this page for their own company only, without the company filter and without AI cost.</div>
      )}

      <div className={`mw-admin-grid ${isSuper ? 'two' : ''}`}>
        <Card className="mw-panel">
          <CardHead
            icon={<FlagOutlined />}
            title="Needs your action"
            sub={data ? `${data.actions.length} item${data.actions.length === 1 ? '' : 's'}, oldest first` : ' '}
          />
          {isLoading ? <Skeleton active /> : <ActionList items={data?.actions || []} />}
        </Card>
        {isSuper && <CostCard activeMonth={data?.week?.activeMonth} />}
      </div>

      {isLoading || !data ? <Card className="mw-panel" style={{ marginBottom: 24 }}><Skeleton active /></Card> : (
        <div style={{ marginBottom: 24 }}>
          <StagesCard stages={data.stages} week={data.week} scopeLabel={scopeLabel} isOrgAdmin={isOrgAdmin} />
        </div>
      )}

      <div className="mw-admin-grid two-even">
        <HelpCard help={data?.help || []} scopeLabel={scopeLabel} />
        <ProductsCard products={shownProducts} loading={loadingProducts} single={!isSuper && shownProducts.length === 1} />
      </div>

      {!isSuper && (
        <p className="mw-admin-foot">
          You see {scopeLabel} only. AI cost and companies are looked after by the Super Admin.
        </p>
      )}
    </>
  );
}
