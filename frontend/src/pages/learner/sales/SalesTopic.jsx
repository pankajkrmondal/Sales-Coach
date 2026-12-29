import { useEffect, useState } from 'react';
import { App, Input, Radio } from 'antd';
import {
  AimOutlined, CheckOutlined, CloseOutlined, EditOutlined, InfoCircleOutlined, LockOutlined, StarOutlined, TeamOutlined,
} from '@ant-design/icons';
import { useMutation } from '@tanstack/react-query';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useRememberProgram } from '../../../context/ProgramContext.jsx';
import LoadFailed from '../../../components/LoadFailed.jsx';
import { Button, Empty, Loading } from '../../../components/scoped.jsx';
import usePageTitle from '../../../tq/usePageTitle.js';
import api, { errorMessage } from '../../../services/api.js';
import { STEPS, salesPath, useSales } from './useSales.js';

/** Left panel: Sales basics, its topics, and the open topic's four steps. */
function TopicPanel({ programId, data, state, topicId, step }) {
  return (
    <aside className="tq-topics card">
      <div className="tq-topics-head">
        <span className="tq-pink-tile"><AimOutlined /></span>
        <div>
          <b>{data.basics.name}</b>
          <span>{state.doneCount} of {state.total} topics done</span>
        </div>
      </div>
      <div className="tq-seg" aria-label={`${state.doneCount} of ${state.total} topics done`}>
        {state.topics.map((s) => <i key={s.id} className={s.complete ? 'done' : ''} />)}
      </div>
      <ol className="tq-topic-list">
        {data.basics.topics.map((t, i) => {
          const s = state.topics[i];
          if (t.id === topicId) {
            return (
              <li key={t.id} className="tq-topic here">
                <div className="tq-topic-row">
                  <span className={`tq-topic-num${s.complete ? ' done' : ' now'}`}>{s.complete ? <CheckOutlined /> : i + 1}</span>
                  <div><b>{t.title}</b><span>{STEPS.length} steps · {s.stepsDone} done</span></div>
                </div>
                <ul className="tq-steps">
                  {STEPS.map((st, j) => {
                    const done = s.done[st.key];
                    const open = s.stepOpen[st.key];
                    const minutes = data.steps[j]?.minutes;
                    const right = done ? 'Done' : !open ? <LockOutlined /> : st.key === 'quiz' ? 'Open now' : `${minutes} min`;
                    const cls = `tq-step${st.key === step ? ' now' : ''}${done ? ' done' : ''}${open ? '' : ' locked'}`;
                    return (
                      <li key={st.key} className={cls}>
                        {open
                          ? <Link to={salesPath(programId, t.id, st.key)}><i />{st.label}<span>{right}</span></Link>
                          : <span className="tq-step-off"><i />{st.label}<span>{right}</span></span>}
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          }
          const body = (
            <>
              <span className={`tq-topic-num${s.complete ? ' done' : ''}`}>{s.complete ? <CheckOutlined /> : i + 1}</span>
              <div>
                <b>{t.title}</b>
                <span>{s.complete ? `Done · quiz ${s.quiz?.best ?? 100}%` : s.open ? `${s.stepsDone} of ${STEPS.length} steps done` : `Opens after topic ${i}`}</span>
              </div>
              {!s.open && <LockOutlined className="tq-topic-lock" />}
            </>
          );
          return (
            <li key={t.id} className={`tq-topic${s.open ? '' : ' locked'}`}>
              {s.open ? <Link className="tq-topic-row" to={salesPath(programId, t.id, s.next || 'learn')}>{body}</Link> : <div className="tq-topic-row">{body}</div>}
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

/** What the customer says. Always marked as an example: these are not real calls. */
function CustomerSays({ who, text }) {
  return (
    <div className="tq-says">
      <span className="tq-says-icon"><TeamOutlined /></span>
      <div>
        <div className="tq-says-who"><b>Customer</b> <span>{who}</span> <em className="tq-chip">Example</em></div>
        <p>“{text}”</p>
      </div>
    </div>
  );
}

function Foot({ hint, children }) {
  return (
    <div className="tq-foot">
      <span>{hint}</span>
      <div>{children}</div>
    </div>
  );
}

function LearnStep({ topic, onDone, saving }) {
  const { learn } = topic;
  return (
    <>
      <h1 className="tq-step-title">{topic.title}</h1>
      <div className="tq-lesson">
        {learn.blocks.map((b, i) => {
          if (b.t === 'h2') return <h2 key={i}>{b.text}</h2>;
          if (b.t === 'p') return <p key={i}>{b.text}</p>;
          if (b.t === 'ul') return <ul key={i}>{b.items.map(([name, text]) => <li key={name}><strong>{name}</strong> {text}</li>)}</ul>;
          if (b.t === 'steps') {
            return (
              <div key={i} className="tq-step-tiles">
                {b.items.map(([name, text], j) => (
                  <div key={name} className="tq-step-tile"><span>{j + 1}</span><b>{name}</b><p>{text}</p></div>
                ))}
              </div>
            );
          }
          return null;
        })}
      </div>
      {learn.remember && <div className="tq-note"><InfoCircleOutlined /><div><b>Remember:</b> {learn.remember}</div></div>}
      <Foot hint="Next: see a good and a poor reply">
        <Button arrow kind="primary" size="lg" loading={saving} onClick={onDone}>Mark as read and continue</Button>
      </Foot>
    </>
  );
}

function SeeStep({ topic, onDone, saving }) {
  const { see } = topic;
  return (
    <>
      <h1 className="tq-step-title">{see.title}</h1>
      <p className="tq-step-intro">Read what the customer says, then compare the two replies.</p>
      <CustomerSays who={see.who} text={see.text} />
      <div className="tq-compare">
        <div className="tq-reply good">
          <span className="tq-reply-tag"><CheckOutlined /> Good reply</span>
          <p>“{see.good.text}”</p>
          <div className="tq-reply-why"><b>Why</b><span>{see.good.why}</span></div>
        </div>
        <div className="tq-reply poor">
          <span className="tq-reply-tag"><CloseOutlined /> Poor reply</span>
          <p>“{see.poor.text}”</p>
          <div className="tq-reply-why"><b>Why</b><span>{see.poor.why}</span></div>
        </div>
      </div>
      {see.note && <div className="tq-note"><AimOutlined /><div><b>{see.note[0]}</b> {see.note[1]}</div></div>}
      {/* G-07 (23 Dec 2026): Try it left the topic; See it goes to the quiz. RETIRED:
      <Foot hint="Next: your turn to reply">
        <Button arrow kind="primary" size="lg" loading={saving} onClick={onDone}>Try it yourself</Button>
      </Foot> */}
      <div className="tq-note"><AimOutlined /><div><b>Try it out loud in Practise.</b> Hands-on practice with AI buyers is in Practise, once Learning is finished.</div></div>
      <Foot hint="Next: the quiz">
        <Button arrow kind="primary" size="lg" loading={saving} onClick={onDone}>Take the quiz</Button>
      </Foot>
    </>
  );
}

/** Feedback on a Try it reply: the customer's words, the reply, the steps used and a model reply. */
function Feedback({ fb, passMark, quizCount, onAgain, onQuiz }) {
  const used = fb.steps.filter((c) => c.used).length;
  return (
    <>
      <h1 className="tq-step-title">Your feedback</h1>
      <div className="tq-fb-said">
        <p>The customer said: “{fb.says}”</p>
        <div className="tq-fb-reply"><span>You replied</span><p>{fb.reply}</p></div>
      </div>
      <div className="tq-fb-head">
        <h2>{fb.heading}</h2>
        <span className="tq-fb-count">{used} of {fb.steps.length} used</span>
      </div>
      <div className="tq-fb-grid">
        {fb.steps.map((c, i) => (
          <div key={c.name} className={`tq-fb-check ${c.used ? 'good' : 'add'}`}>
            {c.used ? <CheckOutlined /> : <EditOutlined />}
            <div>
              <b>{i + 1}. {c.name} · {c.used ? 'done well' : 'add this'}</b>
              <span>{c.note}</span>
            </div>
          </div>
        ))}
      </div>
      <p className="tq-fb-hint">This feedback looks for a few key words in your reply.</p>
      <div className="tq-model">
        <div className="tq-model-head"><StarOutlined /> <b>A model reply</b> <em className="tq-chip">Example</em></div>
        <p>“{fb.model}”</p>
      </div>
      <Foot hint={`Next: ${quizCount} questions, pass mark ${passMark}%`}>
        <Button size="lg" onClick={onAgain}>Try again</Button>
        <Button arrow kind="primary" size="lg" onClick={onQuiz}>Go to the quiz</Button>
      </Foot>
    </>
  );
}

// eslint-disable-next-line no-unused-vars -- G-07: Try it is retired, kept for now
function TryStep({ programId, topic, saved, passMark, onFeedback, onQuiz }) {
  const { message } = App.useApp();
  const { tryIt } = topic;
  const [again, setAgain] = useState(false);
  const [pick, setPick] = useState(null);
  const [own, setOwn] = useState('');
  const writeOwn = pick === 'own';
  const ask = useMutation({
    mutationFn: (body) => api.post(`/learn/programs/${programId}/sales/topics/${topic.id}/try`, body).then((r) => r.data),
    onSuccess: (saved) => {
      setAgain(false);
      onFeedback(saved);
    },
    onError: (err) => message.error(errorMessage(err)),
  });

  if (saved?.feedback && !again) {
    return (
      <Feedback
        fb={saved.feedback}
        passMark={passMark}
        quizCount={topic.quiz.length}
        onAgain={() => { setAgain(true); setPick(null); setOwn(''); }}
        onQuiz={onQuiz}
      />
    );
  }
  const ready = pick !== null && (!writeOwn || own.trim().length >= 3);
  return (
    <>
      <h1 className="tq-step-title">{tryIt.title}</h1>
      <p className="tq-step-intro">Pick the reply you would give, or write your own.</p>
      <CustomerSays who={tryIt.who} text={tryIt.text} />
      <h3 className="tq-reply-label">Your reply</h3>
      <Radio.Group className="tq-options" value={pick} onChange={(e) => setPick(e.target.value)}>
        {tryIt.choices.map((o, i) => (
          <Radio key={o} value={i} className={`tq-option${pick === i ? ' on' : ''}`}>{o}</Radio>
        ))}
        <div className={`tq-option own${writeOwn ? ' on' : ''}`}>
          <Radio value="own"><b>Write my own</b></Radio>
          {writeOwn && (
            <>
              <Input.TextArea
                autoFocus
                value={own}
                onChange={(e) => setOwn(e.target.value)}
                autoSize={{ minRows: 3, maxRows: 8 }}
                maxLength={1200}
                placeholder="Type what you would say to the customer"
              />
              <span className="tq-own-hint">One to three sentences. Hinglish is fine.</span>
            </>
          )}
        </div>
      </Radio.Group>
      <Foot hint="This is practice. It does not change your quiz score.">
        <Button arrow
          kind="primary"
          size="lg"
          disabled={!ready}
          loading={ask.isPending}
          onClick={() => ask.mutate(writeOwn ? { reply: own.trim() } : { choice: pick })}
        >
          Get feedback
        </Button>
      </Foot>
    </>
  );
}

function QuizStep({ programId, n, topic, basics, saved, nextTopic, onResult, onNext, onLearn }) {
  const { message } = App.useApp();
  const blank = () => topic.quiz.map(() => null);
  const [answers, setAnswers] = useState(blank);
  const [result, setResult] = useState(null);
  const passedBefore = !!saved?.passed;
  const submit = useMutation({
    mutationFn: () => api.post(`/learn/programs/${programId}/sales/topics/${topic.id}/quiz`, { answers }).then((r) => r.data),
    onSuccess: (saved) => {
      setResult(saved.result);
      onResult(saved);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    onError: (err) => message.error(errorMessage(err)),
  });
  const answered = answers.filter((a) => a !== null).length;
  let resultText = '';
  if (result) {
    if (!result.passed) resultText = passedBefore ? `You passed this quiz before, with ${saved.best}%. That score stays.` : `You need ${basics.passMark}%. Go through the topic again, then take the quiz again. The topic starts again from Learn it.`;
    else resultText = nextTopic ? `Topic ${n} is done. Topic ${n + 1} is open.` : `Topic ${n} is done, and so is Learning. Practise is open.`;
  }

  return (
    <>
      <h1 className="tq-step-title">Topic {n} quiz</h1>
      <p className="tq-step-intro">
        {topic.quiz.length} questions · pass mark {basics.passMark}%
        {passedBefore && ' · You have passed this quiz. Taking it again does not change your progress, and your best score counts.'}
      </p>
      {result && (
        <div className={`tq-quiz-result ${result.passed ? 'pass' : 'fail'}`}>
          <b>{result.score}%</b>
          <div>
            <strong>{result.passed ? `Passed: ${result.score}%` : 'Not passed yet'}</strong>
            <span>{result.right} of {result.total} right. {resultText}</span>
          </div>
        </div>
      )}
      <ol className="tq-quiz">
        {topic.quiz.map((q, i) => {
          const r = result?.results[i];
          return (
            <li key={q.q} className={r ? (r.correct ? 'right' : 'wrong') : ''}>
              <b>{q.q}</b>
              <Radio.Group
                disabled={!!result}
                value={answers[i]}
                onChange={(e) => setAnswers((a) => a.map((x, j) => (j === i ? e.target.value : x)))}
              >
                {q.options.map((o, j) => (
                  <Radio key={o} value={j} className={r && j === r.answer ? 'tq-quiz-answer' : ''}>{o}</Radio>
                ))}
              </Radio.Group>
              {r && !r.correct && <p className="tq-quiz-why"><CloseOutlined /> The right answer: {q.options[r.answer]}</p>}
            </li>
          );
        })}
      </ol>
      {!result ? (
        <Foot hint={answered < topic.quiz.length ? 'Answer each question to go on.' : 'Your progress is saved.'}>
          <Button arrow kind="primary" size="lg" disabled={answered < topic.quiz.length} loading={submit.isPending} onClick={() => submit.mutate()}>
            Check my answers
          </Button>
        </Foot>
      ) : result.passed || passedBefore ? (
        <Foot hint="Your best quiz score counts.">
          <Button size="lg" onClick={() => { setResult(null); setAnswers(blank()); }}>Take it again</Button>
          <Button arrow kind="primary" size="lg" onClick={onNext}>{nextTopic ? 'Start the next topic' : 'Back to Sales learning'}</Button>
        </Foot>
      ) : (
        <Foot hint="The topic starts again from Learn it.">
          <Button arrow kind="primary" size="lg" onClick={onLearn}>Go through the topic again</Button>
        </Foot>
      )}
    </>
  );
}

/** One Sales basics topic: Learn it, See it, Quiz (G-07: Try it left), with the topics on the left. */
export default function SalesTopic() {
  const { programId, topicId, step = 'learn' } = useParams();
  const navigate = useNavigate();
  useRememberProgram(programId);
  const sales = useSales(programId);
  const { data, state, markStep, setTopic } = sales;
  const { message } = App.useApp();
  usePageTitle(data?.basics?.topics.find((t) => t.id === topicId)?.title);
  // A failed quiz restarts the topic; keep the result on screen until the learner moves on
  const [holdQuiz, setHoldQuiz] = useState(null);
  // Learn it / See it: saved by the server before the next step opens
  const read = useMutation({
    mutationFn: ({ topicId, step }) => markStep(topicId, step),
    onError: (err) => message.error(errorMessage(err)),
  });

  useEffect(() => { window.scrollTo({ top: 0 }); }, [topicId, step]);

  if (sales.error) return <LoadFailed title="Sales learning could not be loaded" error={sales.error} onRetry={sales.retry} retrying={sales.retrying} home />;
  if (sales.isLoading || !data) return <Loading />;
  if (!data.available || !sales.open) return <Navigate to={salesPath(programId)} replace />;
  const idx = data.basics.topics.findIndex((t) => t.id === topicId);
  if (idx < 0) {
    return <Empty title="This topic is not here" action={<Button onClick={() => navigate(salesPath(programId))}>Back to Sales learning</Button>}>It may have moved. Your next step is on the Sales learning page.</Empty>;
  }
  const topic = data.basics.topics[idx];
  const s = state.topics[idx];
  const stepIdx = STEPS.findIndex((x) => x.key === step);
  if (!s.open) return <Navigate to={salesPath(programId)} replace />;
  // G-07: an old Try it link opens See it
  if (step === 'try') return <Navigate to={salesPath(programId, topic.id, 'see')} replace />;
  const holding = step === 'quiz' && holdQuiz === topic.id;
  if (stepIdx < 0 || (!s.stepOpen[step] && !holding)) return <Navigate to={salesPath(programId, topic.id, s.next || 'learn')} replace />;

  const go = (st) => navigate(salesPath(programId, topic.id, st));
  const nextTopic = data.basics.topics[idx + 1] || null;
  const minutes = (data.steps || []).find((x) => x.key === step)?.minutes;

  let body;
  const readAndGo = (doneAlready, next) => {
    if (doneAlready) go(next);
    else read.mutate({ topicId: topic.id, step }, { onSuccess: () => go(next) });
  };
  if (step === 'learn') body = <LearnStep topic={topic} saving={read.isPending} onDone={() => readAndGo(s.done.learn, 'see')} />;
  // G-07 (23 Dec 2026): See it goes to the quiz. RETIRED: onDone={() => readAndGo(s.done.see, 'try')}
  else if (step === 'see') body = <SeeStep topic={topic} saving={read.isPending} onDone={() => readAndGo(s.done.see, 'quiz')} />;
  // G-07: RETIRED, the Try it step (TryStep stays in this file, unused):
  // else if (step === 'try') {
  //   body = (
  //     <TryStep key={topic.id} programId={programId} topic={topic} saved={s.tried} passMark={data.basics.passMark}
  //       onFeedback={(saved) => setTopic(topic.id, saved.progress)} onQuiz={() => go('quiz')} />
  //   );
  // }
  else {
    body = (
      <QuizStep
        key={topic.id}
        programId={programId}
        n={idx + 1}
        topic={topic}
        basics={data.basics}
        saved={s.quiz}
        nextTopic={nextTopic}
        onResult={(saved) => {
          // Not passed (and never passed before): the server starts the topic again from Learn it
          if (!saved.result.passed && !s.quiz?.passed) setHoldQuiz(topic.id);
          setTopic(topic.id, saved.progress);
        }}
        onNext={() => navigate(nextTopic ? salesPath(programId, nextTopic.id, 'learn') : salesPath(programId))}
        onLearn={() => { setHoldQuiz(null); go('learn'); }}
      />
    );
  }

  return (
    <div className="tq-sales">
      <TopicPanel programId={programId} data={data} state={state} topicId={topic.id} step={step} />
      <main className="tq-sales-main card">
        <div className="tq-crumb">
          <Link to={salesPath(programId)}>Sales learning</Link> / <Link to={salesPath(programId)}>{data.basics.name}</Link> / {topic.title}
        </div>
        <div className="tq-meta">Step {stepIdx + 1} of {STEPS.length} · {STEPS[stepIdx].label}{minutes ? ` · about ${minutes} minutes` : ''}</div>
        {body}
      </main>
    </div>
  );
}
