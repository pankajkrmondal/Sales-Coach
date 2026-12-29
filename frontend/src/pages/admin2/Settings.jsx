import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import { useAuth } from '../../context/AuthContext.jsx';
import api, { errorMessage } from '../../services/api.js';
import { BetaTag, Card, Empty, Failed, LinkButton, Loading, PageHead, Pill, Switch } from '../../tq/ui.jsx';
import { Confirm } from '../../tq/Dialog.jsx';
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
    text: 'Looks after the content of the products assigned to them, in this admin: Home, Products and Course preview.',
  },
  {
    key: 'signup',
    title: 'Public sign-up and sign-up approvals',
    who: 'Super Admin',
    text: 'Not used in Phase 1: people join when an admin invites them. The switch is under Sign-up above.',
  },
  {
    key: 'buyers',
    title: 'Learner-made buyers',
    who: 'User',
    text: '"Create your own buyer" is hidden in Phase 1. Learners practise with the buyers that an admin set up. It can be turned back on later.',
  },
];

function Row({ label, detail, value }) {
  return (
    <li className="tq-li p12">
      <span className="tq-li-text">
        <span style={{ fontSize: 'var(--tq-t-text)', fontWeight: 600 }}>{label}</span>
        {detail && <span className="tq-li-detail">{detail}</span>}
      </span>
      <strong style={{ fontSize: 'var(--tq-t-small)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{value}</strong>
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

/** The rules of one product, as RulesPreview reads them. */
const toPreview = (r) => ({
  passMark: r.pass_mark,
  readiness: r.overall_pass_mark,
  minCalls: r.min_practice_calls,
  certBuyers: r.cert_required_personas,
  certTitle: r.certificate_title,
  inOrder: r.strict_order,
  // F-21: the Practise and certificate switches (absent from an older API: not worded)
  afterCourse: r.practice_requires_course,
  scoringConfirmed: r.scoring_confirmed,
});

function ProductRules({ product }) {
  // Not the key of Go live, which keeps the whole answer
  const q = useQuery({
    queryKey: ['settings-rules', product.id],
    queryFn: async () => (await api.get(`/admin/products/${product.id}/program-settings`)).data.settings,
    retry: false,
  });
  return (
    <Card title={`Certification rules: ${product.name}`} extra={<Pill tone="new">Read-only</Pill>}>
      {q.data ? (
        <RulesPreview settings={toPreview(q.data)} />
      ) : q.isError ? (
        <Failed title="Could not load the rules" onRetry={() => q.refetch()} retrying={q.isFetching}>{errorMessage(q.error)}</Failed>
      ) : (
        <Loading />
      )}
    </Card>
  );
}

function CompanyAdminSettings() {
  const q = useQuery({
    queryKey: ['admin-products'], // shared with Home
    queryFn: async () => (await api.get('/admin/products')).data.products || [],
    retry: false,
  });
  const live = (q.data || []).filter((p) => p.status === 'published');

  return (
    <>
      <PageHead title="Settings" lead="The certification rules of your company's courses. Only a Super Admin can change them." />
      {!q.data && (q.isError
        ? <Failed title="Could not load the settings" onRetry={() => q.refetch()} retrying={q.isFetching}>{errorMessage(q.error)}</Failed>
        : <Loading />)}
      {q.data && live.length === 0 && <Empty title="No course is live for your company yet" />}
      {live.map((p) => <ProductRules key={p.id} product={p} />)}
    </>
  );
}

const usd = (n) => `$${Number(n).toFixed(2)}`;
const onOff = (v) => (v ? 'On' : 'Off');

/** 8A (29 Dec 2026): the sign-up switch, before on the old sign-up page. It goes before the settings file of the server. */
function SignupCard({ on }) {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async (enabled) => {
    await api.put('/admin/settings/signup', { enabled });
    setAsking(false);
    message.success(enabled ? 'Public sign-up is on.' : 'Public sign-up is off.');
    await qc.invalidateQueries({ queryKey: ['settings-overview'] });
  };
  // Opening the app to everyone is asked first; closing it is not
  const change = async (enabled) => {
    if (enabled) {
      setAsking(true);
      return;
    }
    setSaving(true);
    try {
      await save(false);
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="Sign-up" extra={on ? <Pill tone="warn" sm>Should be off</Pill> : null} headAlign="center">
      <ul className="tq-list">
        <li className="tq-li p12">
          <span className="tq-li-text">
            <span id="signup-l" style={{ fontSize: 'var(--tq-t-text)', fontWeight: 600 }}>Public sign-up</span>
            <span className="tq-li-detail">
              {on ? 'Anyone can ask to join from the sign-up page. An admin approves each person in People.' : 'People join only when an admin invites them.'}
            </span>
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
            <strong style={{ fontSize: 'var(--tq-t-small)' }}>{onOff(on)}</strong>
            <Switch checked={on} onChange={change} labelledBy="signup-l" disabled={saving} />
          </span>
        </li>
      </ul>
      {on && <span><LinkButton to="/admin/people?status=pending" size="sm">See who is waiting</LinkButton></span>}
      {asking && (
        <Confirm
          title="Turn on public sign-up?"
          action="Turn on"
          onClose={() => setAsking(false)}
          onAction={() => save(true)}
          affected="Anyone who opens the sign-up page can then ask to join. Nobody gets in before an admin approves them in People."
          kept="You can turn it off again here at any time."
        />
      )}
    </Card>
  );
}

/** G-06 (28 Dec 2026): every value comes from the server; before, most of them were typed in here. */
function SuperAdminSettings() {
  const q = useQuery({
    queryKey: ['settings-overview'],
    queryFn: async () => (await api.get('/admin/settings/overview')).data,
    retry: false,
  });
  const head = <PageHead title="Settings" sub="The limits that keep AI spend under control, the rules new products start with, and the parts of the app marked Beta." />;

  if (!q.data) {
    return (
      <>
        {head}
        {q.isError
          ? <Failed title="Could not load the settings" onRetry={() => q.refetch()} retrying={q.isFetching}>{errorMessage(q.error)}</Failed>
          : <Loading />}
      </>
    );
  }
  const { ai, limits, rules, signupEnabled } = q.data;

  return (
    <>
      {head}

      <div className="tq-grid2">
        <Card title="AI limits" aria-labelledby="limits-h" extra={<Pill tone="new" sm>Read only here</Pill>} headAlign="center">
          <ul className="tq-list">
            <Row label="Daily AI cap" detail="All companies together. AI work pauses for the rest of the day once it is reached." value={usd(ai.dailyUsd)} />
            <Row label="Monthly AI budget" value={usd(ai.monthlyUsd)} />
          </ul>
          <p className="tq-eyebrow" style={{ marginTop: 4 }}>
            Each learner, each day
          </p>
          <ul className="tq-list">
            <Row label="Practice calls" value={limits.practiceRoleplaysPerDay} />
            <Row label="Certification calls" value={limits.certificationRoleplaysPerDay} />
            <Row label="Questions about lessons" value={limits.assistantQuestionsPerDay} />
          </ul>
          <p className="tq-eyebrow">Each call</p>
          <ul className="tq-list">
            <Row label="Messages in one call" detail="What the learner can say before the buyer ends the call." value={limits.roleplayTurnCap} />
          </ul>
        </Card>

        <Card title="Rules for new products" aria-labelledby="rules-h" extra={<Pill tone="new" sm>Read only here</Pill>} headAlign="center">
          <p className="tq-small">Each product can change these on its Go live step.</p>
          <p className="tq-eyebrow">Stage 1 · Learning</p>
          <ul className="tq-list">
            <Row label="Quiz pass mark" detail="A module is finished when its quiz is passed at this mark." value={`${rules.quizPassMark}%`} />
            <Row label="Modules open in order" detail="Each module opens when the one before it is finished." value={onOff(rules.strictOrder)} />
          </ul>
          <p className="tq-eyebrow">Stage 2 · Practise</p>
          <ul className="tq-list">
            <Row label="Practise opens after the learning" value={onOff(rules.practiceNeedsCourse)} />
            <Row label="Readiness needed" value={`${rules.overallPassMark}%`} />
            <Row label="Minimum practice calls" detail="Optional: none means readiness alone finishes Practise." value="None" />
          </ul>
          <p className="tq-eyebrow">Stage 3 · Certification</p>
          <ul className="tq-list">
            <Row label="Certification calls to pass" value={rules.certRequired} />
            <Row label="Scoring confirmed by a sales lead" detail={'When off, certificates are marked "Pilot".'} value={onOff(!rules.pilotCertificates)} />
          </ul>
        </Card>
      </div>

      <SignupCard on={signupEnabled} />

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
