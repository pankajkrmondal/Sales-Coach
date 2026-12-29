import { useState } from 'react';
import { App } from 'antd';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage } from '../../../services/api.js';
import { Bar, Button, Dot, Pill } from '../../../tq/ui.jsx';
import Dialog, { Confirm } from '../../../tq/Dialog.jsx';
import Icon from '../../../tq/icons.jsx';
import { isWritten, sourceCounts, total } from './sources.js';

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** One row of "Building …'s training". */
function Row({ state, title, detail, children }) {
  const cls = state === 'action' || state === 'working' ? state : undefined;
  return (
    <li className={cls}>
      <Dot state={state} />
      <div className="tq-build-text" style={cls ? { gap: 8 } : undefined}>
        {typeof title === 'string' ? <span className="tq-build-title" style={state === 'todo' ? { color: 'var(--tq-body)' } : undefined}>{title}</span> : title}
        {detail && <span className="tq-build-detail" style={state === 'action' ? { color: 'var(--tq-body)' } : undefined}>{detail}</span>}
        {children}
      </div>
    </li>
  );
}

/** A row that needs you: the plan to approve, or a step that stopped. */
function ActionRow({ title, pill, detail, children }) {
  return (
    <Row
      state="action"
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="tq-build-title" style={{ fontWeight: 700 }}>
            {title}
          </span>
          <Pill tone="warn">{pill}</Pill>
        </div>
      }
      detail={detail}
    >
      {children && <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 4 }}>{children}</div>}
    </Row>
  );
}

/** Build: laid out as in the prototype. Runs by itself, with one pause: the course plan. */
export default function BuildView({ product, setup, modules, goTo }) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [planOpen, setPlanOpen] = useState(false);
  const [stopOpen, setStopOpen] = useState(false); // 6B
  const [notStarted, setNotStarted] = useState('');

  const { stage, canEdit } = product;
  const problem = product.problem && { ...product.problem, error: notStarted || product.problem.error };
  const starting = product.step === 'add';
  const reading = starting || stage === 'reading';
  const planning = stage === 'planning';
  const planReady = stage === 'plan_ready';
  const writing = stage === 'writing';
  const done = !starting && product.step !== 'build';

  // 6B: the last run of the writing (academy.service.js). A stop waits for the lesson or quiz in progress.
  const run = setup.onboarding?.academy;
  const stopping = writing && !problem && !!run?.stop_requested;
  const youStopped = run?.state === 'stopped' && !!run.stop_requested;
  // Every lesson was written, but the run stopped before the last quiz
  const quizzesLeft = product.step === 'review' && run?.state === 'stopped';

  const n = modules.length;
  const tracks = [
    { id: 'product', name: 'Product knowledge', modules: modules.filter((m) => m.kind !== 'skills') },
    { id: 'sales', name: 'Sales', modules: modules.filter((m) => m.kind === 'skills') },
  ];
  const { pages, docs } = sourceCounts(setup);
  const objections = total(setup.counts.objections, ['rejected']);
  const buyers = total(setup.counts.personas, ['retired', 'auto']);
  const lessons = total(setup.counts.lessons, ['planned']);
  const written = modules.filter(isWritten).length;

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['product', product.id] }),
      queryClient.invalidateQueries({ queryKey: ['product-setup', product.id] }),
      queryClient.invalidateQueries({ queryKey: ['course', product.id] }),
      queryClient.invalidateQueries({ queryKey: ['tracks', product.program_id] }),
      queryClient.invalidateQueries({ queryKey: ['admin-products'] }),
    ]);

  // Starts the build, or carries on from the step that stopped
  const start = useMutation({
    mutationFn: () => api.post(`/admin/products/${product.id}/learning`),
    onSuccess: () => {
      setNotStarted('');
      return refresh();
    },
  });

  const approve = useMutation({
    mutationFn: async () => (await api.post(`/admin/programs/${product.program_id}/outline/approve`)).data,
    onSuccess: async ({ academy }) => {
      if (academy?.started) message.success('Course plan approved. The lessons and quizzes are being written now.');
      else {
        setNotStarted(academy?.reason || '');
        message.warning('Course plan approved, but the writing has not started.');
      }
      await refresh();
      setPlanOpen(false);
    },
  });

  const startButton = (label) => (
    <>
      {canEdit && (
        <Button kind="primary" onClick={() => start.mutate()} disabled={start.isPending}>
          {start.isPending ? 'Starting…' : label}
        </Button>
      )}
      {start.isError && (
        <p className="tq-error" role="alert">
          {errorMessage(start.error)}
        </p>
      )}
    </>
  );
  const stopped = (title) => (
    <ActionRow title={title} pill="Stopped" detail={problem.error}>
      {startButton('Try again')}
    </ActionRow>
  );

  const stop = async () => {
    await api.post(`/admin/programs/${product.program_id}/academy/stop`);
    setStopOpen(false);
    goTo('build'); // stay here: a stop near the end moves the product on to the review
    await refresh();
  };

  const readText = [
    product.website_url ? `${plural(pages, 'web page')} read` : 'No website',
    docs ? `${plural(docs, 'document')} read` : 'No documents added',
  ].join('. ');

  return (
    <div className="tq-wrap">
      <section className="tq-card" style={{ flex: '3 1 520px', gap: 4 }} aria-labelledby="build-h">
        <h2 id="build-h" className="tq-h2" style={{ margin: '0 0 8px' }}>
          {done ? `How ${product.name}'s training was built` : `Building ${product.name}'s training`}
        </h2>
        <ul className="tq-build">
          {starting ? (
            <ActionRow title="The build has not started" pill="Waiting for you" detail="The AI reads the website and documents, then writes a course plan for you to approve.">
              {startButton('Start the build')}
            </ActionRow>
          ) : reading && problem ? (
            stopped('Reading the website and documents')
          ) : (
            <Row
              state={reading ? 'working' : 'done'}
              title={reading ? 'Reading the website and documents' : 'Read the website and documents'}
              detail={reading ? `${pages || docs ? `${plural(pages, 'web page')} and ${plural(docs, 'document')} so far. ` : ''}This takes a few minutes.` : `${readText}.`}
            />
          )}
          <Row
            state={objections ? 'done' : 'todo'}
            title="Customers and their objections"
            detail={objections ? `${plural(objections, 'common objection')} drafted, each with a suggested answer. You approve them in the review.` : 'None drafted yet.'}
          />
          {planReady ? (
            <ActionRow
              title="Course plan ready for you"
              pill="Needs your review"
              detail={`${plural(n, 'module')}: ${tracks.filter((t) => t.modules.length).map((t) => `${t.modules.length} in ${t.name}`).join(', ')}. Approve it, then the AI writes the lessons and quizzes on its own.`}
            >
              <Button kind="primary" onClick={() => setPlanOpen(true)} style={{ padding: '0 18px' }}>
                Review the course plan
              </Button>
            </ActionRow>
          ) : planning && problem ? (
            stopped('Writing the course plan')
          ) : (
            <Row
              state={reading ? 'todo' : planning ? 'working' : 'done'}
              title={reading ? 'Course plan' : planning ? 'Writing the course plan' : 'Course plan approved'}
              detail={
                reading
                  ? 'Drafted after the reading. You approve it before any lesson is written.'
                  : planning
                    ? 'This takes a few minutes. You approve it before any lesson is written.'
                    : `${plural(n, 'module')}.`
              }
            />
          )}
          {writing && problem ? (
            youStopped ? (
              <ActionRow title="Writing the lessons and quizzes" pill="Stopped" detail={`You stopped it. ${written} of ${n} modules have their lessons, and they are kept.`}>
                {startButton('Continue writing')}
              </ActionRow>
            ) : (
              stopped('Writing the lessons and quizzes')
            )
          ) : writing ? (
            <Row
              state="working"
              title={<span className="tq-build-title">{written < n ? `Writing module ${written + 1} of ${n}` : 'Writing and checking the quizzes'}</span>}
            >
              <Bar percent={n ? (written / n) * 100 : 0} label="Modules with their lessons written" />
              <span className="tq-build-detail">
                {written} of {n} modules have their lessons. Each quiz question is checked against the product information. You can leave this page.
              </span>
              {stopping ? (
                <p className="tq-build-detail" role="status">
                  Stopping after the lesson or quiz in progress…
                </p>
              ) : (
                canEdit && (
                  <div>
                    <Button size="sm" onClick={() => setStopOpen(true)}>
                      Stop writing
                    </Button>
                  </div>
                )
              )}
            </Row>
          ) : quizzesLeft ? (
            <ActionRow
              title="The lessons are written, some quizzes may not be"
              pill="Stopped"
              detail={youStopped ? 'You stopped the writing. What is written is kept.' : run.stop_reason}
            >
              {startButton('Continue writing')}
            </ActionRow>
          ) : (
            <Row
              state={done ? 'done' : 'todo'}
              title="Lessons and quizzes"
              detail={done ? `${plural(lessons, 'lesson')} in ${plural(n, 'module')} written.` : 'Written after the plan is approved. Each quiz question is checked against the product information.'}
            />
          )}
          {/* RETIRED (G-03, 19 Dec 2026): with no buyers, detail was 'None yet. They are for practice and the certification call.' */}
          <Row
            state={buyers ? 'done' : 'todo'}
            title="AI buyers"
            detail={buyers ? `${plural(buyers, 'buyer')} for practice and the certification call. You try and approve them in the review.` : 'Built after you approve the customers and objections in the review.'}
          />
        </ul>
        {done && (
          <div style={{ marginTop: 12 }}>
            <Button kind={quizzesLeft && canEdit ? 'outline' : 'primary'} arrow onClick={() => goTo('review')}>
              Go to the review
            </Button>
          </div>
        )}
      </section>

      <aside style={{ flex: '1 1 280px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="tq-card" style={{ padding: '20px 24px', flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
          <Icon name="mail" size={20} stroke="var(--tq-muted)" style={{ marginTop: 2, flex: 'none' }} />
          <p className="tq-p">We email you when the course plan is ready, and again when the review is ready. You can leave this page.</p>
        </div>
      </aside>

      {stopOpen && (
        <Confirm
          title="Stop writing?"
          action="Stop writing"
          cancel="Keep writing"
          onClose={() => setStopOpen(false)}
          onAction={stop}
          affected="The AI finishes the lesson or quiz it is working on, then stops. It uses no more AI credit until you continue."
          kept="What is already written is kept."
        />
      )}

      <Dialog
        open={planOpen}
        title={`Course plan: ${plural(n, 'module')}`}
        onClose={() => setPlanOpen(false)}
        width={720}
        cancel={canEdit ? 'Not yet' : 'Close'}
        // F-19 step 3d: change the plan first, in Edit course; its "Approve plan" approves it there
        extra={
          canEdit && (
            <Button
              icon="pencil"
              onClick={() => {
                setPlanOpen(false);
                goTo('course');
              }}
              disabled={approve.isPending}
            >
              Edit the plan
            </Button>
          )
        }
        action={canEdit ? 'Approve course plan' : undefined}
        onAction={() => approve.mutate()}
        busy={approve.isPending}
      >
        <div className="tq-panel" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
          <p className="tq-p">Then the AI writes every lesson and quiz by itself and checks each question. We email you when the review is ready.</p>
          {approve.isError && (
            <p className="tq-error" role="alert">
              {errorMessage(approve.error)}
            </p>
          )}
          {tracks
            .filter((t) => t.modules.length)
            .map((track) => (
              <div key={track.id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="tq-eyebrow">{track.name} track</span>
                <ul className="tq-list">
                  {track.modules.map((m) => (
                    <li key={m.id} className="tq-li p12" style={{ alignItems: 'flex-start' }}>
                      <span className="tq-li-text">
                        <span style={{ fontSize: 'var(--tq-t-text)', fontWeight: 600 }}>
                          {modules.indexOf(m) + 1}. {m.title}
                        </span>
                        <span className="tq-li-detail">{[...m.lessons.map((l) => l.title), 'quiz'].join(' · ')}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
        </div>
      </Dialog>
    </div>
  );
}
