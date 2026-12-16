import { useState } from 'react';
import { App, Modal } from 'antd';
import { useProto } from '../../store.jsx';
import { productTracks } from '../../selectors.js';
import { Bar, Button, Dot, Pill } from '../../ui.jsx';
import Icon from '../../icons.jsx';

/** One row of "Building …'s training". */
function Row({ state, title, detail, children }) {
  const cls = state === 'action' ? 'action' : state === 'working' ? 'working' : undefined;
  return (
    <li className={cls}>
      <Dot state={state === 'todo' ? 'todo' : state} />
      <div className="tq-build-text" style={state === 'action' || state === 'working' ? { gap: 8 } : undefined}>
        {typeof title === 'string' ? <span className="tq-build-title" style={state === 'todo' ? { color: '#222222' } : undefined}>{title}</span> : title}
        {detail && <span className="tq-build-detail" style={state === 'action' ? { color: '#222222' } : undefined}>{detail}</span>}
        {children}
      </div>
    </li>
  );
}

/** Build: the AdminBuild board. Runs by itself, with one pause: the course plan. */
export default function BuildView({ product, goTo }) {
  const { act } = useProto();
  const { message } = App.useApp();
  const [planOpen, setPlanOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');

  const n = product.modules.length;
  // The plan lists its modules by learning track: "13 in Product knowledge, 2 in Sales"
  const tracks = productTracks(product).map((t) => ({ ...t, modules: product.modules.filter((m) => m.track === t.id) }));
  const byTrack = tracks.map((t) => `${t.modules.length} in ${t.name}`).join(', ');
  const docs = product.sources.documents.length;
  const objections = product.objections ?? 96;
  const written = product.modules.filter((m) => !['planned', 'writing'].includes(m.status)).length;
  // Modules are written in order, so the one in hand is the next after those finished (the same
  // number as the step tracker, also between two build steps when none is marked "writing")
  const inHand = Math.min(written + 1, n);
  const { stage } = product;
  const reading = stage === 'reading';
  const planReady = stage === 'plan_ready';
  const writing = stage === 'writing';
  const done = stage === 'done' || product.step !== 'build';

  const invite = () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError('Enter an email address, such as name@company.com');
      return;
    }
    setEmailError('');
    act('REVIEW_INVITE', { productId: product.id, email: email.trim() });
    message.success(`Invitation sent to ${email.trim()}.`);
    setEmail('');
  };

  const approvePlan = () => {
    act('PLAN_APPROVE', { productId: product.id });
    setPlanOpen(false);
    message.success('Course plan approved. The lessons and quizzes are being written now.');
  };

  return (
    <div className="tq-wrap">
      <section className="tq-card" style={{ flex: '3 1 520px', gap: 4 }} aria-labelledby="build-h">
        <h2 id="build-h" className="tq-h2" style={{ margin: '0 0 8px' }}>
          Building {product.name}&apos;s training
        </h2>
        <ul className="tq-build">
          <Row
            state={reading ? 'working' : 'done'}
            title={reading ? 'Reading the website and documents' : 'Read the website and documents'}
            detail={
              reading
                ? `Reading ${product.website ? `${product.sources.pages} web pages` : 'no website'} and ${docs} document${docs === 1 ? '' : 's'}. A few minutes.`
                : `${product.website ? `${product.sources.pages} web pages read` : 'No website'}. ${docs ? `${docs} document${docs === 1 ? '' : 's'} read.` : 'No documents added.'}`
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
                  <Pill tone="warn">Needs your review</Pill>
                </div>
              }
              detail={`${n} modules in ${tracks.length} learning tracks: ${byTrack}. Approve it, or change it first. Then the AI writes the lessons and quizzes on its own.`}
            >
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 4 }}>
                <Button kind="primary" onClick={() => setPlanOpen(true)} style={{ padding: '0 18px' }}>
                  Review the course plan
                </Button>
              </div>
            </Row>
          ) : (
            <Row
              state={reading ? 'todo' : 'done'}
              title={reading ? 'Course plan' : 'Course plan approved'}
              detail={reading ? 'Drafted after the reading. You approve it before any lesson is written.' : `${n} modules.`}
            />
          )}
          {writing ? (
            <Row state="working" title={<span className="tq-build-title">Writing module {inHand} of {n}</span>}>
              <Bar percent={(written / n) * 100} label="Lessons and quizzes written" />
              <span className="tq-build-detail">
                {written} of {n} modules written and checked. Each quiz question is checked against the product information. You can leave this page.
              </span>
            </Row>
          ) : (
            <Row
              state={done ? 'done' : 'todo'}
              title="Lessons and quizzes"
              detail={
                done
                  ? `${n * 4} lessons and ${n * 40} quiz questions written and checked.`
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
                <Button kind="primary" arrow onClick={() => goTo('review')}>
                  Go to the review
                </Button>
              </div>
            )}
          </Row>
        </ul>
      </section>

      <aside style={{ flex: '1 1 280px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="tq-card p24" style={{ gap: 12 }}>
          <h2 className="tq-h2 md">Ask a colleague to review</h2>
          <p className="tq-p">They get a link to the review checklist only.</p>
          <label htmlFor="rv" className="tq-label" style={{ fontSize: 13 }}>
            Email
          </label>
          <input
            id="rv"
            className="tq-input"
            type="email"
            placeholder="name@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!emailError}
          />
          {emailError && (
            <p className="tq-error" role="alert">
              {emailError}
            </p>
          )}
          <Button onClick={invite} style={{ alignSelf: 'flex-start' }}>
            Send invitation
          </Button>
        </div>
        <div className="tq-card" style={{ padding: '20px 24px', flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
          <Icon name="mail" size={20} stroke="#5B5773" style={{ marginTop: 2 }} />
          <p className="tq-p">We email you when the course plan is ready, and again when the review is ready. You can leave this page.</p>
        </div>
      </aside>

      <Modal
        open={planOpen}
        title={`Course plan: ${n} modules`}
        onCancel={() => setPlanOpen(false)}
        width={720}
        footer={
          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <Button onClick={() => setPlanOpen(false)}>Not yet</Button>
            <Button kind="primary" onClick={approvePlan}>
              Approve course plan
            </Button>
          </div>
        }
      >
        <div className="tq-panel" style={{ gap: 16, maxHeight: '60vh', overflowY: 'auto' }}>
          <p className="tq-p">Then the AI writes every lesson and quiz by itself and checks each question. We email you when the review is ready.</p>
          {tracks.map((track) => (
            <div key={track.id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="tq-eyebrow">{track.name} track</span>
              <ul className="tq-list">
                {track.modules
                  .map((m) => (
                    <li key={m.n} className="tq-li p12" style={{ alignItems: 'flex-start' }}>
                      <span className="tq-li-text">
                        <span style={{ fontSize: 14, fontWeight: 600 }}>
                          {m.n}. {m.title}
                        </span>
                        <span className="tq-li-detail">{m.lessons.join(' · ')} · quiz</span>
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
          <p className="tq-help">In the app you can rename, add or remove a module here before you approve.</p>
        </div>
      </Modal>
    </div>
  );
}
