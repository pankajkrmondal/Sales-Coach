import { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import api from '../../../../services/api.js';
import { Band, Button, Field, SaveFirst, Switch, TextLink } from '../../../../tq/ui.jsx';
// G-04 (19 Dec 2026): RETIRED, import { apiMessage, BUYER_OBJECTIONS, categoryName, same, toLines } from './shared.js';
// BUYER-MOODS (23 Dec 2026). RETIRED: import { apiMessage, BUYER_MOODS, BUYER_OBJECTIONS, BUYER_PROMPT_MAX, categoryName, CERT_MOOD_NOTE, moodHelp, same, toLines } from './shared.js';
import {
  apiMessage, BUYER_FEEL_HELP, BUYER_OBJECTIONS, BUYER_PROMPT_MAX, BUYER_SENTIMENTS, categoryName, CERT_MOOD_NOTE, same, sentimentFromLevel, sentimentLevel, syncedPrompt, toLines,
} from './shared.js';

/**
 * F-19 step 3c: edit one AI buyer with normal fields, not JSON (PATCH /admin/personas/:id).
 * The server checks the whole card (persona.service.js storedCardSchema, checkPersonaCard), so the
 * card is sent whole, with any field this form does not show kept as it was.
 * Any edit puts the buyer back to "Needs approval"; after Save it stays open with Approve.
 * readOnly: the same fields, shown but not editable. live: the course is open to learners (isOpen).
 * G-04 (19 Dec 2026): "How the buyer plays": the mood (card.mood, practice buyers; it wins over the learner's
 * pick) and the short prompt (card.prompt, followed in every call). A buyer built before G-04 has no mood:
 * "Not set: realistic" (7A: learners no longer pick a level).
 */

const LIST_FIELDS = [
  ['pains', 'Pains', 'What troubles them today.'],
  ['goals', 'Goals', 'What they want to achieve.'],
  ['success_measures', 'How they measure success', null],
  ['company_facts', 'Facts shared only when asked', 'The buyer shares these only after a good discovery question.'],
];

function fromCard(persona) {
  const c = persona.card || {};
  const co = c.company || {};
  return {
    is_certification: !!persona.is_certification,
    name: c.name || persona.name || '',
    title: c.title || '',
    company: {
      name: co.name || '',
      industry: co.industry || '',
      employees: co.employees == null ? '' : String(co.employees),
      team_setup: co.team_setup || '',
      about: co.about || '',
    },
    scenario_brief: c.scenario_brief || '',
    situation: c.situation || '',
    current_tools: c.current_tools || '',
    budget_and_process: c.budget_and_process || '',
    personality: c.personality || '',
    next_step_conditions: c.next_step_conditions || '',
    pains: (c.pains || []).join('\n'),
    goals: (c.goals || []).join('\n'),
    success_measures: (c.success_measures || []).join('\n'),
    company_facts: (c.company_facts || []).join('\n'),
    hidden: (c.hidden_objections || []).map((o) => ({ ...o, raise_as: o.raise_as || '', when: o.when || '', satisfied_when: o.satisfied_when || '' })),
    // G-04: '' = no mood (realistic), no short prompt
    // BUYER-MOODS: the mood from real calls; a buyer with only a level shows the mood closest to it. RETIRED: mood: c.mood || '',
    sentiment: c.sentiment || sentimentFromLevel(c.mood),
    prompt: c.prompt || '',
  };
}

function toCard(card, v) {
  const t = (s) => s.trim();
  // G-04: the mood and the short prompt are kept only when set
  const { mood: _mood, prompt: _prompt, sentiment: _sentiment, ...rest } = card;
  return {
    // G-04 (19 Dec 2026): RETIRED, ...card,
    ...rest,
    // BUYER-MOODS: the mood and the level it plays at. RETIRED: ...(v.mood ? { mood: v.mood } : {}),
    ...(v.sentiment ? { sentiment: v.sentiment, mood: sentimentLevel(v.sentiment) } : {}),
    ...(v.prompt.trim() ? { prompt: v.prompt.trim() } : {}),
    name: t(v.name),
    title: t(v.title),
    company: { ...(card.company || {}), name: t(v.company.name), industry: t(v.company.industry), employees: Number(v.company.employees), team_setup: t(v.company.team_setup), about: t(v.company.about) },
    scenario_brief: t(v.scenario_brief),
    situation: t(v.situation),
    current_tools: t(v.current_tools),
    budget_and_process: t(v.budget_and_process),
    personality: t(v.personality),
    next_step_conditions: t(v.next_step_conditions),
    pains: toLines(v.pains),
    goals: toLines(v.goals),
    success_measures: toLines(v.success_measures),
    company_facts: toLines(v.company_facts),
    hidden_objections: v.hidden.map((o) => ({ ...o, raise_as: t(o.raise_as), when: t(o.when), satisfied_when: t(o.satisfied_when) })),
  };
}

function check(v) {
  const e = {};
  if (v.name.trim().length < 2) e.name = 'Give the buyer a name.';
  if (!v.title.trim()) e.title = 'Give the buyer a job title.';
  if (!v.company.name.trim()) e.companyName = 'Give the company a name.';
  const n = Number(v.company.employees);
  if (!/^\d+$/.test(v.company.employees.trim()) || n < 2 || n > 200000) e.employees = 'Enter a whole number from 2 to 200,000.';
  if (!v.scenario_brief.trim()) e.scenario_brief = 'Write what the learner reads before the call.';
  if (!v.next_step_conditions.trim()) e.next_step_conditions = 'Write what must happen before the buyer agrees to a next step.';
  if (v.hidden.length < BUYER_OBJECTIONS.min) e.hidden = `A buyer needs at least ${BUYER_OBJECTIONS.min} hidden objections.`;
  else if (v.hidden.some((o) => !o.raise_as.trim() || !o.satisfied_when.trim())) e.hidden = 'Each hidden objection needs what the buyer says and when the answer satisfies them.';
  return e;
}

/**
 * SIMPLE-BUYER (23 Dec 2026): the buyer opens as a short card with only a few things to change (name, mood,
 * how the buyer feels and acts, certification). Everything else the AI wrote is kept as it is, and can still
 * be changed under "Show all details" (the full form below).
 */
function BuyerCard({ v }) {
  const mood = BUYER_SENTIMENTS.find(([key]) => key === v.sentiment);
  const facts = [v.company.industry, v.company.employees && `${Number(v.company.employees).toLocaleString('en-IN')} employees`, v.company.team_setup].filter(Boolean);
  const initials = v.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  // TWO-CARDS (24 Dec 2026): split into two cards side by side (the buyer | the push-backs); stacks on narrow screens
  // RETIRED: return (<div className="mw-buyer-card"> ...all in one card... </div>);
  return (
    <div className="mw-buyer-cards">
    <div className="mw-buyer-card">
      <div className="mw-buyer-card-head">
        <span className="mw-buyer-avatar" aria-hidden="true">{initials || '?'}</span>
        <div style={{ minWidth: 0 }}>
          <div className="mw-buyer-name">{v.name}</div>
          <div className="tq-small">{[v.title, v.company.name].filter(Boolean).join(' at ')}</div>
        </div>
        <span className="mw-buyer-tags">
          <span className="mw-buyer-tag">{v.is_certification ? 'Certification' : 'Practice'}</span>
          {!v.is_certification && mood && <span className="mw-buyer-tag mood">{mood[1]}</span>}
        </span>
      </div>
      {facts.length > 0 && <p className="tq-small mw-buyer-oneline" style={{ margin: 0 }} title={facts.join(' · ')}>{facts.join(' · ')}</p>}
      {v.scenario_brief && (
        <div>
          <div className="mw-buyer-label">Before the call, the learner reads</div>
          <p style={{ margin: 0 }}>{v.scenario_brief}</p>
        </div>
      )}
    </div>
      {v.hidden.length > 0 && (
        <div className="mw-buyer-card">
          <div className="mw-buyer-label">They will push back on (hidden from the learner)</div>
          <ul className="mw-buyer-list">
            {v.hidden.map((o, i) => (
              // One short line each; the whole line on hover and under Show all details
              <li key={o.library?.id || o.objection_id || i} title={o.raise_as}>
                {o.library && <b>{categoryName(o.library.category)}: </b>}
                {o.raise_as}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function BuyerEditor({ persona, readOnly, live, onSaved, onCancel, onDirty }) {
  // SIMPLE-BUYER: the short card first; the full form on request
  const [full, setFull] = useState(false);
  const initial = useMemo(
    () => fromCard(persona),
    // By value: a refetch with the same buyer must not reset what is being typed
    [JSON.stringify(persona.card), persona.is_certification, persona.name], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  useEffect(() => setV(initial), [initial]);
  const dirty = !readOnly && !same(v, initial);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  const set = (patch) => setV((cur) => ({ ...cur, ...patch }));
  const setCompany = (patch) => setV((cur) => ({ ...cur, company: { ...cur.company, ...patch } }));
  const setHidden = (i, patch) => setV((cur) => ({ ...cur, hidden: cur.hidden.map((o, j) => (j === i ? { ...o, ...patch } : o)) }));
  const id = (n) => `be-${persona.id}-${n}`;
  const whenLive = live ? '' : ' when the course is live';

  const save = useMutation({
    mutationFn: async (body) => (await api.patch(`/admin/personas/${persona.id}`, body)).data.persona,
    onMutate: () => setServerError(''),
    onSuccess: (saved) => onSaved(
        saved,
        // A practice buyer needs no approval (22 Dec 2026); a certification buyer does
        saved?.is_certification ? 'Saved. Approve the buyer so learners can meet them in certification calls.' : `Saved. Learners can practise with this buyer${whenLive}.`,
        { keepOpen: true },
      ),
    onError: (err) => setServerError(apiMessage(err, 'The buyer was not saved.')),
  });
  const approve = useMutation({
    mutationFn: async () => (await api.post(`/admin/personas/${persona.id}/status`, { status: 'approved' })).data.persona,
    onMutate: () => setServerError(''),
    onSuccess: (saved) => onSaved(saved, `Buyer approved. Learners can meet them${whenLive}.`),
    onError: (err) => setServerError(apiMessage(err, 'The buyer was not approved.')),
  });

  const submit = (e) => {
    e.preventDefault();
    const next = check(v);
    setErrors(next);
    // SIMPLE-BUYER: a problem in a field the short card does not show opens the full form
    if (Object.keys(next).length) {
      if (Object.keys(next).some((k) => k !== 'name')) setFull(true);
      return;
    }
    const { is_certification: cert, ...rest } = v;
    const { is_certification: _c, ...restInitial } = initial;
    const body = {};
    if (!same(rest, restInitial)) body.card = toCard(persona.card || {}, v);
    if (cert !== initial.is_certification) body.is_certification = cert;
    save.mutate(body);
  };

  const busy = save.isPending || approve.isPending;
  const off = readOnly || busy;
  // key: some are rendered from a list (LIST_FIELDS)
  const text = (key, label, { rows = 2, help, optional, error, max = 3000 } = {}) => (
    <Field key={key} label={label} htmlFor={id(key)} help={help} optional={optional} error={error}>
      <textarea id={id(key)} className="tq-textarea" rows={rows} value={v[key]} onChange={(e) => set({ [key]: e.target.value })} aria-invalid={!!error} maxLength={max} disabled={off} />
    </Field>
  );
  const pair = { display: 'flex', gap: 16, flexWrap: 'wrap' };
  const half = { flex: '1 1 220px', minWidth: 0 };

  return (
    <form
      className="tq-box"
      onSubmit={submit}
      noValidate
      aria-label={readOnly ? `AI buyer ${persona.name}` : `Edit AI buyer ${persona.name}`}
      style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
    >
      {/* NO-APPROVAL-PRACTICE (22 Dec 2026). RETIRED: {!readOnly && persona.status === 'approved' && <Band>Learners meet this buyer now. A change takes the buyer out of practice until you approve them again.</Band>} */}
      {!readOnly && persona.status === 'approved' && <Band>{live ? 'Learners meet this buyer now.' : 'Learners meet this buyer when the course is live.'} {persona.is_certification ? 'A change takes the buyer out of certification until you approve them again.' : 'A change is used in practice straight away.'}</Band>}
      {!readOnly && persona.status === 'retired' && <Band>This buyer is retired. Approve them to bring them back.</Band>}

      {/* SIMPLE-BUYER: the short card and the few things to change */}
      {!full && (
        <>
          <BuyerCard v={v} />
          <Field label="Name" htmlFor={id('name-s')} error={errors.name}>
            <input id={id('name-s')} className="tq-input" value={v.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={!!errors.name} maxLength={200} disabled={off} />
          </Field>
          {!v.is_certification && (
            <Field label="Mood" htmlFor={id('mood-s')} style={{ maxWidth: 420 }}>
              <select id={id('mood-s')} className="tq-select" value={v.sentiment} onChange={(e) => set({ sentiment: e.target.value, prompt: syncedPrompt(v.prompt, v.sentiment, e.target.value) })} disabled={off}>
                {!initial.sentiment && <option value="">Not set: realistic</option>}
                {BUYER_SENTIMENTS.map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {text('prompt', 'How the buyer feels and acts', { optional: true, rows: 3, max: BUYER_PROMPT_MAX })}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Switch checked={v.is_certification} onChange={(c) => set({ is_certification: c })} labelledBy={id('cert-s')} disabled={off} />
            <span id={id('cert-s')}>Certification buyer</span>
          </div>
          <div>
            <TextLink onClick={() => setFull(true)}>{readOnly ? 'Show all details' : 'Show all details to change more'}</TextLink>
          </div>
        </>
      )}

      {full && (
      <>
      <div>
        <TextLink onClick={() => setFull(false)}>Show the short card</TextLink>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Switch checked={v.is_certification} onChange={(c) => set({ is_certification: c })} labelledBy={id('cert-l')} disabled={off} />
        <span id={id('cert-l')}>Certification buyer</span>
      </div>
      <p className="tq-help" style={{ marginTop: -8 }}>
        Off: a practice buyer. On: learners must pass a call with this buyer to earn the certificate.
      </p>

      <fieldset className="tq-fieldset">
        <legend className="tq-label">The buyer</legend>
        <div style={pair}>
          <Field label="Name" htmlFor={id('name')} error={errors.name} style={half}>
            <input id={id('name')} className="tq-input" value={v.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={!!errors.name} maxLength={200} disabled={off} />
          </Field>
          <Field label="Job title" htmlFor={id('title')} error={errors.title} style={half}>
            <input id={id('title')} className="tq-input" value={v.title} onChange={(e) => set({ title: e.target.value })} aria-invalid={!!errors.title} maxLength={200} disabled={off} />
          </Field>
        </div>
        {text('personality', 'Personality', { help: 'How they talk: pace, tone, what they like and dislike.' })}
      </fieldset>

      {/* G-04 (19 Dec 2026): the mood and the short prompt, set by the Super Admin */}
      <fieldset className="tq-fieldset">
        <legend className="tq-label">How the buyer plays</legend>
        {v.is_certification ? (
          <p className="tq-small">{CERT_MOOD_NOTE}</p>
        ) : (
          // BUYER-MOODS (23 Dec 2026): moods from real sales calls; the text below follows the mood
          <Field
            label="Mood"
            htmlFor={id('mood')}
            help={v.sentiment ? 'How the buyer feels about this call, as in real sales calls. Used in every practice call with this buyer.' : 'Without a mood, the buyer acts like a real busy buyer.'}
            style={{ maxWidth: 420 }}
          >
            <select id={id('mood')} className="tq-select" value={v.sentiment} onChange={(e) => set({ sentiment: e.target.value, prompt: syncedPrompt(v.prompt, v.sentiment, e.target.value) })} disabled={off}>
              {!initial.sentiment && <option value="">Not set: realistic</option>}
              {BUYER_SENTIMENTS.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        )}
        {/* BUYER-MOODS: RETIRED, "Short prompt" */}
        {text('prompt', 'How the buyer feels and acts', {
          optional: true,
          rows: 3,
          max: BUYER_PROMPT_MAX,
          help: `${BUYER_FEEL_HELP} Changing it does not rewrite the rest of the card.`,
        })}
      </fieldset>

      <fieldset className="tq-fieldset">
        <legend className="tq-label">Their company</legend>
        <p className="tq-help">Made up. Never a real company.</p>
        <div style={pair}>
          <Field label="Company name" htmlFor={id('co')} error={errors.companyName} style={half}>
            <input id={id('co')} className="tq-input" value={v.company.name} onChange={(e) => setCompany({ name: e.target.value })} aria-invalid={!!errors.companyName} maxLength={200} disabled={off} />
          </Field>
          <Field label="Industry" htmlFor={id('ind')} style={half}>
            <input id={id('ind')} className="tq-input" value={v.company.industry} onChange={(e) => setCompany({ industry: e.target.value })} maxLength={200} disabled={off} />
          </Field>
        </div>
        <div style={pair}>
          <Field label="Employees" htmlFor={id('emp')} error={errors.employees} style={{ flex: '0 1 160px' }}>
            <input id={id('emp')} className="tq-input" inputMode="numeric" value={v.company.employees} onChange={(e) => setCompany({ employees: e.target.value })} aria-invalid={!!errors.employees} disabled={off} />
          </Field>
          <Field label="Team setup" htmlFor={id('team')} help="Office, remote or hybrid; locations and shifts." style={{ flex: '2 1 240px', minWidth: 0 }}>
            <input id={id('team')} className="tq-input" value={v.company.team_setup} onChange={(e) => setCompany({ team_setup: e.target.value })} maxLength={500} disabled={off} />
          </Field>
        </div>
        <Field label="What the company does" htmlFor={id('about')}>
          <textarea id={id('about')} className="tq-textarea" rows={2} value={v.company.about} onChange={(e) => setCompany({ about: e.target.value })} maxLength={1000} disabled={off} />
        </Field>
      </fieldset>

      <fieldset className="tq-fieldset">
        <legend className="tq-label">The call</legend>
        {text('scenario_brief', 'What the learner reads before the call', { rows: 3, help: 'Who the buyer is and how the call came about. It must not give away a hidden objection.', error: errors.scenario_brief })}
        {text('situation', 'Their situation', { rows: 3, help: 'What is going on at the company, and why they are looking now.' })}
        {text('current_tools', 'How they work today')}
        {text('budget_and_process', 'Budget and how they decide', { help: 'Budget attitude, who else decides, timeline.' })}
        {text('next_step_conditions', 'They agree to a next step only when', { help: 'A trial, a team demo or a proposal.', error: errors.next_step_conditions })}
      </fieldset>

      <fieldset className="tq-fieldset">
        <legend className="tq-label">What they care about</legend>
        {LIST_FIELDS.map(([key, label, help]) => text(key, label, { rows: 3, help: `${help ? `${help} ` : ''}One per line.` }))}
      </fieldset>

      <fieldset className="tq-fieldset">
        <legend className="tq-label">Hidden objections</legend>
        <p className="tq-help">
          Never shown to the learner. Each comes from the objection library; you can change how the buyer raises it. Keep {BUYER_OBJECTIONS.min} to {BUYER_OBJECTIONS.max}.
        </p>
        {v.hidden.map((o, i) => (
          <div key={o.library?.id || o.objection_id || i} className="tq-box" style={{ display: 'flex', flexDirection: 'column', gap: 12 }} role="group" aria-label={`Hidden objection ${i + 1}`}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
              <p className="tq-small" style={{ flex: 1, minWidth: 0 }}>
                <b>{o.library ? categoryName(o.library.category) : `Objection ${o.objection_id}`}</b>
                {o.library && <> · From the library: “{o.library.objection}”</>}
              </p>
              {!readOnly && (
                <TextLink
                  onClick={() => set({ hidden: v.hidden.filter((_, j) => j !== i) })}
                  disabled={off || v.hidden.length <= BUYER_OBJECTIONS.min}
                  title={v.hidden.length <= BUYER_OBJECTIONS.min ? `A buyer keeps at least ${BUYER_OBJECTIONS.min}` : undefined}
                  aria-label={`Remove hidden objection ${i + 1}`}
                >
                  Remove
                </TextLink>
              )}
            </div>
            <Field label="The buyer says" htmlFor={id(`h${i}-say`)} sm>
              <textarea id={id(`h${i}-say`)} className="tq-textarea" rows={2} value={o.raise_as} onChange={(e) => setHidden(i, { raise_as: e.target.value })} maxLength={1000} disabled={off} />
            </Field>
            <Field label="When it comes up" htmlFor={id(`h${i}-when`)} sm optional>
              <input id={id(`h${i}-when`)} className="tq-input" value={o.when} onChange={(e) => setHidden(i, { when: e.target.value })} maxLength={500} disabled={off} />
            </Field>
            <Field label="Satisfied when the salesperson" htmlFor={id(`h${i}-ok`)} sm>
              <textarea id={id(`h${i}-ok`)} className="tq-textarea" rows={2} value={o.satisfied_when} onChange={(e) => setHidden(i, { satisfied_when: e.target.value })} maxLength={1000} disabled={off} />
            </Field>
          </div>
        ))}
        {errors.hidden && (
          <p className="tq-error" role="alert">
            {errors.hidden}
          </p>
        )}
      </fieldset>
      </>
      )}

      {serverError && (
        <p className="tq-error" role="alert">
          {serverError}
        </p>
      )}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        {!readOnly && (
          <Button type="submit" kind={dirty || persona.status === 'approved' ? 'primary' : undefined} disabled={busy || !dirty}>
            {save.isPending ? 'Saving…' : 'Save buyer'}
          </Button>
        )}
        {!readOnly && persona.status !== 'approved' && (
          <Button kind={dirty ? undefined : 'primary'} onClick={() => approve.mutate()} disabled={busy || dirty}>
            {approve.isPending ? 'Approving…' : 'Approve buyer'}
          </Button>
        )}
        <Button onClick={onCancel} disabled={busy}>
          Close
        </Button>
        <SaveFirst show={dirty && !readOnly && persona.status !== 'approved'} />
      </div>
    </form>
  );
}
