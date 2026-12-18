import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import api from '../../../services/api.js';
import Icon from '../../../tq/icons.jsx';
import Markdown from '../../../components/Markdown.jsx';
import { Band, Button, Card, Pill, TextLink } from '../../../tq/ui.jsx';
import { useAuth } from '../../../context/AuthContext.jsx';
import { AddModule } from './TracksView.jsx';
import ModuleEditor from './course/ModuleEditor.jsx';
import LessonEditor, { AddLesson } from './course/LessonEditor.jsx';
import ModuleQuiz from './course/ModuleQuiz.jsx';
import ObjectionList from './course/ObjectionList.jsx';
import BuyerList from './course/BuyerList.jsx';
import { apiMessage, LESSON_STATUS, MODULE_STATUS, TRACKS, trackOf } from './course/shared.js';

/**
 * F-19: Edit course (?view=course). Modules and lessons of both tracks: edit, add, move, delete.
 * Each module's quiz (step 3b): edit, add, approve, retire, re-check; loaded when opened.
 * The product's objections and AI buyers (step 3c): edit, approve, reject or retire; loaded when opened.
 * Read only while the AI is working, and for someone who cannot edit the product.
 * Adding and moving modules stays Super Admin only (F-17). Live modules keep their lessons and order.
 */

function MoveButtons({ label, upDisabled, downDisabled, onMove, disabled }) {
  return (
    <span className="tq-movebtns">
      <button type="button" className="tq-iconbtn" aria-label={`Move ${label} up`} disabled={disabled || upDisabled} onClick={() => onMove('up')}>
        <Icon name="up" size={16} />
      </button>
      <button type="button" className="tq-iconbtn" aria-label={`Move ${label} down`} disabled={disabled || downDisabled} onClick={() => onMove('down')}>
        <Icon name="down" size={16} />
      </button>
    </span>
  );
}

function lessonDetail(lesson) {
  const [, label] = LESSON_STATUS[lesson.status] || [null, lesson.status];
  const draft = lesson.revisions?.length ? ' · A draft change waits for approval' : '';
  return `${label}${draft}`;
}

function ModuleBlock({ module, n, first, last, prev, next, ctx }) {
  const { readOnly, isSuper, editing, open, close, onSaved, setDirty, move, remove } = ctx;
  const live = module.status === 'published';
  const [tone, label] = MODULE_STATUS[module.status] || ['mist', module.status];
  const lessons = module.lessons || [];
  const editingThis = editing?.type === 'module' && editing.id === module.id;
  const headingId = `mod-${module.id}`;

  return (
    <li className="tq-box" style={{ display: 'flex', flexDirection: 'column', gap: 12 }} aria-labelledby={headingId}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        {isSuper && !readOnly && (
          <MoveButtons
            label={module.title}
            upDisabled={first || live || prev?.status === 'published'}
            downDisabled={last || live || next?.status === 'published'}
            disabled={move.isPending}
            onMove={(direction) => move.mutate({ kind: 'modules', id: module.id, direction })}
          />
        )}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h3 id={headingId} className="tq-h3">
              {n}. {module.title}
            </h3>
            <Pill tone={tone} sm>
              {label}
            </Pill>
          </div>
          {module.outline?.summary && <p className="tq-small">{module.outline.summary}</p>}
        </div>
        {!readOnly && !editingThis && (
          <span style={{ display: 'flex', gap: 16, flex: 'none' }}>
            <TextLink onClick={() => open({ type: 'module', id: module.id })} aria-label={`Edit module ${module.title}`}>
              Edit
            </TextLink>
            {!live && (
              <TextLink onClick={() => remove({ kind: 'module', item: module, lessons: lessons.length })} aria-label={`Delete module ${module.title}`}>
                Delete
              </TextLink>
            )}
          </span>
        )}
      </div>

      {editingThis && <ModuleEditor module={module} onSaved={onSaved} onCancel={close} onDirty={setDirty} />}

      <ul className="tq-list" aria-label={`Lessons of ${module.title}`}>
        {lessons.map((lesson, i) => {
          const editingLesson = editing?.type === 'lesson' && editing.id === lesson.id;
          return (
            <li key={lesson.id} className="tq-li p12 soft" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {!readOnly && !live && (
                  <MoveButtons
                    label={lesson.title}
                    upDisabled={i === 0}
                    downDisabled={i === lessons.length - 1}
                    disabled={move.isPending}
                    onMove={(direction) => move.mutate({ kind: 'lessons', id: lesson.id, direction })}
                  />
                )}
                <div className="tq-li-text" style={{ flex: 1 }}>
                  <span className="tq-li-title">
                    {n}.{i + 1} {lesson.title}
                  </span>
                  <span className="tq-li-detail">{lessonDetail(lesson)}</span>
                </div>
                {!editingLesson && (
                  <span style={{ display: 'flex', gap: 16, flex: 'none' }}>
                    <TextLink onClick={() => open({ type: 'lesson', id: lesson.id })} aria-label={`${readOnly ? 'Read' : 'Edit'} lesson ${lesson.title}`}>
                      {readOnly ? 'Read' : 'Edit'}
                    </TextLink>
                    {!readOnly && !live && (
                      <TextLink onClick={() => remove({ kind: 'lesson', item: lesson })} aria-label={`Delete lesson ${lesson.title}`}>
                        Delete
                      </TextLink>
                    )}
                  </span>
                )}
              </div>
              {editingLesson &&
                (readOnly ? (
                  <ReadLesson lesson={lesson} onClose={close} />
                ) : (
                  <LessonEditor lesson={lesson} module={module} onSaved={onSaved} onCancel={close} onDirty={setDirty} />
                ))}
            </li>
          );
        })}
      </ul>

      {!readOnly && !live && (editing?.type === 'addLesson' && editing.id === module.id ? (
        <AddLesson module={module} onSaved={onSaved} onCancel={close} onDirty={setDirty} />
      ) : (
        <div>
          <Button size="sm" icon="plus" onClick={() => open({ type: 'addLesson', id: module.id })}>
            Add a lesson
          </Button>
        </div>
      ))}

      <ModuleQuiz module={module} course={ctx.course} ctx={ctx} />
    </li>
  );
}

function ReadLesson({ lesson, onClose }) {
  return (
    <div className="tq-box" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {lesson.content_md?.trim() ? <Markdown>{lesson.content_md}</Markdown> : <p className="tq-small">Not written yet.</p>}
      <div>
        <Button onClick={onClose}>Close</Button>
      </div>
    </div>
  );
}

export default function CourseView({ product, course, refetch }) {
  const { user } = useAuth();
  const { message, modal } = App.useApp();
  const queryClient = useQueryClient();
  const programId = product.program_id;
  const isSuper = user?.role === 'super_admin';
  const readOnly = !product.canEdit || product.busy;
  const modules = course?.modules || [];

  const [editing, setEditing] = useState(null); // { type: module | lesson | addLesson | addModule | question | addQuestion, id }
  const dirtyRef = useRef(false);
  const setDirty = useCallback((d) => {
    dirtyRef.current = d;
  }, []);

  // Leaving the page with unsaved changes asks the browser's own question
  useEffect(() => {
    const warn = (e) => {
      if (!dirtyRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const guard = (then) => {
    if (!dirtyRef.current) return then();
    modal.confirm({
      title: 'Leave without saving?',
      content: 'Your changes are not saved yet.',
      okText: 'Leave without saving',
      cancelText: 'Keep editing',
      onOk: () => {
        dirtyRef.current = false;
        then();
      },
    });
  };
  const open = (next) => guard(() => setEditing(next));
  const close = () => guard(() => setEditing(null));
  const stopEditing = () => setEditing(null); // only inside guard()

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['tracks', programId] }),
      queryClient.invalidateQueries({ queryKey: ['review', product.id] }),
      queryClient.invalidateQueries({ queryKey: ['questions'] }), // only open quizzes (and Review's) refetch
      queryClient.invalidateQueries({ queryKey: ['objections', product.id] }),
      queryClient.invalidateQueries({ queryKey: ['buyers', product.id] }),
      refetch(),
    ]);

  /** Every editor reports here. keepOpen: the editor stays open (a lesson draft, a lesson waiting for Approve). */
  const onSaved = async (_saved, text, { keepOpen } = {}) => {
    dirtyRef.current = false;
    if (!keepOpen) setEditing(null);
    message.success(text);
    await refresh();
  };

  const move = useMutation({
    mutationFn: ({ kind, id, direction }) => api.post(`/admin/${kind}/${id}/move`, { direction }),
    onSuccess: refresh,
    onError: (err) => message.error(apiMessage(err, 'It could not be moved.')),
  });
  const del = useMutation({
    mutationFn: ({ kind, id }) => api.delete(`/admin/${kind === 'module' ? 'modules' : 'lessons'}/${id}`),
    onSuccess: (res, { kind, title }) => {
      const retired = res.data?.retiredQuestions;
      message.success(`"${title}" is deleted.${retired ? ` ${retired} quiz question${retired === 1 ? ' is' : 's are'} retired with it.` : ''}`);
      setEditing(null);
      return refresh();
    },
    onError: (err) => message.error(apiMessage(err, 'It could not be deleted.')),
  });
  const remove = ({ kind, item, lessons }) =>
    guard(() =>
      modal.confirm({
        title: `Delete ${kind} "${item.title}"?`,
        content:
          kind === 'module'
            ? `Its ${lessons} lesson${lessons === 1 ? '' : 's'} and quiz questions are deleted too. This cannot be undone.`
            : 'Its quiz questions are retired. This cannot be undone.',
        okText: `Delete ${kind}`,
        okButtonProps: { danger: true },
        cancelText: 'Keep it',
        onOk: () => del.mutateAsync({ kind, id: item.id, title: item.title }).catch(() => {}),
      }),
    );

  const drafts = modules.filter((m) => m.status === 'draft');
  const approvePlan = useMutation({
    mutationFn: async () => (await api.post(`/admin/programs/${programId}/outline/approve`)).data,
    onSuccess: (data) => {
      const started = data.academy?.started;
      message.success(started ? 'Plan approved. The AI is writing the lessons that have no text yet.' : 'Plan approved.');
      if (data.academy && !data.academy.started && data.academy.reason) message.warning(data.academy.reason);
      return refresh();
    },
    onError: (err) => message.error(apiMessage(err, 'The plan was not approved.')),
  });

  const ctx = { readOnly, isSuper, editing, open, close, onSaved, setDirty, move, remove, guard, stopEditing, course };

  if (!modules.length) {
    return (
      <Card title="Course" aria-labelledby="course-h">
        <p className="tq-small">There is no course plan yet. It appears here once the AI has written it.</p>
      </Card>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {readOnly && (
        <Band>
          {product.busy
            ? 'The AI is working on this course. You can read it now and change it when the AI has finished.'
            : 'You can read this course. Only the company that owns the product, or a Super Admin, can change it.'}
        </Band>
      )}
      {!readOnly && drafts.length > 0 && (
        <Band tone="warn" icon="warn">
          <span>
            {drafts.length === 1 ? `"${drafts[0].title}" has a plan` : `${drafts.length} modules have a plan`} that is not approved yet. Learners see a module only after
            its plan, its lessons and its quiz are approved.
          </span>
          <div>
            <Button kind="primary" size="sm" onClick={() => approvePlan.mutate()} disabled={approvePlan.isPending}>
              {approvePlan.isPending ? 'Approving…' : 'Approve plan'}
            </Button>
          </div>
        </Band>
      )}

      {TRACKS.map((track) => {
        const mods = modules.filter((m) => trackOf(m.kind) === track.id);
        const addingHere = editing?.type === 'addModule' && editing.id === track.id;
        return (
          <Card
            key={track.id}
            title={`${track.name} track`}
            dim={`${mods.length} module${mods.length === 1 ? '' : 's'}`}
            aria-labelledby={`track-${track.id}`}
            extra={
              isSuper &&
              !readOnly &&
              !addingHere && (
                <Button size="sm" icon="plus" onClick={() => open({ type: 'addModule', id: track.id })}>
                  Add a module
                </Button>
              )
            }
          >
            {addingHere && <AddModule programId={programId} kind={track.kind} onDone={() => setEditing(null)} onAdded={refresh} />}
            {mods.length ? (
              <ol className="tq-list" style={{ gap: 12 }} aria-label={`Modules of the ${track.name} track`}>
                {mods.map((m, i) => (
                  <ModuleBlock key={m.id} module={m} n={i + 1} first={i === 0} last={i === mods.length - 1} prev={mods[i - 1]} next={mods[i + 1]} ctx={ctx} />
                ))}
              </ol>
            ) : (
              <p className="tq-small">This track has no modules yet.</p>
            )}
          </Card>
        );
      })}
      <p className="tq-small">
        A new module goes at the end of its track. Modules open in order, so learners who had finished get one more to do. A live module keeps its lessons and its place.
      </p>
      <ObjectionList product={product} ctx={ctx} />
      <BuyerList product={product} ctx={ctx} />
    </div>
  );
}
