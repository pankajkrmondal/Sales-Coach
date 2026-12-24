import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useProto } from '../../store.jsx';
import { TOPIC_STEPS, drillTitle } from '../../salesData.js';
import Icon from '../../icons.jsx';
import { ArrowLink, Band, Button, IconTile, LinkButton, Pill } from '../../ui.jsx';
import { OPEN_ALL, SALES_PATH, courseView, stagesFor, topicPath } from '../../selectors.js';
import LockedStage from './LockedStage.jsx';
import { AnswerReview, QuizFacts, QuizQuestion, scoreQuiz } from './QuizParts.jsx';
// G-07: TryIt is retired (commented out in SalesSteps.jsx); its practice is the topic's drill in Practise
import { LearnIt, MUTED, SeeIt, col } from './SalesSteps.jsx';

/** The steps of the topic on screen. A step opens when the one before it is done. */
function Steps({ topic, step, preview }) {
  return (
    <ol className="tq-rail">
      {TOPIC_STEPS.map((s, i) => {
        const here = s.key === step;
        const done = topic.status === 'done' || topic.stepsDone.includes(s.key);
        const open = OPEN_ALL || preview || here || i <= topic.now;
        let note = s.minutes ? `${s.minutes} min` : `${topic.quiz.length} questions`;
        if (done) note = 'Done';
        else if (s.key === 'quiz' && open && !here) note = 'Open now';
        const body = (
          <>
            <span className={`tq-rail-dot${s.key === 'quiz' ? ' square' : ''}${here ? ' on' : done ? ' read' : ''}`}>
              {done && !here && <Icon name="check" size={8} stroke="#FFFFFF" width={3.5} />}
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>{s.name}</span>
            {open ? (
              <span style={{ fontSize: 12, fontWeight: 500, color: here && !done ? '#4F2FB8' : MUTED }}>{note}</span>
            ) : (
              <Icon name="lock" size={14} width={2} stroke={MUTED} label="Locked" />
            )}
          </>
        );
        return (
          <li key={s.key}>
            {open ? (
              <Link to={topicPath(topic, s.key)} className="tq-rail-item" aria-current={here ? 'page' : undefined}>
                {body}
              </Link>
            ) : (
              <span className="tq-rail-item" style={{ color: MUTED }}>
                {body}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** The summary beside a topic: the five topics, the one on screen with its four steps. */
function TopicPanel({ sales, topic, step, preview }) {
  return (
    <aside className="tq-card tq-cs" aria-label="Sales basics topics">
      <div style={col(14)}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <IconTile icon="target" tone="pink" size={40} />
          <div style={col(2)}>
            <h2 className="tq-title-font" style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
              {sales.category.name}
            </h2>
            <span style={{ fontSize: 13, color: MUTED }}>
              {sales.doneCount} of {sales.total} topics done
            </span>
          </div>
        </div>
        <div className="tq-segbar" role="img" aria-label={`${sales.doneCount} of ${sales.total} topics done`} style={{ gridTemplateColumns: `repeat(${sales.total}, 1fr)` }}>
          {sales.topics.map((t) => (
            <span key={t.id} className={t.status === 'done' ? 'on' : undefined} />
          ))}
        </div>
      </div>
      <ol className="tq-cs-list">
        {sales.topics.map((t) => {
          const done = t.status === 'done';
          const locked = t.status === 'locked';
          const badge = done ? <Icon name="check" size={14} stroke="#FFFFFF" width={2.5} label="Done" /> : t.n;
          if (t.id === topic.id) {
            return (
              <li key={t.id} className="tq-cs-current">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 4px', minHeight: 36 }}>
                  <span className="tq-cs-badge on">{badge}</span>
                  <span style={col(0)}>
                    <b style={{ fontSize: 14, color: '#120E35' }}>{t.title}</b>
                    <span style={{ fontSize: 12, color: MUTED }}>
                      {TOPIC_STEPS.length} steps · {t.count} done
                    </span>
                  </span>
                </div>
                <Steps topic={t} step={step} preview={preview} />
              </li>
            );
          }
          const body = (
            <>
              <span className={`tq-cs-badge ${done ? 'on' : 'ring'}`}>{badge}</span>
              <span style={{ ...col(0), flex: 1 }}>
                <span style={{ fontWeight: 600 }}>{t.title}</span>
                <span style={{ fontSize: 12, color: MUTED }}>{done ? `Done · quiz ${t.quizResult.best}%` : locked ? `Opens after topic ${t.n - 1}` : 'Open now'}</span>
              </span>
              {locked && <Icon name="lock" size={14} width={2} stroke={MUTED} label="Locked" />}
            </>
          );
          return (
            <li key={t.id}>
              {preview || !locked ? (
                <Link to={topicPath(t)} className="tq-cs-row">
                  {body}
                </Link>
              ) : (
                <span className="tq-cs-row">{body}</span>
              )}
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

/** The topic's quiz, with the module quiz's screens. A failed quiz sends you back to Learn it. */
function TopicQuiz({ topic, sales, stages, preview, crumb, onAgain }) {
  const { act } = useProto();
  const [screen, setScreen] = useState('intro');
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [result, setResult] = useState(null);
  // To say so when this quiz finishes Sales training
  const wasDone = useRef(stages.sales.done);
  const { quiz } = topic;
  const { passMark } = sales.category;
  const following = sales.topics[topic.n];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  if (screen === 'questions') {
    const submit = () => {
      const { correct, score } = scoreQuiz(quiz, answers);
      if (!preview) act('SALES_QUIZ_SUBMIT', { topic: topic.id, score });
      setResult({ correct, score, passed: score >= passMark });
      setScreen('result');
    };
    return (
      <>
        {crumb}
        <QuizQuestion label={`Topic ${topic.n} quiz`} name={`quiz-${topic.id}`} questions={quiz} idx={idx} answers={answers} setIdx={setIdx} setAnswers={setAnswers} onSubmit={submit} />
      </>
    );
  }

  if (screen === 'result') {
    const finished = result.passed && !preview && !wasDone.current && stages.sales.done;
    const again = !result.passed && topic.status !== 'done';
    const goOn = result.passed && !preview && following?.status === 'here';
    let sub = `Topic ${topic.n} is done.`;
    if (again) sub = `You need ${passMark}%. Go through the topic again, then take the quiz again.`;
    else if (!result.passed) sub = `You passed this quiz before, with ${topic.quizResult.best}%. That score stays.`;
    else if (finished) sub = `Topic ${topic.n} is done, and so is Sales learning. Practise is open.`;
    else if (goOn) sub = `Topic ${topic.n} is done. Topic ${following.n} is open.`;
    let saved = 'Your progress is saved.';
    if (preview) saved = 'Nothing is saved in a preview.';
    else if (again) saved = 'The topic starts again from Learn it.';
    return (
      <>
        {crumb}
        <span style={{ fontSize: 13, color: MUTED }}>Topic {topic.n} quiz · your result</span>
        <h1 className="tq-lesson-h1">{result.passed ? `Passed: ${result.score}%` : `${result.score}%: not yet`}</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <Pill tone={result.passed ? 'good' : 'warn'}>{result.passed ? 'Passed' : 'Not passed yet'}</Pill>
          <span style={{ fontSize: 14, color: MUTED }}>
            {result.correct} of {quiz.length} right · pass mark {passMark}%
          </span>
        </div>
        <p className="tq-lead">{sub}</p>
        {preview && <Band>Preview: this result is not saved.</Band>}
        <AnswerReview questions={quiz} answers={answers} />
        <div className="tq-footbar">
          <span style={{ fontSize: 13, color: MUTED }}>{saved}</span>
          {again ? (
            <Button kind="primary" arrow onClick={onAgain}>
              Go through the topic again
            </Button>
          ) : (
            <LinkButton to={goOn ? topicPath(following) : SALES_PATH} kind="primary" arrow>
              {goOn ? 'Start the next topic' : finished ? 'See what opens next' : 'Back to Sales learning'}
            </LinkButton>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      {crumb}
      <h1 className="tq-lesson-h1">Quiz: {topic.title}</h1>
      <p className="tq-lead">
        {quiz.length} questions on this topic. You need {passMark}% to pass{following ? ' and open the next topic' : ' and finish Sales basics'}.
      </p>
      <QuizFacts passMark={passMark} count={quiz.length} result={topic.quizResult} />
      <p className="tq-p">
        {topic.status === 'done'
          ? 'You have passed this quiz. Taking it again does not change your progress, and your best score counts.'
          : "If you don't pass, you go through the topic again and then take the quiz again."}
      </p>
      <div className="tq-footbar">
        <span style={{ fontSize: 13, color: MUTED }}>Answer each question to go on.</span>
        <Button kind="primary" arrow onClick={() => setScreen('questions')}>
          Start the quiz
        </Button>
      </div>
    </>
  );
}

/**
 * The end of See it (G-07): hands-on practice for this topic is its drill in Practise. A link
 * when Practise is open; until then, when it opens.
 */
function DrillNote({ topic, product, practiseOpen }) {
  const name = drillTitle(topic);
  return (
    <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', border: '2px solid #DCD3FF', borderRadius: 16, padding: '18px 20px' }}>
      <IconTile icon="practise" tone="practise" size={40} />
      <div style={col(6)}>
        <b style={{ fontSize: 16, color: '#120E35' }}>Try it out loud in Practise</b>
        <p className="tq-p" style={{ margin: 0 }}>
          {practiseOpen ? 'Practise has' : 'When Sales basics is finished, Practise has'} a short AI chat for this topic: <em>{name}</em>, with a {product} buyer.
        </p>
        {practiseOpen && (
          <ArrowLink to={`/prototype/learn/practise/basics/${topic.id}`}>Start the drill</ArrowLink>
        )}
      </div>
    </div>
  );
}

/** A topic or step that is not there, or not open yet. */
function Closed({ sales, topic, at }) {
  let title = 'This topic is not here';
  let text = 'It may have moved. Your next step is below.';
  if (topic && at !== -1) {
    const locked = topic.status === 'locked';
    title = locked ? `Topic ${topic.n} is locked` : `“${TOPIC_STEPS[at].name}” is not open yet`;
    text = locked ? `It opens when you pass the quiz of topic ${topic.n - 1}.` : `It opens when you finish “${TOPIC_STEPS[at - 1].name}”.`;
  }
  return (
    <section className="tq-card" style={{ alignItems: 'flex-start', padding: '32px 28px' }}>
      <h1 className="tq-h1">{title}</h1>
      <p className="tq-lead">{text}</p>
      <LinkButton to={sales.next ? topicPath(sales.next) : SALES_PATH} kind="primary" arrow>
        Go to your next step
      </LinkButton>
    </section>
  );
}

function TopicPage({ topicId, step }) {
  const { state, act } = useProto();
  const navigate = useNavigate();
  const view = courseView(state);
  const stages = stagesFor(state, view);
  const preview = state.role !== 'learner';
  const sales = stages.sales.view;
  const topic = sales.topics.find((t) => t.id === topicId);
  const at = TOPIC_STEPS.findIndex((s) => s.key === step);
  // Kept from when the page opened: a failed quiz closes its own step behind the result
  const wasOpen = useRef(!!topic && at !== -1 && (OPEN_ALL || preview || (topic.status !== 'locked' && at <= topic.now)));

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  if (!stages.sales.open && !preview) return <LockedStage stage="sales" view={view} stages={stages} />;
  if (!wasOpen.current) return <Closed sales={sales} topic={topic} at={at} />;

  const goTo = (key) => navigate(topicPath(topic, key));
  const finish = (key) => {
    if (!preview && !topic.stepsDone.includes(step)) act('SALES_STEP', { topic: topic.id, step });
    goTo(key);
  };
  const meta = TOPIC_STEPS[at];
  const crumb = (
    <>
      <p className="tq-crumb">
        <Link to={SALES_PATH}>Sales learning</Link> / {sales.category.name} / {topic.title}
      </p>
      <span style={{ fontSize: 13, color: MUTED }}>
        Step {at + 1} of {TOPIC_STEPS.length} · {meta.name} · {meta.minutes ? `about ${meta.minutes} minutes` : `${topic.quiz.length} questions`}
      </span>
    </>
  );
  const foot = (note, cta, key) => (
    <div className="tq-footbar">
      <span style={{ fontSize: 13, color: MUTED }}>{note}</span>
      <Button kind="primary" arrow onClick={() => finish(key)}>
        {cta}
      </Button>
    </div>
  );

  return (
    <div className="tq-wrap">
      <TopicPanel sales={sales} topic={topic} step={step} preview={preview} />
      <article className="tq-article">
        {step === 'learn' && (
          <>
            {crumb}
            <h1 className="tq-lesson-h1">{topic.title}</h1>
            <LearnIt learn={topic.learn} />
            {foot('Next: see a good and a poor reply', preview || topic.stepsDone.includes('learn') ? 'Go to See it' : 'Mark as read and continue', 'see')}
          </>
        )}
        {step === 'see' && (
          <>
            {crumb}
            <h1 className="tq-lesson-h1">{topic.see.title}</h1>
            <SeeIt see={topic.see} />
            <DrillNote topic={topic} product={view.product.name} practiseOpen={stages.practise.open} />
            {/* G-07: the quiz follows See it. Retired: foot('Next: your turn to reply', 'Try it yourself', 'try') */}
            {foot(`Next: Quiz · ${topic.quiz.length} questions, pass mark ${sales.category.passMark}%`, 'Go to the quiz', 'quiz')}
          </>
        )}
        {/* Retired by G-07: {step === 'try' && <TryIt topic={topic} preview={preview} crumb={crumb} onQuiz={() => goTo('quiz')} />} */}
        {step === 'quiz' && <TopicQuiz topic={topic} sales={sales} stages={stages} preview={preview} crumb={crumb} onAgain={() => goTo('learn')} />}
      </article>
    </div>
  );
}

/** One topic of Sales basics: Learn it, See it and the quiz (approved images 03, 04 and 06; Try it moved to Practise in G-07). */
export default function SalesTopic() {
  const { topicId, step } = useParams();
  // G-07: an old link to Try it opens See it; the hands-on practice is the drill in Practise
  if (step === 'try') return <Navigate to={`/prototype/learn/sales/${topicId}/see`} replace />;
  return <TopicPage key={`${topicId}:${step}`} topicId={topicId} step={step} />;
}
