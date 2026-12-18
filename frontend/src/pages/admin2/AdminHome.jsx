import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import api from '../../services/api.js';
import {
  PageHead, Pill, LinkButton, Band, Hl, CardHead, IconTile, ArrowLink, Bar2, TBox, Avatar, CompanySelect,
} from '../../tq/ui.jsx';
import './AdminHome.css';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function AdminHome() {
  const { user } = useAuth();
  const isSuper = user?.role === 'super_admin';
  const [company, setCompany] = useState('all');

  const [companies, setCompanies] = useState([]);
  const [products, setProducts] = useState([]);
  const [aiUsage, setAiUsage] = useState(null);
  const [dash, setDash] = useState({ learnersByStage: {}, whoNeedsHelp: [], actionItems: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const requests = [
          api.get('/admin/products'),
          api.get('/admin/dashboard'),
        ];
        if (isSuper) {
          requests.push(api.get('/admin/companies'));
          requests.push(api.get('/admin/ai/usage'));
        }

        const [productsRes, dashboardRes, companiesRes, aiRes] = await Promise.all(
          requests.map(r => r.catch(e => ({ error: e, data: {} })))
        );

        if (productsRes.data) {
          setProducts(productsRes.data.products || []);
        }
        if (dashboardRes.data) {
          setDash({ learnersByStage: {}, whoNeedsHelp: [], actionItems: [], ...dashboardRes.data });
        }
        if (isSuper && companiesRes && companiesRes.data) {
          setCompanies(companiesRes.data.companies || []);
        }
        if (isSuper && aiRes && aiRes.data) {
          setAiUsage(aiRes.data);
        }
      } catch (err) {
        console.error('Failed to load admin home data:', err);
        setError('Failed to load dashboard data');
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      loadData();
    }
  }, [user, isSuper]);

  if (!user) return null;
  if (loading) return <PageHead title="Loading..." />;

  const filteredProducts = products.filter(p => {
    if (isSuper) {
      return company === 'all' || p.companies?.some(c => c.organization?.id === company);
    }
    return p.companies?.some(c => c.organization?.id === user.organization_id) && p.status === 'published';
  });

  const companyName = isSuper && company !== 'all' ? companies.find(c => c.id === company)?.name : (isSuper ? 'all companies' : user.organization?.name);

  const dailySpend = aiUsage?.day?.totalUsd || 0;
  const dailyCap = aiUsage?.day?.capUsd || 5;
  const monthlySpend = aiUsage?.month?.totalUsd || 0;
  const monthlyBudget = aiUsage?.month?.capUsd || 30;
  const money = (n) => `$${n.toFixed(2)}`;

  const actions = (dash.actionItems || []).map((a) => {
    if (a.type === 'pending-signups') return { ...a, to: '/admin/people', icon: 'people', tone: 'learn', cta: 'Review' };
    if (a.type === 'pending-updates') return { ...a, to: '/admin/products', icon: 'sync', tone: 'practise', cta: 'See updates' };
    return { ...a, to: a.products?.[0] ? `/admin/products/${a.products[0].id}` : '/admin/products', icon: 'checkbox', tone: 'learn', cta: 'Review module' };
  });
  const stages = dash.learnersByStage || {};
  const STAGES = [
    { k: 'learning', label: 'Product learning', note: 'Reading modules and taking quizzes' },
    { k: 'sales', label: 'Sales training', note: 'Learning how to sell, topic by topic' },
    { k: 'practicing', label: 'Practise', note: 'Practising with AI buyers' },
    { k: 'certified', label: 'Certified', note: 'Certificate issued' },
  ];
  const learners = STAGES.reduce((n, x) => n + (stages[x.k] || 0), 0);
  const help = dash.whoNeedsHelp || [];

  return (
    <>
      <PageHead
        kicker={`${isSuper ? 'Super Admin' : 'Company Admin'} · ${companyName}`}
        title={<>{getGreeting()}, <Hl>{user.name?.split(' ')[0] || 'Admin'}</Hl></>}
        lead={
          isSuper
            ? 'What needs you, where each product stands, how learners move through the three stages, and what the AI costs.'
            : 'What needs you, where your courses stand, and how your learners move through the three stages.'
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
          <CardHead icon="flag" title="Needs your action" id="act-h" sub={actions.length ? `${actions.length} item${actions.length === 1 ? '' : 's'}` : 'Nothing waiting'} />
          {actions.length === 0 ? (
            <p className="tq-small">Nothing is waiting for you.</p>
          ) : (
            <ul className="tq-list">
              {actions.map((a) => (
                <li key={a.type} className="tq-li">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
                    <IconTile icon={a.icon} tone={a.tone} size={36} iconSize={17} />
                    <span className="tq-li-text">
                      <span className="tq-li-title">{a.title}</span>
                      <span className="tq-li-detail">{a.action}</span>
                    </span>
                  </span>
                  <LinkButton to={a.to} size="sm" w6>{a.cta}</LinkButton>
                </li>
              ))}
            </ul>
          )}
        </section>

        {isSuper && (
          <section className="tq-card" aria-labelledby="ai-h" style={{ flex: '2 1 300px' }}>
            <CardHead icon="dollar" title="AI cost" id="ai-h" extra={<Pill>Super Admin only</Pill>} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                <span>Today</span>
                <span><strong>{money(dailySpend)}</strong> <span className="tq-muted">of {money(dailyCap)} daily cap</span></span>
              </div>
              <Bar2 percent={(dailySpend / dailyCap) * 100} label={`Today: ${money(dailySpend)} of ${money(dailyCap)}`} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                <span>This month</span>
                <span><strong>{money(monthlySpend)}</strong> <span className="tq-muted">of {money(monthlyBudget)} budget</span></span>
              </div>
              <Bar2 percent={(monthlySpend / monthlyBudget) * 100} label={`This month: ${money(monthlySpend)} of ${money(monthlyBudget)}`} />
            </div>
          </section>
        )}
      </div>

      <section className="tq-card" aria-labelledby="stage-h">
        <CardHead icon="people" title="Learners by stage" id="stage-h" sub={`${learners} learner${learners === 1 ? '' : 's'}`} extra={<ArrowLink to="/admin/people">All learners</ArrowLink>} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 14 }}>
          {STAGES.map((x) => (
            <div key={x.k} className="tq-stagecard">
              <Pill>{x.label}</Pill>
              <span className="n">{stages[x.k] || 0}</span>
              <span className="d">{x.note}</span>
            </div>
          ))}
        </div>
      </section>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'stretch' }}>
        <section className="tq-card" aria-labelledby="help-h" style={{ flex: '1 1 460px' }}>
          <CardHead icon="people" title="Who may need help" id="help-h" />
          {help.length === 0 ? (
            <p className="tq-small">Nobody is stuck right now.</p>
          ) : (
            <ul className="tq-list">
              {help.map((h) => (
                <li key={h.user.id} className="tq-li p12">
                  <span className="tq-who">
                    <Avatar name={h.user.name} />
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                      <span style={{ fontSize: 14, fontWeight: 600 }}>{h.user.name}</span>
                      <span style={{ fontSize: 13 }} className="tq-warn-text">{h.reasons.join(' · ')}</span>
                    </span>
                  </span>
                  <LinkButton to={`/admin/people?q=${encodeURIComponent(h.user.name)}`} size="sm" w6>View progress</LinkButton>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="tq-card" aria-labelledby="prod-h" style={{ flex: '1 1 420px' }}>
          <CardHead icon="products" title={isSuper ? 'Products' : 'Your course'} id="prod-h" extra={isSuper && <ArrowLink to="/admin/products">All products</ArrowLink>} />
          {filteredProducts.length === 0 ? (
            <p className="tq-small">No products for this company yet.</p>
          ) : (
            <TBox
              label="Products"
              cols={[{ label: 'Product', width: '50%' }, { label: 'Status', width: '30%' }, { label: 'Companies', width: '20%', num: true }]}
            >
              {filteredProducts.map((p) => (
                <tr key={p.id}>
                  <th scope="row">{isSuper ? <Link to={`/admin/products/${p.id}`} style={{ color: '#120E35', textDecoration: 'none' }}>{p.name}</Link> : p.name}</th>
                  <td><Pill tone={p.status === 'published' ? 'good' : 'warn'}>{p.status === 'published' ? 'Live' : 'Draft'}</Pill></td>
                  <td className="num">{p.companies?.length || 0}</td>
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
