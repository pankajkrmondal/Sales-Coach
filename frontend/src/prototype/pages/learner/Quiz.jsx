import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useProto } from '../../store.jsx';
import { quizFor } from '../../data.js';
import Icon from '../../icons.jsx';
import { Band, Bar, Button, LinkButton, Pill } from '../../ui.jsx';
import { courseView, nextStepPath, stagesFor } from '../../selectors.js';
import CoursePanel from './CoursePanel.jsx';

/**
 * Module quiz. No board: it uses the lesson board's layout (course summary beside an
 * article) and the wording of the real app's quiz page.
 */
function QuizPage({ n }) {
  const { state, act } = useProto();
  const [stage, setStage] = useState('intro');
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [result, setResult] = useState(null);
  const view = courseView(state);
  const preview = state.role !== 'learner';
  const mod = view.modules.find((m) => m.n === n);
  const passMark = view.settings.passMark;
  const stages = stagesFor(state, view);
  // The stage when the quiz opened, to say so when this quiz finishes Learning
  const startStage = useRef(stages.current);
  const nextPath = nextStepPath(view, stages.current);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [stage]);

  if (!mod) {
    return (
      <section className="tq-card" style={{ alignItems: 'flex-start', padding: '32px 28px' }}>
        <h1 className="tq-h1">This quiz is not here</h1>
        <LinkButton to="/prototype/learn" kind="primary">
          Back to home
        </LinkButton>
      </section>
    );
  }
  const questions = quizFor(view.product.id, n);
  const crumb = (
    <p className="tq-crumb">
      <Link to="/prototype/learn">Learn</Link> / Module {n}: {mod.title}
    </p>
  );

  const closed = (title, text, to, label) => (
    <>
      {crumb}
      <h1 className="tq-lesson-h1">{title}</h1>
      <p className="tq-lead">{text}</p>
      <div>
        <LinkButton to={to} kind="primary" arrow>
          {label}
        </LinkButton>
      </div>
    </>
  );

  const body = () => {
    if (stage === 'result') {
      const nextModule = view.modules.find((m) => m.n === n + 1);
      let sub;
      if (!result.passed) sub = `You need ${passMark}%. Read the module's lessons again, then take the quiz again.`;
      else if (!nextModule) sub = `Module ${n} is done.`;
      else if (nextModule.status === 'soon') sub = `Module ${n} is done. Module ${n + 1} opens soon.`;
      else sub = `Module ${n} is done. Module ${n + 1} is open.`;
      const finishedLearning = result.passed && !preview && startStage.current === 'learning' && stages.current !== 'learning';
      if (finishedLearning) sub = `Module ${n} is done, and so is Learning: every module quiz is passed. Practise is open, so you can talk to AI buyers now.`;
      return (
        <>
          {crumb}
          <span style={{ fontSize: 13, color: '#5B5773' }}>Module {n} quiz · your result</span>
          <h1 className="tq-lesson-h1">{result.passed ? `Passed: ${result.score}%` : `${result.score}%: not yet`}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Pill tone={result.passed ? 'good' : 'warn'}>{result.passed ? 'Passed' : 'Not passed yet'}</Pill>
            <span style={{ fontSize: 14, color: '#5B5773' }}>
              {result.correct} of {questions.length} right · pass mark {passMark}%
            </span>
          </div>
          <p className="tq-lead">{sub}</p>
          {preview && <Band>Preview: this result is not saved.</Band>}

          {!result.passed && (
            <div className="tq-box" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <h2 className="tq-h2 md">Before your next try</h2>
              <p className="tq-p">Read these lessons again:</p>
              <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 14 }}>
                {mod.lessons.map((title, k) => (
                  <li key={title}>
                    <Link to={`/prototype/learn/lesson/${n}/${k}`}>{title}</Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <h2 className="tq-h2" style={{ marginTop: 8 }}>
            Review your answers
          </h2>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {questions.map((q, k) => {
              const right = answers[k] === q.answer;
              return (
                <li key={q.q} className={`tq-answer ${right ? 'right' : 'wrong'}`}>
                  <span style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontWeight: 600 }}>
                    <Icon name={right ? 'check' : 'close'} size={18} width={2.5} stroke={right ? '#0F7A3D' : '#A12C2C'} label={right ? 'Right' : 'Wrong'} style={{ marginTop: 2, flex: 'none' }} />
                    {q.q}
                  </span>
                  <span style={{ paddingLeft: 28 }}>Your answer: {answers[k] === undefined ? 'no answer' : q.options[answers[k]]}</span>
                  {!right && <span style={{ paddingLeft: 28, color: '#0F7A3D', fontWeight: 600 }}>Right answer: {q.options[q.answer]}</span>}
                </li>
              );
            })}
          </ol>

          <div className="tq-footbar">
            <span style={{ fontSize: 13, color: '#5B5773' }}>{result.passed ? 'Your progress is saved.' : 'You can take the quiz again after reading the lessons.'}</span>
            {result.passed ? (
              <LinkButton to={preview ? '/prototype/learn' : nextPath} kind="primary" arrow>
                {finishedLearning ? 'Go to Practise' : 'Continue'}
              </LinkButton>
            ) : (
              <LinkButton to={`/prototype/learn/lesson/${n}/0`} kind="primary" arrow>
                Read module {n} again
              </LinkButton>
            )}
          </div>
        </>
      );
    }

    if (!preview && (mod.status === 'locked' || mod.status === 'soon')) {
      return closed(`Module ${n} is not open yet`, mod.status === 'soon' ? 'It is being reviewed. You will see it once it is approved.' : `It opens when you pass the quiz of module ${n - 1}.`, nextPath, 'Go to your next step');
    }
    if (!preview && !mod.lessonsComplete) {
      const first = mod.lessons.findIndex((_, k) => !mod.read.includes(k));
      return closed('Finish the lessons first', `The quiz opens once you have read all ${mod.lessons.length} lessons of module ${n}.`, `/prototype/learn/lesson/${n}/${first}`, `Go to lesson ${first + 1}`);
    }

    if (stage === 'intro') {
      return (
        <>
          {crumb}
          <span style={{ fontSize: 13, color: '#5B5773' }}>Module quiz · {questions.length} questions</span>
          <h1 className="tq-lesson-h1">Module {n} quiz</h1>
          {preview && !mod.lessonsComplete && <Band>Preview: a learner sees this quiz only after reading every lesson of the module.</Band>}
          <p className="tq-lead">
            {questions.length} questions drawn from this module. You need {passMark}% to pass and open the next module. Each try gets different questions where possible.
          </p>
          <div>
            <div className="tq-rowline">
              <span>Pass mark</span>
              <strong>{passMark}%</strong>
            </div>
            <div className="tq-rowline">
              <span>Questions</span>
              <strong>{questions.length}</strong>
            </div>
            <div className="tq-rowline">
              <span>Your best so far</span>
              <strong>{mod.quiz ? `${mod.quiz.best}% · ${mod.quiz.tries} ${mod.quiz.tries === 1 ? 'try' : 'tries'}` : 'Not taken yet'}</strong>
            </div>
          </div>
          <p className="tq-p">{mod.quizPassed ? 'You have passed this quiz. Taking it again does not change your progress.' : "If you don't pass, you read the module again and then take the quiz again."}</p>
          <div className="tq-footbar">
            <span style={{ fontSize: 13, color: '#5B5773' }}>Unanswered questions count as wrong.</span>
            <Button
              kind="primary"
              arrow
              onClick={() => {
                setAnswers([]);
                setIdx(0);
                setStage('questions');
              }}
            >
              Start the quiz
            </Button>
          </div>
        </>
      );
    }

    const q = questions[idx];
    const last = idx === questions.length - 1;
    const submit = () => {
      const correct = questions.filter((x, k) => answers[k] === x.answer).length;
      const score = Math.round((correct / questions.length) * 100);
      const passed = score >= passMark;
      if (!preview) act('QUIZ_SUBMIT', { n, score, passed, passMark });
      setResult({ score, passed, correct });
      setStage('result');
    };
    return (
      <>
        {crumb}
        <span style={{ fontSize: 13, color: '#5B5773' }}>
          Module {n} quiz · question {idx + 1} of {questions.length}
        </span>
        <Bar percent={((idx + 1) / questions.length) * 100} h={6} label="Quiz progress" />
        <h1 className="tq-lesson-h1" id="quiz-q" style={{ fontSize: 22, lineHeight: 1.4 }}>
          {q.q}
        </h1>
        <div role="radiogroup" aria-labelledby="quiz-q" style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 760 }}>
          {q.options.map((o, k) => (
            <label key={o} className={`tq-choice${answers[idx] === k ? ' on' : ''}`}>
              <input type="radio" name={`quiz-${n}-${idx}`} checked={answers[idx] === k} onChange={() => setAnswers((a) => Object.assign([...a], { [idx]: k }))} />
              <span>{o}</span>
            </label>
          ))}
        </div>
        <div className="tq-footbar">
          <Button disabled={idx === 0} onClick={() => setIdx(idx - 1)}>
            Back
          </Button>
          <Button kind="primary" arrow={!last} disabled={answers[idx] === undefined} onClick={last ? submit : () => setIdx(idx + 1)}>
            {last ? 'Submit answers' : 'Next'}
          </Button>
        </div>
      </>
    );
  };

  return (
    <div className="tq-wrap">
      <CoursePanel view={view} n={n} onQuiz preview={preview} />
      <article className="tq-article">{body()}</article>
    </div>
  );
}

export default function Quiz() {
  const { n } = useParams();
  return <QuizPage key={n} n={Number(n)} />;
}
