import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import api from '../../services/api.js';
import { BetaTag, Card, PageHead, Pill } from '../../tq/ui.jsx';
import RulesPreview from './product/RulesPreview.jsx';
import { BETA_ROLES } from '../../tq/data.js';

const BETA_AREAS = [
  {
    key: 'team',
    title: 'Team readiness',
    who: 'Sales Manager',
    text: "A sales manager sees their team's course progress and practice scores. It works as it does today.",
  },
  {
    key: 'pm',
    title: 'Product Manager role',
    who: 'Product Manager',
    text: 'Looks after the content of their own products. It works as it does today.',
  },
  {
    key: 'signup',
    title: 'Public sign-up and sign-up approvals',
    who: 'Super Admin',
    text: 'A company can ask to join from the sign-up page, and the Super Admin approves it. It works as it does today.',
  },
  {
    key: 'buyers',
    title: 'Learner-made buyers',
    who: 'User',
    text: '"Create your own buyer" is hidden in Phase 1. Learners practise with the approved buyers only. It can be turned back on later.',
  },
];

function Row({ label, detail, value }) {
  return (
    <li className="tq-li p12">
      <span className="tq-li-text">
        <span style={{ fontSize: 14, fontWeight: 600 }}>{label}</span>
        {detail && <span className="tq-li-detail">{detail}</span>}
      </span>
      <strong style={{ fontSize: 15, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{value}</strong>
    </li>
  );
}

function BetaAreasCard() {
  return (
    <Card title="Beta areas" aria-labelledby="beta-h" extra={<BetaTag sm={false} />} headAlign="center">
      <p className="tq-small">These parts keep working as they do today, with a Beta label. Phase 1 adds nothing new to them.</p>
      <ul className="tq-list">
        {BETA_AREAS.map((a) => (
          <li key={a.key} className="tq-li" style={{ alignItems: 'flex-start' }}>
            <span className="tq-li-text">
              <span className="tq-eyebrow">For: {a.who}</span>
              <span className="tq-li-title">{a.title}</span>
              <span className="tq-p">{a.text}</span>
            </span>
            <BetaTag />
          </li>
        ))}
      </ul>
    </Card>
  );
}

function CompanyAdminSettings() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const res = await api.get('/admin/products');
        const liveProducts = (res.data.products || []).filter(p => p.status === 'published');
        const withRules = await Promise.all(liveProducts.map(async (p) => {
          try {
            const r = (await api.get(`/admin/products/${p.id}/program-settings`)).data.settings;
            return {
              ...p,
              settings: {
                passMark: r.pass_mark,
                readiness: r.overall_pass_mark,
                minCalls: r.min_practice_calls,
                certBuyers: r.cert_required_personas,
                certTitle: r.certificate_title,
                inOrder: r.strict_order,
                // F-21: the Practise and certificate switches (absent from an older API: not worded)
                afterCourse: r.practice_requires_course,
                scoringConfirmed: r.scoring_confirmed,
              },
            };
          } catch { return p; }
        }));
        setProducts(withRules);
      } catch (err) {
        console.error('Failed to load products:', err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  return (
    <>
      <PageHead title="Settings" lead="The certification rules of your company's courses. Only a Super Admin can change them." />
      {loading && <p className="tq-small">Loading...</p>}
      {!loading && products.length === 0 && <p className="tq-small">No course is live for your company yet.</p>}
      {!loading && products.map((p) => (
        <Card key={p.id} title={`Certification rules: ${p.name}`} extra={<Pill tone="new">Read-only</Pill>}>
          <RulesPreview settings={p.settings || {}} />
        </Card>
      ))}
    </>
  );
}

function SuperAdminSettings() {
  const [aiUsage, setAiUsage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.get('/admin/ai/usage');
        setAiUsage(res.data);
      } catch (err) {
        console.error('Failed to load AI usage:', err);
        setError('Failed to load AI usage data');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  if (loading) return <PageHead title="Settings" lead="Loading..." />;
  if (error) return <PageHead title="Settings" lead="Unable to load settings" />;
  if (!aiUsage) return null;

  const dailyCap = aiUsage.day?.capUsd || 5;
  const monthlyBudget = aiUsage.month?.capUsd || 30;

  return (
    <>
      <PageHead title="Settings" sub="The limits that keep AI spend under control, the rules new products start with, and the parts of the app marked Beta." />

      <div className="tq-grid2">
        <Card title="AI limits" aria-labelledby="limits-h" extra={<Pill tone="new" sm>Read only here</Pill>} headAlign="center">
          <ul className="tq-list">
            <Row label="Daily AI cap" detail="All companies together. AI work pauses for the rest of the day once it is reached." value={`$${dailyCap.toFixed(2)}`} />
            <Row label="Monthly AI budget" value={`$${monthlyBudget.toFixed(2)}`} />
          </ul>
          <p className="tq-eyebrow" style={{ marginTop: 4 }}>
            Each learner, each day
          </p>
          <ul className="tq-list">
            <Row label="Practice calls" value={10} />
            <Row label="Certification calls" value={3} />
            <Row label="Questions about lessons" value={60} />
            <Row label="Messages in one call" value={12} />
          </ul>
        </Card>

        <Card title="Rules for new products" aria-labelledby="rules-h" extra={<Pill tone="new" sm>Read only here</Pill>} headAlign="center">
          <p className="tq-small">
            Each product can change these on its Go live step. The three stages always open in turn: Practise when Learning is finished, Certification when
            Practise is finished.
          </p>
          <p className="tq-eyebrow">Stage 1 · Learning</p>
          <ul className="tq-list">
            <Row label="Quiz pass mark" detail="A module is finished when its quiz is passed at this mark." value="80%" />
            <Row label="Modules open in order" detail="Each module opens when the one before it is finished." value="On" />
          </ul>
          <p className="tq-eyebrow">Stage 2 · Practise</p>
          <ul className="tq-list">
            <Row label="Readiness needed" value="80%" />
            <Row label="Minimum practice calls" detail="Optional: none means readiness alone finishes Practise." value="None" />
          </ul>
          <p className="tq-eyebrow">Stage 3 · Certification</p>
          <ul className="tq-list">
            <Row label="Certification calls to pass" value="1" />
            <Row label="Scoring confirmed by a sales lead" detail={'When off, certificates are marked "Pilot".'} value="Off" />
          </ul>
        </Card>
      </div>

      <BetaAreasCard />
    </>
  );
}

export default function Settings() {
  const { user } = useAuth();

  if (!user) return null;

  if (user.role === 'company_admin') {
    return <CompanyAdminSettings />;
  }

  return <SuperAdminSettings />;
}
