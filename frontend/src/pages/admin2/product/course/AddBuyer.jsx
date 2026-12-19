import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import api from '../../../../services/api.js';
// G-04 (19 Dec 2026): RETIRED, Add a buyer is no longer Beta: import { BetaTag, Button, Field, Switch } from '../../../../tq/ui.jsx';
import { Button, Field, Switch } from '../../../../tq/ui.jsx';
// G-04 (19 Dec 2026): RETIRED, import { apiMessage, same } from './shared.js';
import { apiMessage, BUYER_MOODS, BUYER_PROMPT_HELP, BUYER_PROMPT_MAX, CERT_MOOD_NOTE, DEFAULT_BUYER_MOOD, moodHelp, same } from './shared.js';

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
const EMPTY = { role: '', industry: '', size: '', team: '', need: '', employees: '', mood: DEFAULT_BUYER_MOOD, prompt: '', is_certification: false };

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
    if (!v.role) next.role = 'Choose a role.';
    const emp = v.employees.trim();
    if (emp && (!/^\d+$/.test(emp) || Number(emp) < 2 || Number(emp) > 200000)) next.employees = 'Enter a whole number from 2 to 200,000, or leave it empty.';
    setErrors(next);
    if (Object.keys(next).length) return;
    const body = { role: v.role };
    for (const [key] of KINDS.slice(1)) if (v[key]) body[key] = v[key];
    if (emp) body.employees = Number(emp);
    body.is_certification = v.is_certification;
    // G-04 (19 Dec 2026): RETIRED, if (v.note.trim()) body.note = v.note.trim();
    // Certification calls are always Realistic, so a certification buyer is sent no mood
    if (!v.is_certification) body.mood = v.mood;
    if (v.prompt.trim()) body.prompt = v.prompt.trim();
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
        The AI writes the buyer from the approved customers you choose and 3 to 5 approved objections. It uses AI credit (about $0.12) and takes about a
        minute. The buyer arrives as a draft: learners meet them only after you approve.
      </p>

      {!roles.length ? (
        <p className="tq-small" role="status">
          No role is approved yet. Approve a customer of the kind Role in Review, part 2 (Customers and objections), then add the buyer here.
        </p>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            {KINDS.filter(([key]) => key === 'role' || choices(key).length).map(([key, label]) => (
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
            <Field label="Mood" htmlFor={id('mood')} help={`${moodHelp(v.mood)} Used in every practice call with this buyer, whatever the learner picks.`} style={{ maxWidth: 420 }}>
              <select id={id('mood')} className="tq-select" value={v.mood} onChange={(e) => set({ mood: e.target.value })} disabled={busy}>
                {BUYER_MOODS.map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Short prompt" htmlFor={id('prompt')} optional help={BUYER_PROMPT_HELP}>
            <textarea id={id('prompt')} className="tq-textarea" rows={2} value={v.prompt} onChange={(e) => set({ prompt: e.target.value })} maxLength={BUYER_PROMPT_MAX} disabled={busy} />
          </Field>
        </>
      )}

      {busy && (
        <p className="tq-small" role="status">
          The AI is writing the buyer. This takes about a minute.
        </p>
      )}
      {serverError && (
        <p className="tq-error" role="alert">
          {serverError}
        </p>
      )}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        {roles.length > 0 && (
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
