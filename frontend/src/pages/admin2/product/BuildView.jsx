import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import api from '../../../services/api.js';

function Dot({ state }) {
  const stateClass = {
    done: 'tq-dot-done',
    current: 'tq-dot-current',
    working: 'tq-dot-working',
    todo: 'tq-dot-todo',
  }[state] || 'tq-dot-todo';

  return <div className={`tq-dot ${stateClass}`} />;
}

function ProgressBar({ percent, label }) {
  return (
    <div className="tq-progress">
      <div className="tq-progress-bar">
        <div className="tq-progress-fill" style={{ width: `${percent}%` }} />
      </div>
      <span className="tq-progress-label">{label}</span>
    </div>
  );
}

function Row({ state, title, detail, children }) {
  return (
    <li className={`tq-build-row tq-build-row-${state}`}>
      <Dot state={state === 'todo' ? 'todo' : state} />
      <div className="tq-build-text">
        {typeof title === 'string' ? <span className="tq-build-title">{title}</span> : title}
        {detail && <span className="tq-build-detail">{detail}</span>}
        {children}
      </div>
    </li>
  );
}

function ApprovePlanModal({ open, onClose, onApprove, modules, tracks }) {
  if (!open) return null;

  return (
    <div className="tq-modal-overlay" onClick={onClose}>
      <div className="tq-modal" onClick={(e) => e.stopPropagation()}>
        <div className="tq-modal-header">
          <h2 className="tq-modal-title">Course plan: {modules?.length || 0} modules</h2>
          <button className="tq-modal-close" onClick={onClose}>×</button>
        </div>
        <div className="tq-modal-body">
          <p className="tq-p">
            Then the AI writes every lesson and quiz by itself and checks each question. We email you when the review is ready.
          </p>
          {tracks?.map((track) => (
            <div key={track.id} className="tq-track-section">
              <span className="tq-eyebrow">{track.name} track</span>
              <ul className="tq-list">
                {track.modules?.map((m) => (
                  <li key={m.id} className="tq-li">
                    <div className="tq-li-text">
                      <div className="tq-li-title">{m.title}</div>
                      <div className="tq-li-detail">{m.lessonCount} lessons · quiz</div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="tq-help">In the app you can rename, add or remove a module here before you approve.</p>
        </div>
        <div className="tq-modal-footer">
          <button className="tq-btn tq-btn-secondary" onClick={onClose}>Not yet</button>
          <button className="tq-btn tq-btn-primary" onClick={onApprove}>Approve course plan</button>
        </div>
      </div>
    </div>
  );
}

export default function BuildView({ product, setup, academy, stage, goTo, onApprove }) {
  const [planOpen, setPlanOpen] = useState(false);
  const programId = product?.program_id;

  // Mutation for approving the course plan
  const approvePlanMutation = useMutation({
    mutationFn: async () => {
      await api.post(`/admin/programs/${programId}/outline/approve`);
    },
    onSuccess: () => {
      setPlanOpen(false);
      onApprove?.();
    },
  });

  const modules = setup?.modules || [];
  const moduleCount = modules.length;
  const reading = stage === 'reading';
  const planReady = stage === 'plan_ready';
  const writing = stage === 'writing';
  const done = stage === 'done' || product?.step !== 'build';

  const written = modules.filter((m) => !['planned', 'writing'].includes(m?.status)).length;
  const inHand = Math.min(written + 1, moduleCount);
  const writeProgress = moduleCount > 0 ? (written / moduleCount) * 100 : 0;

  // Group modules by track (simple version; F-17 will have better track handling)
  const trackMap = {};
  modules.forEach((m) => {
    const track = m.track || 'other';
    if (!trackMap[track]) trackMap[track] = [];
    trackMap[track].push(m);
  });
  const tracks = Object.entries(trackMap).map(([id, mods]) => ({
    id,
    name: id === 'other' ? 'Main' : id,
    modules: mods,
  }));

  const docs = setup?.sources?.documents?.length || 0;
  const pages = setup?.sources?.pages || 0;
  const objections = setup?.objections?.count || 0;

  const byTrack = tracks.map((t) => `${t.modules.length} in ${t.name}`).join(', ');

  return (
    <div className="tq-wrap">
      <section className="tq-card" style={{ flex: '3 1 520px' }}>
        <h2 className="tq-h2">Building {product?.name}'s training</h2>
        <ul className="tq-build-list">
          <Row
            state={reading ? 'working' : 'done'}
            title={reading ? 'Reading the website and documents' : 'Read the website and documents'}
            detail={
              reading
                ? `Reading ${pages} web pages and ${docs} document${docs === 1 ? '' : 's'}. A few minutes.`
                : `${pages} web pages read. ${docs ? `${docs} document${docs === 1 ? '' : 's'} read.` : 'No documents added.'}`
            }
          />
          <Row
            state={reading ? 'todo' : 'done'}
            title="Learned the customers and their objections"
            detail={
              reading
                ? 'Drafted after the reading.'
                : `${objections} common objections drafted, each with a suggested answer. You approve them in the review.`
            }
          />
          {planReady ? (
            <Row
              state="action"
              title={
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span className="tq-build-title" style={{ fontWeight: 700 }}>
                    Course plan ready for you
                  </span>
                  <span className="tq-pill tq-pill-warn">Needs your review</span>
                </div>
              }
              detail={`${moduleCount} modules in ${tracks.length} learning track${tracks.length === 1 ? '' : 's'}: ${byTrack}. Approve it, or change it first. Then the AI writes the lessons and quizzes on its own.`}
            >
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 4 }}>
                <button className="tq-btn tq-btn-primary" onClick={() => setPlanOpen(true)}>
                  Review the course plan
                </button>
              </div>
            </Row>
          ) : (
            <Row
              state={reading ? 'todo' : 'done'}
              title={reading ? 'Course plan' : 'Course plan approved'}
              detail={reading ? 'Drafted after the reading. You approve it before any lesson is written.' : `${moduleCount} modules.`}
            />
          )}
          {writing ? (
            <Row state="working" title={`Writing module ${inHand} of ${moduleCount}`}>
              <ProgressBar percent={writeProgress} label={`${written} of ${moduleCount} modules written and checked`} />
              <span className="tq-build-detail">
                Each quiz question is checked against the product information. You can leave this page.
              </span>
            </Row>
          ) : (
            <Row
              state={done ? 'done' : 'todo'}
              title="Lessons and quizzes"
              detail={
                done
                  ? `${moduleCount * 4} lessons and ${moduleCount * 40} quiz questions written and checked.`
                  : 'Written after the plan is approved. Each quiz question is checked against the product information.'
              }
            />
          )}
          <Row
            state={done ? 'done' : 'todo'}
            title="AI buyers"
            detail={
              done
                ? '5 buyers built from the objections, for practice and the certification call. You try and approve them in the review.'
                : '5 buyers for practice and the certification call, built from the approved objections.'
            }
          >
            {done && (
              <div style={{ marginTop: 12 }}>
                <button className="tq-btn tq-btn-primary" onClick={() => goTo('review')}>
                  Go to the review →
                </button>
              </div>
            )}
          </Row>
        </ul>
      </section>

      <aside style={{ flex: '1 1 280px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="tq-card" style={{ padding: '20px 24px', gap: 12 }}>
          <h2 className="tq-h2 md">Ask a colleague to review</h2>
          <p className="tq-p">This feature comes in a later release.</p>
        </div>
        <div className="tq-card" style={{ padding: '20px 24px', flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
          <span className="tq-icon">✉️</span>
          <p className="tq-p">We email you when the course plan is ready, and again when the review is ready. You can leave this page.</p>
        </div>
      </aside>

      <ApprovePlanModal
        open={planOpen}
        onClose={() => setPlanOpen(false)}
        onApprove={() => approvePlanMutation.mutate()}
        modules={modules}
        tracks={tracks}
      />
    </div>
  );
}
