import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useProto, companyName } from '../store.jsx';
import { PERSONAS, STAGE_LABEL } from '../data.js';
import { ArrowLink, Avatar, Band, Bar2, Button, CardHead, CompanySelect, Hl, IconTile, LinkButton, PageHead, Pill, Stat, StagePill, TBox } from '../ui.jsx';
import { adminActions, greeting, helpList, productInfo, productLearners, stageCounts } from '../selectors.js';

// Company numbers added up; the two percentages and averages are weighted by learners invited
function totals(state, ids) {
  const rows = ids.map((id) => state.stats[id]).filter(Boolean);
  const sum = (k) => rows.reduce((s, r) => s + r[k], 0);
  const invited = sum('invited');
  const weighted = (k) => (invited ? rows.reduce((s, r) => s + r[k] * r.invited, 0) / invited : 0);
  return {
    invited,
    active: sum('active'),
    lessonsWeek: sum('lessonsWeek'),
    quizFirstTime: Math.round(weighted('quizFirstTime')),
    callsPerLearner: Math.round(weighted('callsPerLearner') * 10) / 10,
  };
}

const money = (n, whole) => (whole && Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`);

/** The tile of each kind of action, coloured by the area it belongs to (V2AdminHome board). */
const ACTION_TILE = {
  'Review module': { icon: 'checkbox', tone: 'learn' },
  'See updates': { icon: 'sync', tone: 'practise' },
  'Fix questions': { icon: 'flag', tone: 'cert' },
  'Approve plan': { icon: 'list', tone: 'plum' },
  'Go live': { icon: 'award', tone: 'done' },
  'Send it again': { icon: 'mail', tone: 'learn' },
};

// G-07 (21 Dec 2026): three stages. Learners in Product learning or Sales learning count under Learning.
// Retired: ['none', 'learning', 'sales', 'practise', 'cert', 'certified'], with sales: 'Learning how to sell'
const STAGE_ORDER = ['none', 'learning', 'practise', 'cert', 'certified'];
const STAGE_NOTE = {
  none: 'Have not opened the training',
  learning: 'Learning the product, then how to sell',
  practise: 'Practising with AI buyers',
  cert: 'Ready for the certification call',
  certified: 'Certificate issued',
};

/** "13 of 15 live", "Plan written": the step in a few words, as the board's products table has it. */
function stepShort(info) {
  return info.detail
    .replace(' modules live', ' live')
    .replace('Course plan written', 'Plan written')
    .replace('Reading the website and documents', 'Reading the website')
    .replace(' modules approved', ' approved')
    .replace('Writing lessons and quizzes: ', 'Writing: ');
}

/** Admin home: the V2AdminHome board. The Company Admin sees it for their own company only. */
export default function AdminHome() {
  const { state, me, act } = useProto();
  const isSuper = state.role === 'super_admin';
  const [company, setCompany] = useState('all');

  const ids = isSuper ? (company === 'all' ? state.companies.map((c) => c.id) : [company]) : [me.company];
  const t = totals(state, ids);
  const raw = stageCounts(state, ids);
  // Both parts of Learning in one count (G-07)
  const counts = { ...raw, learning: raw.learning + raw.sales };
  const learners = STAGE_ORDER.reduce((sum, k) => sum + counts[k], 0);
  const products = state.products.filter((p) =>
    isSuper ? company === 'all' || p.companies.includes(company) : p.companies.includes(me.company) && p.step === 'live',
  );
  const focus = products.find((p) => p.step === 'live') ?? products[0];
  const help = helpList(state, ids);
  const scope = isSuper ? (company === 'all' ? 'all companies' : companyName(state, company)) : companyName(state, me.company);

  // The Company Admin's own "needs your action": invitations nobody has accepted yet
  const actions = isSuper
    ? adminActions(state, products)
    : state.people
        .filter((x) => x.company === me.company && x.status === 'Invited')
        .map((x) => ({
          key: x.id,
          product: companyName(state, me.company),
          title: `${x.name} has not accepted the invitation`,
          detail: 'Invited as a learner · no sign-in yet',
          cta: 'Send it again',
          onClick: () => act('INVITE_RESEND', { id: x.id }),
        }));

  return (
    <>
      <PageHead
        kicker={`${isSuper ? 'Super Admin' : 'Company Admin'} · ${scope}`}
        title={
          <>
            {greeting()}, <Hl>{PERSONAS[state.role].name.split(' ')[0]}</Hl>
          </>
        }
        lead={
          isSuper
            ? 'What needs you, where each product stands, how learners move through the three stages, and what the AI costs. Example numbers.'
            : `What needs you, where ${companyName(state, me.company)}'s course stands, and how your learners move through the three stages. Example numbers.`
        }
        extra={
          isSuper && (
            <CompanySelect
              value={company}
              onChange={setCompany}
              options={[{ value: 'all', label: 'All companies' }, ...state.companies.map((c) => ({ value: c.id, label: c.name }))]}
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
            sub={actions.length ? `${actions.length} item${actions.length === 1 ? '' : 's'}, oldest first` : 'Nothing waiting'}
          />
          {actions.length === 0 ? (
            <p className="tq-small">Nothing is waiting for you.</p>
          ) : (
            <ul className="tq-list">
              {actions.map((a) => {
                const tile = ACTION_TILE[a.cta] ?? { icon: 'info', tone: 'learn' };
                return (
                  <li key={a.key ?? `${a.product}-${a.title}`} className="tq-li">
                    <span style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
                      <IconTile icon={tile.icon} tone={tile.tone} size={36} iconSize={17} />
                      <span className="tq-li-text">
                        <span className="tq-label-caps">{a.product}</span>
                        <span className="tq-li-title">{a.title}</span>
                        <span className="tq-li-detail">{a.detail}</span>
                      </span>
                    </span>
                    {a.to ? (
                      <LinkButton to={a.to} size="sm" w6>
                        {a.cta}
                      </LinkButton>
                    ) : (
                      <Button size="sm" w6 onClick={a.onClick}>
                        {a.cta}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {isSuper && (
          <section className="tq-card" aria-labelledby="ai-h" style={{ flex: '2 1 300px' }}>
            <CardHead icon="dollar" title="AI cost" id="ai-h" extra={<Pill>Super Admin only</Pill>} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                <span>Today</span>
                <span>
                  <strong>{money(state.ai.today)}</strong> <span className="tq-muted">of {money(state.ai.dailyCap)} daily cap</span>
                </span>
              </div>
              <Bar2 percent={(state.ai.today / state.ai.dailyCap) * 100} label={`Today: ${money(state.ai.today)} of ${money(state.ai.dailyCap)}`} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                <span>This month</span>
                <span>
                  <strong>{money(state.ai.month)}</strong> <span className="tq-muted">of {money(state.ai.monthBudget, true)} budget</span>
                </span>
              </div>
              <Bar2 percent={(state.ai.month / state.ai.monthBudget) * 100} label={`This month: ${money(state.ai.month)} of ${money(state.ai.monthBudget, true)}`} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 14, paddingTop: 14, borderTop: '1px solid #ECE8FA' }}>
              <span>Per active learner this month</span>
              <strong className="tq-title-font" style={{ fontSize: 20, fontWeight: 600 }}>
                {money(state.ai.month / state.ai.activeLearners)}
              </strong>
            </div>
            <div style={{ marginTop: 'auto' }}>
              <ArrowLink to="/prototype/admin/activity?tab=ai">See AI usage</ArrowLink>
            </div>
          </section>
        )}
      </div>

      <section className="tq-card" aria-labelledby="stage-h">
        <CardHead
          icon="people"
          title="Learners by stage"
          id="stage-h"
          sub={`${focus?.name ?? 'All products'} · ${learners} invited learner${learners === 1 ? '' : 's'}`}
          extra={
            <span style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <Pill tone="warn">New · for approval</Pill>
              <ArrowLink to="/prototype/admin/people">All learners</ArrowLink>
            </span>
          }
        />
        <div className="tq-split" role="img" aria-label={STAGE_ORDER.map((k) => `${STAGE_LABEL[k]} ${counts[k]}`).join(', ')}>
          {STAGE_ORDER.filter((k) => counts[k] > 0).map((k) => (
            <span key={k} className={k} style={{ flex: `${counts[k]} 1 0` }} />
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 14 }}>
          {STAGE_ORDER.map((k) => (
            <div key={k} className="tq-stagecard">
              <StagePill stage={k} />
              <span className="n">{counts[k]}</span>
              <span className="d">{STAGE_NOTE[k]}</span>
            </div>
          ))}
        </div>
        <div className="tq-stats" style={{ paddingTop: 6, borderTop: '1px solid #ECE8FA' }}>
          <Stat kicker="Active this week" value={`${t.active} of ${t.invited}`} note="invited learners" />
          <Stat kicker="Lessons finished" value={t.lessonsWeek} note="this week" />
          <Stat kicker="Quizzes passed first time" value={`${t.quizFirstTime}%`} note="this week" />
          <Stat kicker="Practice calls" value={t.callsPerLearner} note="per learner in Practise, this week" />
        </div>
      </section>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'stretch' }}>
        <section className="tq-card" aria-labelledby="help-h" style={{ flex: '1 1 460px' }}>
          <CardHead icon="people" title="Who may need help" id="help-h" sub={`${focus?.name ?? scope} · oldest first`} />
          {help.length === 0 ? (
            <p className="tq-small">Nobody is stuck right now.</p>
          ) : (
            <ul className="tq-list">
              {help.map((h) => (
                <li key={h.id} className="tq-li p12">
                  <span className="tq-who">
                    <Avatar name={h.name} />
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 14, fontWeight: 600 }}>{h.name}</span>
                        <StagePill stage={h.stage} />
                      </span>
                      <span style={{ fontSize: 13 }} className="tq-warn-text">
                        {h.reason}
                      </span>
                    </span>
                  </span>
                  <LinkButton to={`/prototype/admin/people?q=${encodeURIComponent(h.name)}`} size="sm" w6>
                    View progress
                  </LinkButton>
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
            extra={isSuper ? <ArrowLink to="/prototype/admin/products">All products</ArrowLink> : <ArrowLink to="/prototype/learn">Course preview</ArrowLink>}
          />
          {products.length === 0 ? (
            <p className="tq-small">No products for this company yet.</p>
          ) : (
            <TBox
              label={isSuper ? 'Products' : 'Your course'}
              cols={[
                { label: 'Product', width: '34%' },
                { label: 'Step', width: '40%' },
                { label: 'Learners', width: '26%', num: true },
              ]}
            >
              {products.map((p) => {
                const info = productInfo(p);
                return (
                  <tr key={p.id}>
                    <th scope="row">{isSuper ? <Link to={`/prototype/admin/products/${p.id}`} style={{ color: '#120E35', textDecoration: 'none' }}>
                          {p.name}
                        </Link> : p.name}</th>
                    <td>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <Pill tone={info.tone}>{info.step}</Pill>
                        <span>{stepShort(info)}</span>
                      </span>
                    </td>
                    <td className="num">{isSuper ? productLearners(state, p) : (state.stats[me.company]?.invited ?? 0)}</td>
                  </tr>
                );
              })}
            </TBox>
          )}
        </section>
      </div>

      {!isSuper && (
        <p className="tq-small">
          You see {companyName(state, me.company)} only. Products, AI cost and the Activity log are looked after by the Super Admin.
        </p>
      )}
    </>
  );
}
