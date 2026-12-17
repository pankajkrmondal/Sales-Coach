import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useProto } from '../../store.jsx';
import { quizFor } from '../../data.js';
import { Band, Button, LinkButton, Pill } from '../../ui.jsx';
import { courseView, nextStepPath, stagesFor } from '../../selectors.js';
import CoursePanel from './CoursePanel.jsx';
import { AnswerReview, QuizFacts, QuizQuestion, scoreQuiz } from './QuizParts.jsx';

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
  // The stage when the quiz opened, to say so when this quiz finishes Product learning
  const startStage = useRef(stages.current);
  const nextPath = nextStepPath(view, stages.current);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [stage]);

  const off = !preview && state.learner.learnOff;
  if (!mod || off) {
    return (
      <section className="tq-card" style={{ alignItems: 'flex-start', padding: '32px 28px' }}>
        <h1 className="tq-h1">{off ? 'Product learning is switched off for you' : 'This quiz is not here'}</h1>
        <LinkButton to="/prototype/learn" kind="primary">
          Back to home
        </LinkButton>
      </section>
    );
  }
  const questions = quizFor(view.product.id, n);
  const crumb = (
    <p className="tq-crumb">
      <Link to="/prototype/learn">Product learning</Link> / Module {n}: {mod.title}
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
      if (finishedLearning) sub = `Module ${n} is done, and so is Product learning: every module quiz is passed. Sales training is open.`;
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

          <AnswerReview questions={questions} answers={answers} />

          <div className="tq-footbar">
            <span style={{ fontSize: 13, color: '#5B5773' }}>{result.passed ? 'Your progress is saved.' : 'You can take the quiz again after reading the lessons.'}</span>
            {result.passed ? (
              <LinkButton to={preview ? '/prototype/learn' : nextPath} kind="primary" arrow>
                {finishedLearning ? 'Go to Sales training' : 'Continue'}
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
          <QuizFacts passMark={passMark} count={questions.length} result={mod.quiz} />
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

    const submit = () => {
      const { correct, score } = scoreQuiz(questions, answers);
      const passed = score >= passMark;
      if (!preview) act('QUIZ_SUBMIT', { n, score, passed, passMark });
      setResult({ score, passed, correct });
      setStage('result');
    };
    return (
      <>
        {crumb}
        <QuizQuestion label={`Module ${n} quiz`} name={`quiz-${n}`} questions={questions} idx={idx} answers={answers} setIdx={setIdx} setAnswers={setAnswers} onSubmit={submit} />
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
