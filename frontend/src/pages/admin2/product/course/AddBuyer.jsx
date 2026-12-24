import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Modal } from 'antd';
import api from '../../../../services/api.js';
// G-04 (19 Dec 2026): RETIRED, Add a buyer is no longer Beta: import { BetaTag, Button, Field, Switch } from '../../../../tq/ui.jsx';
import { Button, Field, Switch } from '../../../../tq/ui.jsx';
// G-04 (19 Dec 2026): RETIRED, import { apiMessage, same } from './shared.js';
// BUYER-MOODS (23 Dec 2026). RETIRED: import { apiMessage, BUYER_MOODS, BUYER_PROMPT_HELP, BUYER_PROMPT_MAX, CERT_MOOD_NOTE, DEFAULT_BUYER_MOOD, moodHelp, same } from './shared.js';
import {
  apiMessage, BUYER_FEEL_HELP, BUYER_PROMPT_MAX, BUYER_SENTIMENTS, CERT_MOOD_NOTE, DEFAULT_BUYER_SENTIMENT, same, sentimentLevel, sentimentText, syncedPrompt,
} from './shared.js';

/**
 * F-21 step 3: the Super Admin adds an AI buyer (Beta until G-04). POST /admin/products/:id/personas
 * (persona.controller.js buildPersonaNow, as /admin/classic PersonaReview.jsx BuildModal): the AI writes
 * the card from the approved customers chosen and 3 to 5 approved objections. It uses AI credit and
 * takes about a minute. The buyer arrives as a draft, and opens in the buyer editor to check and approve.
 * The choices are the approved customers only (`options` of GET /admin/products/:id/personas), as the
 * server requires. A refusal keeps what was typed.
 * G-04 (19 Dec 2026): out of Beta. The Super Admin sets how the buyer plays: a mood (practice buyers; it wins
 * over the learner's pick) and a short prompt (the AI writes the buyer to fit it, and the buyer follows it in
 * every call). Both are stored in the card and can be changed later in Edit buyer. "Note to the AI" is retired.
 */

/** Same kinds and order as the server (persona.service.js PERSONA_DIMENSIONS); role is required. */
const KINDS = [
  ['role', 'Role'],
  ['industry', 'Industry'],
  ['size', 'Company size'],
  ['team', 'Team setup'],
  ['need', 'Main need'],
];
// G-04 (19 Dec 2026): RETIRED, the note became the short prompt, and the mood is new
// const EMPTY = { role: '', industry: '', size: '', team: '', need: '', employees: '', note: '', is_certification: false };
// const NOTE_MAX = 1000;
// BUYER-MOODS (23 Dec 2026): a mood from real calls (sentiment), and the prompt starts as its text.
// RETIRED: const EMPTY = { role: '', industry: '', size: '', team: '', need: '', employees: '', mood: DEFAULT_BUYER_MOOD, prompt: '', is_certification: false };
// CUSTOM-ROLE (23 Dec 2026): ownRole, the admin types the role instead of choosing an approved customer
const EMPTY = {
  ownRole: false,
  role: '', industry: '', size: '', team: '', need: '', employees: '',
  sentiment: DEFAULT_BUYER_SENTIMENT, prompt: sentimentText(DEFAULT_BUYER_SENTIMENT), is_certification: false,
};

/**
 * BUILD-PROGRESS (23 Dec 2026): what the AI does while the buyer is built (persona.service.js buildPersona).
 * The request is one call of about a minute with no progress from the server, so the steps follow the time
 * (an estimate, and said so); the bar stops short of the end until the buyer is back.
 */
const BUILD_STEPS = [
  [0, 'Reading your uploaded sales calls'],
  [8, 'Choosing objections from real calls'],
  [18, 'Writing the situation, mood and questions'],
  [45, 'Checking the buyer against the rules'],
];
const EXPECTED_SECONDS = 60;

function BuildProgress({ role }) {
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);
  // Up to 90% by the expected time, then slowly towards 97% (a second try can take longer)
  const pct = secs <= EXPECTED_SECONDS ? (secs / EXPECTED_SECONDS) * 90 : Math.min(97, 90 + (secs - EXPECTED_SECONDS) / 10);
  const current = BUILD_STEPS.reduce((at, [from], i) => (secs >= from ? i : at), 0);
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  return (
    <div className="mw-build" role="status" aria-live="polite">
      <div className="mw-build-head">
        <span className="mw-build-spin" aria-hidden="true" />
        <strong>Building your {role || 'new'} buyer</strong>
        <span className="mw-build-clock" aria-label={`${secs} seconds so far`}>{clock}</span>
      </div>
      <div className="mw-build-bar" aria-hidden="true">
        <span style={{ width: `${pct}%` }} />
      </div>
      <ol className="mw-build-steps">
        {BUILD_STEPS.map(([, label], i) => (
          <li key={label} className={i < current ? 'done' : i === current ? 'now' : ''}>
            <span className="mw-build-dot" aria-hidden="true">{i < current ? '✓' : ''}</span>
            {label}
          </li>
        ))}
      </ol>
      <p className="tq-small" style={{ margin: 0 }}>
        {secs > EXPECTED_SECONDS + 15
          ? 'Taking a little longer: the AI is trying again to get the buyer right. Keep this page open.'
          : 'About a minute. Keep this page open; the buyer opens here when it is ready.'}
      </p>
    </div>
  );
}

const OWN_ROLE = '__own_role__';
const ROLE_MAX = 100; // as the server (routes/index.js adminSegment)

/** initialRole (F-25): a role filled in already, when opened from "Add a <role> buyer" on the AI buyers tab. */
export default function AddBuyer({ productId, options, onBuilt, onCancel, onDirty, initialRole = '' }) {
  const [start] = useState(() => ({ ...EMPTY, role: (options?.role || []).includes(initialRole) ? initialRole : '' }));
  const [v, setV] = useState(start);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  // RETIRED (F-25): compared with the empty form; a role filled in for you is not a change of yours
  // const dirty = !same(v, EMPTY);
  const dirty = !same(v, start);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  const set = (patch) => setV((cur) => ({ ...cur, ...patch }));
  const id = (n) => `ab-${n}`;
  const choices = (key) => options?.[key] || [];
  const roles = choices('role');

  const build = useMutation({
    // The AI takes about a minute, and up to two tries: longer than the usual 60 seconds
    mutationFn: async (body) => (await api.post(`/admin/products/${productId}/personas`, body, { timeout: 300_000 })).data,
    onMutate: () => setServerError(''),
    onSuccess: (data) => onBuilt(data.persona, data.costUsd),
    onError: (err) => setServerError(apiMessage(err, 'The buyer was not built.')),
  });
  const busy = build.isPending;

  const submit = (e) => {
    e.preventDefault();
    const next = {};
    // CUSTOM-ROLE. RETIRED: if (!v.role) next.role = 'Choose a role.';
    if (!v.role.trim()) next.role = v.ownRole ? 'Type a role, for example Head of Operations.' : 'Choose a role.';
    const emp = v.employees.trim();
    if (emp && (!/^\d+$/.test(emp) || Number(emp) < 2 || Number(emp) > 200000)) next.employees = 'Enter a whole number from 2 to 200,000, or leave it empty.';
    setErrors(next);
    if (Object.keys(next).length) return;
    // CUSTOM-ROLE. RETIRED: const body = { role: v.role };
    const body = { role: v.role.trim() };
    for (const [key] of KINDS.slice(1)) if (v[key]) body[key] = v[key];
    if (emp) body.employees = Number(emp);
    body.is_certification = v.is_certification;
    // G-04 (19 Dec 2026): RETIRED, if (v.note.trim()) body.note = v.note.trim();
    // Certification calls are always Realistic, so a certification buyer is sent no mood
    // BUYER-MOODS: the mood from real calls, and the level it plays at. RETIRED: if (!v.is_certification) body.mood = v.mood;
    if (!v.is_certification) {
      body.sentiment = v.sentiment;
      body.mood = sentimentLevel(v.sentiment);
    }
    // A certification buyer has no mood, so the mood's own text is not sent for one
    const prompt = v.prompt.trim();
    if (prompt && !(v.is_certification && prompt === sentimentText(v.sentiment))) body.prompt = prompt;
    build.mutate(body);
  };

  const half = { flex: '1 1 200px', minWidth: 0 };

  return (
    <form className="tq-box" onSubmit={submit} noValidate aria-label="Add a buyer" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <h4 className="tq-h3">Add a buyer</h4>
        {/* G-04 (19 Dec 2026): RETIRED, <BetaTag /> */}
      </div>
      <p className="tq-help" style={{ marginTop: -8 }}>
        {/* NO-APPROVAL-PRACTICE (22 Dec 2026). RETIRED: The AI writes the buyer from the approved customers you choose and 3 to 5 approved objections. It uses AI credit (about $0.12) and takes about a minute. The buyer arrives as a draft: learners meet them only after you approve. */}
        The AI writes the buyer from the approved customers you choose and 3 to 5 objections. A practice buyer is based on your uploaded sales calls (Sales calls):
        their situation, mood and questions, and at least 2 of their objections. It uses AI credit (about $0.12) and takes about a minute. A practice buyer is open to
        learners straight away; a certification buyer only after you approve.
      </p>

      {/* CUSTOM-ROLE (23 Dec 2026): RETIRED, with no approved role the form was not shown (a role can now be typed)
      {!roles.length ? (
        <p className="tq-small" role="status">
          No role is approved yet. Approve a customer of the kind Role in Review, part 2 (Customers and objections), then add the buyer here.
        </p>
      ) : ( */}
      {
        <>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            {/* CUSTOM-ROLE: the role is chosen from the approved customers or typed */}
            <Field label="Role" htmlFor={id('role')} error={errors.role} style={half}>
              <select
                id={id('role')}
                className="tq-select"
                value={v.ownRole ? OWN_ROLE : v.role}
                onChange={(e) => (e.target.value === OWN_ROLE ? set({ ownRole: true, role: '' }) : set({ ownRole: false, role: e.target.value }))}
                aria-invalid={!!errors.role && !v.ownRole}
                disabled={busy}
              >
                <option value="">Choose a role</option>
                {roles.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
                <option value={OWN_ROLE}>Type your own role…</option>
              </select>
              {v.ownRole && (
                <input
                  id={id('role-own')}
                  className="tq-input"
                  style={{ marginTop: 8 }}
                  value={v.role}
                  onChange={(e) => set({ role: e.target.value })}
                  maxLength={ROLE_MAX}
                  placeholder="For example: Head of Operations"
                  aria-label="Your own role"
                  aria-invalid={!!errors.role}
                  disabled={busy}
                  autoFocus
                />
              )}
            </Field>
            {/* RETIRED: KINDS.filter(([key]) => key === 'role' || choices(key).length) */}
            {KINDS.filter(([key]) => key !== 'role' && choices(key).length).map(([key, label]) => (
              <Field key={key} label={label} htmlFor={id(key)} optional={key !== 'role'} error={errors[key]} style={half}>
                <select id={id(key)} className="tq-select" value={v[key]} onChange={(e) => set({ [key]: e.target.value })} aria-invalid={!!errors[key]} disabled={busy}>
                  <option value="">{key === 'role' ? 'Choose a role' : 'Any'}</option>
                  {choices(key).map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </Field>
            ))}
          </div>
          <Field
            label="Employees"
            htmlFor={id('emp')}
            optional
            help="Leave it empty for 100 with SMBs, 1,000 with Enterprise, otherwise 300."
            error={errors.employees}
            style={{ maxWidth: 260 }}
          >
            <input id={id('emp')} className="tq-input" inputMode="numeric" value={v.employees} onChange={(e) => set({ employees: e.target.value })} aria-invalid={!!errors.employees} disabled={busy} />
          </Field>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Switch checked={v.is_certification} onChange={(c) => set({ is_certification: c })} labelledBy={id('cert-l')} disabled={busy} />
            <span id={id('cert-l')}>Certification buyer</span>
          </div>
          <p className="tq-help" style={{ marginTop: -8 }}>
            Off: a practice buyer. On: learners must pass a call with this buyer to earn the certificate.
          </p>
          {/* G-04 (19 Dec 2026): RETIRED, replaced by the mood and the short prompt below
          <Field label="Note to the AI" htmlFor={id('note')} optional help="For example: sceptical about employee privacy." error={errors.note}>
            <textarea id={id('note')} className="tq-textarea" rows={2} value={v.note} onChange={(e) => set({ note: e.target.value })} maxLength={NOTE_MAX} disabled={busy} />
          </Field> */}
          {v.is_certification ? (
            <p className="tq-small" data-testid="cert-mood-note">
              {CERT_MOOD_NOTE}
            </p>
          ) : (
            // BUYER-MOODS (23 Dec 2026): moods from real sales calls instead of Easy, Realistic and Tough; the text below follows the mood
            <Field label="Mood" htmlFor={id('mood')} help="How the buyer feels about this call, as in real sales calls. Used in every practice call with this buyer." style={{ maxWidth: 420 }}>
              <select
                id={id('mood')}
                className="tq-select"
                value={v.sentiment}
                onChange={(e) => set({ sentiment: e.target.value, prompt: syncedPrompt(v.prompt, v.sentiment, e.target.value) })}
                disabled={busy}
              >
                {BUYER_SENTIMENTS.map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {/* BUYER-MOODS: RETIRED, "Short prompt" (optional) with BUYER_PROMPT_HELP */}
          <Field label="How the buyer feels and acts" htmlFor={id('prompt')} optional help={BUYER_FEEL_HELP}>
            <textarea id={id('prompt')} className="tq-textarea" rows={3} value={v.prompt} onChange={(e) => set({ prompt: e.target.value })} maxLength={BUYER_PROMPT_MAX} disabled={busy} />
          </Field>
        </>
      }
      {!roles.length && !v.ownRole && (
        <p className="tq-small" role="status">
          No role is approved yet: choose Type your own role, or approve a customer of the kind Role in Review, part 2 (Customers and objections).
        </p>
      )}

      {/* BUILD-PROGRESS (23 Dec 2026). RETIRED: <p className="tq-small" role="status">The AI is writing the buyer. This takes about a minute.</p> */}
      {/* BUILD-PROGRESS: in a modal of its own, which cannot be closed while the AI works. RETIRED: {busy && <BuildProgress role={v.role} />} */}
      <Modal open={busy} footer={null} closable={false} maskClosable={false} keyboard={false} centered width={860} className="mw-build-modal" title={null}>
        {busy && <BuildProgress role={v.role.trim()} />}
      </Modal>
      {serverError && (
        <p className="tq-error" role="alert">
          {serverError}
        </p>
      )}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        {/* CUSTOM-ROLE. RETIRED: {roles.length > 0 && ( */}
        {(
          <Button type="submit" kind="primary" disabled={busy}>
            {busy ? 'Building…' : 'Build the buyer'}
          </Button>
        )}
        <Button onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
