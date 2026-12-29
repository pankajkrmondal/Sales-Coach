import { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import api from '../../../../services/api.js';
import { Band, Button, Field, TextLink } from '../../../../tq/ui.jsx';
import { apiMessage, same, toLines } from './shared.js';

/**
 * Edits a module's title, summary, objectives and concepts (PATCH /admin/modules/:id).
 * A live module has no draft step: the change shows to learners on save, so the editor says so.
 */
export default function ModuleEditor({ module, onSaved, onCancel, onDirty }) {
  const initial = useMemo(
    () => ({
      title: module.title,
      summary: module.outline?.summary || '',
      objectives: (module.outline?.objectives || []).join('\n'),
      concepts: (module.outline?.concepts || []).map((c) => ({ id: c.id, name: c.name, description: c.description || '' })),
    }),
    [module.title, JSON.stringify(module.outline)], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const dirty = !same(v, initial);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  const set = (patch) => setV((cur) => ({ ...cur, ...patch }));
  const setConcept = (i, patch) => set({ concepts: v.concepts.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  const live = module.status === 'published';
  const id = (name) => `me-${module.id}-${name}`;

  const save = useMutation({
    mutationFn: async (body) => (await api.patch(`/admin/modules/${module.id}`, body)).data.module,
    onMutate: () => setServerError(''),
    onSuccess: (saved) => onSaved(saved, live ? 'Saved. Learners see the change now.' : 'Saved.'),
    onError: (err) => setServerError(apiMessage(err, 'The module was not saved.')),
  });

  // 6B: the AI compares the saved plan with the written lessons and fills in better texts. Nothing is saved.
  const [note, setNote] = useState('');
  const [proposal, setProposal] = useState(null); // { values, changes }
  const review = useMutation({
    mutationFn: async () => (await api.post(`/admin/modules/${module.id}/outline/review`, { note: note.trim() }, { timeout: 180_000 })).data.proposal,
    onMutate: () => setServerError(''),
    onSuccess: (p) => {
      const values = {
        title: v.title,
        summary: p.summary || '',
        objectives: (p.objectives || []).join('\n'),
        concepts: (p.concepts || []).map((c) => ({ id: c.id, name: c.name, description: c.description || '' })),
      };
      setErrors({});
      setV(values);
      setProposal({ values, changes: p.changes || [] });
    },
    onError: (err) => setServerError(apiMessage(err, 'The AI could not check this plan.')),
  });
  const written = (module.lessons || []).some((l) => l.content_md?.trim());
  const typed = dirty && !same(v, proposal?.values); // the AI's texts would replace what you typed
  const busy = save.isPending || review.isPending;

  const submit = (e) => {
    e.preventDefault();
    const objectives = toLines(v.objectives);
    const concepts = v.concepts.map((c) => ({ ...c, name: c.name.trim(), description: c.description.trim() })).filter((c) => c.name || c.description);
    const next = {};
    if (v.title.trim().length < 2) next.title = 'Give the module a title.';
    if (objectives.some((o) => o.length < 2)) next.objectives = 'Each objective needs at least 2 characters.';
    if (objectives.length > 10) next.objectives = 'Up to 10 objectives.';
    if (!concepts.length) next.concepts = 'A module needs at least one concept.';
    else if (concepts.some((c) => c.name.length < 2)) next.concepts = 'Each concept needs a name.';
    else if (concepts.length > 12) next.concepts = 'Up to 12 concepts.';
    setErrors(next);
    if (Object.keys(next).length) return;
    save.mutate({
      title: v.title.trim(),
      summary: v.summary.trim(),
      objectives,
      concepts: concepts.map((c) => (c.id ? c : { name: c.name, description: c.description })),
    });
  };

  return (
    <form className="tq-box" onSubmit={submit} noValidate aria-label={`Edit module ${module.title}`} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {live && (
        <Band tone="warn" icon="warn">
          This module is live. A change here shows to learners as soon as you save. A concept that has quiz questions cannot be removed.
        </Band>
      )}
      {written && (
        <fieldset className="tq-group" disabled={busy}>
          <legend>Check this plan with AI</legend>
          <p className="tq-help">The AI reads the lessons and fills in a better summary, objectives and concepts below. Nothing is saved until you save the module.</p>
          <Field label="What to look at" htmlFor={id('note')} optional help="For example: add a concept on pricing.">
            <input id={id('note')} className="tq-input" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} maxLength={2000} />
          </Field>
          <div>
            <Button size="sm" onClick={() => review.mutate()} loading={review.isPending} disabled={busy || typed}>
              Check with AI
            </Button>
          </div>
          {typed && <p className="tq-help">Save or cancel your own changes first. The AI would replace them.</p>}
          {review.isPending && (
            <p className="tq-small" role="status">
              The AI is reading the lessons. This can take a minute.
            </p>
          )}
          {proposal && !review.isPending && (
            <div role="status">
              <p className="tq-small">{proposal.changes.length ? 'The AI filled in its texts below. Read them, then save. What it changed:' : 'The AI found nothing to change.'}</p>
              {proposal.changes.length > 0 && (
                <ul className="tq-small">
                  {proposal.changes.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </fieldset>
      )}
      <Field label="Module title" htmlFor={id('title')} error={errors.title}>
        <input id={id('title')} className="tq-input" value={v.title} onChange={(e) => set({ title: e.target.value })} aria-invalid={!!errors.title} maxLength={200} />
      </Field>
      <Field label="Summary" htmlFor={id('summary')} optional>
        <textarea id={id('summary')} className="tq-textarea" rows={3} value={v.summary} onChange={(e) => set({ summary: e.target.value })} maxLength={2000} />
      </Field>
      <Field label="Objectives" htmlFor={id('objectives')} help="One per line. What a learner can do after the module." error={errors.objectives}>
        <textarea id={id('objectives')} className="tq-textarea" rows={4} value={v.objectives} onChange={(e) => set({ objectives: e.target.value })} aria-invalid={!!errors.objectives} />
      </Field>
      <fieldset className="tq-fieldset">
        <legend className="tq-label">Concepts</legend>
        <p className="tq-help">The quiz asks about each concept.</p>
        {v.concepts.map((c, i) => (
          <div key={c.id || `new-${i}`} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <Field label={`Concept ${i + 1} name`} htmlFor={id(`cn${i}`)} sm style={{ flex: '1 1 200px' }}>
              <input id={id(`cn${i}`)} className="tq-input" value={c.name} onChange={(e) => setConcept(i, { name: e.target.value })} maxLength={200} />
            </Field>
            <Field label="Description" htmlFor={id(`cd${i}`)} sm optional style={{ flex: '2 1 280px' }}>
              <input id={id(`cd${i}`)} className="tq-input" value={c.description} onChange={(e) => setConcept(i, { description: e.target.value })} maxLength={1000} />
            </Field>
            <TextLink onClick={() => set({ concepts: v.concepts.filter((_, j) => j !== i) })} aria-label={`Remove concept ${c.name || i + 1}`} style={{ marginTop: 34 }}>
              Remove
            </TextLink>
          </div>
        ))}
        {errors.concepts && (
          <p className="tq-error" role="alert">
            {errors.concepts}
          </p>
        )}
        <div>
          <Button size="sm" icon="plus" onClick={() => set({ concepts: [...v.concepts, { name: '', description: '' }] })} disabled={v.concepts.length >= 12}>
            Add a concept
          </Button>
        </div>
      </fieldset>
      {serverError && (
        <p className="tq-error" role="alert">
          {serverError}
        </p>
      )}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Button type="submit" kind="primary" disabled={busy || !dirty}>
          {save.isPending ? 'Saving…' : 'Save module'}
        </Button>
        <Button onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
