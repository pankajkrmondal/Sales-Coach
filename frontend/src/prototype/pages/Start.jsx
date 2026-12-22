import { useNavigate } from 'react-router-dom';
import { useProto, companyName } from '../store.jsx';
import { BETA_ROLES, HOME_OF, PERSONAS, PHASE1_ROLES, PRODUCT_NAME, ROLE_LABEL } from '../data.js';
import { Avatar, Band, BetaTag, Brand, Button, Pill } from '../ui.jsx';

const WHAT = {
  super_admin: [
    'Adds a product and approves its course plan',
    'Reviews each module, goes live, keeps the course up to date',
    'Sees every company, the AI cost and the Activity log',
  ],
  company_admin: ['Invites people and makes teams', "Sees their own company's progress", 'Previews the course as a learner'],
  learner: [
    "Learning: reads the product lessons and passes each module's quiz, then learns how to sell, one short topic at a time",
    'Practise: short drills, then sales calls with AI buyers, up to the readiness target',
    'Certification: one scored call, then the certificate',
  ],
};

const BETA_WHAT = {
  sales_manager: 'Team readiness',
  product_manager: 'Product content for their own products',
};

/** Choose a role. Not a board screen: built from the same blocks as the boards. */
export default function Start() {
  const { state, act } = useProto();
  const navigate = useNavigate();

  const signIn = (role) => {
    act('SET_ROLE', { role });
    navigate(HOME_OF[role]);
  };

  return (
    <div className="tq-start">
      <Brand />

      <div className="tq-head-text">
        <div className="tq-titlerow">
          <h1 className="tq-h1">{PRODUCT_NAME}: try the three roles</h1>
          <Pill>Prototype · Phase 1</Pill>
        </div>
        <p className="tq-lead">
          Learn the product and how to sell it, practise with AI buyers, get certified. Pick who you are: all three roles share the same example data, so what
          one does shows up for the others. Approve a module as the Super Admin and the learner gets it. Every action is written to the
          Activity log, as it will be in the app.
        </p>
      </div>

      {state.role && (
        <Band>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <p>
              You were signed in as <strong>{ROLE_LABEL[state.role]}</strong> ({PERSONAS[state.role].name}).
            </p>
            <Button kind="primary" size="sm" onClick={() => navigate(HOME_OF[state.role])}>
              Carry on
            </Button>
          </div>
        </Band>
      )}

      <section aria-label="Phase 1 roles" className="tq-roles">
        {PHASE1_ROLES.map((role) => {
          const p = PERSONAS[role];
          return (
            <article key={role} className="tq-card" style={{ gap: 18 }}>
              <div className="tq-who">
                <Avatar name={p.name} size="lg" />
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ fontSize: 18, fontWeight: 700 }}>{ROLE_LABEL[role]}</span>
                  <span className="tq-li-detail">
                    {p.name} · {companyName(state, p.company)}
                  </span>
                </span>
              </div>
              <ul className="tq-p" style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {WHAT[role].map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
              <Button kind="primary" arrow onClick={() => signIn(role)} style={{ marginTop: 'auto', alignSelf: 'flex-start' }}>
                Sign in as {ROLE_LABEL[role]}
              </Button>
            </article>
          );
        })}
      </section>

      <section className="tq-card" aria-labelledby="beta-h">
        <div className="tq-titlerow">
          <h2 id="beta-h" className="tq-h2">
            Also in the app
          </h2>
          <BetaTag sm={false} />
        </div>
        <p className="tq-p">These roles keep working as they do today, with a Beta label. Phase 1 adds nothing new to them.</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          {BETA_ROLES.map((role) => (
            <Button key={role} onClick={() => signIn(role)}>
              {ROLE_LABEL[role]}: {BETA_WHAT[role]}
            </Button>
          ))}
        </div>
      </section>

      <p className="tq-small">
        The example data is kept in this browser only and never reaches the real app. Use “Start over” in the Prototype chip at the bottom
        right of any page to reset it. You can switch role there at any time.
      </p>
    </div>
  );
}
