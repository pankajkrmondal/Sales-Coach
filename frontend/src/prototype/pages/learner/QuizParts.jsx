import Icon from '../../icons.jsx';
import { Bar, Button } from '../../ui.jsx';

/** The quiz screens shared by the module quizzes and the Sales training topic quizzes. */

/** Right answers and the score in percent; an unanswered question counts as wrong. */
export function scoreQuiz(questions, answers) {
  const correct = questions.filter((x, k) => answers[k] === x.answer).length;
  return { correct, score: Math.round((correct / questions.length) * 100) };
}

/** Pass mark, number of questions and the best result so far, before the quiz starts. */
export function QuizFacts({ passMark, count, result }) {
  return (
    <div>
      <div className="tq-rowline">
        <span>Pass mark</span>
        <strong>{passMark}%</strong>
      </div>
      <div className="tq-rowline">
        <span>Questions</span>
        <strong>{count}</strong>
      </div>
      <div className="tq-rowline">
        <span>Your best so far</span>
        <strong>{result ? `${result.best}% · ${result.tries} ${result.tries === 1 ? 'try' : 'tries'}` : 'Not taken yet'}</strong>
      </div>
    </div>
  );
}

/** One question with its choices, and Back and Next. */
export function QuizQuestion({ label, name, questions, idx, answers, setIdx, setAnswers, onSubmit }) {
  const q = questions[idx];
  const last = idx === questions.length - 1;
  return (
    <>
      <span style={{ fontSize: 13, color: '#5B5773' }}>
        {label} · question {idx + 1} of {questions.length}
      </span>
      <Bar percent={((idx + 1) / questions.length) * 100} h={6} label="Quiz progress" />
      <h1 className="tq-lesson-h1" id="quiz-q" style={{ fontSize: 22, lineHeight: 1.4 }}>
        {q.q}
      </h1>
      <div role="radiogroup" aria-labelledby="quiz-q" style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 760 }}>
        {q.options.map((o, k) => (
          <label key={o} className={`tq-choice${answers[idx] === k ? ' on' : ''}`}>
            <input type="radio" name={`${name}-${idx}`} checked={answers[idx] === k} onChange={() => setAnswers((a) => Object.assign([...a], { [idx]: k }))} />
            <span>{o}</span>
          </label>
        ))}
      </div>
      <div className="tq-footbar">
        <Button disabled={idx === 0} onClick={() => setIdx(idx - 1)}>
          Back
        </Button>
        <Button kind="primary" arrow={!last} disabled={answers[idx] === undefined} onClick={last ? onSubmit : () => setIdx(idx + 1)}>
          {last ? 'Submit answers' : 'Next'}
        </Button>
      </div>
    </>
  );
}

/** After the quiz: each question with the learner's answer, and the right one if it differs. */
export function AnswerReview({ questions, answers }) {
  return (
    <>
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
    </>
  );
}
