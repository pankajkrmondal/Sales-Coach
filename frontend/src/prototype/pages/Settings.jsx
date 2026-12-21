import { useProto, companyName } from '../store.jsx';
import { BETA_ROLES, DEFAULT_SETTINGS, ROLE_LABEL } from '../data.js';
import { Avatar, Band, BetaTag, Card, CardHead, PageHead, Pill } from '../ui.jsx';
import { courseView } from '../selectors.js';
import RulesPreview from './product/RulesPreview.jsx';
import { BASICS } from '../salesData.js';

const AREAS = [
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

function BetaAreas() {
  return (
    <Card title="Beta areas" aria-labelledby="beta-h" extra={<BetaTag sm={false} />} headAlign="center">
      <p className="tq-small">These parts keep working as they do today, with a Beta label. Phase 1 adds nothing new to them.</p>
      <ul className="tq-list">
        {AREAS.map((a) => (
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

function TeamReadiness() {
  const { state, me } = useProto();
  const view = courseView(state);
  const team = state.people.filter((p) => p.company === me.company && p.role === 'learner');
  // Asha's numbers come from the shared example data; the others are examples
  const rows = team.map((p) => {
    if (p.id === 'asha') return { ...p, modules: `${view.doneCount} of ${view.modules.length}`, readiness: `${view.readiness}%`, calls: state.learner.calls.length };
    if (p.id === 'ravi') return { ...p, modules: `2 of ${view.modules.length}`, readiness: '54%', calls: 4 };
    return { ...p, modules: 'Not started', readiness: '–', calls: 0 };
  });
  return (
    <Card title={`Your team at ${companyName(state, me.company)}`} aria-labelledby="team-h" extra={<BetaTag sm={false} />} headAlign="center">
      <div className="tq-table-wrap">
        <table className="tq-table">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Modules done</th>
              <th scope="col" className="num">
                Readiness
              </th>
              <th scope="col" className="num">
                Practice calls
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <th scope="row">
                  <span className="tq-who">
                    <Avatar name={p.name} />
                    {p.name}
                  </span>
                </th>
                <td>{p.modules}</td>
                <td className="num">{p.readiness}</td>
                <td className="num">{p.calls}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/** The Company Admin's Settings: the rules of their company's live courses, read-only (V2Rules note). */
function CompanyRules() {
  const { state, me } = useProto();
  const products = state.products.filter((p) => p.step === 'live' && p.companies.includes(me.company));
  return (
    <>
      <PageHead title="Settings" lead={`The certification rules of ${companyName(state, me.company)}'s courses. Only a Super Admin can change them.`} />
      {products.length === 0 && <p className="tq-small">No course is live for your company yet.</p>}
      {products.map((p) => (
        <section key={p.id} className="tq-card" aria-labelledby={`rules-${p.id}`}>
          <CardHead
            icon="award"
            tone="cert"
            title={`Certification rules: ${p.name}`}
            sub="When each of the three stages is finished"
            id={`rules-${p.id}`}
            extra={<Pill tone="new">Read-only</Pill>}
          />
          <RulesPreview settings={p.settings} />
        </section>
      ))}
    </>
  );
}

/**
 * Settings. Super Admin: AI limits and default rules (read only here), and the Beta areas.
 * Company Admin: the rules of their courses, read-only.
 * Beta roles: what their role still does, and the Beta areas. No board: board blocks, with
 * the limits the real app uses.
 */
export default function Settings({ beta = false }) {
  const { state } = useProto();
  const { ai } = state;

  if (state.role === 'company_admin' && !beta) return <CompanyRules />;

  if (beta) {
    const role = ROLE_LABEL[state.role];
    return (
      <>
        <PageHead title="Settings" pill={<BetaTag sm={false} />} sub={`${role} · Beta role`} />
        {BETA_ROLES.includes(state.role) && (
          <Band tone="warn" icon="beta">
            <p>
              <strong>You are signed in as {role}, a Beta role.</strong> In the app, this role keeps working as it does today. Phase 1 focuses on the Super Admin, the Company
              Admin and the User.
            </p>
          </Band>
        )}
        {state.role === 'sales_manager' && <TeamReadiness />}
        <BetaAreas />
      </>
    );
  }

  return (
    <>
      <PageHead title="Settings" sub="The limits that keep AI spend under control, the rules new products start with, and the parts of the app marked Beta." />

      <div className="tq-grid2">
        <Card title="AI limits" aria-labelledby="limits-h" extra={<Pill tone="new" sm>Read only here</Pill>} headAlign="center">
          <ul className="tq-list">
            <Row label="Daily AI cap" detail="All companies together. AI work pauses for the rest of the day once it is reached." value={`$${ai.dailyCap.toFixed(2)}`} />
            <Row label="Monthly AI budget" value={`$${ai.monthBudget.toFixed(2)}`} />
          </ul>
          <p className="tq-eyebrow" style={{ marginTop: 4 }}>
            Each learner, each day
          </p>
          <ul className="tq-list">
            <Row label="Practice calls" value={state.learner.dailyCallLimit} />
            <Row label="Certification calls" value={3} />
            <Row label="Questions about lessons" value={60} />
            <Row label="Messages in one call" value={12} />
          </ul>
        </Card>

        <Card title="Rules for new products" aria-labelledby="rules-h" extra={<Pill tone="new" sm>Read only here</Pill>} headAlign="center">
          <p className="tq-small">
            Each product can change these on its Go live step. The three stages always open in turn: Learning (Product learning, then Sales learning), Practise, then
            Certification.
          </p>
          <p className="tq-eyebrow">Stage 1 · Learning: Product learning</p>
          <ul className="tq-list">
            <Row label="Quiz pass mark" detail="A module is finished when its quiz is passed at this mark." value={`${DEFAULT_SETTINGS.passMark}%`} />
            <Row label="Modules open in order" detail="Each module opens when the one before it is finished." value={DEFAULT_SETTINGS.inOrder ? 'On' : 'Off'} />
          </ul>
          <p className="tq-eyebrow">Stage 1 · Learning: Sales learning</p>
          <ul className="tq-list">
            <Row label="Topic quiz pass mark" detail="Finished when every Sales basics quiz is passed. The same for every product." value={`${BASICS.passMark}%`} />
          </ul>
          <p className="tq-eyebrow">Stage 2 · Practise</p>
          <ul className="tq-list">
            <Row label="Readiness needed" value={`${DEFAULT_SETTINGS.readiness}%`} />
            <Row label="Minimum practice calls" detail="Optional: none means readiness alone finishes Practise." value={DEFAULT_SETTINGS.minCalls ? DEFAULT_SETTINGS.minCalls : 'None'} />
          </ul>
          <p className="tq-eyebrow">Stage 3 · Certification</p>
          <ul className="tq-list">
            <Row label="Certification calls to pass" value={DEFAULT_SETTINGS.certBuyers} />
            <Row label="Scoring confirmed by a sales lead" detail={'When off, certificates are marked "Pilot".'} value="Off" />
          </ul>
        </Card>
      </div>

      <BetaAreas />
    </>
  );
}
