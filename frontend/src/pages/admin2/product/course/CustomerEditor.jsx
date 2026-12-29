import { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import api from '../../../../services/api.js';
import { Band, Button, Field, TextLink } from '../../../../tq/ui.jsx';
import { apiMessage, same, toLines } from './shared.js';

const LISTS = [
  ['pains', 'Pains', 'What worries this customer. One per line.'],
  ['goals', 'Goals', 'What they want. One per line.'],
  ['measures', 'What they measure', 'The numbers they are judged on. One per line.'],
  ['proof_points', 'Proof points', 'Results or stories from the website or documents. One per line.'],
];
const MAX_ITEMS = 30;

/** Two texts per item: [list, title, first text, its label, second text, its label, name of one item] */
const PAIRS = [
  ['objections', 'Objections they raise', 'objection', 'The customer says', 'supported_answer', 'Answer', 'objection'],
  ['faqs', 'Questions they ask', 'question', 'Question', 'answer', 'Answer', 'question'],
];

const pick = (list, a, b) => (list || []).map((x) => ({ [a]: x[a] || '', [b]: x[b] || '' }));

/**
 * 6F: edit what the AI wrote about one customer (PATCH /admin/segments/:id, routes/index.js profileEdit). The name and
 * the kind belong to the list on the AI buyers tab. Any edit puts the profile back to "Needs your review".
 */
export default function CustomerEditor({ customer, onSaved, onCancel, onDirty }) {
  const stored = JSON.stringify(customer.profile || {});
  // By value: a refetch with the same profile must not reset what is being typed
  const initial = useMemo(() => {
    const p = JSON.parse(stored);
    return {
      summary: p.summary || '',
      ...Object.fromEntries(LISTS.map(([key]) => [key, (p[key] || []).join('\n')])),
      ...Object.fromEntries(PAIRS.map(([key, , a, , b]) => [key, pick(p[key], a, b)])),
    };
  }, [stored]);
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  useEffect(() => setV(initial), [initial]);
  const dirty = !same(v, initial);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  const set = (patch) => setV((cur) => ({ ...cur, ...patch }));
  const id = (n) => `ce-${customer.id}-${n}`;

  const save = useMutation({
    mutationFn: async (body) => (await api.patch(`/admin/segments/${customer.id}`, body)).data.segment,
    onMutate: () => setServerError(''),
    onSuccess: (saved) => onSaved(saved, `Saved. Approve ${customer.name} to use the profile.`),
    onError: (err) => setServerError(apiMessage(err, 'The profile was not saved.')),
  });

  const submit = (e) => {
    e.preventDefault();
    const next = {};
    const body = { summary: v.summary.trim() };
    if (body.summary.length < 3) next.summary = 'Write who this customer is and what they want.';
    for (const [key] of LISTS) {
      body[key] = toLines(v[key]);
      if (body[key].length > MAX_ITEMS) next[key] = `Up to ${MAX_ITEMS} lines.`;
      else if (body[key].some((l) => l.length > 2000)) next[key] = 'Each line has up to 2000 characters.';
    }
    for (const [key, , a, , b, , noun] of PAIRS) {
      body[key] = v[key].map((x) => ({ [a]: x[a].trim(), [b]: x[b].trim() })).filter((x) => x[a] || x[b]);
      if (body[key].some((x) => !x[a])) next[key] = `An answer has no ${noun}. Write it, or remove the row.`;
    }
    setErrors(next);
    if (!Object.keys(next).length) save.mutate(body);
  };

  const busy = save.isPending;
  return (
    <form className="tq-box" onSubmit={submit} noValidate aria-label={`Edit customer ${customer.name}`} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {customer.status === 'approved' && (
        <Band>
          This profile is approved. A change takes it out of use until you approve it again
          {customer.dimension === 'role' ? ', and learners do not see this role on their Practise page meanwhile' : ''}.
        </Band>
      )}
      <Field label="Summary" htmlFor={id('summary')} help="One or two sentences: who they are and what they want." error={errors.summary}>
        <textarea id={id('summary')} className="tq-textarea" rows={3} value={v.summary} onChange={(e) => set({ summary: e.target.value })} aria-invalid={!!errors.summary} maxLength={2000} disabled={busy} />
      </Field>
      {LISTS.map(([key, label, help]) => (
        <Field key={key} label={label} htmlFor={id(key)} optional help={help} error={errors[key]}>
          <textarea id={id(key)} className="tq-textarea" rows={4} value={v[key]} onChange={(e) => set({ [key]: e.target.value })} aria-invalid={!!errors[key]} disabled={busy} />
        </Field>
      ))}
      {PAIRS.map(([key, title, a, aLabel, b, bLabel, noun]) => {
        const change = (i, patch) => set({ [key]: v[key].map((x, k) => (k === i ? { ...x, ...patch } : x)) });
        return (
          <fieldset key={key} style={{ border: 0, margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
            <legend className="tq-label" style={{ marginBottom: 8 }}>
              {title} <span style={{ fontWeight: 400 }}>(optional)</span>
            </legend>
            {v[key].map((x, i) => (
              <div key={i} className="tq-box" style={{ display: 'flex', flexDirection: 'column', gap: 10 }} role="group" aria-label={`${title}, ${i + 1}`}>
                <Field label={aLabel} htmlFor={id(`${key}-${i}-a`)}>
                  <textarea id={id(`${key}-${i}-a`)} className="tq-textarea" rows={2} value={x[a]} onChange={(e) => change(i, { [a]: e.target.value })} maxLength={2000} disabled={busy} />
                </Field>
                <Field label={bLabel} htmlFor={id(`${key}-${i}-b`)}>
                  <textarea id={id(`${key}-${i}-b`)} className="tq-textarea" rows={2} value={x[b]} onChange={(e) => change(i, { [b]: e.target.value })} maxLength={3000} disabled={busy} />
                </Field>
                <div>
                  <TextLink onClick={() => set({ [key]: v[key].filter((_, k) => k !== i) })} disabled={busy} aria-label={`Remove ${noun} ${i + 1}`}>
                    Remove
                  </TextLink>
                </div>
              </div>
            ))}
            {errors[key] && (
              <p className="tq-error" role="alert">
                {errors[key]}
              </p>
            )}
            <div>
              <Button size="sm" onClick={() => set({ [key]: [...v[key], { [a]: '', [b]: '' }] })} disabled={busy || v[key].length >= MAX_ITEMS}>
                Add {noun === 'objection' ? 'an objection' : 'a question'}
              </Button>
            </div>
          </fieldset>
        );
      })}
      {serverError && (
        <p className="tq-error" role="alert">
          {serverError}
        </p>
      )}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <Button type="submit" kind="primary" loading={busy} disabled={!dirty}>
          Save profile
        </Button>
        <Button onClick={onCancel} disabled={busy}>
          Close
        </Button>
      </div>
    </form>
  );
}
