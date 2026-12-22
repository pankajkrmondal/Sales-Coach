import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useProto } from '../../store.jsx';
import { lessonMinutes } from '../../data.js';
import { Band, Button, LinkButton, Pill } from '../../ui.jsx';
import { courseView, lessonBlocks, nextStepPath, stagesFor } from '../../selectors.js';
import CoursePanel from './CoursePanel.jsx';
import LessonBody from './LessonBody.jsx';

/** A message in place of a lesson: not found, locked or coming soon. */
function Closed({ title, text, view }) {
  const { state } = useProto();
  return (
    <section className="tq-card" style={{ alignItems: 'flex-start', padding: '32px 28px' }}>
      <h1 className="tq-h1">{title}</h1>
      <p className="tq-lead">{text}</p>
      <LinkButton to={nextStepPath(view, stagesFor(state, view).current)} kind="primary" arrow>
        Go to your next step
      </LinkButton>
    </section>
  );
}

function LessonPage({ n, i }) {
  const { state, act } = useProto();
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState(null);
  const view = courseView(state);
  // An admin previewing sees the learner's lessons but changes nothing
  const preview = state.role !== 'learner';
  const mod = view.modules.find((m) => m.n === n);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  if (!preview && state.learner.learnOff) {
    return <Closed view={view} title="Product learning is switched off for you" text="You start with Sales learning. Ask your admin if you want Product learning back." />;
  }
  if (!mod || !Number.isInteger(i) || i < 0 || i >= mod.lessons.length) {
    return <Closed view={view} title="This lesson is not here" text="It may have moved. Your next step is below." />;
  }
  if (!preview && (mod.status === 'locked' || mod.status === 'soon')) {
    return (
      <Closed
        view={view}
        title={mod.status === 'soon' ? `Module ${n} opens soon` : `Module ${n} is locked`}
        text={mod.status === 'soon' ? 'It is being reviewed. You will see it here once it is approved.' : `It opens when you pass the quiz of module ${n - 1}.`}
      />
    );
  }

  const { blocks, changed } = lessonBlocks(view.product, n, i);
  const title = mod.lessons[i];
  const k = mod.lessons.length;
  const isRead = mod.read.includes(i);
  const readAfter = new Set([...mod.read, i]);
  const firstUnread = mod.lessons.findIndex((_, idx) => !readAfter.has(idx));
  const lastStep = i + 1 >= k && firstUnread === -1;

  let target;
  if (i + 1 < k) target = `/prototype/learn/lesson/${n}/${i + 1}`;
  else if (firstUnread !== -1 && !preview) target = `/prototype/learn/lesson/${n}/${firstUnread}`;
  else target = mod.quizPassed && !preview ? '/prototype/learn' : `/prototype/learn/quiz/${n}`;

  let cta = isRead ? 'Next lesson' : 'Mark as read and continue';
  if (target.includes('/quiz/') && (lastStep || preview)) cta = isRead || preview ? 'Take the quiz' : 'Mark as read and take the quiz';
  else if (target === '/prototype/learn') cta = isRead ? 'Back to home' : 'Mark as read';

  const next = () => {
    if (!preview && !isRead) act('LESSON_READ', { n, i, title });
    navigate(target);
  };

  const ask = (e) => {
    e.preventDefault();
    if (!question.trim()) return;
    if (!preview) act('ASK_LESSON', { title });
    const first = blocks.find((b) => b.t === 'p')?.text ?? '';
    setAnswer(`From this lesson: ${first}`);
  };

  return (
    <div className="tq-wrap">
      <CoursePanel view={view} n={n} i={i} preview={preview} />
      <article className="tq-article">
        <p className="tq-crumb">
          <Link to="/prototype/learn">Product learning</Link> / Module {n}: {mod.title}
        </p>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: '#5B5773' }}>
            Lesson {i + 1} of {k} · about {lessonMinutes(n, i)} minutes
            {isRead && (
              <Pill tone="good" sm>
                Read
              </Pill>
            )}
          </span>
          <Button size="sm" aria-expanded={asking} aria-controls="ask-box" onClick={() => setAsking((v) => !v)}>
            Ask about this lesson
          </Button>
        </div>

        {asking && (
          <form id="ask-box" className="tq-box" onSubmit={ask} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label htmlFor="ask-q" className="tq-label">
              Your question
            </label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                id="ask-q"
                className="tq-input"
                style={{ flex: '1 1 280px' }}
                placeholder="For example: how do I explain this to a CFO?"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
              <Button kind="primary" type="submit">
                Ask
              </Button>
            </div>
            {answer && (
              <div className="tq-note" role="status" style={{ flexDirection: 'column', gap: 4 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#5B5773' }}>Answer, from the approved lesson text only</span>
                <span>{answer}</span>
              </div>
            )}
          </form>
        )}

        <h1 className="tq-lesson-h1">{title}</h1>
        {changed.length > 0 && <Band>This lesson was updated. The new text is marked.</Band>}
        <LessonBody blocks={blocks} changed={changed} />

        <div className="tq-footbar">
          <span style={{ fontSize: 13, color: '#5B5773' }}>
            Lesson {i + 1} of {k} in this module
          </span>
          <Button kind="primary" arrow onClick={next}>
            {cta}
          </Button>
        </div>
      </article>
    </div>
  );
}

export default function Lesson() {
  const { n, i } = useParams();
  return <LessonPage key={`${n}:${i}`} n={Number(n)} i={Number(i)} />;
}
