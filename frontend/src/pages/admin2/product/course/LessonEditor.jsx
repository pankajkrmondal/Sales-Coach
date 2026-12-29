import { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { App } from 'antd';
import api from '../../../../services/api.js';
import Markdown from '../../../../components/Markdown.jsx';
import { Band, Button, Field, SaveFirst, Seg } from '../../../../tq/ui.jsx';
import { Confirm } from '../../../../tq/Dialog.jsx';
import useLessonJob from './useLessonJob.js';
import { apiMessage, lineChanges, recheckNote, same, toLines } from './shared.js';

const MIN_TEXT = 20;

/** Lesson text with Write and Preview tabs. */
function TextField({ id, value, onChange, error, label = 'Lesson text', help, optional, disabled }) {
  const [tab, setTab] = useState('write');
  return (
    <Field label={label} htmlFor={id} help={help} error={error} optional={optional}>
      <Seg
        label={`${label}: write or preview`}
        value={tab}
        onChange={setTab}
        items={[
          { key: 'write', label: 'Write' },
          { key: 'preview', label: 'Preview' },
        ]}
      />
      {tab === 'write' ? (
        <textarea id={id} className="tq-textarea tq-mono" rows={14} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} disabled={disabled} />
      ) : (
        <div className="tq-box" aria-label="Preview">
          {value.trim() ? <Markdown>{value}</Markdown> : <p className="tq-small">Nothing written yet.</p>}
        </div>
      )}
    </Field>
  );
}

function Actions({ children }) {
  return <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>{children}</div>;
}

function ServerError({ text }) {
  if (!text) return null;
  return (
    <p className="tq-error" role="alert">
      {text}
    </p>
  );
}

/** While a new text is saved or put live: the AI checks the lesson's quiz questions against it (G-06). */
function CheckingQuestions({ when, children }) {
  if (!when) return null;
  return (
    <p className="tq-small" role="status">
      {children} and checking the quiz questions against the new text. This can take a few seconds.
    </p>
  );
}

/** A lesson of a module that is not live: plan, text and key points; Approve once it is written. */
function LessonForm({ lesson, module, onSaved, onCancel, onDirty }) {
  const initial = useMemo(
    () => ({ title: lesson.title, focus: lesson.focus || '', content_md: lesson.content_md || '', key_points: (lesson.key_points || []).join('\n') }),
    // By value: a refetch with the same lesson must not reset what is being typed
    [lesson.title, lesson.focus, lesson.content_md, JSON.stringify(lesson.key_points)], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  useEffect(() => setV(initial), [initial]); // after a save, start from what the server kept
  const dirty = !same(v, initial);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  const set = (patch) => setV((cur) => ({ ...cur, ...patch }));
  const id = (n) => `le-${lesson.id}-${n}`;

  const save = useMutation({
    mutationFn: async (body) => (await api.patch(`/admin/lessons/${lesson.id}`, body)).data,
    onMutate: () => setServerError(''),
    onSuccess: ({ lesson: saved, recheck }) =>
      onSaved(saved, `${saved.status === 'draft' ? 'Saved. Approve the lesson when it is ready.' : 'Saved.'}${recheckNote(recheck, { live: false })}`, { keepOpen: saved.status === 'draft' }),
    onError: (err) => setServerError(apiMessage(err, 'The lesson was not saved.')),
  });
  const approve = useMutation({
    mutationFn: async () => (await api.post(`/admin/lessons/${lesson.id}/approve`)).data.lesson,
    onMutate: () => setServerError(''),
    onSuccess: (saved) => onSaved(saved, 'Lesson approved.'),
    onError: (err) => setServerError(apiMessage(err, 'The lesson was not approved.')),
  });

  // 6B: the AI writes the text (again), before the module is live. The server allows it once the plan is approved.
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState('');
  const [writing, follow] = useLessonJob(lesson.id, {
    onDone: () => onSaved(null, 'The AI wrote the lesson. Read it, then approve it.', { keepOpen: true }),
    onFailed: (why) => setServerError(`The AI did not finish the lesson. ${why || 'Try again.'}`),
  });
  const write = async () => {
    const { data } = await api.post(`/admin/lessons/${lesson.id}/regenerate`, { note: note.trim() });
    setServerError('');
    setAsking(false);
    setNote('');
    follow(data.jobId);
  };

  const submit = (e) => {
    e.preventDefault();
    const keyPoints = toLines(v.key_points);
    const next = {};
    if (v.title.trim().length < 2) next.title = 'Give the lesson a title.';
    if (v.content_md.trim() && v.content_md.trim().length < MIN_TEXT) next.content_md = `Write at least ${MIN_TEXT} characters, or leave it empty for the AI.`;
    if (initial.content_md.trim() && !v.content_md.trim()) next.content_md = 'A written lesson cannot be emptied.';
    if (keyPoints.some((k) => k.length < 2)) next.key_points = 'Each key point needs at least 2 characters.';
    if (keyPoints.length > 10) next.key_points = 'Up to 10 key points.';
    setErrors(next);
    if (Object.keys(next).length) return;
    const body = {};
    if (v.title !== initial.title) body.title = v.title.trim();
    if (v.focus !== initial.focus) body.focus = v.focus.trim();
    if (v.content_md !== initial.content_md) body.content_md = v.content_md.trim();
    if (v.key_points !== initial.key_points) body.key_points = keyPoints;
    save.mutate(body);
  };

  const written = Boolean(lesson.content_md?.trim());
  const busy = save.isPending || approve.isPending || writing;
  return (
    <form className="tq-box" onSubmit={submit} noValidate aria-label={`Edit lesson ${lesson.title}`} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {lesson.status === 'approved' && <Band>This lesson is approved. A change sends it back for approval.</Band>}
      <Field label="Lesson title" htmlFor={id('title')} error={errors.title}>
        <input id={id('title')} className="tq-input" value={v.title} onChange={(e) => set({ title: e.target.value })} aria-invalid={!!errors.title} maxLength={200} disabled={writing} />
      </Field>
      <Field label="What it must cover" htmlFor={id('focus')} optional help={written ? undefined : 'The AI writes the lesson from this when the plan is approved.'}>
        <textarea id={id('focus')} className="tq-textarea" rows={3} value={v.focus} onChange={(e) => set({ focus: e.target.value })} maxLength={2000} disabled={writing} />
      </Field>
      <TextField
        id={id('text')}
        value={v.content_md}
        onChange={(t) => set({ content_md: t })}
        error={errors.content_md}
        disabled={writing}
        optional={!written && module.status === 'draft'}
        help="Markdown: # for headings, - for lists, **bold**."
      />
      <Field label="Key points" htmlFor={id('kp')} optional help="One per line." error={errors.key_points}>
        <textarea id={id('kp')} className="tq-textarea" rows={4} value={v.key_points} onChange={(e) => set({ key_points: e.target.value })} aria-invalid={!!errors.key_points} disabled={writing} />
      </Field>
      <ServerError text={serverError} />
      {writing && (
        <p className="tq-small" role="status">
          The AI is writing this lesson. This takes a minute or two. The new text appears here.
        </p>
      )}
      <CheckingQuestions when={save.isPending && written && save.variables?.content_md !== undefined}>Saving</CheckingQuestions>
      <Actions>
        <Button type="submit" kind="primary" disabled={busy || !dirty}>
          {save.isPending ? 'Saving…' : 'Save lesson'}
        </Button>
        {lesson.status === 'draft' && written && (
          <Button onClick={() => approve.mutate()} disabled={busy || dirty}>
            {approve.isPending ? 'Approving…' : 'Approve lesson'}
          </Button>
        )}
        {module.status === 'outline_approved' && (
          <Button onClick={() => setAsking(true)} loading={writing} disabled={busy || dirty}>
            {written ? 'Write again with AI' : 'Write with AI'}
          </Button>
        )}
        <Button onClick={onCancel} disabled={save.isPending || approve.isPending}>
          Close
        </Button>
        <SaveFirst show={dirty && ((lesson.status === 'draft' && written) || module.status === 'outline_approved')} />
      </Actions>
      {asking && (
        <Confirm
          title={written ? 'Write this lesson again?' : 'Write this lesson?'}
          action={written ? 'Write again' : 'Write it'}
          onClose={() => setAsking(false)}
          onAction={write}
          dirty={!!note.trim()}
          affected={
            written
              ? 'The AI replaces the text and the key points. The old text is not kept. You approve the new one, and its quiz questions are checked again.'
              : 'The AI writes the text and the key points. You read and approve them.'
          }
          kept="Learners do not see this module yet. This uses AI credit."
        >
          <Field label="Note for the AI" htmlFor={id('note')} optional help="For example: shorter, or add how to install it.">
            <textarea id={id('note')} className="tq-textarea" rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
          </Field>
        </Confirm>
      )}
    </form>
  );
}

/** A lesson of a live module: learners keep the live text until a draft is approved. */
function LiveLesson({ lesson, onSaved, onCancel, onDirty }) {
  const { modal } = App.useApp();
  const revision = lesson.revisions?.[0] || null;
  const initial = useMemo(
    () => ({ content_md: revision?.content_md || '', key_points: (revision?.key_points || []).join('\n') }),
    [revision?.id, revision?.content_md, JSON.stringify(revision?.key_points)], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [showChanges, setShowChanges] = useState(false);
  useEffect(() => setV(initial), [initial]);
  const dirty = !!revision && !same(v, initial);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  const id = (n) => `lr-${lesson.id}-${n}`;
  const fail = (fallback) => (err) => setServerError(apiMessage(err, fallback));

  const start = useMutation({
    mutationFn: async () => (await api.post(`/admin/lessons/${lesson.id}/revisions`, { origin: 'copy' })).data.revision,
    onMutate: () => setServerError(''),
    onSuccess: () => onSaved(null, 'Draft started from the live text.', { keepOpen: true }),
    onError: fail('The draft was not started.'),
  });
  const save = useMutation({
    mutationFn: async (body) => (await api.patch(`/admin/lesson-revisions/${revision.id}`, body)).data.revision,
    onMutate: () => setServerError(''),
    onSuccess: () => onSaved(null, 'Draft saved. Learners still see the live text.', { keepOpen: true }),
    onError: fail('The draft was not saved.'),
  });
  const approve = useMutation({
    mutationFn: async () => (await api.post(`/admin/lesson-revisions/${revision.id}/approve`)).data,
    onMutate: () => setServerError(''),
    onSuccess: ({ recheck }) => onSaved(null, `The new text is live.${recheckNote(recheck)}`),
    onError: fail('The draft was not approved.'),
  });
  const discard = useMutation({
    mutationFn: async () => (await api.post(`/admin/lesson-revisions/${revision.id}/reject`)).data,
    onMutate: () => setServerError(''),
    onSuccess: () => onSaved(null, 'Draft discarded. The live text stays as it is.'),
    onError: fail('The draft was not discarded.'),
  });
  const busy = start.isPending || save.isPending || approve.isPending || discard.isPending;

  if (!revision) {
    return (
      <div className="tq-box" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Band>This module is live. Changes go into a draft; learners keep the live text until you approve the draft. The title of a live lesson cannot be changed.</Band>
        <div className="tq-box" aria-label="Live text">
          <Markdown>{lesson.content_md}</Markdown>
        </div>
        <ServerError text={serverError} />
        <Actions>
          <Button kind="primary" onClick={() => start.mutate()} disabled={busy}>
            {start.isPending ? 'Starting…' : 'Start a draft'}
          </Button>
          <Button onClick={onCancel}>Close</Button>
        </Actions>
      </div>
    );
  }

  const submit = (e) => {
    e.preventDefault();
    const keyPoints = toLines(v.key_points);
    const next = {};
    if (v.content_md.trim().length < MIN_TEXT) next.content_md = `Write at least ${MIN_TEXT} characters.`;
    if (keyPoints.some((k) => k.length < 2)) next.key_points = 'Each key point needs at least 2 characters.';
    setErrors(next);
    if (Object.keys(next).length) return;
    save.mutate({ content_md: v.content_md.trim(), key_points: keyPoints });
  };
  const changes = lineChanges(lesson.content_md, v.content_md);
  const rewriting = revision.ai_status === 'running';

  return (
    <form className="tq-box" onSubmit={submit} noValidate aria-label={`Draft of lesson ${lesson.title}`} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Band>Learners see the live text until you approve this draft.</Band>
      {rewriting && <p role="status">The AI is rewriting this draft. Wait until it has finished.</p>}
      {revision.ai_status === 'failed' && <Band tone="warn" icon="warn">The AI rewrite did not finish. {revision.error} You can edit the draft by hand.</Band>}
      {(revision.warnings || []).map((w) => (
        <Band key={w} tone="warn" icon="warn">
          {w}
        </Band>
      ))}
      <TextField id={id('text')} label="Draft text" value={v.content_md} onChange={(t) => setV((c) => ({ ...c, content_md: t }))} error={errors.content_md} disabled={rewriting} />
      <Field label="Key points" htmlFor={id('kp')} optional help="One per line." error={errors.key_points}>
        <textarea id={id('kp')} className="tq-textarea" rows={4} value={v.key_points} onChange={(e) => setV((c) => ({ ...c, key_points: e.target.value }))} disabled={rewriting} />
      </Field>
      <div>
        <Button size="sm" onClick={() => setShowChanges((s) => !s)} aria-expanded={showChanges}>
          {showChanges ? 'Hide changes' : 'See changes'}
        </Button>
      </div>
      {showChanges &&
        (changes.removed.length || changes.added.length ? (
          <div className="tq-diffs" aria-label="Changes from the live text">
            <div className="tq-diff now">
              <span className="k">Taken out</span>
              {changes.removed.length ? changes.removed.map((l, i) => <span key={i} className="v">{l}</span>) : <span className="v">Nothing</span>}
            </div>
            <div className="tq-diff new">
              <span className="k">Added</span>
              {changes.added.length ? changes.added.map((l, i) => <span key={i} className="v">{l}</span>) : <span className="v">Nothing</span>}
            </div>
          </div>
        ) : (
          <p className="tq-small">The text is the same as the live text.</p>
        ))}
      <ServerError text={serverError} />
      <CheckingQuestions when={approve.isPending}>Putting it live</CheckingQuestions>
      <Actions>
        <Button type="submit" kind="primary" disabled={busy || rewriting || !dirty}>
          {save.isPending ? 'Saving…' : 'Save draft'}
        </Button>
        <Button
          onClick={() =>
            modal.confirm({
              title: 'Put this draft live?',
              content: 'Learners see the new text at once. The AI checks the lesson’s quiz questions against it, and they leave the quiz until you approve them again.',
              okText: 'Put it live',
              cancelText: 'Not yet',
              onOk: () => approve.mutate(),
            })
          }
          disabled={busy || rewriting || dirty}
          title={dirty ? 'Save the draft first' : undefined}
        >
          Approve draft
        </Button>
        <Button
          onClick={() =>
            modal.confirm({
              title: 'Discard this draft?',
              content: 'The live text stays as it is.',
              okText: 'Discard',
              okButtonProps: { danger: true },
              cancelText: 'Keep it',
              onOk: () => discard.mutate(),
            })
          }
          disabled={busy || rewriting}
        >
          Discard draft
        </Button>
        <Button onClick={onCancel} disabled={busy}>
          Close
        </Button>
      </Actions>
    </form>
  );
}

/** Adds a lesson at the end of a module that is not live. Once the plan is approved it needs its text. */
export function AddLesson({ module, onSaved, onCancel, onDirty }) {
  const empty = { title: '', focus: '', content_md: '', key_points: '' };
  const [v, setV] = useState(empty);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const dirty = !same(v, empty);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  const set = (patch) => setV((cur) => ({ ...cur, ...patch }));
  const needsText = module.status === 'outline_approved';
  const id = (n) => `al-${module.id}-${n}`;

  const add = useMutation({
    mutationFn: async (body) => (await api.post(`/admin/modules/${module.id}/lessons`, body)).data.lesson,
    onMutate: () => setServerError(''),
    onSuccess: (lesson) => onSaved(lesson, `"${lesson.title}" is added at the end of the module.`),
    onError: (err) => setServerError(apiMessage(err, 'The lesson was not added.')),
  });

  const submit = (e) => {
    e.preventDefault();
    const text = v.content_md.trim();
    const keyPoints = toLines(v.key_points);
    const next = {};
    if (v.title.trim().length < 2) next.title = 'Give the lesson a title.';
    if (needsText && text.length < MIN_TEXT) next.content_md = `The plan is approved, so the AI will not write this lesson. Write at least ${MIN_TEXT} characters.`;
    else if (text && text.length < MIN_TEXT) next.content_md = `Write at least ${MIN_TEXT} characters, or leave it empty for the AI.`;
    if (keyPoints.some((k) => k.length < 2)) next.key_points = 'Each key point needs at least 2 characters.';
    setErrors(next);
    if (Object.keys(next).length) return;
    add.mutate({ title: v.title.trim(), focus: v.focus.trim(), ...(text ? { content_md: text, key_points: keyPoints } : {}) });
  };

  return (
    <form className="tq-box" onSubmit={submit} noValidate aria-label={`Add a lesson to ${module.title}`} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <h4 className="tq-h3">Add a lesson</h4>
      <Field label="Lesson title" htmlFor={id('title')} error={errors.title}>
        <input id={id('title')} className="tq-input" value={v.title} onChange={(e) => set({ title: e.target.value })} aria-invalid={!!errors.title} maxLength={200} autoFocus />
      </Field>
      <Field label="What it must cover" htmlFor={id('focus')} optional>
        <textarea id={id('focus')} className="tq-textarea" rows={3} value={v.focus} onChange={(e) => set({ focus: e.target.value })} maxLength={2000} />
      </Field>
      <TextField
        id={id('text')}
        value={v.content_md}
        onChange={(t) => set({ content_md: t })}
        error={errors.content_md}
        optional={!needsText}
        help={needsText ? 'The plan of this module is approved, so write the lesson here. It then waits for your approval.' : 'Leave it empty and the AI writes it when the plan is approved.'}
      />
      {v.content_md.trim() && (
        <Field label="Key points" htmlFor={id('kp')} optional help="One per line." error={errors.key_points}>
          <textarea id={id('kp')} className="tq-textarea" rows={3} value={v.key_points} onChange={(e) => set({ key_points: e.target.value })} />
        </Field>
      )}
      <ServerError text={serverError} />
      <Actions>
        <Button type="submit" kind="primary" disabled={add.isPending}>
          {add.isPending ? 'Adding…' : 'Add the lesson'}
        </Button>
        <Button onClick={onCancel} disabled={add.isPending}>
          Cancel
        </Button>
      </Actions>
    </form>
  );
}

/** Edits one lesson: by hand before the module is live, through a draft once it is. */
export default function LessonEditor(props) {
  return props.module.status === 'published' ? <LiveLesson {...props} /> : <LessonForm {...props} />;
}
