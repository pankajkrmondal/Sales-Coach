import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { App } from 'antd';
import { useProto, companyName } from '../../store.jsx';
import { BUYERS } from '../../data.js';
import Icon from '../../icons.jsx';
import { Band, Button, CardHead, Dot, IconTile, LinkButton, Pill, Switch, TextLink } from '../../ui.jsx';
import RulesPreview from './RulesPreview.jsx';
import { BASICS } from '../../salesData.js';

/** A stage's group of rules: the stage tile and its name as the legend. */
function StageFields({ icon, tone, label, children }) {
  return (
    <fieldset className="tq-fieldset">
      <legend>
        <IconTile icon={icon} tone={tone} size={28} iconSize={13} />
        <span className="tq-label-caps">{label}</span>
      </legend>
      {children}
    </fieldset>
  );
}

/** One rule: label (with an "Optional" pill), the input with its unit, one line of help, an error. */
function RuleField({ id, label, optional, unit, help, error, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <label htmlFor={id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600, color: '#120E35' }}>
        {label}
        {optional && <span className="tq-pill locked">Optional</span>}
      </label>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {children}
        {unit && <span style={{ fontSize: 14, color: '#5B5773' }}>{unit}</span>}
      </div>
      {help && (
        <p id={`${id}-help`} style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: '#5B5773' }}>
          {help}
        </p>
      )}
      {error && (
        <p className="tq-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

const asText = (v) => (v === null || v === undefined ? '' : String(v));

/** Go live: the AdminGoLive board, with the rules form of the V2Rules board. Also where a live product's rules are changed. */
export default function GoLiveView({ product, goTo }) {
  const { state, act } = useProto();
  const { message, modal } = App.useApp();
  const navigate = useNavigate();
  const isLive = product.step === 'live';
  const [rules, setRules] = useState({ ...product.settings, minCalls: asText(product.settings.minCalls), certBuyers: asText(product.settings.certBuyers) });
  const [chosen, setChosen] = useState(product.companies.filter((id) => !state.companies.find((c) => c.id === id)?.owner));
  const [adding, setAdding] = useState(false);
  const [inviteTeam, setInviteTeam] = useState('');
  const [errors, setErrors] = useState({});
  const [wentLive, setWentLive] = useState(false);
  const canPreview = product.id === state.learner.productId;

  if (product.step === 'build' || product.step === 'review') {
    return (
      <Band>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <p>Going live opens when all 4 parts of the review are approved.</p>
          <Button size="sm" w6 onClick={() => goTo('review')}>
            Go to the review
          </Button>
        </div>
      </Band>
    );
  }

  if (wentLive && isLive) {
    return (
      <section className="tq-card" style={{ alignItems: 'flex-start', gap: 12 }}>
        <Dot state="done" />
        <h2 className="tq-h2 lg">{product.name} is live</h2>
        <p className="tq-p">Invitations are on their way. Learners see the course when they sign in.</p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 4 }}>
          <Button kind="primary" onClick={() => goTo('update')}>
            Keep it up to date
          </Button>
          {canPreview && <LinkButton to="/prototype/learn">Preview as a learner</LinkButton>}
        </div>
      </section>
    );
  }

  const owner = state.companies.find((c) => c.owner);
  const available = state.companies.filter((c) => !c.owner && !chosen.includes(c.id));
  const teams = state.teams.filter((t) => chosen.includes(t.company));
  const set = (k) => (v) => setRules((r) => ({ ...r, [k]: v }));
  const teamSize = (id) => state.people.filter((x) => x.team === id).length;

  const check = () => {
    const next = {};
    const whole = (v, lo, hi) => /^\d+$/.test(String(v).trim()) && Number(v) >= lo && Number(v) <= hi;
    if (!whole(rules.passMark, 50, 100)) next.passMark = 'Enter a whole number from 50 to 100.';
    if (!whole(rules.readiness, 50, 100)) next.readiness = 'Enter a whole number from 50 to 100.';
    if (String(rules.minCalls).trim() && !whole(rules.minCalls, 1, 50)) next.minCalls = 'Leave it blank, or enter a whole number from 1 to 50.';
    if (!whole(rules.certBuyers, 1, BUYERS.length)) next.certBuyers = `Enter a whole number from 1 to ${BUYERS.length}: there are ${BUYERS.length} certification buyers.`;
    if (!String(rules.certTitle).trim()) next.certTitle = 'Enter the certificate title.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const settings = () => ({
    passMark: Number(rules.passMark),
    readiness: Number(rules.readiness),
    minCalls: String(rules.minCalls).trim() ? Number(rules.minCalls) : null,
    certBuyers: Number(rules.certBuyers),
    inOrder: rules.inOrder,
    certTitle: String(rules.certTitle).trim(),
  });

  const save = (e) => {
    e?.preventDefault();
    if (!check()) return;
    act('SETTINGS_SAVE', { productId: product.id, settings: settings() });
    message.success('Rules saved. They apply from now on; a learner who has already finished a stage keeps it.');
  };

  const cancel = () => {
    setRules({ ...product.settings, minCalls: asText(product.settings.minCalls), certBuyers: asText(product.settings.certBuyers) });
    setErrors({});
  };

  const goLive = () => {
    if (!check()) return;
    const team = state.teams.find((t) => t.id === inviteTeam);
    modal.confirm({
      title: `Go live with ${product.name}?`,
      content: team
        ? `The course opens to ${[owner?.name, ...chosen.map((id) => companyName(state, id))].join(' and ')}, and the ${team.name} (${teamSize(team.id)} people) gets its invitations now.`
        : 'The course opens to the companies you chose. You can invite people later, from People.',
      okText: 'Go live',
      cancelText: 'Not yet',
      onOk: () => {
        act('GO_LIVE', { productId: product.id, companies: chosen, inviteTeam: inviteTeam || undefined, settings: settings() });
        setWentLive(true);
      },
    });
  };

  const certTitle = String(rules.certTitle).trim() || `${product.name} Sales Certification`;

  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 28, alignItems: 'flex-start' }}>
        <form className="tq-card" style={{ flex: '3 1 560px', padding: '28px 32px', gap: 22 }} aria-labelledby="form-h" onSubmit={save} noValidate>
          <CardHead
            icon="award"
            tone="cert"
            title="Certification rules"
            sub="Applies to every learner on this product"
            id="form-h"
            extra={<Pill>Super Admin only</Pill>}
          />
          <StageFields icon="learn" tone="learn" label="Stage 1 · Learning: Product learning">
            <RuleField id="f-pass" label="Quiz pass mark" unit="%" help="A module is finished when its quiz is passed at this mark." error={errors.passMark}>
              <input
                id="f-pass"
                className="tq-input w120"
                inputMode="numeric"
                value={rules.passMark}
                onChange={(e) => set('passMark')(e.target.value)}
                aria-invalid={!!errors.passMark}
                aria-describedby="f-pass-help"
              />
            </RuleField>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span id="f-order" style={{ fontSize: 14, fontWeight: 600, color: '#120E35' }}>
                  Modules open in order
                </span>
                <span style={{ fontSize: 13, color: '#5B5773' }}>Each module opens when the one before it is finished.</span>
              </span>
              <Switch checked={rules.inOrder} onChange={set('inOrder')} labelledBy="f-order" />
            </div>
          </StageFields>

          <StageFields icon="target" tone="pink" label="Stage 1 · Learning: Sales learning">
            <p className="tq-small">
              Finished when every {BASICS.name} quiz is passed at {BASICS.passMark}% or more. It is the same for every product, so there is nothing to set here yet.
            </p>
          </StageFields>

          <StageFields icon="practise" tone="practise" label="Stage 2 · Practise">
            <RuleField id="f-ready" label="Readiness needed" unit="%" help="Practise is finished when readiness from practice calls reaches this." error={errors.readiness}>
              <input
                id="f-ready"
                className="tq-input w120"
                inputMode="numeric"
                value={rules.readiness}
                onChange={(e) => set('readiness')(e.target.value)}
                aria-invalid={!!errors.readiness}
                aria-describedby="f-ready-help"
              />
            </RuleField>
            <RuleField
              id="f-calls"
              label="Minimum practice calls"
              optional
              unit="scored calls"
              help="Leave blank for no minimum. If you set one, Practise also needs this many scored calls."
              error={errors.minCalls}
            >
              <input
                id="f-calls"
                className="tq-input w120"
                inputMode="numeric"
                placeholder="None"
                value={rules.minCalls}
                onChange={(e) => set('minCalls')(e.target.value)}
                aria-invalid={!!errors.minCalls}
                aria-describedby="f-calls-help"
              />
            </RuleField>
          </StageFields>

          <StageFields icon="award" tone="cert" label="Stage 3 · Certification">
            <RuleField
              id="f-buyers"
              label="Certification calls to pass"
              help={`Each with a different certification buyer, at ${rules.readiness || '–'}% or more.`}
              error={errors.certBuyers}
            >
              <input
                id="f-buyers"
                className="tq-input w120"
                inputMode="numeric"
                value={rules.certBuyers}
                onChange={(e) => set('certBuyers')(e.target.value)}
                aria-invalid={!!errors.certBuyers}
                aria-describedby="f-buyers-help"
              />
            </RuleField>
            <RuleField id="f-title" label="Certificate title" help="Shown on the certificate and on the page customers check." error={errors.certTitle}>
              <input
                id="f-title"
                className="tq-input"
                style={{ width: '100%', fontSize: 15 }}
                value={rules.certTitle}
                onChange={(e) => set('certTitle')(e.target.value)}
                aria-invalid={!!errors.certTitle}
                aria-describedby="f-title-help"
              />
            </RuleField>
          </StageFields>

          {isLive ? (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingTop: 20, borderTop: '1px solid #ECE8FA' }}>
                <Button kind="primary" size="lg" type="submit">
                  Save rules
                </Button>
                <Button size="lg" className="strong" onClick={cancel}>
                  Cancel
                </Button>
              </div>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: '#5B5773' }}>
                Changes apply from now on. A learner who has already finished a stage keeps it.
              </p>
            </>
          ) : (
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: '#5B5773' }}>
              These rules are saved when you go live. You can change them any time after that.
            </p>
          )}
        </form>

        <section className="tq-card mist" aria-labelledby="see-h" style={{ flex: '2 1 380px', padding: 28, gap: 6 }}>
          <p className="tq-label-caps violet">Preview</p>
          <h2 id="see-h" className="tq-h2 lg" style={{ marginBottom: 8 }}>
            What learners and Company Admins see
          </h2>
          <RulesPreview settings={{ ...rules, minCalls: String(rules.minCalls).trim() }} showHint />
          <div style={{ marginTop: 12, background: '#FFFFFF', border: '1px solid #E5E1F3', borderRadius: 14, padding: '14px 16px', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <Icon name="info" size={18} stroke="#3D22A3" style={{ flex: 'none', marginTop: 1 }} />
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: '#3D22A3' }}>Company Admins see these rules in Settings, read-only. Only a Super Admin can change them.</p>
          </div>
        </section>
      </div>

        <section className="tq-card" style={{ gap: 18 }} aria-labelledby="who-h">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h2 id="who-h" className="tq-h2">
              Who learns it
            </h2>
            <p className="tq-sub">
              {isLive ? `Live since ${product.liveSince}. Companies that have the course.` : 'Companies that can use the course, and the people to invite now.'}
            </p>
          </div>
          <div className="tq-field">
            <span style={{ fontSize: 14 }}>Companies</span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="tq-tag">{owner?.name} (owner)</span>
              {chosen.map((id) => (
                <span key={id} className="tq-tag">
                  {companyName(state, id)}
                  {!isLive && (
                    <button type="button" aria-label={`Remove ${companyName(state, id)}`} onClick={() => setChosen((list) => list.filter((x) => x !== id))}>
                      ×
                    </button>
                  )}
                </span>
              ))}
              {isLive ? (
                <TextLink w5 onClick={() => navigate('/prototype/admin/companies')}>
                  Change in Companies
                </TextLink>
              ) : (
                available.length > 0 &&
                !adding && (
                  <TextLink w5 onClick={() => setAdding(true)}>
                    Add a company
                  </TextLink>
                )
              )}
            </div>
            {adding && !isLive && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <label htmlFor="add-co" className="tq-sr">
                  Company to add
                </label>
                <select
                  id="add-co"
                  className="tq-select"
                  style={{ width: 220 }}
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) setChosen((list) => [...list, e.target.value]);
                    setAdding(false);
                  }}
                >
                  <option value="" disabled>
                    Choose a company
                  </option>
                  {available.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <TextLink onClick={() => setAdding(false)}>Cancel</TextLink>
              </div>
            )}
          </div>
          {!isLive && (
            <div className="tq-field">
              <label htmlFor="w1" style={{ fontSize: 14 }}>
                Invite now
              </label>
              <select id="w1" className="tq-select" value={inviteTeam} onChange={(e) => setInviteTeam(e.target.value)}>
                <option value="">No one yet: I will invite people later</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({teamSize(t.id)} people · {companyName(state, t.company)})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="tq-box" style={{ display: 'flex', flexDirection: 'column', gap: 6, background: '#F9F7FE', padding: 16 }}>
            <span className="tq-eyebrow">Invitation email</span>
            <span style={{ fontSize: 14, fontWeight: 600 }}>You are invited to the {product.name} sales training</span>
            <span className="tq-p">
              Learn the product and how to sell it, practise with AI buyers and earn the {certTitle}. Start with your first lesson today.
            </span>
          </div>
          {isLive && canPreview && (
            <div>
              <LinkButton to="/prototype/learn">Preview as a learner</LinkButton>
            </div>
          )}
        </section>

      {!isLive && (
        <div className="tq-card" style={{ padding: '20px 28px', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: '1 1 400px' }}>
            <span style={{ fontSize: 16, fontWeight: 700 }}>Ready to go live: all 4 parts approved</span>
            <span className="tq-p" style={{ color: '#5B5773' }}>
              After go-live, edits and website changes come back to the checklist as proposed changes. Learners keep the live version until you approve.
            </span>
          </div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {canPreview && <LinkButton to="/prototype/learn">Preview as a learner</LinkButton>}
            <Button kind="primary" onClick={goLive}>
              Go live and send invitations
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
