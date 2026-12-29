import { useState } from 'react';
import { App, Card, Progress, Radio, Space, Tag } from 'antd';
import { CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import dayjs from 'dayjs';
import api, { errorMessage } from '../../services/api.js';
import LoadFailed from '../../components/LoadFailed.jsx';
import { Button, Loading } from '../../components/scoped.jsx';
import usePageTitle from '../../tq/usePageTitle.js';
import { useRememberProgram } from '../../context/ProgramContext.jsx';
import { coursePath } from './courseNav.js';
import CourseTree from './CourseTree.jsx';

const useCourse = (programId) => useQuery({
  queryKey: ['learn-program', programId],
  queryFn: () => api.get(`/learn/programs/${programId}`).then((r) => r.data),
});

function Crumb({ data }) {
  return (
    <div className="mw-learn-crumb">
      <Link to={coursePath(data.program.id)}>Product learning</Link> / Module {data.module.sort_order}: {data.module.title}
    </div>
  );
}

/** Before a try: the rules, the best score so far, lessons to read again, and Start. */
function Overview({ data, onStart, starting }) {
  const navigate = useNavigate();
  const best = data.attempts.length ? Math.max(...data.attempts.map((a) => Number(a.score) || 0)) : null;
  return (
    <>
      <Crumb data={data} />
      <div className="mw-learn-meta"><span>Module quiz · {data.quizSize} questions</span></div>
      <h1 className="mw-learn-title">Module {data.module.sort_order} quiz</h1>
      <p className="mw-learn-lead">
        {data.quizSize} questions drawn from this module. You need {data.passMark}% to pass and open the next module.
        Each try gets different questions where possible.
      </p>
      <dl className="mw-quiz-facts">
        <div><dt>Pass mark</dt><dd>{data.passMark}%</dd></div>
        <div><dt>Questions</dt><dd>{data.quizSize}</dd></div>
        <div><dt>Your best so far</dt><dd>{best === null ? '–' : `${Math.round(best)}% · ${data.attempts.length} ${data.attempts.length === 1 ? 'try' : 'tries'}`}</dd></div>
      </dl>
      {data.passed && <p className="mw-quiz-note">You have passed this quiz. Taking it again does not change your progress.</p>}
      {data.blockedReason && <p className="mw-quiz-note warn">{data.blockedReason}</p>}
      {data.relearn.length > 0 && (
        <div className="mw-quiz-box">
          <h3>Before your next try</h3>
          <p>Read these lessons again{data.lastWeakConcepts.length ? ` (topics to strengthen: ${data.lastWeakConcepts.join(', ')})` : ''}:</p>
          <ul>
            {data.relearn.map((l) => (
              <li key={l.id}>
                <Link to={`/learn/lessons/${l.id}`}>{l.title}</Link>
                {l.reviewed && <Tag color="green" style={{ marginLeft: 8 }}>read again</Tag>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {data.attempts.length > 0 && (
        <div className="mw-quiz-tries">
          <span>Your tries:</span>
          {data.attempts.map((a) => (
            <Tag key={a.id} color={a.passed ? 'green' : 'default'}>{dayjs(a.submitted_at).format('D MMM')} · {Math.round(a.score)}%</Tag>
          ))}
        </div>
      )}
      <div className="mw-learn-foot">
        <span className="mw-learn-foot-note">Unanswered questions count as wrong.</span>
        <Space>
          {!data.canStart && data.relearn[0] && <Button onClick={() => navigate(`/learn/lessons/${data.relearn[0].id}`)}>Read the lessons</Button>}
          {!data.canStart && !data.relearn[0] && <Button onClick={() => navigate(coursePath(data.program.id))}>Back to the course</Button>}
          <Button arrow kind="primary" size="lg" disabled={!data.canStart} loading={starting} onClick={onStart}>
            {data.attempts.length ? 'Start a new try' : 'Start the quiz'}
          </Button>
        </Space>
      </div>
    </>
  );
}

/** One question at a time. */
function Attempt({ data, attempt, onSubmit, submitting }) {
  const [answers, setAnswers] = useState({});
  const [step, setStep] = useState(0);
  const total = attempt.questions.length;
  const q = attempt.questions[step];
  const last = step === total - 1;
  const chosen = answers[q.id];
  const picked = Number.isInteger(chosen);
  return (
    <>
      <Crumb data={data} />
      <div className="mw-learn-meta"><span>Module {data.module.sort_order} quiz · question {step + 1} of {total}</span></div>
      <Progress percent={Math.round((step / total) * 100)} showInfo={false} strokeColor="var(--mw-primary)" />
      <h1 className="mw-quiz-q">{q.stem}</h1>
      <Radio.Group value={chosen} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))} style={{ width: '100%' }}>
        <div className="mw-quiz-options">
          {q.options.map((o, k) => (
            <Radio key={k} value={k} className={`mw-quiz-option${chosen === k ? ' on' : ''}`}>{o}</Radio>
          ))}
        </div>
      </Radio.Group>
      <div className="mw-learn-foot">
        <span className="mw-learn-foot-note">{picked ? ' ' : 'Choose an answer to continue.'}</span>
        <Space>
          {step > 0 && <Button onClick={() => setStep(step - 1)}>Back</Button>}
          {last ? (
            <Button arrow
              kind="primary"
              size="lg"
              disabled={!picked}
              loading={submitting}
              onClick={() => onSubmit(Object.fromEntries(attempt.questions.map((x) => [x.id, answers[x.id] ?? null])))}
            >
              Finish and see my score
            </Button>
          ) : (
            <Button arrow kind="primary" size="lg" disabled={!picked} onClick={() => setStep(step + 1)}>Next question</Button>
          )}
        </Space>
      </div>
    </>
  );
}

/** The result: passed or not yet, what to read again, and every answer reviewed. */
function ResultView({ data, result, onBack }) {
  const navigate = useNavigate();
  const { data: view } = useCourse(data.program.id);
  // The last module opens no other one
  const allDone = view?.modules.every((m) => m.id === data.module.id || m.complete);
  const n = data.module.sort_order;
  return (
    <>
      <Crumb data={data} />
      <div className="mw-learn-meta"><span>Module {n} quiz · your result</span></div>
      <h1 className="mw-learn-title">{result.passed ? `Passed: ${result.score}%` : `${result.score}%: not yet`}</h1>
      <div className="mw-quiz-score">
        <Tag color={result.passed ? 'green' : 'gold'}>{result.passed ? 'Passed' : 'Not passed yet'}</Tag>
        <span>{result.correct} of {result.total} right · pass mark {result.passMark}%</span>
      </div>
      <p className="mw-learn-lead">
        {result.passed ? `Module ${n} is done${allDone ? ', and so is Product learning.' : '. The next module is open.'}` : `You need ${result.passMark}%. Read the module's lessons again, then take the quiz again.`}
      </p>
      {!result.passed && result.relearnLessons.length > 0 && (
        <div className="mw-quiz-box">
          <h3>Before your next try</h3>
          <p>Read these lessons again{result.weakConcepts.length ? ` (topics to strengthen: ${result.weakConcepts.join(', ')})` : ''}:</p>
          <ul>{result.relearnLessons.map((l) => <li key={l.id}><Link to={`/learn/lessons/${l.id}`}>{l.title}</Link></li>)}</ul>
        </div>
      )}
      <h3 className="mw-quiz-review-title">Review your answers</h3>
      <div className="mw-quiz-review">
        {result.results.map((r) => (
          <div key={r.question_id} className={`mw-quiz-answer ${r.correct ? 'right' : 'wrong'}`}>
            <div className="mw-quiz-answer-q">{r.correct ? <CheckOutlined /> : <CloseOutlined />} {r.stem}</div>
            <div>Your answer: {r.chosen_index === null ? 'not answered' : r.options[r.chosen_index]}</div>
            {!r.correct && <div className="mw-quiz-right">Right answer: {r.options[r.correct_index]}</div>}
            {r.explanation && (
              <div className="mw-quiz-why">
                {r.explanation} {r.lesson && <Link to={`/learn/lessons/${r.lesson.id}`}>({r.lesson.title})</Link>}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mw-learn-foot">
        <span className="mw-learn-foot-note">{result.passed ? 'Your progress is saved.' : 'You can take the quiz again after reading the lessons.'}</span>
        <Space>
          <Button onClick={onBack}>Quiz page</Button>
          {result.passed ? (
            <Button arrow kind="primary" size="lg" onClick={() => navigate(coursePath(data.program.id))}>Continue</Button>
          ) : (
            <Button arrow kind="primary" size="lg" onClick={() => navigate(result.relearnLessons[0] ? `/learn/lessons/${result.relearnLessons[0].id}` : coursePath(data.program.id))}>
              Read module {n} again
            </Button>
          )}
        </Space>
      </div>
    </>
  );
}

function TreeFor({ programId, moduleId }) {
  const { data: view } = useCourse(programId);
  if (!view) return <Card loading className="mw-tree" />;
  return <CourseTree view={view} focusId={moduleId} quizActive />;
}

/** Module quiz (doc 09 step 4.3): overview, then the questions, then the result and what to relearn. */
export default function QuizPage() {
  const { moduleId } = useParams();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [attempt, setAttempt] = useState(null);
  const [result, setResult] = useState(null);
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['quiz', moduleId],
    queryFn: () => api.get(`/learn/modules/${moduleId}/quiz`).then((r) => r.data),
    retry: false,
  });
  useRememberProgram(data?.program?.id);
  usePageTitle(data ? `Module ${data.module.sort_order} quiz` : null);
  const start = useMutation({
    mutationFn: () => api.post(`/learn/modules/${moduleId}/quiz/attempts`).then((r) => r.data),
    onSuccess: (a) => { setResult(null); setAttempt(a); window.scrollTo(0, 0); },
    onError: (err) => message.error(errorMessage(err)),
  });
  const submit = useMutation({
    mutationFn: (answers) => api.post(`/learn/quiz/attempts/${attempt.attemptId}/submit`, { answers }).then((r) => r.data),
    onSuccess: (r) => {
      setAttempt(null);
      setResult(r);
      window.scrollTo(0, 0);
      queryClient.invalidateQueries({ queryKey: ['quiz', moduleId] });
      queryClient.invalidateQueries({ queryKey: ['learn-program'] });
      queryClient.invalidateQueries({ queryKey: ['readiness'] });
    },
    onError: (err) => {
      // This try can no longer be handed in (a question was removed, or it was handed in already): back to the quiz page
      if ([404, 409].includes(err.response?.status)) {
        setAttempt(null);
        window.scrollTo(0, 0);
        queryClient.invalidateQueries({ queryKey: ['quiz', moduleId] });
        message.warning(errorMessage(err), 8);
      } else message.error(errorMessage(err));
    },
  });

  if (isLoading) return <Loading />;
  if (!data) return <LoadFailed title="This quiz could not be loaded" error={error} onRetry={refetch} retrying={isFetching} home />;

  return (
    <div className="mw-learn">
      <aside className="mw-learn-side"><TreeFor programId={data.program.id} moduleId={data.module.id} /></aside>
      <Card className="mw-learn-main" styles={{ body: { padding: '24px 32px 28px' } }}>
        {result ? (
          <ResultView data={data} result={result} onBack={() => setResult(null)} />
        ) : attempt ? (
          <Attempt data={data} attempt={attempt} onSubmit={(a) => submit.mutate(a)} submitting={submit.isPending} />
        ) : (
          <Overview data={data} onStart={() => start.mutate()} starting={start.isPending} />
        )}
        {/* 7F (29 Dec 2026): RETIRED, the server always gives the reason (blockedReason). "Read every lesson of this module to open the quiz." */}
      </Card>
    </div>
  );
}
