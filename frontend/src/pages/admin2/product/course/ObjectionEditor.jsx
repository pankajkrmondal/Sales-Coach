import { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import api from '../../../../services/api.js';
import { Band, Button, Field, SaveFirst } from '../../../../tq/ui.jsx';
import { apiMessage, OBJECTION_CATEGORIES, same, toLines } from './shared.js';

/**
 * F-19 step 3c: edit one item of the objection library (PATCH /admin/objections/:id, routes/index.js objectionEdit).
 * Any edit puts the item back to "Needs approval", so after Save it stays open with Approve.
 */
export default function ObjectionEditor({ item, onSaved, onCancel, onDirty }) {
  const initial = useMemo(
    () => ({
      category: item.category,
      objection: item.objection || '',
      response: item.response || '',
      proof_point: item.proof_point || '',
      competitor: item.competitor || '',
      segment_tags: (item.segment_tags || []).join('\n'),
    }),
    // By value: a refetch with the same item must not reset what is being typed
    [item.category, item.objection, item.response, item.proof_point, item.competitor, JSON.stringify(item.segment_tags)], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  useEffect(() => setV(initial), [initial]);
  const dirty = !same(v, initial);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  const set = (patch) => setV((cur) => ({ ...cur, ...patch }));
  const id = (n) => `oe-${item.id}-${n}`;

  const save = useMutation({
    mutationFn: async (body) => (await api.patch(`/admin/objections/${item.id}`, body)).data.objection,
    onMutate: () => setServerError(''),
    onSuccess: (saved) => onSaved(saved, 'Saved. Approve it to use it in training again.', { keepOpen: true }),
    onError: (err) => setServerError(apiMessage(err, 'The objection was not saved.')),
  });
  const approve = useMutation({
    mutationFn: async () => (await api.post('/admin/objections/review', { ids: [item.id], decision: 'approved' })).data,
    onMutate: () => setServerError(''),
    onSuccess: (data) => onSaved(data, 'Objection approved. It is used in training.'),
    onError: (err) => setServerError(apiMessage(err, 'The objection was not approved.')),
  });

  const submit = (e) => {
    e.preventDefault();
    const tags = toLines(v.segment_tags);
    const next = {};
    if (v.objection.trim().length < 3) next.objection = 'Write what the buyer says: at least 3 characters.';
    if (v.response.trim().length < 3) next.response = 'Write the answer: at least 3 characters.';
    if (tags.length > 30) next.segment_tags = 'Up to 30 customer groups.';
    else if (tags.some((t) => t.length > 100)) next.segment_tags = 'Each customer group has up to 100 characters.';
    setErrors(next);
    if (Object.keys(next).length) return;
    const body = {};
    if (v.category !== initial.category) body.category = v.category;
    if (v.objection !== initial.objection) body.objection = v.objection.trim();
    if (v.response !== initial.response) body.response = v.response.trim();
    if (v.proof_point !== initial.proof_point) body.proof_point = v.proof_point.trim() || null;
    if (v.competitor !== initial.competitor) body.competitor = v.competitor.trim() || null;
    if (v.segment_tags !== initial.segment_tags) body.segment_tags = tags;
    save.mutate(body);
  };

  const busy = save.isPending || approve.isPending;
  const showCompetitor = v.category === 'competitor' || !!initial.competitor;
  return (
    <form className="tq-box" onSubmit={submit} noValidate aria-label="Edit objection" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {item.status === 'approved' && <Band>This objection is used in training. A change takes it out until you approve it again.</Band>}
      {item.status === 'rejected' && <Band>This objection was rejected. Save a change, or approve it as it is, to use it in training.</Band>}
      <Field label="Category" htmlFor={id('cat')}>
        <select id={id('cat')} className="tq-select" value={v.category} onChange={(e) => set({ category: e.target.value })} disabled={busy}>
          {OBJECTION_CATEGORIES.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="The buyer says" htmlFor={id('obj')} error={errors.objection}>
        <textarea id={id('obj')} className="tq-textarea" rows={2} value={v.objection} onChange={(e) => set({ objection: e.target.value })} aria-invalid={!!errors.objection} maxLength={1000} disabled={busy} />
      </Field>
      <Field label="Suggested answer" htmlFor={id('resp')} help="One to three sentences the salesperson can say." error={errors.response}>
        <textarea id={id('resp')} className="tq-textarea" rows={4} value={v.response} onChange={(e) => set({ response: e.target.value })} aria-invalid={!!errors.response} maxLength={3000} disabled={busy} />
      </Field>
      <Field label="Proof point" htmlFor={id('proof')} optional help="A result or story from the website or documents that backs the answer.">
        <textarea id={id('proof')} className="tq-textarea" rows={2} value={v.proof_point} onChange={(e) => set({ proof_point: e.target.value })} maxLength={2000} disabled={busy} />
      </Field>
      {showCompetitor && (
        <Field label="Competitor" htmlFor={id('comp')} optional>
          <input id={id('comp')} className="tq-input" value={v.competitor} onChange={(e) => set({ competitor: e.target.value })} maxLength={100} disabled={busy} />
        </Field>
      )}
      <Field label="Customer groups it applies to" htmlFor={id('tags')} optional help="One per line, for example a role or an industry." error={errors.segment_tags}>
        <textarea id={id('tags')} className="tq-textarea" rows={3} value={v.segment_tags} onChange={(e) => set({ segment_tags: e.target.value })} aria-invalid={!!errors.segment_tags} disabled={busy} />
      </Field>
      {serverError && (
        <p className="tq-error" role="alert">
          {serverError}
        </p>
      )}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <Button type="submit" kind="primary" disabled={busy || !dirty}>
          {save.isPending ? 'Saving…' : 'Save objection'}
        </Button>
        {item.status !== 'approved' && (
          <Button onClick={() => approve.mutate()} disabled={busy || dirty}>
            {approve.isPending ? 'Approving…' : 'Approve objection'}
          </Button>
        )}
        <Button onClick={onCancel} disabled={busy}>
          Close
        </Button>
        <SaveFirst show={dirty && item.status !== 'approved'} />
      </div>
    </form>
  );
}
