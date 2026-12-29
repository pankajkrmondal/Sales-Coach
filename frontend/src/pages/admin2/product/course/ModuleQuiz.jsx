import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import api from '../../../../services/api.js';
import { Band, Button, Pill, TextLink } from '../../../../tq/ui.jsx';
import QuestionEditor, { AddQuestion } from './QuestionEditor.jsx';
import Recheck from './Recheck.jsx';
import { apiMessage, canApproveQuestions, plural, QUESTION_ORDER, QUESTION_STATUS, QUIZ_SIZE, quizClosed } from './shared.js';

/**
 * F-19 step 3b: the quiz of one module in the Course view. The questions load only when it is opened.
 * Same query key as Review (['questions', moduleId]), so both stay in step.
 * G-06: the counts show without opening it, with a warning while learners cannot take the quiz; a link from another
 * screen (?view=course&quiz=<module id>) opens it.
 */

function summary(counts) {
  const total = QUESTION_ORDER.reduce((s, k) => s + (counts[k] || 0), 0);
  const parts = [plural(total, 'question')];
  if (counts.flagged) parts.push(`${counts.flagged} need${counts.flagged === 1 ? 's' : ''} a look`);
  if (counts.checked) parts.push(`${counts.checked} ready to approve`);
  if (counts.unverified) parts.push(`${counts.unverified} waiting for a check`);
  if (counts.verified) parts.push(`${counts.verified} in the quiz`);
  return parts.join(' · ');
}

export default function ModuleQuiz({ module, course, ctx }) {
  const { readOnly, editing, open, close, onSaved, setDirty, guard, stopEditing } = ctx;
  const { message, modal } = App.useApp();
  const queryClient = useQueryClient();
  const linked = ctx.openQuiz === module.id;
  const [shown, setShown] = useState(linked);
  const box = useRef(null);
  useEffect(() => {
    if (!linked) return;
    setShown(true);
    box.current?.scrollIntoView({ block: 'start' });
    box.current?.focus({ preventScroll: true });
  }, [linked]);
  const [showRetired, setShowRetired] = useState(false);
  const live = module.status === 'published';
  const canApprove = canApproveQuestions(module, course);
  const concepts = module.outline?.concepts || [];
  const lessons = module.lessons || [];
  const conceptName = (id) => concepts.find((c) => c.id === id)?.name || id;
  const lessonTitle = (id) => lessons.find((l) => l.id === id)?.title;
  const titleId = `quiz-${module.id}`;

  const key = ['questions', module.id];
  const q = useQuery({
    queryKey: key,
    queryFn: async () => (await api.get(`/admin/modules/${module.id}/questions`)).data,
    enabled: shown,
  });
  const refresh = () => {
    // The screens that say how many questions wait read the course again when they open
    queryClient.invalidateQueries({ queryKey: ['course'], refetchType: 'none' });
    return queryClient.invalidateQueries({ queryKey: key });
  };
  const fail = (fallback) => (err) => message.error(apiMessage(err, fallback));

  const setStatus = useMutation({
    mutationFn: ({ id, status }) => api.post(`/admin/questions/${id}/status`, { status }),
    onSuccess: (_r, { status }) => {
      message.success(status === 'verified' ? 'Question approved. It is in the quiz.' : 'Question retired. It has left the quiz.');
      return refresh();
    },
    onError: fail('The question was not changed.'),
  });
  const approveAll = useMutation({
    mutationFn: async () => (await api.post(`/admin/modules/${module.id}/questions/approve`)).data,
    onSuccess: (data) => {
      message.success(`${plural(data.approved, 'question')} approved. ${data.approved === 1 ? 'It is' : 'They are'} in the quiz.`);
      return refresh();
    },
    onError: fail('The questions were not approved.'),
  });
  const busy = setStatus.isPending || approveAll.isPending;

  const editingHere = (editing?.type === 'question' && editing.module === module.id) || (editing?.type === 'addQuestion' && editing.id === module.id);
  const hide = () =>
    guard(() => {
      if (editingHere) stopEditing();
      setShown(false);
    });

  const questions = q.data?.questions || [];
  const counts = q.data?.counts || module.question_counts || {};
  const active = questions.filter((x) => x.status !== 'retired');
  const retired = questions.filter((x) => x.status === 'retired');

  const confirmRetire = (question) =>
    guard(() =>
      modal.confirm({
        title: 'Retire this question?',
        content: `"${question.stem}" leaves the quiz for good. The module keeps its other questions.`,
        okText: 'Retire',
        okButtonProps: { danger: true },
        cancelText: 'Keep it',
        onOk: () => setStatus.mutateAsync({ id: question.id, status: 'retired' }).catch(() => {}),
      }),
    );
  const confirmApproveAll = () =>
    modal.confirm({
      title: `Approve ${plural(counts.checked, 'question')}?`,
      content: live ? 'Learners get them in the quiz at once.' : 'They go into the quiz when the module goes live.',
      okText: 'Approve',
      cancelText: 'Not yet',
      onOk: () => approveAll.mutateAsync().catch(() => {}),
    });

  const row = (question, { retiredRow } = {}) => {
    const [tone, label] = QUESTION_STATUS[question.status] || ['mist', question.status];
    const editingThis = editing?.type === 'question' && editing.id === question.id;
    const from = lessonTitle(question.lesson_id);
    const detail = [conceptName(question.concept_id), from && `Lesson: ${from}`, question.difficulty].filter(Boolean).join(' · ');
    return (
      <li key={question.id} className="tq-li p12 soft" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
        <div className="tq-qrow">
          <div className="tq-li-text">
            <span className="tq-li-title">{question.stem}</span>
            <span className="tq-li-detail">{detail}</span>
            {question.status === 'flagged' && question.check_notes && <span className="tq-li-detail" style={{ color: 'var(--tq-bad)' }}>{question.check_notes}</span>}
          </div>
          <span className="tq-qrow-side">
          <Pill tone={tone} sm>
            {label}
          </Pill>
          {!readOnly && !retiredRow && !editingThis && (
            <span style={{ display: 'flex', gap: 16, flex: 'none' }}>
              <TextLink onClick={() => open({ type: 'question', id: question.id, module: module.id })} aria-label={`Edit question: ${question.stem}`}>
                Edit
              </TextLink>
              {canApprove && question.status === 'checked' && (
                <TextLink onClick={() => setStatus.mutate({ id: question.id, status: 'verified' })} disabled={busy} aria-label={`Approve question: ${question.stem}`}>
                  Approve
                </TextLink>
              )}
              <TextLink onClick={() => confirmRetire(question)} disabled={busy} aria-label={`Retire question: ${question.stem}`}>
                Retire
              </TextLink>
            </span>
          )}
          </span>
        </div>
        {editingThis && (
          <QuestionEditor question={question} module={module} lessonTitle={from} canApprove={canApprove} onSaved={onSaved} onCancel={close} onDirty={setDirty} />
        )}
      </li>
    );
  };

  return (
    <section ref={box} tabIndex={-1} className="tq-box" aria-labelledby={titleId} style={{ display: 'flex', flexDirection: 'column', gap: 12, scrollMarginTop: 16, outline: 'none' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h4 id={titleId} className="tq-h3">
            Quiz
          </h4>
          {Object.keys(counts).length > 0 && <p className="tq-small">{summary(counts)}</p>}
        </div>
        <Button size="sm" onClick={() => (shown ? hide() : setShown(true))} aria-expanded={shown} aria-label={`${shown ? 'Hide' : 'Show'} the quiz of ${module.title}`}>
          {shown ? 'Hide the quiz' : 'Show the quiz'}
        </Button>
      </div>

      {quizClosed(module, counts) && (
        <Band tone="warn" icon="warn">
          <p>
            Learners cannot take this quiz now. It needs {QUIZ_SIZE} approved questions and has {counts.verified || 0}.
          </p>
        </Band>
      )}
      {shown && q.isLoading && <p className="tq-small" role="status">Loading the quiz…</p>}
      {shown && q.isError && (
        <p className="tq-error" role="alert">
          {apiMessage(q.error, 'The quiz could not be loaded.')}
        </p>
      )}

      {shown && q.data && (
        <>
          {!readOnly && (
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              {!(editing?.type === 'addQuestion' && editing.id === module.id) && (
                <Button size="sm" icon="plus" onClick={() => open({ type: 'addQuestion', id: module.id })}>
                  Add a question
                </Button>
              )}
              {canApprove && counts.checked > 0 && (
                <Button size="sm" kind="primary" onClick={confirmApproveAll} disabled={busy}>
                  {approveAll.isPending ? 'Approving…' : `Approve all ready (${counts.checked})`}
                </Button>
              )}
            </div>
          )}
          {!canApprove && counts.checked > 0 && <p className="tq-small">Questions can be approved once the module is live.</p>}

          {!readOnly && canApprove && <Recheck module={module} questions={active} onChecked={refresh} disabled={busy} />}

          {editing?.type === 'addQuestion' && editing.id === module.id && <AddQuestion module={module} onSaved={onSaved} onCancel={close} onDirty={setDirty} />}

          {active.length === 0 && <p className="tq-small">No quiz questions yet. The AI writes them once the lessons are written{readOnly ? '' : ', or add one by hand'}.</p>}

          {QUESTION_ORDER.map((status) => {
            const group = active.filter((x) => x.status === status);
            if (!group.length) return null;
            return (
              <div key={status} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <h5 className="tq-label" id={`${titleId}-${status}`}>
                  {QUESTION_STATUS[status][1]} ({group.length})
                </h5>
                <ul className="tq-list" aria-labelledby={`${titleId}-${status}`}>
                  {group.map((x) => row(x))}
                </ul>
              </div>
            );
          })}

          {retired.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div>
                <TextLink onClick={() => setShowRetired((s) => !s)} aria-expanded={showRetired}>
                  {showRetired ? 'Hide retired' : `Show retired (${retired.length})`}
                </TextLink>
              </div>
              {showRetired && (
                <ul className="tq-list" aria-label="Retired questions">
                  {retired.map((x) => row(x, { retiredRow: true }))}
                </ul>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
