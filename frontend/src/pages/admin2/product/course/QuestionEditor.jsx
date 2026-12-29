import { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import api from '../../../../services/api.js';
import { Band, Button, Field, SaveFirst } from '../../../../tq/ui.jsx';
import { apiMessage, BANNED_OPTION, same } from './shared.js';

/**
 * F-19 step 3b: edit or add one quiz question. Same rules as the server
 * (routes/index.js questionEdit / questionAdd, questionPool.service.js validateQuestions).
 * An edited or added question is "checked" and goes into the quiz only once approved.
 */

const LETTERS = ['A', 'B', 'C', 'D'];
const DIFFICULTY = [
  ['easy', 'Easy'],
  ['medium', 'Medium'],
  ['hard', 'Hard'],
];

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

function check(v, concepts) {
  const errors = {};
  const options = v.options.map((o) => o.trim());
  if (v.stem.trim().length < 15) errors.stem = 'Write the question: at least 15 characters.';
  if (options.some((o) => !o)) errors.options = 'Fill in every option.';
  else if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) errors.options = 'Each option must be different.';
  else if (options.some((o) => BANNED_OPTION.test(o))) errors.options = 'Do not use "all of the above" or "none of the above".';
  if (v.correct == null || v.correct < 0 || v.correct >= options.length) errors.correct = 'Choose the correct option.';
  if (v.explanation.trim().length < 5) errors.explanation = 'Write an explanation: at least 5 characters.';
  if (!concepts.some((c) => c.id === v.concept_id)) errors.concept_id = concepts.length ? 'Choose a concept.' : 'This module has no concepts. Add one with Edit on the module first.';
  return errors;
}

/** The fields both forms share. trueFalse: the two options are fixed. */
function QuestionFields({ idp, v, set, errors, concepts, trueFalse, disabled, children }) {
  const id = (n) => `${idp}-${n}`;
  const known = concepts.some((c) => c.id === v.concept_id);
  return (
    <>
      <Field label="Question" htmlFor={id('stem')} error={errors.stem}>
        <textarea id={id('stem')} className="tq-textarea" rows={3} value={v.stem} onChange={(e) => set({ stem: e.target.value })} aria-invalid={!!errors.stem} maxLength={2000} disabled={disabled} />
      </Field>

      {children}

      <fieldset className="tq-field" style={{ border: 0, padding: 0, margin: 0 }} aria-describedby={errors.options || errors.correct ? id('opt-err') : undefined}>
        <legend className="tq-label">Options, with the correct one chosen</legend>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {v.options.map((o, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input
                type="radio"
                name={id('correct')}
                id={id(`c${i}`)}
                checked={v.correct === i}
                onChange={() => set({ correct: i })}
                aria-label={`Option ${LETTERS[i]} is correct`}
                disabled={disabled}
                style={{ width: 18, height: 18, flex: 'none' }}
              />
              <span aria-hidden="true" style={{ width: 16, fontWeight: 600 }}>
                {LETTERS[i]}
              </span>
              {trueFalse ? (
                <span>{o}</span>
              ) : (
                <input
                  className="tq-input"
                  style={{ flex: 1 }}
                  value={o}
                  onChange={(e) => set({ options: v.options.map((x, j) => (j === i ? e.target.value : x)) })}
                  aria-label={`Option ${LETTERS[i]}`}
                  aria-invalid={!!errors.options}
                  maxLength={500}
                  disabled={disabled}
                />
              )}
            </div>
          ))}
        </div>
        <div id={id('opt-err')}>
          {errors.options && (
            <p className="tq-error" role="alert">
              {errors.options}
            </p>
          )}
          {errors.correct && (
            <p className="tq-error" role="alert">
              {errors.correct}
            </p>
          )}
        </div>
      </fieldset>

      <Field label="Explanation" htmlFor={id('expl')} help="Learners see it after they answer." error={errors.explanation}>
        <textarea id={id('expl')} className="tq-textarea" rows={3} value={v.explanation} onChange={(e) => set({ explanation: e.target.value })} aria-invalid={!!errors.explanation} maxLength={2000} disabled={disabled} />
      </Field>

      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <Field label="Concept" htmlFor={id('concept')} error={errors.concept_id} style={{ flex: '1 1 240px' }}>
          <select id={id('concept')} className="tq-select" value={v.concept_id} onChange={(e) => set({ concept_id: e.target.value })} aria-invalid={!!errors.concept_id} disabled={disabled}>
            <option value="">Choose a concept</option>
            {!known && v.concept_id && <option value={v.concept_id}>{v.concept_id} (no longer in the module plan)</option>}
            {concepts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name || c.id}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Difficulty" htmlFor={id('diff')} style={{ flex: '0 1 160px' }}>
          <select id={id('diff')} className="tq-select" value={v.difficulty} onChange={(e) => set({ difficulty: e.target.value })} disabled={disabled}>
            {DIFFICULTY.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </>
  );
}

/**
 * Edits every field of one question. After Save it stays open so the question can be approved.
 * savedText: the message after a save when the question cannot be approved yet (Review says it goes with the module).
 */
export default function QuestionEditor({ question, module, lessonTitle, canApprove, savedText, onSaved, onCancel, onDirty }) {
  const concepts = module.outline?.concepts || [];
  const trueFalse = question.type === 'true_false';
  const initial = useMemo(
    () => ({
      stem: question.stem,
      options: [...question.options],
      correct: question.options.indexOf(question.correct_option_text),
      explanation: question.explanation || '',
      concept_id: question.concept_id || '',
      difficulty: question.difficulty || 'medium',
    }),
    // By value: a refetch with the same question must not reset what is being typed
    [question.stem, JSON.stringify(question.options), question.correct_option_text, question.explanation, question.concept_id, question.difficulty], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  useEffect(() => setV(initial), [initial]);
  const dirty = !same(v, initial);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  const set = (patch) => setV((cur) => ({ ...cur, ...patch }));

  const save = useMutation({
    mutationFn: async (body) => (await api.patch(`/admin/questions/${question.id}`, body)).data.question,
    onMutate: () => setServerError(''),
    onSuccess: (saved) =>
      onSaved(saved, canApprove ? 'Saved. Approve it to put it in the quiz.' : savedText || 'Saved. It can be approved once the module is live.', { keepOpen: canApprove }),
    onError: (err) => setServerError(apiMessage(err, 'The question was not saved.')),
  });
  const approve = useMutation({
    mutationFn: async () => (await api.post(`/admin/questions/${question.id}/status`, { status: 'verified' })).data.question,
    onMutate: () => setServerError(''),
    onSuccess: (saved) => onSaved(saved, 'Question approved. It is in the quiz.'),
    onError: (err) => setServerError(apiMessage(err, 'The question was not approved.')),
  });

  const submit = (e) => {
    e.preventDefault();
    const next = check(v, concepts);
    setErrors(next);
    if (Object.keys(next).length) return;
    const options = v.options.map((o) => o.trim());
    const body = {};
    if (v.stem !== initial.stem) body.stem = v.stem.trim();
    // The answer is checked against the options, so a change to either sends both
    if (!same(v.options, initial.options) || v.correct !== initial.correct) {
      body.options = options;
      body.correct_option_text = options[v.correct];
    }
    if (v.explanation !== initial.explanation) body.explanation = v.explanation.trim();
    if (v.concept_id !== initial.concept_id) body.concept_id = v.concept_id;
    if (v.difficulty !== initial.difficulty) body.difficulty = v.difficulty;
    save.mutate(body);
  };

  const busy = save.isPending || approve.isPending;
  return (
    <form className="tq-box" onSubmit={submit} noValidate aria-label="Edit question" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {question.status === 'flagged' && question.check_notes && (
        <Band tone="warn" icon="warn">
          The check found: {question.check_notes}
        </Band>
      )}
      {question.status === 'verified' && <Band>This question is in the quiz. A change takes it out until you approve it again.</Band>}
      {lessonTitle && <p className="tq-small">From the lesson "{lessonTitle}".</p>}
      <QuestionFields idp={`qe-${question.id}`} v={v} set={set} errors={errors} concepts={concepts} trueFalse={trueFalse} disabled={busy} />
      <ServerError text={serverError} />
      <Actions>
        <Button type="submit" kind="primary" disabled={busy || !dirty}>
          {save.isPending ? 'Saving…' : 'Save question'}
        </Button>
        {canApprove && question.status === 'checked' && (
          <Button onClick={() => approve.mutate()} disabled={busy || dirty}>
            {approve.isPending ? 'Approving…' : 'Approve question'}
          </Button>
        )}
        <Button onClick={onCancel} disabled={busy}>
          Close
        </Button>
        <SaveFirst show={dirty && canApprove && question.status === 'checked'} />
      </Actions>
    </form>
  );
}

/** Adds a question by hand, with four options. It starts as "Ready to approve". */
export function AddQuestion({ module, onSaved, onCancel, onDirty }) {
  const concepts = module.outline?.concepts || [];
  const lessons = (module.lessons || []).filter((l) => l.status === 'approved');
  const empty = useMemo(
    () => ({ stem: '', options: ['', '', '', ''], correct: null, explanation: '', concept_id: concepts.length === 1 ? concepts[0].id : '', difficulty: 'medium', lesson_id: '' }),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const [v, setV] = useState(empty);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const dirty = !same(v, empty);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  const set = (patch) => setV((cur) => ({ ...cur, ...patch }));
  const idp = `qa-${module.id}`;

  const add = useMutation({
    mutationFn: async (body) => (await api.post(`/admin/modules/${module.id}/questions`, body)).data.question,
    onMutate: () => setServerError(''),
    onSuccess: (q) => onSaved(q, 'Question added. Approve it to put it in the quiz.'),
    onError: (err) => setServerError(apiMessage(err, 'The question was not added.')),
  });

  // 6B: the AI proposes the four options, the answer and the explanation from the approved lessons. Nothing is saved.
  const [found, setFound] = useState(null); // { filled, problem }
  const known = v.correct == null ? '' : v.options[v.correct].trim(); // the right answer, when the admin gave it
  const suggest = useMutation({
    mutationFn: async () =>
      (await api.post(
        `/admin/modules/${module.id}/questions/suggest`,
        { stem: v.stem.trim(), ...(known ? { correct_answer: known } : {}), ...(v.lesson_id ? { lesson_id: v.lesson_id } : {}) },
        { timeout: 120_000 },
      )).data.suggestion,
    onMutate: () => {
      setServerError('');
      setFound(null);
    },
    onSuccess: (s) => {
      const filled = !!s.options?.length;
      setFound({ filled, problem: s.problem || '' });
      if (!filled) return;
      const options = [...s.options, '', '', '', ''].slice(0, 4);
      const correct = options.indexOf(s.correct_option_text);
      setErrors({});
      set({
        options,
        correct: s.correct_option_text && correct >= 0 ? correct : null,
        explanation: s.explanation || '',
        concept_id: s.concept_id || v.concept_id,
        difficulty: s.difficulty || v.difficulty,
      });
    },
    onError: (err) => setServerError(apiMessage(err, 'The AI could not suggest options.')),
  });
  const askAI = () => {
    if (v.stem.trim().length < 15) return setErrors({ stem: 'Write the question first: at least 15 characters.' });
    setErrors({});
    suggest.mutate();
  };
  const busy = add.isPending || suggest.isPending;

  const submit = (e) => {
    e.preventDefault();
    const next = check(v, concepts);
    setErrors(next);
    if (Object.keys(next).length) return;
    const options = v.options.map((o) => o.trim());
    add.mutate({
      stem: v.stem.trim(),
      options,
      correct_option_text: options[v.correct],
      explanation: v.explanation.trim(),
      concept_id: v.concept_id,
      difficulty: v.difficulty,
      ...(v.lesson_id ? { lesson_id: v.lesson_id } : {}),
    });
  };

  return (
    <form className="tq-box" onSubmit={submit} noValidate aria-label={`Add a question to ${module.title}`} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <h4 className="tq-h3">Add a question</h4>
      <QuestionFields idp={idp} v={v} set={set} errors={errors} concepts={concepts} disabled={busy}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
          <Button size="sm" onClick={askAI} loading={suggest.isPending} disabled={busy || !lessons.length}>
            Suggest options with AI
          </Button>
          <p className="tq-help">
            {lessons.length
              ? 'The AI fills in the options and the explanation from the approved lessons. If you know the right answer, type it as an option and choose it first.'
              : 'The AI can suggest options once a lesson of this module is approved.'}
          </p>
          {suggest.isPending && (
            <p className="tq-small" role="status">
              The AI is writing the options. This can take a minute.
            </p>
          )}
          {found?.problem && (
            <Band tone="warn" icon="warn">
              The lessons do not fully answer this question. {found.problem}
            </Band>
          )}
          {found?.filled && (
            <p className="tq-small" role="status">
              The AI filled in the options. Check them, then add the question.
            </p>
          )}
        </div>
      </QuestionFields>
      {lessons.length > 0 && (
        <Field label="Lesson it comes from" htmlFor={`${idp}-lesson`} optional help="A learner who gets it wrong is sent back to this lesson. Only approved lessons are listed.">
          <select id={`${idp}-lesson`} className="tq-select" value={v.lesson_id} onChange={(e) => set({ lesson_id: e.target.value })} disabled={busy}>
            <option value="">No lesson</option>
            {lessons.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </select>
        </Field>
      )}
      <ServerError text={serverError} />
      <Actions>
        <Button type="submit" kind="primary" disabled={busy}>
          {add.isPending ? 'Adding…' : 'Add the question'}
        </Button>
        <Button onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </Actions>
    </form>
  );
}
