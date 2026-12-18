import { Button, Card, Result, Spin, Tag } from 'antd';
import {
  AimOutlined, ArrowRightOutlined, CheckCircleFilled, CheckOutlined, FlagOutlined, LockOutlined, MailOutlined, PhoneOutlined,
} from '@ant-design/icons';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { IconTile } from '../../../components/ui.jsx';
import StageLocked from '../../../components/StageLocked.jsx';
import { useRememberProgram } from '../../../context/ProgramContext.jsx';
import { errorMessage } from '../../../services/api.js';
import { STEPS, salesPath, useSales } from './useSales.js';

export const BETA_ICON = { phone: <PhoneOutlined />, mail: <MailOutlined /> };
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];

/** Quiz column text for one topic. */
function topicQuizText(s) {
  if (s.quiz?.best != null) return `${s.quiz.best}%`;
  if (!s.open) return 'Not yet';
  return s.done.try ? 'Ready to take' : 'After Try it';
}

/** Status pill for one topic. */
function topicStatus(s, current) {
  if (s.complete) return <Tag color="green" icon={<CheckOutlined />}>Done</Tag>;
  if (current) return <Tag color="purple">● {s.stepsDone ? `Step ${s.stepsDone + 1} of 4 now` : 'Start here'}</Tag>;
  if (s.open) return <Tag color="blue">Open</Tag>;
  return <Tag icon={<LockOutlined />}>Locked</Tag>;
}

/** The topics table: topic, quiz, status. */
export function TopicTable({ programId, data, state }) {
  return (
    <table className="mw-home-table">
      <thead><tr><th>Topic</th><th>Quiz</th><th>Status</th></tr></thead>
      <tbody>
        {data.basics.topics.map((t, i) => {
          const s = state.topics[i];
          const current = i === state.currentIdx;
          return (
            <tr key={t.id} className={current ? 'now' : ''}>
              <td>{s.open ? <Link to={salesPath(programId, t.id, s.next || 'learn')}>{i + 1}. {t.title}</Link> : <span className="muted">{i + 1}. {t.title}</span>}</td>
              <td className="muted">{topicQuizText(s)}</td>
              <td>{topicStatus(s, current)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** The next step in Sales basics, for the dark banner (here and on Home). */
export function salesNext(programId, data, state) {
  const i = state.currentIdx;
  const topic = data.basics.topics[i];
  const s = state.topics[i];
  const step = STEPS.findIndex((x) => x.key === s.next);
  const minutes = data.steps[step]?.minutes;
  const left = state.total - state.doneCount;
  const after = i === 0 && !s.stepsDone ? 'Then an example, a try of your own, and a quiz.'
    : left === 1 ? 'This is the last topic before Practise opens.'
      : left === 2 ? 'After this topic, only one is left.'
        : `After this topic, ${WORDS[left - 1] ?? left - 1} are left.`;
  return {
    title: `${data.basics.name}: ${topic.title}`,
    text: `Topic ${i + 1} of ${state.total}, step ${step + 1} of 4: ${STEPS[step].label}${minutes ? ` · about ${minutes} minutes` : ''}. ${after}`,
    cta: s.stepsDone ? 'Continue the topic' : 'Start the topic',
    to: salesPath(programId, topic.id, s.next),
  };
}

/** "More ways to sell": the optional Beta categories. */
function MoreWays({ programId, beta }) {
  if (!beta?.length) return null;
  return (
    <>
      <h2 className="mw-section-title" style={{ marginTop: 8 }}>More ways to sell</h2>
      <p className="mw-section-sub">Early previews. The final list comes from the MeraWork sales team.</p>
      <div className="tq-more-grid">
        {beta.map((c) => (
          <div key={c.id} className="tq-more-card">
            <div className="tq-more-head">
              <IconTile small icon={BETA_ICON[c.icon] || <AimOutlined />} color="violet" />
              <h3>{c.name}</h3>
              <span className="tq-beta">Beta</span>
            </div>
            <p>{c.text}</p>
            <div className="tq-more-tags">{(c.short || []).map((t) => <span key={t}>{t}</span>)}</div>
            <div className="tq-more-foot">
              <span>Optional. Not needed to open Practise.</span>
              <Link to={`${salesPath(programId)}/more/${c.id}`} className="mw-path-link" aria-label={`Preview ${c.name}`}>Preview <ArrowRightOutlined /></Link>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

/** Sales training (stage 2 of 4): next step, the topics, what you learn, and the Beta previews. */
export default function SalesHome() {
  const { programId } = useParams();
  const navigate = useNavigate();
  useRememberProgram(programId);
  const sales = useSales(programId);
  const { data, state, learning, view } = sales;

  if (sales.error) return <Result status="warning" title={errorMessage(sales.error)} extra={<Button onClick={() => navigate('/learn')}>Back to Home</Button>} />;
  if (sales.isLoading || !data) return <Spin />;
  if (!data.available) {
    return <Result status="info" title="No Sales training for this course yet" extra={<Button onClick={() => navigate('/learn')}>Back to Home</Button>} />;
  }
  if (!sales.open) {
    return (
      <StageLocked
        stage="Stage 2 of 4 · Sales training"
        title="Sales training opens when Product learning is finished"
        text={`You have finished ${learning.done} of ${learning.total} modules. Pass the rest of the module quizzes and Sales training opens by itself.`}
        cta="Continue learning"
        to={`/learn/programs/${programId}`}
        note={`Already know ${view?.program?.product?.name || 'the product'}? Ask your admin to switch Product learning off for you.`}
      />
    );
  }

  const finished = state.complete;
  const next = finished ? null : salesNext(programId, data, state);
  const { basics } = data;

  return (
    <>
      <header className="mw-home-head">
        <div className="mw-eyebrow">Stage 2 of 4 · Sales training</div>
        <h1 className="mw-page-title">
          {finished
            ? <>Sales training is <span className="mw-gradient-text">finished</span> <Tag color="green" icon={<CheckOutlined />} className="tq-title-tag">Done</Tag></>
            : <>Sales <span className="mw-gradient-text">training</span></>}
        </h1>
        <p className="mw-page-sub">
          {finished
            ? `You passed all ${WORDS[state.total] || state.total} ${basics.name} quizzes. Practise is open.`
            : `Learn how to sell: see it, try it, then pass the quiz. Finish ${basics.name} to open Practise.`}
        </p>
      </header>

      <section className="mw-next">
        <div className="mw-next-text">
          <div className="mw-next-eyebrow">Your next step</div>
          <h2>{finished ? 'Make your first practice call' : next.title}</h2>
          <p>{finished ? 'Talk to an AI buyer and use what you learned. Your first call sets your readiness on six skills.' : next.text}</p>
        </div>
        <div className="mw-next-side">
          {finished ? (
            <Button size="large" className="mw-next-btn" onClick={() => navigate(`/learn/programs/${programId}/roleplay`)}>Go to Practise <PhoneOutlined /></Button>
          ) : (
            <Button size="large" className="mw-next-btn" onClick={() => navigate(next.to)}>{next.cta} <ArrowRightOutlined /></Button>
          )}
        </div>
      </section>

      <div className="mw-home-grid">
        <Card className="mw-home-card">
          <div className="mw-home-card-head">
            <div className="mw-home-card-title">
              <IconTile small icon={finished ? <CheckOutlined /> : <AimOutlined />} color={finished ? 'green' : 'violet'} />
              <div>
                <h3>{basics.name}</h3>
                <span>{state.doneCount} of {state.total} topics done · pass mark {basics.passMark}%</span>
              </div>
            </div>
            {!finished && <Tag color="purple" style={{ borderRadius: 999 }}>Needed for Practise</Tag>}
          </div>
          <TopicTable programId={programId} data={data} state={state} />
          <p className="mw-home-foot">
            {finished ? 'Every topic stays open. Read or try any of them again. Your best quiz score counts.' : 'Topics open one by one as you pass each quiz. Your best quiz score counts.'}
          </p>
        </Card>
        <Card className="mw-home-card">
          <div className="mw-home-card-title" style={{ marginBottom: 14 }}>
            <IconTile small icon={<FlagOutlined />} color="violet" />
            <h3>{finished ? 'What you learned' : 'What you will learn'}</h3>
          </div>
          <ul className="tq-learned">
            {basics.topics.map((t, i) => (
              <li key={t.id} className={state.topics[i].complete ? 'done' : ''}>
                {state.topics[i].complete ? <CheckCircleFilled /> : <span className="tq-learned-dot" />}
                {t.learned}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <MoreWays programId={programId} beta={data.beta} />
    </>
  );
}
