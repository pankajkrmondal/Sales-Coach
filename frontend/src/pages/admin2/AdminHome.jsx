import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext.jsx';
import api from '../../services/api.js';
import {
  PageHead, Pill, LinkButton, Button, Band, Hl, CardHead, IconTile, ArrowLink, Bar2, TBox, Avatar, CompanySelect, Stat, StagePill,
} from '../../tq/ui.jsx';
import { STAGE_LABEL } from '../../tq/data.js';
import './AdminHome.css';

/**
 * Admin Home (F-23): the V2AdminHome board on real data, from GET /admin/overview.
 * A Super Admin sees every company or the one chosen, with AI cost; a Company Admin
 * sees the same page for their own company only (the backend forces it), without AI cost.
 */

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

const money = (n) => `$${Number(n || 0).toFixed(2)}`;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "since today", "waiting 1 day", "waiting 3 days" */
function waitingText(days) {
  if (days === null || days === undefined || days <= 0) return 'since today';
  return `waiting ${plural(days, 'day')}`;
}

/** Each kind of action: its tile (coloured by the area it belongs to), button and where it goes. */
const ACTION = {
  plan_approval: { icon: 'list', tone: 'plum', cta: 'Approve plan', view: 'build' },
  module_review: { icon: 'checkbox', tone: 'learn', cta: 'Review module', view: 'review' },
  questions: { icon: 'flag', tone: 'cert', cta: 'Fix questions', view: 'review' },
  updates: { icon: 'sync', tone: 'practise', cta: 'See updates', view: 'update' },
  go_live: { icon: 'award', tone: 'done', cta: 'Go live', view: 'golive' },
  signup: { icon: 'people', tone: 'learn', cta: 'Review' },
};

function actionRow(a) {
  const kind = ACTION[a.kind] || { icon: 'info', tone: 'learn', cta: 'Open' };
  const to = a.kind === 'signup' || !a.productId ? '/admin/people' : `/admin/products/${a.productId}?view=${kind.view}`;
  return { ...kind, to };
}

/** The overview's stage keys, in order, as the pill keys of the TrainIQ UI. */
const STAGES = [
  { k: 'not_started', pill: 'none', note: 'Have not opened the training' },
  { k: 'learning', pill: 'learning', note: 'Reading modules and taking quizzes' },
  { k: 'sales', pill: 'sales', note: 'Learning how to sell' },
  { k: 'practise', pill: 'practise', note: 'Practising with AI buyers' },
  { k: 'certification', pill: 'cert', note: 'Ready for the certification call' },
  { k: 'certified', pill: 'certified', note: 'Certificate issued' },
];
const PILL = Object.fromEntries(STAGES.map((s) => [s.k, s.pill]));

/** "13 of 15 live", "Plan written": the step in a few words, as the board's products table has it. */
function stepShort(detail = '') {
  return detail
    .replace(' modules live', ' live')
    .replace('Course plan written', 'Plan written')
    .replace('Reading the website and documents', 'Reading the website')
    .replace(' modules approved', ' approved')
    .replace('Writing lessons and quizzes: ', 'Writing: ');
}

/** A card's own error, so one failed call does not blank the page. */
function CardError({ query, what }) {
  return (
    <div role="alert" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
      <p className="tq-small tq-warn-text" style={{ margin: 0 }}>Could not load {what}.</p>
      <Button size="sm" onClick={() => query.refetch()}>Try again</Button>
    </div>
  );
}

function CardLoading() {
  return <p className="tq-small" aria-busy="true">Loading…</p>;
}

export default function AdminHome() {
  const { user } = useAuth();
  const isSuper = user?.role === 'super_admin';
  const [company, setCompany] = useState('all');
  const orgId = isSuper && company !== 'all' ? company : undefined;

  const overviewQ = useQuery({
    queryKey: ['admin-overview', orgId || 'all'],
    queryFn: async () => (await api.get('/admin/overview', { params: orgId ? { orgId } : {} })).data,
    enabled: !!user,
    retry: false,
  });
  const productsQ = useQuery({
    queryKey: ['admin-products'],
    queryFn: async () => (await api.get('/admin/products')).data.products || [],
    enabled: !!user,
    retry: false,
  });
  const companiesQ = useQuery({
    queryKey: ['admin-companies'],
    queryFn: async () => (await api.get('/admin/companies')).data.companies || [],
    enabled: !!user && isSuper,
    retry: false,
  });
  const aiQ = useQuery({
    queryKey: ['admin-ai-usage'],
    queryFn: async () => (await api.get('/admin/ai/usage')).data,
    enabled: !!user && isSuper,
    retry: false,
  });

  if (!user) return null;

  const companies = companiesQ.data || [];
  const ov = overviewQ.data;
  const myOrg = user.organization_id;
  const scope = isSuper ? (orgId ? companies.find((c) => c.id === orgId)?.name || 'one company' : 'all companies') : user.organization?.name || 'your company';

  // Products the chosen company owns or is given; a Company Admin sees their live courses only
  const inCompany = (p, id) => p.owner?.id === id || (p.companies || []).some((c) => c.id === id);
  const products = (productsQ.data || []).filter((p) =>
    isSuper ? !orgId || inCompany(p, orgId) : inCompany(p, myOrg) && (p.step?.key ?? p.stepKey) === 'live',
  );

  const actions = ov?.actions || [];
  const counts = ov?.stages?.counts || {};
  const learners = ov?.stages?.total ?? 0;
  const week = ov?.week || {};
  const help = ov?.help || [];
  const learnersByProduct = ov?.learnersByProduct || {};

  const day = aiQ.data?.day || {};
  const month = aiQ.data?.month || {};
  const dailyCap = day.capUsd || 0;
  const monthCap = month.capUsd || 0;

  return (
    <>
      <PageHead
        kicker={`${isSuper ? 'Super Admin' : 'Company Admin'} · ${scope}`}
        title={<>{getGreeting()}, <Hl>{user.name?.split(' ')[0] || 'Admin'}</Hl></>}
        lead={
          isSuper
            ? 'What needs you, where each product stands, how learners move through the stages, and what the AI costs.'
            : 'What needs you, where your course stands, and how your learners move through the stages.'
        }
        extra={
          isSuper && (
            <CompanySelect
              value={company}
              onChange={setCompany}
              options={[{ value: 'all', label: 'All companies' }, ...companies.map((c) => ({ value: c.id, label: c.name }))]}
            />
          )
        }
      />

      {isSuper && (
        <Band>
          <p>A Company Admin sees this same page for their own company only, without the company filter and without AI cost.</p>
        </Band>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'stretch' }}>
        <section className="tq-card" aria-labelledby="act-h" style={{ flex: '3 1 520px' }}>
          <CardHead
            icon="flag"
            title="Needs your action"
            id="act-h"
            sub={ov ? (actions.length ? `${plural(actions.length, 'item')}, oldest first` : 'Nothing waiting') : undefined}
          />
          {overviewQ.isError ? (
            <CardError query={overviewQ} what="what needs you" />
          ) : !ov ? (
            <CardLoading />
          ) : actions.length === 0 ? (
            <p className="tq-small">Nothing is waiting for you.</p>
          ) : (
            <ul className="tq-list" aria-label="Needs your action">
              {actions.map((a, i) => {
                const row = actionRow(a);
                return (
                  <li key={`${a.kind}-${a.productId || a.userId || ''}-${i}`} className="tq-li">
                    <span style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
                      <IconTile icon={row.icon} tone={row.tone} size={36} iconSize={17} />
                      <span className="tq-li-text">
                        {a.product && <span className="tq-label-caps">{a.product}</span>}
                        <span className="tq-li-title">{a.title}</span>
                        <span className="tq-li-detail">{[a.text, waitingText(a.waitingDays)].filter(Boolean).join(' · ')}</span>
                      </span>
                    </span>
                    <LinkButton to={row.to} size="sm" w6>{row.cta}</LinkButton>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {isSuper && (
          <section className="tq-card" aria-labelledby="ai-h" style={{ flex: '2 1 300px' }}>
            <CardHead icon="dollar" title="AI cost" id="ai-h" extra={<Pill>Super Admin only</Pill>} />
            {aiQ.isError ? (
              <CardError query={aiQ} what="the AI cost" />
            ) : !aiQ.data ? (
              <CardLoading />
            ) : (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                    <span>Today</span>
                    <span><strong>{money(day.totalUsd)}</strong> <span className="tq-muted">of {money(dailyCap)} daily cap</span></span>
                  </div>
                  <Bar2 percent={dailyCap ? (day.totalUsd / dailyCap) * 100 : 0} label={`Today: ${money(day.totalUsd)} of ${money(dailyCap)}`} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                    <span>This month</span>
                    <span><strong>{money(month.totalUsd)}</strong> <span className="tq-muted">of {money(monthCap)} budget</span></span>
                  </div>
                  <Bar2 percent={monthCap ? (month.totalUsd / monthCap) * 100 : 0} label={`This month: ${money(month.totalUsd)} of ${money(monthCap)}`} />
                </div>
                {orgId && <p className="tq-small" style={{ margin: 0 }}>Today and this month cover every company: the caps are shared.</p>}
              </>
            )}
            <div
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 14, paddingTop: 14, borderTop: '1px solid #ECE8FA' }}
              data-testid="ai-per-learner"
            >
              <span>Per active learner this month{orgId ? ` · ${scope}` : ''}</span>
              <strong className="tq-title-font" style={{ fontSize: 20, fontWeight: 600 }}>
                {ov?.ai?.perActiveLearnerUsd === null || ov?.ai?.perActiveLearnerUsd === undefined ? '–' : money(ov.ai.perActiveLearnerUsd)}
              </strong>
            </div>
            <div style={{ marginTop: 'auto' }}>
              <ArrowLink to="/admin/classic/ai-cost">See AI usage</ArrowLink>
            </div>
          </section>
        )}
      </div>

      <section className="tq-card" aria-labelledby="stage-h">
        <CardHead
          icon="people"
          title="Learners by stage"
          id="stage-h"
          sub={ov ? `${scope} · ${plural(learners, 'learner')}` : undefined}
          extra={<ArrowLink to="/admin/people">All learners</ArrowLink>}
        />
        {overviewQ.isError ? (
          <CardError query={overviewQ} what="the learners" />
        ) : !ov ? (
          <CardLoading />
        ) : (
          <>
            <div className="tq-split" role="img" aria-label={STAGES.map((s) => `${STAGE_LABEL[s.pill]} ${counts[s.k] || 0}`).join(', ')}>
              {STAGES.filter((s) => counts[s.k] > 0).map((s) => (
                <span key={s.k} className={s.pill} style={{ flex: `${counts[s.k]} 1 0` }} />
              ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 14 }}>
              {STAGES.map((s) => (
                <div key={s.k} className="tq-stagecard" data-stage={s.k}>
                  <StagePill stage={s.pill} />
                  <span className="n">{counts[s.k] || 0}</span>
                  <span className="d">{s.note}</span>
                </div>
              ))}
            </div>
            <div className="tq-stats" style={{ paddingTop: 6, borderTop: '1px solid #ECE8FA' }}>
              <Stat kicker="Active this week" value={`${week.active ?? 0} of ${week.invited ?? 0}`} note="learners signed in" />
              <Stat kicker="Lessons finished" value={week.lessons ?? 0} note="this week" />
              <Stat
                kicker="Quizzes passed first time"
                value={week.quizFirstPass === null || week.quizFirstPass === undefined ? '–' : `${week.quizFirstPass}%`}
                note={week.quizFirstTries ? `of ${plural(week.quizFirstTries, 'first try')} this week` : 'no first tries this week'}
              />
              {/* Per learner in Practise; with nobody in Practise, the week's total, as the classic dashboard does */}
              {week.practiceCallsPerLearner === null || week.practiceCallsPerLearner === undefined ? (
                <Stat kicker="Practice calls" value={week.practiceCalls ?? 0} note="this week, in all" />
              ) : (
                <Stat kicker="Practice calls" value={week.practiceCallsPerLearner} note="per learner in Practise, this week" />
              )}
            </div>
          </>
        )}
      </section>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'stretch' }}>
        <section className="tq-card" aria-labelledby="help-h" style={{ flex: '1 1 460px' }}>
          <CardHead icon="people" title="Who may need help" id="help-h" sub={ov ? `${scope} · longest stuck first` : undefined} />
          {overviewQ.isError ? (
            <CardError query={overviewQ} what="who may need help" />
          ) : !ov ? (
            <CardLoading />
          ) : help.length === 0 ? (
            <p className="tq-small">Nobody is stuck right now.</p>
          ) : (
            <ul className="tq-list" aria-label="Who may need help">
              {help.map((h) => (
                <li key={h.id} className="tq-li p12">
                  <span className="tq-who">
                    <Avatar name={h.name} />
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 14, fontWeight: 600 }}>{h.name}</span>
                        <StagePill stage={PILL[h.stage] || 'learning'} />
                        {isSuper && !orgId && h.company && <span className="tq-muted" style={{ fontSize: 13 }}>{h.company}</span>}
                      </span>
                      <span style={{ fontSize: 13 }} className="tq-warn-text">{h.reason}</span>
                    </span>
                  </span>
                  <LinkButton to={`/admin/people?q=${encodeURIComponent(h.name)}`} size="sm" w6>View progress</LinkButton>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="tq-card" aria-labelledby="prod-h" style={{ flex: '1 1 420px' }}>
          <CardHead
            icon="products"
            title={isSuper ? 'Products' : 'Your course'}
            id="prod-h"
            extra={isSuper ? <ArrowLink to="/admin/products">All products</ArrowLink> : <ArrowLink to="/learn">Course preview</ArrowLink>}
          />
          {productsQ.isError ? (
            <CardError query={productsQ} what="the products" />
          ) : !productsQ.data ? (
            <CardLoading />
          ) : products.length === 0 ? (
            <p className="tq-small">{isSuper ? 'No products for this company yet.' : 'No live course for your company yet.'}</p>
          ) : (
            <TBox
              label={isSuper ? 'Products' : 'Your course'}
              cols={[{ label: 'Product', width: '34%' }, { label: 'Step', width: '44%' }, { label: 'Learners', width: '22%', num: true }]}
            >
              {products.map((p) => (
                <tr key={p.id}>
                  <th scope="row">
                    {isSuper ? <Link to={`/admin/products/${p.id}`} style={{ color: '#120E35', textDecoration: 'none' }}>{p.name}</Link> : p.name}
                  </th>
                  <td>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <Pill tone={p.step?.tone}>{p.step?.step || '–'}</Pill>
                      {p.step?.detail && <span>{stepShort(p.step.detail)}</span>}
                    </span>
                  </td>
                  <td className="num">{ov ? learnersByProduct[p.id] || 0 : '–'}</td>
                </tr>
              ))}
            </TBox>
          )}
        </section>
      </div>

      {!isSuper && (
        <p className="tq-small">
          You see your company only. Products, AI cost and the Activity log are looked after by the Super Admin.
        </p>
      )}
    </>
  );
}
