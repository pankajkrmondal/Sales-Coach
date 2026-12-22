import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { App, Modal } from 'antd';
import dayjs from 'dayjs';
import { useProto } from '../../store.jsx';
import { BUYERS, quizFor } from '../../data.js';
// Retired by G-07 step 6: import { Avatar, Band, Bar, Button, Pill, TextLink } from '../../ui.jsx';
import { ArrowLink, Avatar, Band, Bar, Button, Pill, TextLink } from '../../ui.jsx';
import Icon from '../../icons.jsx';
import { lessonBlocks, productTracks, reviewParts, rolePath, trackOf } from '../../selectors.js';
import { roleOfBuyer } from '../../roleplayData.js';
import LessonBody from '../learner/LessonBody.jsx';

const STATUS = {
  live: ['good', 'Live'],
  approved: ['good', 'Approved'],
  review: ['warn', 'Needs your review'],
  writing: ['new', 'Being written'],
  planned: ['new', 'Not written yet'],
};

const OBJECTIONS = [
  ['"We already track time in spreadsheets."', 'Ask how long the team spends filling them in and checking them.'],
  ['"Staff will feel watched."', 'Explain what is recorded, who sees it, and that people see their own data.'],
  ['"It costs too much."', 'Work out the hours saved and the billing it recovers for a team their size.'],
];

/** Review: the AdminReview board. One checklist on the right, the part being reviewed on the left. */
export default function ReviewView({ product, moduleN, setModule, goTo }) {
  const { act } = useProto();
  const { message, modal } = App.useApp();
  const navigate = useNavigate();
  const modules = product.modules;
  const toReview = modules.filter((m) => m.status === 'review');
  const firstPart = toReview.length ? 'modules' : !product.objectionsApproved ? 'objections' : !product.buyersApproved ? 'buyers' : 'modules';
  const [part, setPart] = useState(moduleN ? 'modules' : firstPart);
  const [fixing, setFixing] = useState(null);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState('');
  const [showQuestions, setShowQuestions] = useState(false);
  const [preview, setPreview] = useState(null);

  if (product.step === 'build') {
    return (
      <Band>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <p>The review opens when the build has finished. We email you when it is ready.</p>
          <Button size="sm" w6 onClick={() => goTo('build')}>
            See the build
          </Button>
        </div>
      </Band>
    );
  }

  const selected = modules.find((m) => m.n === moduleN) ?? toReview[0] ?? modules[0];
  const isLive = product.step === 'live';
  const approvedCount = modules.filter((m) => m.status === 'approved' || m.status === 'live').length;
  const parts = reviewParts(product);
  const objections = product.objections ?? 96;
  const since = modules.map((m) => m.readyAt).filter(Boolean).sort()[0];
  const passed = selected.questions - selected.flagged.length;
  const nextModule = toReview.find((m) => m.n !== selected.n);
  const [tone, label] = STATUS[selected.status];

  const approve = () => {
    act('MODULE_APPROVE', { productId: product.id, n: selected.n });
    message.success(isLive ? `Module ${selected.n} is live to learners now.` : `Module ${selected.n} approved.`);
    if (nextModule) setModule(nextModule.n);
  };

  const remove = (f) =>
    modal.confirm({
      title: 'Remove this question?',
      content: `"${f.text}" leaves the quiz for good. The module keeps its other questions.`,
      okText: 'Remove',
      cancelText: 'Keep it',
      onOk: () => {
        act('QUESTION_REMOVE', { productId: product.id, n: selected.n, id: f.id });
        message.success('Question removed.');
      },
    });

  const checklist = [
    { key: 'plan', title: '1. Course plan', pill: ['good', 'Approved'], note: `${modules.length} modules` },
    {
      key: 'objections',
      title: '2. Customers and objections',
      pill: product.objectionsApproved ? ['good', 'Approved'] : ['warn', 'Needs your review'],
      note: `${objections} objections with answers`,
    },
    {
      key: 'modules',
      title: '3. Lessons and quizzes',
      pill: toReview.length ? ['warn', 'Needs your review'] : ['good', 'Approved'],
      note: `${approvedCount} of ${modules.length} modules approved`,
    },
    {
      key: 'buyers',
      title: '4. AI buyers',
      pill: product.buyersApproved ? ['good', 'Approved'] : ['info', 'Ready to approve'],
      note: '5 buyers · try each in a test call',
    },
  ];

  return (
    <>
      {product.step === 'ready' && (
        <Band>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <p>
              <strong>All 4 parts are approved.</strong> Set the rules and choose who learns it, then go live.
            </p>
            <Button kind="primary" size="sm" arrow onClick={() => goTo('golive')}>
              Go to Go live
            </Button>
          </div>
        </Band>
      )}

      <div className="tq-wrap">
        <section className="tq-card" style={{ flex: '3 1 520px', gap: 20 }} aria-live="polite">
          {part === 'modules' && (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                {/* The board's eyebrow line; the small module picker on its right is the one addition */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <p className="tq-crumb">
                    Module {selected.n} of {modules.length} · {trackOf(product, selected.track)?.name ?? 'Product knowledge'} track
                  </p>
                  <select
                    id="rv-module"
                    aria-label="Module to review"
                    className="tq-select sm"
                    value={selected.n}
                    onChange={(e) => setModule(Number(e.target.value))}
                  >
                    {modules.map((m) => (
                      <option key={m.n} value={m.n} disabled={m.status === 'planned' || m.status === 'writing'}>
                        {m.n}. {m.title} · {STATUS[m.status][1]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="tq-titlerow">
                  <h2 className="tq-h2 lg">{selected.title}</h2>
                  <Pill tone={tone}>{label}</Pill>
                </div>
                <p className="tq-sub">
                  {selected.lessons.length} lessons · {selected.questions} quiz questions · every question checked against its lesson
                </p>
              </div>

              {selected.flagged.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <h3 className="tq-h3 w6">Needs a look first ({selected.flagged.length})</h3>
                  {selected.flagged.map((f) => (
                    <div key={f.id} className="tq-issue">
                      <div style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <span style={{ fontSize: 14, fontWeight: 600 }}>{f.text}</span>
                        <span style={{ fontSize: 13, lineHeight: 1.5 }} className="tq-warn-text">
                          {f.problem}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <Button onClick={() => setFixing({ id: f.id, text: f.text })} style={{ padding: '0 14px' }}>
                          Fix
                        </Button>
                        <Button onClick={() => remove(f)} style={{ padding: '0 14px' }}>
                          Remove
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="tq-box" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
                    <Icon name="check" size={18} stroke="#0F7A3D" width={2} />
                    <span>
                      <span style={{ fontWeight: 600 }}>{passed} questions passed the check</span>
                      <span className="tq-muted">
                        {selected.status === 'review' ? ' and are approved with the module' : ' and are in the quiz'}
                      </span>
                    </span>
                  </span>
                  <TextLink w5 onClick={() => setShowQuestions((v) => !v)} aria-expanded={showQuestions}>
                    {showQuestions ? 'Hide the questions' : 'Show the questions'}
                  </TextLink>
                </div>
                {showQuestions && (
                  <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14, lineHeight: 1.5 }}>
                    {quizFor(product.id, selected.n).map((q) => (
                      <li key={q.q}>
                        {q.q} <span className="tq-muted">Answer: {q.options[q.answer]}</span>
                      </li>
                    ))}
                    <li className="tq-muted" style={{ listStyle: 'none', marginLeft: -20 }}>
                      Showing 5 of {passed}.
                    </li>
                  </ol>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <h3 className="tq-h3 w6" style={{ marginBottom: 4 }}>
                  Lessons ({selected.lessons.length})
                </h3>
                <div>
                  {selected.lessons.map((title, i) => (
                    <div key={title} className="tq-rowline">
                      <span>
                        {i + 1}. {title}
                      </span>
                      <TextLink onClick={() => setPreview({ n: selected.n, i, title })}>Preview as a learner</TextLink>
                    </div>
                  ))}
                </div>
              </div>

              {selected.status === 'review' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <Button kind="primary" onClick={approve}>
                      {isLive ? `Approve module ${selected.n} and make it live` : `Approve module ${selected.n}`}
                    </Button>
                    <Button
                      onClick={() => {
                        setNote('');
                        setAsking(true);
                      }}
                    >
                      Ask for changes
                    </Button>
                  </div>
                  <p className="tq-help">
                    Approves the {selected.lessons.length} lessons and {passed} questions together.
                    {selected.flagged.length > 0 &&
                      ` The ${selected.flagged.length} question${selected.flagged.length === 1 ? '' : 's'} that need a look stay out of the quiz until fixed.`}
                    {nextModule && ` Next: Module ${nextModule.n}, ${nextModule.title}.`}
                  </p>
                </div>
              ) : (
                <p className="tq-help">
                  {selected.status === 'live' ? 'This module is live to learners.' : 'This module is approved.'} Changes to it come back as proposed updates.
                </p>
              )}
            </>
          )}

          {part === 'objections' && (
            <>
              <div className="tq-titlerow">
                <h2 className="tq-h2 lg">Customers and objections</h2>
                <Pill tone={product.objectionsApproved ? 'good' : 'warn'}>{product.objectionsApproved ? 'Approved' : 'Needs your review'}</Pill>
              </div>
              <p className="tq-sub">
                {objections} common objections, each with a suggested answer, drafted from the website and documents. Three examples:
              </p>
              <div>
                {OBJECTIONS.map(([o, a]) => (
                  <div key={o} className="tq-rowline" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
                    <span style={{ fontWeight: 600 }}>{o}</span>
                    <span className="tq-li-detail" style={{ color: '#222222' }}>
                      {a}
                    </span>
                  </div>
                ))}
              </div>
              {!product.objectionsApproved && (
                <div>
                  <Button
                    kind="primary"
                    onClick={() => {
                      act('OBJECTIONS_APPROVE', { productId: product.id });
                      message.success('Customers and objections approved.');
                    }}
                  >
                    Approve customers and objections
                  </Button>
                </div>
              )}
            </>
          )}

          {part === 'buyers' && (
            <>
              <div className="tq-titlerow">
                <h2 className="tq-h2 lg">AI buyers</h2>
                <Pill tone={product.buyersApproved ? 'good' : 'info'}>{product.buyersApproved ? 'Approved' : 'Ready to approve'}</Pill>
              </div>
              <p className="tq-sub">Built from the approved objections. Learners practise with them, and one is the certification buyer.</p>
              <ul className="tq-list">
                {BUYERS.map((b) => (
                  <li key={b.id} className="tq-li">
                    <span className="tq-who" style={{ alignItems: 'flex-start' }}>
                      <Avatar name={b.name} />
                      <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <span style={{ fontSize: 15, fontWeight: 600 }}>
                          {b.name}, {b.title}
                        </span>
                        <span className="tq-li-detail">{b.note}</span>
                      </span>
                    </span>
                    {/* G-07: a test call is the role play page. Retired: navigate(`/prototype/learn/practise?buyer=${b.id}`) */}
                    <Button size="sm" w6 onClick={() => navigate(rolePath(roleOfBuyer(b.id)))}>
                      Try in a test call
                    </Button>
                  </li>
                ))}
              </ul>
              {/* G-07 step 6: every buyer, their mood and hidden objections are on the AI buyers tab (look only) */}
              <div>
                <ArrowLink onClick={() => goTo('buyers')}>See every buyer on the AI buyers tab</ArrowLink>
              </div>
              {!product.buyersApproved && (
                <div>
                  <Button
                    kind="primary"
                    onClick={() => {
                      act('BUYERS_APPROVE', { productId: product.id });
                      message.success('AI buyers approved.');
                    }}
                  >
                    Approve the AI buyers
                  </Button>
                </div>
              )}
            </>
          )}

          {part === 'plan' && (
            <>
              <div className="tq-titlerow">
                <h2 className="tq-h2 lg">Course plan</h2>
                <Pill tone="good">Approved</Pill>
              </div>
              {productTracks(product).map((track) => (
                <div key={track.id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span className="tq-eyebrow">{track.name} track</span>
                  <div>
                    {modules
                      .filter((m) => m.track === track.id)
                      .map((m) => (
                        <div key={m.n} className="tq-rowline">
                          <span>
                            {m.n}. {m.title}
                          </span>
                          <Pill tone={STATUS[m.status][0]} sm>
                            {STATUS[m.status][1]}
                          </Pill>
                        </div>
                      ))}
                  </div>
                </div>
              ))}
            </>
          )}
        </section>

        <aside className="tq-card p24" style={{ flex: '1 1 300px' }} aria-labelledby="chk-h">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h2 id="chk-h" className="tq-h2 md">
              Review checklist
            </h2>
            <Bar percent={(parts / 4) * 100} label="Review parts done" />
            <p className="tq-small">
              {parts} of 4 parts done
              {parts < 4 && ` · waiting for you since ${since ? dayjs(since).format('D MMM') : 'today'}`}
            </p>
          </div>
          <ul className="tq-list" style={{ gap: 4 }}>
            {checklist.map((c) => (
              <li key={c.key}>
                <button type="button" className="tq-check-item" aria-current={part === c.key ? 'true' : undefined} onClick={() => setPart(c.key)}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                    <span className="tq-check-title">{c.title}</span>
                    <Pill tone={c.pill[0]} sm>
                      {c.pill[1]}
                    </Pill>
                  </span>
                  <span className="tq-li-detail">{c.note}</span>
                </button>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      <Modal
        title="Fix the question"
        open={!!fixing}
        onCancel={() => setFixing(null)}
        destroyOnHidden
        footer={
          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
            <Button onClick={() => setFixing(null)}>Cancel</Button>
            <Button
              kind="primary"
              disabled={!fixing?.text.trim()}
              onClick={() => {
                act('QUESTION_FIX', { productId: product.id, n: selected.n, id: fixing.id, text: fixing.text.trim() });
                message.success('Question fixed. It is back in the quiz.');
                setFixing(null);
              }}
            >
              Save and include it
            </Button>
          </div>
        }
      >
        <div className="tq-panel">
          <label htmlFor="fix-q" className="tq-label sm">
            Question
          </label>
          <textarea id="fix-q" className="tq-textarea" rows={3} value={fixing?.text ?? ''} onChange={(e) => setFixing((f) => ({ ...f, text: e.target.value }))} />
        </div>
      </Modal>

      <Modal
        title={`Ask for changes to module ${selected.n}`}
        open={asking}
        onCancel={() => setAsking(false)}
        destroyOnHidden
        footer={
          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
            <Button onClick={() => setAsking(false)}>Cancel</Button>
            <Button
              kind="primary"
              disabled={!note.trim()}
              onClick={() => {
                act('CHANGES_ASKED', { productId: product.id, n: selected.n, note: note.trim() });
                message.success('Sent. The module comes back to you for review when it is rewritten.');
                setAsking(false);
              }}
            >
              Send to the AI
            </Button>
          </div>
        }
      >
        <div className="tq-panel">
          <label htmlFor="ask-note" className="tq-label sm">
            What should change
          </label>
          <textarea
            id="ask-note"
            className="tq-textarea"
            rows={3}
            placeholder="For example: lesson 2 is too long; add an example for small teams."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
      </Modal>

      <Modal title={null} open={!!preview} onCancel={() => setPreview(null)} width={820} footer={null} destroyOnHidden>
        {preview && (
          <div className="tq-panel">
            <p className="tq-crumb">
              Preview as a learner · Module {preview.n}: {modules[preview.n - 1].title}
            </p>
            <h1 className="tq-lesson-h1 tq-title-font">{preview.title}</h1>
            <LessonBody {...lessonBlocks(product, preview.n, preview.i)} />
          </div>
        )}
      </Modal>
    </>
  );
}
