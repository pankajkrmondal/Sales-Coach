import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { App } from 'antd';
import api from '../../../services/api.js';
import { Band, Button, Card, CardHead, IconTile, LinkButton, Pill, Switch, TextLink } from '../../../tq/ui.jsx';
import Icon from '../../../tq/icons.jsx';
import RulesPreview from './RulesPreview.jsx';

const WHOLE = /^\d+$/;
const whole = (v, lo, hi) => WHOLE.test(String(v).trim()) && Number(v) >= lo && Number(v) <= hi;
const text = (v) => (v === null || v === undefined ? '' : String(v));
const apiMessage = (e, fallback) => e?.response?.data?.details?.[0]?.message || e?.response?.data?.message || e?.response?.data?.error || fallback;

function toForm(s) {
  return {
    passMark: text(s.pass_mark),
    readiness: text(s.overall_pass_mark),
    minCalls: text(s.min_practice_calls),
    certBuyers: text(s.cert_required_personas),
    inOrder: s.strict_order !== false,
    certTitle: text(s.certificate_title),
    // F-21: the two switches that were only in /admin/classic
    afterCourse: s.practice_requires_course !== false,
    scoringConfirmed: s.scoring_confirmed === true,
  };
}

/** The rules in the API's words. The pass mark is left out: it opens up after the learner screens read it (F-15, item 7). */
function toRules(f) {
  return {
    overall_pass_mark: Number(f.readiness),
    strict_order: f.inOrder,
    certificate_title: f.certTitle.trim(),
    min_practice_calls: f.minCalls.trim() ? Number(f.minCalls) : null,
    cert_required_personas: Number(f.certBuyers),
    practice_requires_course: f.afterCourse,
    scoring_confirmed: f.scoringConfirmed,
  };
}

/** A rule that is on or off: its name and one line of help, the switch on the right (as "Modules open in order"). */
function SwitchRule({ id, label, help, checked, onChange }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span id={id} style={{ fontSize: 14, fontWeight: 600, color: '#120E35' }}>{label}</span>
        <span style={{ fontSize: 13, lineHeight: 1.5, color: '#5B5773' }}>{help}</span>
      </span>
      <Switch checked={checked} onChange={onChange} labelledBy={id} />
    </div>
  );
}

function validate(f) {
  const e = {};
  if (!whole(f.readiness, 50, 100)) e.readiness = 'Enter a whole number from 50 to 100.';
  if (f.minCalls.trim() && !whole(f.minCalls, 1, 50)) e.minCalls = 'Leave it blank, or enter a whole number from 1 to 50.';
  if (!whole(f.certBuyers, 1, 5)) e.certBuyers = 'Enter a whole number from 1 to 5.';
  if (!f.certTitle.trim()) e.certTitle = 'Enter the certificate title.';
  else if (f.certTitle.trim().length > 200) e.certTitle = 'Use 200 characters or fewer.';
  return e;
}

/** A stage's group of rules: the stage tile and its name as the legend (prototype StageFields). */
function Stage({ icon, tone, label, children }) {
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

/** One rule: label (with an "Optional" pill), the input with its unit, one line of help, an error (prototype RuleField). */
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

const helpText = { margin: 0, fontSize: 13, lineHeight: 1.5, color: '#5B5773' };

export default function GoLiveView({ product, goTo }) {
  const { message, modal } = App.useApp();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const productId = product.id;

  const rules = useQuery({
    queryKey: ['program-settings', productId],
    queryFn: async () => (await api.get(`/admin/products/${productId}/program-settings`)).data,
  });
  const setup = useQuery({
    queryKey: ['product-setup', productId],
    queryFn: async () => (await api.get(`/admin/products/${productId}/setup`)).data,
  });
  const companiesQ = useQuery({
    queryKey: ['companies-all'],
    queryFn: async () => (await api.get('/admin/companies')).data.companies || [],
  });
  const teamsQ = useQuery({
    queryKey: ['teams-all'],
    queryFn: async () => (await api.get('/admin/teams', { params: { orgId: 'all' } })).data.teams || [],
  });

  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [chosen, setChosen] = useState([]);
  const [adding, setAdding] = useState(false);
  const [inviteTeam, setInviteTeam] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  useEffect(() => {
    if (rules.data && !form) setForm(toForm(rules.data.settings));
  }, [rules.data, form]);
  useEffect(() => {
    if (setup.data) setChosen(setup.data.companies.filter((c) => !c.owner).map((c) => c.id));
  }, [setup.data]);

  const counts = setup.data?.counts?.modules || {};
  const totalModules = Object.values(counts).reduce((a, b) => a + b, 0);
  const allPublished = totalModules > 0 && (counts.published || 0) === totalModules;
  const isLive = !!rules.data?.live;
  const owner = setup.data?.companies.find((c) => c.owner);
  const companies = companiesQ.data || [];
  const teams = (teamsQ.data || []).filter((t) => t.organization_id === owner?.id || chosen.includes(t.organization_id));
  const available = companies.filter((c) => c.id !== owner?.id && !chosen.includes(c.id) && c.status !== 'disabled');
  const nameOf = (id) => companies.find((c) => c.id === id)?.name || 'Company';
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const previewSettings = useMemo(() => form && ({ ...form }), [form]);

  if (rules.isLoading || setup.isLoading || !form) return <div className="tq-spinner">Loading...</div>;
  if (rules.isError) return <p className="tq-error" role="alert">{apiMessage(rules.error, 'Could not load the rules.')}</p>;

  if (!isLive && !allPublished) {
    return (
      <Band>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <p>Going live opens when all 4 parts of the review are approved.</p>
          <Button size="sm" w6 onClick={() => goTo('review')}>Go to the review</Button>
        </div>
      </Band>
    );
  }

  if (done) {
    return (
      <Card title={`${product.name} is live`} aria-labelledby="live-h">
        <p className="tq-p" data-testid="live-card">
          {done.invitationsFailed
            ? `Live. ${done.invitationsFailed} invitation${done.invitationsFailed === 1 ? '' : 's'} could not be sent: send again from People.`
            : done.invited
              ? `${done.invited} invitation${done.invited === 1 ? ' is' : 's are'} on the way. Learners see the course when they sign in.`
              : 'Learners see the course when they sign in. You can invite people from People.'}
          {' '}{done.enrolled} learner{done.enrolled === 1 ? '' : 's'} enrolled.
        </p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Button kind="primary" onClick={() => goTo('update')}>Keep it up to date</Button>
          <LinkButton to={product.program_id ? `/learn/programs/${product.program_id}` : '/learn'}>Preview as a learner</LinkButton>
        </div>
      </Card>
    );
  }

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['program-settings', productId] });
    qc.invalidateQueries({ queryKey: ['product-setup', productId] });
    qc.invalidateQueries({ queryKey: ['product', productId] });
  };

  const check = () => {
    const next = validate(form);
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = async (e) => {
    e?.preventDefault();
    if (!check()) return;
    setBusy(true);
    try {
      await api.patch(`/admin/products/${productId}/program-settings`, toRules(form));
      message.success('Rules saved. They apply from now on; a learner who has already finished a stage keeps it.');
      refresh();
    } catch (err) {
      message.error(apiMessage(err, 'Could not save the rules.'));
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setForm(toForm(rules.data.settings));
    setErrors({});
  };

  const goLive = () => {
    if (!check()) return;
    const team = teams.find((t) => t.id === inviteTeam);
    modal.confirm({
      title: `Go live with ${product.name}?`,
      content: team
        ? `The course opens to ${[owner?.name, ...chosen.map(nameOf)].join(' and ')}, and the ${team.name} (${team.members.length} people) gets its invitations now.`
        : 'The course opens to the companies you chose. You can invite people later, from People.',
      okText: 'Go live',
      cancelText: 'Not yet',
      onOk: async () => {
        try {
          const res = await api.post(`/admin/products/${productId}/go-live`, {
            organizationIds: chosen,
            inviteTeamIds: inviteTeam ? [inviteTeam] : [],
            settings: toRules(form),
          });
          setDone(res.data);
          refresh();
        } catch (err) {
          message.error(`${apiMessage(err, 'Could not go live.')} Nothing was changed.`);
        }
      },
    });
  };

  const certTitle = form.certTitle.trim() || `${product.name} Sales Certification`;

  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 28, alignItems: 'flex-start' }}>
        <form className="tq-card" style={{ flex: '3 1 560px', padding: '28px 32px', gap: 22 }} aria-labelledby="rules-h" onSubmit={save} noValidate>
          <CardHead
            icon="award"
            tone="cert"
            title="Certification rules"
            sub="Applies to every learner on this product"
            id="rules-h"
            extra={<Pill>Super Admin only</Pill>}
          />

          <Stage icon="learn" tone="learn" label="Stage 1 · Learning">
            <RuleField id="f-pass" label="Quiz pass mark" unit="%" help="Fixed for now: it can be changed once the learner screens read it from the course.">
              <input id="f-pass" className="tq-input w120" value={form.passMark} disabled readOnly aria-describedby="f-pass-help" />
            </RuleField>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span id="f-order" style={{ fontSize: 14, fontWeight: 600, color: '#120E35' }}>Modules open in order</span>
                <span style={{ fontSize: 13, color: '#5B5773' }}>Each module opens when the one before it is finished.</span>
              </span>
              <Switch checked={form.inOrder} onChange={set('inOrder')} labelledBy="f-order" />
            </div>
          </Stage>

          <Stage icon="practise" tone="practise" label="Stage 2 · Practise">
            <RuleField id="f-ready" label="Readiness needed" unit="%" help="Practise is finished when readiness from practice calls reaches this." error={errors.readiness}>
              <input id="f-ready" className="tq-input w120" inputMode="numeric" value={form.readiness} onChange={(e) => set('readiness')(e.target.value)} aria-invalid={!!errors.readiness} aria-describedby="f-ready-help" />
            </RuleField>
            <RuleField id="f-calls" label="Minimum practice calls" optional unit="scored calls" help="Leave blank for no minimum. If you set one, it is shown here; it is not checked yet." error={errors.minCalls}>
              <input id="f-calls" className="tq-input w120" inputMode="numeric" placeholder="None" value={form.minCalls} onChange={(e) => set('minCalls')(e.target.value)} aria-invalid={!!errors.minCalls} aria-describedby="f-calls-help" />
            </RuleField>
            <SwitchRule
              id="f-after"
              label="Practise opens after the learning"
              help="Learners finish every module first, and Sales training where the product has it. Off: they can practise from the start. Certification always waits for the learning."
              checked={form.afterCourse}
              onChange={set('afterCourse')}
            />
          </Stage>

          <Stage icon="award" tone="cert" label="Stage 3 · Certification">
            <RuleField id="f-buyers" label="Certification calls to pass" help={`Each with a different certification buyer, at ${form.readiness || '–'}% or more.`} error={errors.certBuyers}>
              <input id="f-buyers" className="tq-input w120" inputMode="numeric" value={form.certBuyers} onChange={(e) => set('certBuyers')(e.target.value)} aria-invalid={!!errors.certBuyers} aria-describedby="f-buyers-help" />
            </RuleField>
            <RuleField id="f-title" label="Certificate title" help="Shown on the certificate and on the page customers check." error={errors.certTitle}>
              <input id="f-title" className="tq-input" style={{ width: '100%', fontSize: 15 }} value={form.certTitle} onChange={(e) => set('certTitle')(e.target.value)} aria-invalid={!!errors.certTitle} aria-describedby="f-title-help" />
            </RuleField>
            <SwitchRule
              id="f-confirmed"
              label="Scoring confirmed by a sales lead"
              help="Off: new certificates say “Pilot certificate”. Turn it on once a sales lead has checked the scoring. Certificates already issued keep what they say."
              checked={form.scoringConfirmed}
              onChange={set('scoringConfirmed')}
            />
          </Stage>

          {isLive ? (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingTop: 20, borderTop: '1px solid #ECE8FA' }}>
                <Button kind="primary" size="lg" type="submit" disabled={busy}>Save rules</Button>
                <Button size="lg" className="strong" onClick={reset}>Cancel</Button>
              </div>
              <p style={helpText}>Changes apply from now on. A learner who has already finished a stage keeps it.</p>
            </>
          ) : (
            <p style={helpText}>These rules are saved when you go live. You can change them any time after that.</p>
          )}
        </form>

        <section className="tq-card mist" aria-labelledby="see-h" style={{ flex: '2 1 380px', padding: 28, gap: 6 }}>
          <p className="tq-label-caps violet">Preview</p>
          <h2 id="see-h" className="tq-h2 lg" style={{ marginBottom: 8 }}>
            What learners and Company Admins see
          </h2>
          <RulesPreview
            settings={{
              passMark: form.passMark,
              readiness: form.readiness,
              minCalls: form.minCalls.trim(),
              certBuyers: form.certBuyers,
              certTitle: form.certTitle,
              inOrder: form.inOrder,
              afterCourse: form.afterCourse,
              scoringConfirmed: form.scoringConfirmed,
            }}
            showHint
          />
          <div style={{ marginTop: 12, background: '#FFFFFF', border: '1px solid #E5E1F3', borderRadius: 14, padding: '14px 16px', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <Icon name="info" size={18} stroke="#3D22A3" style={{ flex: 'none', marginTop: 1 }} />
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: '#3D22A3' }}>Company Admins see these rules in Settings, read-only. Only a Super Admin can change them.</p>
          </div>
        </section>
      </div>

      <section className="tq-card" style={{ gap: 18 }} aria-labelledby="who-h">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <h2 id="who-h" className="tq-h2">Who learns it</h2>
          <p className="tq-sub">{isLive ? 'Companies that have the course.' : 'Companies that can use the course, and the people to invite now.'}</p>
        </div>
        <div className="tq-field">
          <span style={{ fontSize: 14 }}>Companies</span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="tq-tag">{owner?.name} (owner)</span>
            {chosen.map((id) => (
              <span key={id} className="tq-tag">
                {nameOf(id)}
                {!isLive && <button type="button" aria-label={`Remove ${nameOf(id)}`} onClick={() => setChosen((l) => l.filter((x) => x !== id))}>×</button>}
              </span>
            ))}
            {isLive ? (
              <TextLink w5 onClick={() => navigate('/admin/companies')}>Change in Companies</TextLink>
            ) : (
              available.length > 0 && !adding && <TextLink w5 onClick={() => setAdding(true)}>Add a company</TextLink>
            )}
          </div>
          {adding && !isLive && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <label htmlFor="add-co" className="tq-sr">Company to add</label>
              <select id="add-co" className="tq-select" style={{ width: 220 }} defaultValue="" onChange={(e) => { if (e.target.value) setChosen((l) => [...l, e.target.value]); setAdding(false); }}>
                <option value="" disabled>Choose a company</option>
                {available.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <TextLink onClick={() => setAdding(false)}>Cancel</TextLink>
            </div>
          )}
        </div>
        {!isLive && (
          <div className="tq-field">
            <label htmlFor="w1" style={{ fontSize: 14 }}>Invite now</label>
            <select id="w1" className="tq-select" value={inviteTeam} onChange={(e) => setInviteTeam(e.target.value)}>
              <option value="">No one yet: I will invite people later</option>
              {teams.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.members.length} people · {nameOf(t.organization_id)})</option>)}
            </select>
          </div>
        )}
        <div className="tq-box" style={{ display: 'flex', flexDirection: 'column', gap: 6, background: '#F9F7FE', padding: 16 }}>
          <span className="tq-eyebrow">Invitation email</span>
          <span style={{ fontSize: 14, fontWeight: 600 }}>{product.name} is now live at {owner?.name}</span>
          <span className="tq-p">Learn the product, practise with AI buyers and earn the {certTitle}. Start with your first lesson today.</span>
        </div>
      </section>

      {!isLive && (
        <div className="tq-card" style={{ padding: '20px 28px', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: '1 1 400px' }}>
            <span style={{ fontSize: 16, fontWeight: 700 }}>Ready to go live: all modules approved</span>
            <span className="tq-p" style={{ color: '#5B5773' }}>After go live, edits and website changes come back as proposed changes. Learners keep the live version until you approve.</span>
          </div>
          <Button kind="primary" onClick={goLive}>Go live and send invitations</Button>
        </div>
      )}
    </>
  );
}
