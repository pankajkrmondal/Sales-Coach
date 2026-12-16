import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import api from '../../../services/api.js';
import { Band, Button, Card, Field, LinkButton, Switch } from '../../../tq/ui.jsx';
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
  };
}

/** The six rules in the API's words. The pass mark is left out: it opens up after the learner screens read it (F-15, item 7). */
function toRules(f) {
  return {
    overall_pass_mark: Number(f.readiness),
    strict_order: f.inOrder,
    certificate_title: f.certTitle.trim(),
    min_practice_calls: f.minCalls.trim() ? Number(f.minCalls) : null,
    cert_required_personas: Number(f.certBuyers),
  };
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

function Stage({ label, children }) {
  return (
    <fieldset className="tq-fieldset">
      <legend><span className="tq-label-caps">{label}</span></legend>
      {children}
    </fieldset>
  );
}

function Unit({ children, unit }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      {children}
      {unit && <span style={{ fontSize: 14, color: '#5B5773' }}>{unit}</span>}
    </div>
  );
}

export default function GoLiveView({ product, goTo }) {
  const { message, modal } = App.useApp();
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
          <LinkButton to="/learn">Preview as a learner</LinkButton>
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
          <h2 id="rules-h" className="tq-h2">Certification rules</h2>
          <p className="tq-sub">Applies to every learner on this product. Only a Super Admin can change it.</p>

          <Stage label="Stage 1 · Learning">
            <Field label="Quiz pass mark" htmlFor="f-pass" help="Fixed for now: it can be changed once the learner screens read it from the course.">
              <Unit unit="%">
                <select id="f-pass" className="tq-select w120" value={form.passMark} disabled aria-describedby="f-pass-help">
                  {[60, 80, 100].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </Unit>
            </Field>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span id="f-order" style={{ fontSize: 14, fontWeight: 600 }}>Modules open in order</span>
                <span style={{ fontSize: 13, color: '#5B5773' }}>Each module opens when the one before it is finished.</span>
              </span>
              <Switch checked={form.inOrder} onChange={set('inOrder')} labelledBy="f-order" />
            </div>
          </Stage>

          <Stage label="Stage 2 · Practise">
            <Field label="Readiness needed" htmlFor="f-ready" help="Practise is finished when readiness from practice calls reaches this." error={errors.readiness}>
              <Unit unit="%">
                <input id="f-ready" className="tq-input w120" inputMode="numeric" value={form.readiness} onChange={(e) => set('readiness')(e.target.value)} aria-invalid={!!errors.readiness} />
              </Unit>
            </Field>
            <Field label="Minimum practice calls" htmlFor="f-calls" optional help="Leave blank for no minimum. If you set one, it is shown here; it is not checked yet." error={errors.minCalls}>
              <Unit unit="scored calls">
                <input id="f-calls" className="tq-input w120" inputMode="numeric" placeholder="None" value={form.minCalls} onChange={(e) => set('minCalls')(e.target.value)} aria-invalid={!!errors.minCalls} />
              </Unit>
            </Field>
          </Stage>

          <Stage label="Stage 3 · Certification">
            <Field label="Certification calls to pass" htmlFor="f-buyers" help={`Each with a different certification buyer, at ${form.readiness || '–'}% or more.`} error={errors.certBuyers}>
              <input id="f-buyers" className="tq-input w120" inputMode="numeric" value={form.certBuyers} onChange={(e) => set('certBuyers')(e.target.value)} aria-invalid={!!errors.certBuyers} />
            </Field>
            <Field label="Certificate title" htmlFor="f-title" help="Shown on the certificate and on the page customers check." error={errors.certTitle}>
              <input id="f-title" className="tq-input" style={{ width: '100%' }} value={form.certTitle} onChange={(e) => set('certTitle')(e.target.value)} aria-invalid={!!errors.certTitle} />
            </Field>
          </Stage>

          {isLive ? (
            <>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', paddingTop: 20, borderTop: '1px solid #ECE8FA' }}>
                <Button kind="primary" size="lg" type="submit" disabled={busy}>Save rules</Button>
                <Button size="lg" onClick={reset}>Cancel</Button>
              </div>
              <p className="tq-small">Changes apply from now on. A learner who has already finished a stage keeps it.</p>
            </>
          ) : (
            <p className="tq-small">These rules are saved when you go live. You can change them any time after that.</p>
          )}
        </form>

        <Card title="What learners and Company Admins see" aria-labelledby="see-h" className="mist" style={{ flex: '2 1 380px', padding: 28 }}>
          <RulesPreview settings={{ passMark: form.passMark, readiness: form.readiness, minCalls: form.minCalls.trim(), certBuyers: form.certBuyers, certTitle: form.certTitle, inOrder: form.inOrder }} showHint />
          <p className="tq-small">Company Admins see these rules in Settings, read-only.</p>
        </Card>
      </div>

      <Card title="Who learns it" aria-labelledby="who-h" style={{ gap: 18 }}>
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
              <a className="tq-link" href="/admin/companies">Change in Companies</a>
            ) : (
              available.length > 0 && !adding && <button type="button" className="tq-link" onClick={() => setAdding(true)}>Add a company</button>
            )}
          </div>
          {adding && !isLive && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <label htmlFor="add-co" className="tq-sr">Company to add</label>
              <select id="add-co" className="tq-select" style={{ width: 220 }} defaultValue="" onChange={(e) => { if (e.target.value) setChosen((l) => [...l, e.target.value]); setAdding(false); }}>
                <option value="" disabled>Choose a company</option>
                {available.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <button type="button" className="tq-link" onClick={() => setAdding(false)}>Cancel</button>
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
      </Card>

      {!isLive && (
        <div className="tq-card" style={{ padding: '20px 28px', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: '1 1 400px' }}>
            <span style={{ fontSize: 16, fontWeight: 700 }}>Ready to go live: all modules approved</span>
            <span className="tq-p">After go live, edits and website changes come back as proposed changes. Learners keep the live version until you approve.</span>
          </div>
          <Button kind="primary" onClick={goLive}>Go live and send invitations</Button>
        </div>
      )}
    </>
  );
}
