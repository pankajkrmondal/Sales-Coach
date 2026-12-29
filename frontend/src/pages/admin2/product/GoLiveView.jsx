import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { App } from 'antd';
import { useAuth } from '../../../context/AuthContext.jsx';
import { ROLES } from '../../../constants/roles.js';
import api, { errorMessage } from '../../../services/api.js';
import { Band, Button, Card, CardHead, Failed, IconTile, LinkButton, Loading, Pill, RemoveTag, Switch, TextLink } from '../../../tq/ui.jsx';
import { Confirm } from '../../../tq/Dialog.jsx';
import Icon from '../../../tq/icons.jsx';
import RulesPreview from './RulesPreview.jsx';
import { buyerShortfall, buyersQuery } from './course/queries.js';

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

/** The rules in the API's words. P12 (29 Dec 2026): with the quiz pass mark, which the learner screens now read from the course. */
function toRules(f) {
  return {
    pass_mark: Number(f.passMark),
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
      <span className="tq-named">
        <span id={id}>{label}</span>
        <span>{help}</span>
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
      <label htmlFor={id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 'var(--tq-t-text)', fontWeight: 600, color: 'var(--tq-plum)' }}>
        {label}
        {optional && <span className="tq-pill locked">Optional</span>}
      </label>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {children}
        {unit && <span style={{ fontSize: 'var(--tq-t-text)', color: 'var(--tq-muted)' }}>{unit}</span>}
      </div>
      {help && (
        <p id={`${id}-help`} className="tq-help">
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

/** G-06 (28 Dec 2026): the course can go live without enough buyers, but nobody should find that out afterwards. */
function BuyerWarning({ problems, onOpen }) {
  if (!problems.length) return null;
  return (
    <Band tone="warn" icon="warn">
      <p><strong>Learners cannot finish this course yet</strong></p>
      {problems.map((p) => <p key={p}>{p}</p>)}
      <span><Button size="sm" onClick={onOpen}>Open AI buyers</Button></span>
    </Band>
  );
}

export default function GoLiveView({ product, goTo }) {
  const { message } = App.useApp();
  const { user } = useAuth();
  const isSuper = user?.role === ROLES.SUPER_ADMIN;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const productId = product.id;

  const [asking, setAsking] = useState(null); // 'rules', 'live' or 'draft': the question that is open

  const rules = useQuery({
    queryKey: ['program-settings', productId],
    queryFn: async () => (await api.get(`/admin/products/${productId}/program-settings`)).data,
  });
  const setup = useQuery({
    queryKey: ['product-setup', productId],
    queryFn: async () => (await api.get(`/admin/products/${productId}/setup`)).data,
  });
  const buyers = useQuery(buyersQuery(productId));
  // Only a Super Admin chooses companies and teams here
  const companiesQ = useQuery({
    enabled: isSuper,
    queryKey: ['companies-all'],
    queryFn: async () => (await api.get('/admin/companies')).data.companies || [],
  });
  const teamsQ = useQuery({
    enabled: isSuper,
    queryKey: ['teams-all'],
    queryFn: async () => (await api.get('/admin/teams', { params: { orgId: 'all' } })).data.teams || [],
  });

  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [kept, setKept] = useState(null); // the rules as they were when the form opened; null while it is closed
  const changing = !!kept;
  const [chosen, setChosen] = useState([]);
  const [adding, setAdding] = useState(false);
  const [inviteTeam, setInviteTeam] = useState('');
  const [done, setDone] = useState(null);

  useEffect(() => {
    if (rules.data && !form) setForm(toForm(rules.data.settings));
  }, [rules.data, form]);
  useEffect(() => {
    if (setup.data) setChosen(setup.data.companies.filter((c) => !c.owner).map((c) => c.id));
  }, [setup.data]);

  // P8: learners never see the Sales modules, so these do not have to be approved
  const counts = setup.data?.counts?.modules || {};
  const sales = setup.data?.counts?.byKind?.skills?.modules || {};
  const needed = (status) => (counts[status] || 0) - (sales[status] || 0);
  const totalModules = Object.keys(counts).reduce((n, status) => n + needed(status), 0);
  const allPublished = totalModules > 0 && needed('published') === totalModules;
  const isLive = !!rules.data?.live;
  const owner = setup.data?.companies.find((c) => c.owner);
  const companies = companiesQ.data || [];
  const teams = (teamsQ.data || []).filter((t) => t.organization_id === owner?.id || chosen.includes(t.organization_id));
  const available = companies.filter((c) => c.id !== owner?.id && !chosen.includes(c.id) && c.status !== 'disabled');
  const nameOf = (id) => companies.find((c) => c.id === id)?.name || 'Company';
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const previewSettings = useMemo(() => form && ({ ...form }), [form]);

  // G-06 (28 Dec 2026): errors first; without rules there is never a form, so "Loading" stayed for ever
  const failed = [rules, setup].find((q) => q.isError && !q.data);
  if (failed) {
    return (
      <Failed title={failed === rules ? 'Could not load the rules' : 'Could not load the course'} onRetry={() => failed.refetch()} retrying={failed.isFetching}>
        {errorMessage(failed.error)}
      </Failed>
    );
  }
  if (!rules.data || !setup.data || !form) return <Loading />;

  // Buyers that could not be read give no warning, never a false one
  const problems = buyers.isSuccess ? buyerShortfall(buyers.data, Number(form.certBuyers) || 1) : [];
  const buyerWarning = <BuyerWarning problems={problems} onOpen={() => goTo('buyers')} />;

  if (!isLive && !allPublished) {
    return (
      <Band>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <p>Going live opens when every module is approved.</p>
          <Button size="sm" w6 onClick={() => goTo('review')}>Go to the review</Button>
        </div>
      </Band>
    );
  }

  // The server lets only a Super Admin change the rules or go live
  if (!isSuper) {
    return (
      <>
        {!isLive && <Band><p>Every module is approved. A Super Admin takes the course live.</p></Band>}
        {buyerWarning}
        <Card title="Certification rules" extra={<Pill>Read only</Pill>}>
          <RulesPreview settings={form} />
        </Card>
      </>
    );
  }

  if (done) {
    return (
      <Card title={`${product.name} is live`} aria-labelledby="live-h">
        <p className="tq-p" data-testid="live-card">
          {/* P5 (28 Dec 2026): RETIRED, the emails go out in the background, so failures are not known here: done.invitationsFailed */}
          {done.invited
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
    if (Object.keys(next).length && !changing) setKept(form); // a wrong rule must be seen
    return Object.keys(next).length === 0;
  };

  const sendRules = () => api.patch(`/admin/products/${productId}/program-settings`, toRules(form));

  // D8: a live course has learners, so its rules change only after a question
  const saveLive = async () => {
    await sendRules();
    setAsking(null);
    setKept(null);
    message.success('Rules saved. Every learner on this course gets them from now on.');
    refresh();
  };

  const save = (e) => {
    e?.preventDefault();
    if (!check()) return;
    if (isLive) {
      setAsking('rules');
      return;
    }
    // Before go live the rules go with the go-live request, as the line under the form says
    setKept(null);
  };

  const reset = () => {
    setForm(kept);
    setErrors({});
    setKept(null);
  };

  const goLive = () => {
    if (check()) setAsking('live');
  };

  const team = teams.find((t) => t.id === inviteTeam);
  // The dialog shows the server's error and stays open; nothing was changed then
  const sendGoLive = async () => {
    const res = await api.post(`/admin/products/${productId}/go-live`, {
      organizationIds: chosen,
      inviteTeamIds: inviteTeam ? [inviteTeam] : [],
      settings: toRules(form),
    });
    setAsking(null);
    setDone(res.data);
    refresh();
  };

  // 8A: for a course that went live by mistake. The server changes the status only
  const setBack = async () => {
    await api.patch(`/admin/products/${productId}/status`, { status: 'draft' });
    setAsking(null);
    message.success(`${product.name} is a draft again.`);
    qc.invalidateQueries({ queryKey: ['admin-products'] });
    refresh();
  };

  const certTitle = form.certTitle.trim() || `${product.name} Sales Certification`;

  return (
    <>
      {isLive && buyerWarning}
      {!changing && (
        <Card title="Certification rules" extra={<Button onClick={() => setKept(form)}>Change the rules</Button>}>
          <RulesPreview settings={form} />
          <p className="tq-help">
            {isLive ? 'Every learner on this course follows these rules.' : 'These rules are saved when you go live. You can change them any time after that.'}
          </p>
        </Card>
      )}
      {changing && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 28, alignItems: 'flex-start' }}>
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
            <RuleField id="f-pass" label="Quiz pass mark" help="Every module quiz has 5 questions, so these are the marks that make a difference.">
              <select id="f-pass" className="tq-select w120" value={form.passMark} onChange={(e) => set('passMark')(e.target.value)} aria-describedby="f-pass-help">
                <option value="60">60%</option>
                <option value="80">80%</option>
                <option value="100">100%</option>
              </select>
            </RuleField>
            <SwitchRule id="f-order" label="Modules open in order" help="Each module opens when the one before it is finished." checked={form.inOrder} onChange={set('inOrder')} />
          </Stage>

          <Stage icon="practise" tone="practise" label="Stage 2 · Practise">
            <RuleField id="f-ready" label="Readiness needed" unit="%" help="Practise is finished when readiness from practice calls reaches this." error={errors.readiness}>
              <input id="f-ready" className="tq-input w120" inputMode="numeric" value={form.readiness} onChange={(e) => set('readiness')(e.target.value)} aria-invalid={!!errors.readiness} aria-describedby="f-ready-help" />
            </RuleField>
            <RuleField id="f-calls" label="Minimum practice calls" optional unit="scored calls" help="Certification opens only after this many. Leave blank for no minimum." error={errors.minCalls}>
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
              <input id="f-title" className="tq-input" style={{ width: '100%', fontSize: 'var(--tq-t-small)' }} value={form.certTitle} onChange={(e) => set('certTitle')(e.target.value)} aria-invalid={!!errors.certTitle} aria-describedby="f-title-help" />
            </RuleField>
            <SwitchRule
              id="f-confirmed"
              label="Scoring confirmed by a sales lead"
              help="Off: new certificates say “Pilot certificate”. Turn it on once a sales lead has checked the scoring. Certificates already issued keep what they say."
              checked={form.scoringConfirmed}
              onChange={set('scoringConfirmed')}
            />
          </Stage>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingTop: 20, borderTop: '1px solid var(--tq-track)' }}>
            <Button kind="primary" size="lg" type="submit">{isLive ? 'Save rules' : 'Use these rules'}</Button>
            <Button size="lg" className="strong" onClick={reset}>Cancel</Button>
          </div>
          <p className="tq-help">
            {isLive ? 'Changes apply from now on. A quiz already passed stays passed, and a learner who already started certification keeps it open.' : 'These rules are saved when you go live. You can change them any time after that.'}
          </p>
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
          <div style={{ marginTop: 12, background: 'var(--tq-surface)', border: '1px solid var(--tq-border)', borderRadius: 14, padding: '14px 16px', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <Icon name="info" size={18} stroke="var(--tq-violet-dark)" style={{ flex: 'none', marginTop: 1 }} />
            <p style={{ margin: 0, fontSize: 'var(--tq-t-help)', lineHeight: 1.5, color: 'var(--tq-violet-dark)' }}>Company Admins see these rules in Settings, read-only. Only a Super Admin can change them.</p>
          </div>
        </section>
      </div>}

      <section className="tq-card" style={{ gap: 18 }} aria-labelledby="who-h">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <h2 id="who-h" className="tq-h2">Who learns it</h2>
          <p className="tq-sub">{isLive ? 'Companies that have the course.' : 'Companies that can use the course, and the people to invite now.'}</p>
        </div>
        <div className="tq-field">
          <span style={{ fontSize: 'var(--tq-t-text)' }}>Companies</span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="tq-tag">{owner?.name} (owner)</span>
            {chosen.map((id) => (
              <span key={id} className="tq-tag">
                {nameOf(id)}
                {!isLive && <RemoveTag label={`Remove ${nameOf(id)}`} onClick={() => setChosen((l) => l.filter((x) => x !== id))} />}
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
            <label htmlFor="w1" style={{ fontSize: 'var(--tq-t-text)' }}>Invite now</label>
            <select id="w1" className="tq-select" value={inviteTeam} onChange={(e) => setInviteTeam(e.target.value)}>
              <option value="">No one yet: I will invite people later</option>
              {teams.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.members.length} people · {nameOf(t.organization_id)})</option>)}
            </select>
          </div>
        )}
        <div className="tq-box" style={{ display: 'flex', flexDirection: 'column', gap: 6, background: 'var(--tq-tile)', padding: 16 }}>
          <span className="tq-eyebrow">Invitation email</span>
          <span style={{ fontSize: 'var(--tq-t-text)', fontWeight: 600 }}>{product.name} is now live at {owner?.name}</span>
          <span className="tq-p">Learn the product, practise with AI buyers and earn the {certTitle}. Start with your first lesson today.</span>
        </div>
      </section>

      {!isLive && buyerWarning}
      {!isLive && (
        <div className="tq-card" style={{ padding: '20px 28px', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: '1 1 400px' }}>
            <span style={{ fontSize: 'var(--tq-t-card)', fontWeight: 700 }}>Ready to go live: all modules approved</span>
            <span className="tq-p" style={{ color: 'var(--tq-muted)' }}>After go live, edits and website changes come back as proposed changes. Learners keep the live version until you approve.</span>
          </div>
          <Button kind="primary" onClick={goLive}>Go live and send invitations</Button>
        </div>
      )}
      {isLive && (
        <Card title="Set back to draft" extra={<Button onClick={() => setAsking('draft')}>Set back to draft</Button>}>
          <p className="tq-p">For a course that went live too early. You can go live again at any time.</p>
        </Card>
      )}
      {asking === 'draft' && (
        <Confirm
          title={`Set ${product.name} back to draft?`}
          action="Set back to draft"
          onClose={() => setAsking(null)}
          onAction={setBack}
          affected="The course is no longer live. A company that gets it now cannot enrol its learners until you go live again."
          kept="Learners who already have the course keep it and can go on learning. Lessons, buyers and results stay as they are."
        />
      )}
      {asking === 'live' && (
        <Confirm
          title={`Go live with ${product.name}?`}
          action="Go live"
          cancel="Not yet"
          onClose={() => setAsking(null)}
          onAction={sendGoLive}
          affected={team
            ? `The course opens to ${[owner?.name, ...chosen.map(nameOf)].join(' and ')}, and the ${team.name} (${team.members.length} people) gets its invitations now.`
            : 'The course opens to the companies you chose. You can invite people later, from People.'}
        >
          {problems.length > 0 && (
            <Band tone="warn" icon="warn">
              <p><strong>Learners cannot finish this course yet</strong></p>
              {problems.map((p) => <p key={p}>{p}</p>)}
            </Band>
          )}
        </Confirm>
      )}
      {asking === 'rules' && (
        <Confirm
          title={`Change the certification rules of ${product.name}?`}
          action="Change the rules"
          onClose={() => setAsking(null)}
          onAction={saveLive}
          affected="The new rules apply from now on to every learner on this course, at every company that has it."
          kept="A learner who has already finished a stage keeps it. Certificates already given stay valid."
        />
      )}
    </>
  );
}
