import { Tag } from 'antd';
import {
  CheckOutlined, LockOutlined, MailOutlined, PhoneOutlined,
} from '@ant-design/icons';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { IconTile } from '../../../components/ui.jsx';
import { Button, Empty, Loading } from '../../../components/scoped.jsx';
import LoadFailed from '../../../components/LoadFailed.jsx';
import StageLocked from '../../../components/StageLocked.jsx';
import { useRememberProgram } from '../../../context/ProgramContext.jsx';
import { STEPS, salesPath, salesTeam, stageLabel, useSales } from './useSales.js';
import '../../../tq/fonts.js';
import '../../../tq/tq.css';
import Icon from '../../../tq/icons.jsx';
import {
  ArrowLink, Bar2, BetaTag, CardHead, CheckItem, Hl, IconTile as TqTile, LinkButton, PageHead, StatusPill, TBox,
} from '../../../tq/ui.jsx';

export const BETA_ICON = { phone: <PhoneOutlined />, mail: <MailOutlined /> };
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];

/** Quiz column text for one topic. */
function topicQuizText(s) {
  if (s.quiz?.best != null) return `${s.quiz.best}%`;
  if (!s.open) return 'Not yet';
  // G-07: the quiz opens after See it. RETIRED: return s.done.try ? 'Ready to take' : 'After Try it';
  return s.done.see ? 'Ready to take' : 'After See it';
}

/** Status pill for one topic. */
function topicStatus(s, current) {
  if (s.complete) return <Tag color="green" icon={<CheckOutlined />}>Done</Tag>;
  if (current) return <Tag color="purple">● {s.stepsDone ? `Step ${s.stepsDone + 1} of ${STEPS.length} now` : 'Start here'}</Tag>;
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
  const minutes = (data.steps || []).find((x) => x.key === s.next)?.minutes;
  const left = state.total - state.doneCount;
  const after = i === 0 && !s.stepsDone ? 'Then an example and a quiz.'
    : left === 1 ? 'This is the last topic before Practise opens.'
      : left === 2 ? 'After this topic, only one is left.'
        : `After this topic, ${WORDS[left - 1] ?? left - 1} are left.`;
  return {
    title: `${data.basics.name}: ${topic.title}`,
    text: `Topic ${i + 1} of ${state.total}, step ${step + 1} of ${STEPS.length}: ${STEPS[step].label}${minutes ? ` · about ${minutes} minutes` : ''}. ${after}`,
    cta: s.stepsDone ? 'Continue the topic' : 'Start the topic',
    to: salesPath(programId, topic.id, s.next),
  };
}

/** The dark band (as the prototype): next topic and step, the step dashes, one button. */
function NextBand({ band }) {
  return (
    <section className="tq-dark" aria-labelledby="next-h">
      <div className="tq-dark-text">
        <p className="tq-label-caps light">Your next step</p>
        <h2 id="next-h">{band.title}</h2>
        <p className="line">{band.line}</p>
      </div>
      <div className="tq-dark-side">
        {band.dots}
        <LinkButton to={band.to} kind="white" size="lg" arrow={!band.icon}>
          {band.cta}
          {band.icon && <Icon name={band.icon} size={16} width={2} />}
        </LinkButton>
      </div>
    </section>
  );
}

/** The band's content for the current topic. */
function salesBand(programId, data, state) {
  const i = state.currentIdx;
  const topic = data.basics.topics[i];
  const s = state.topics[i];
  const now = Math.max(0, STEPS.findIndex((x) => x.key === s.next));
  const step = (data.steps || []).find((x) => x.key === STEPS[now].key) || {};
  const length = step.minutes ? `about ${step.minutes} minutes` : `${topic.quiz.length} questions`;
  const left = state.total - state.doneCount - 1;
  let after = 'This is the last topic before Practise opens.';
  if (i === 0 && !s.stepsDone) after = 'Then an example and a quiz.';
  else if (left === 1) after = 'After this topic, only one is left.';
  else if (left > 1) after = `After this topic, ${WORDS[left] ?? left} are left.`;
  return {
    title: topic.title,
    line: `Topic ${i + 1} of ${state.total}, step ${now + 1} of ${STEPS.length}: ${STEPS[now].label} · ${length}. ${after}`,
    cta: s.stepsDone ? 'Continue the topic' : 'Start the topic',
    to: salesPath(programId, topic.id, s.next),
    dots: (
      <div className="tq-dark-steps" role="img" aria-label={`Step ${now + 1} of ${STEPS.length} now: ${STEPS[now].label}`}>
        {STEPS.map((x, k) => <span key={x.key} className={`s${k < now ? ' on' : k === now ? ' half' : ''}`} />)}
      </div>
    ),
  };
}

function quizCell(s) {
  if (s.complete) return `${s.quiz?.best ?? 100}%`;
  if (!s.open) return <span className="tq-muted">Not yet</span>;
  if (s.quiz?.tries) return <span className="tq-muted">{s.quiz.best}%, not passed</span>;
  return <span className="tq-muted">{s.next === 'quiz' ? 'Open now' : 'After See it'}</span>;
}

/** The topics of Sales basics with quiz and status (as the prototype); an open topic links to its next step. */
function Topics({ programId, data, state, short }) {
  return (
    <TBox label="Sales basics topics" minWidth={460} cols={[{ label: 'Topic', width: '54%' }, { label: 'Quiz', width: '20%' }, { label: 'Status', width: '26%' }]}>
      {data.basics.topics.map((t, i) => {
        const s = state.topics[i];
        const status = s.complete ? 'done' : s.open ? 'here' : 'locked';
        const label = status === 'here' ? (i === state.currentIdx ? (s.stepsDone || s.quiz ? 'In progress' : 'Start here') : 'Open') : undefined;
        return (
          <tr key={t.id}>
            <th scope="row">
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {s.open ? <Link to={salesPath(programId, t.id, s.next || 'learn')} className="tq-topic-link">{i + 1}. {t.title}</Link> : <span>{i + 1}. {t.title}</span>}
                {!short && <span style={{ fontSize: 'var(--tq-t-help)', fontWeight: 400, color: 'var(--tq-muted)' }}>{t.note}</span>}
              </span>
            </th>
            <td className="nowrap">{quizCell(s)}</td>
            <td><StatusPill status={status}>{label}</StatusPill></td>
          </tr>
        );
      })}
    </TBox>
  );
}

/** Calling and Emails, Beta: previews that are never needed for Practise. */
// eslint-disable-next-line no-unused-vars -- 23 Dec 2026: not shown in Sales learning; kept for Practise later
function BetaCards({ programId, beta, product }) {
  if (!beta?.length) return null;
  return (
    <section aria-labelledby="more-h" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h2 id="more-h" className="tq-sec">More ways to sell</h2>
        {/* G-02 (19 Dec 2026): every product has Sales training, so the line names its own sales team. RETIRED: */}
        {/* <p className="tq-sub">Early previews. The final list comes from the MeraWork sales team.</p> */}
        <p className="tq-sub">Early previews. The final list comes from {salesTeam(product)}.</p>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20 }}>
        {beta.map((c) => (
          <section key={c.id} className="tq-card tq-betacard" style={{ flex: '1 1 300px' }} aria-labelledby={`beta-${c.id}`}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <TqTile icon={c.icon} tone="mist" size={40} />
                <h3 id={`beta-${c.id}`} className="tq-h2">{c.name}</h3>
              </span>
              <BetaTag />
            </div>
            <p className="tq-p">{c.text}</p>
            <div className="tq-facts">{(c.short || []).map((x) => <span key={x} className="tq-fact">{x}</span>)}</div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginTop: 'auto' }}>
              <span className="tq-small">Optional. Not needed to open Practise.</span>
              <ArrowLink to={`${salesPath(programId)}/more/${c.id}`} aria-label={`Preview ${c.name}`}>Preview</ArrowLink>
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}

/** Sales learning (G-07: part of stage 1 of 3, Learning), as the prototype: next step, Sales basics, how a topic works, Beta previews. */
export default function SalesHome() {
  const { programId } = useParams();
  const navigate = useNavigate();
  useRememberProgram(programId);
  const sales = useSales(programId);
  const { data, state, learning, view } = sales;

  if (sales.error) return <LoadFailed title="Sales learning could not be loaded" error={sales.error} onRetry={sales.retry} retrying={sales.retrying} home />;
  if (sales.isLoading || !data) return <Loading />;
  if (!data.available) {
    return <Empty title="No Sales learning for this course yet" action={<Button onClick={() => navigate('/learn')}>Back to Home</Button>} />;
  }
  // G-07. RETIRED: const kicker = `${stageLabel(sales, 'sales')} · Sales training`;
  const kicker = `${stageLabel(sales, 'sales')} · Learning · Sales learning`;
  if (!sales.open) {
    return (
      <StageLocked
        stage={kicker}
        title="Sales learning opens when Product learning is finished"
        text={`You have finished ${learning.done} of ${learning.total} modules. Pass the rest of the module quizzes and Sales learning opens by itself.`}
        cta="Continue Product learning"
        to={`/learn/programs/${programId}`}
        note={`Already know ${view?.program?.product?.name || 'the product'}? You can go through the lessons quickly, but you need to pass every module quiz.`}
      />
    );
  }

  const { basics } = data;
  if (state.complete) {
    return (
      <div className="tq tq-themed tq-in-app">
        <PageHead kicker={kicker} title={<>Sales learning is <Hl>finished</Hl></>} pill={<StatusPill status="done" />} lead={`You passed all ${state.total} ${basics.name} quizzes. Learning is finished and Practise is open.`} />
        <NextBand band={{ title: 'Make your first practice call', line: 'Talk to an AI buyer and use what you learned. Your first call sets your readiness on six skills.', cta: 'Go to Practise', icon: 'phone', to: `/learn/programs/${programId}/roleplay` }} />
        <div className="tq-wrap stretch">
          <section className="tq-card" style={{ flex: '1 1 520px' }} aria-labelledby="basics-h">
            <CardHead icon="check" tone="done" id="basics-h" title={basics.name} sub={`${state.doneCount} of ${state.total} topics done · pass mark ${basics.passMark}%`} />
            <Topics programId={programId} data={data} state={state} short />
            <p className="tq-small">Every topic stays open. Read any of them again. Your best quiz score counts.</p>
          </section>
          <section className="tq-card tq-sidecard" aria-labelledby="learned-h">
            <CardHead icon="flag" id="learned-h" title="What you learned" />
            <ul className="tq-ticks" style={{ gap: 18 }}>
              {basics.topics.map((t) => <CheckItem key={t.id} done title={t.learned} />)}
            </ul>
          </section>
        </div>
        {/* 23 Dec 2026: "More ways to sell" (Calling, Emails) left Sales learning; kept for Practise later. RETIRED:
        <BetaCards programId={programId} beta={data.beta} product={view?.program?.product?.name} /> */}
      </div>
    );
  }

  const pct = Math.round((state.doneCount / state.total) * 100);
  return (
    <div className="tq tq-themed tq-in-app">
      <PageHead
        kicker={kicker}
        title={<>Learn how to <Hl>sell</Hl></>}
        lead={`You know the product. Now learn how to talk about it with a customer. Finish ${basics.name} and Practise opens.`}
      />
      <NextBand band={salesBand(programId, data, state)} />
      <div className="tq-wrap stretch">
        <section className="tq-card here" style={{ flex: '1 1 520px', gap: 18 }} aria-labelledby="basics-h">
          <CardHead icon="target" tone="pink" id="basics-h" title={basics.name} sub={`${state.total} topics · for everyone`} extra={<span className="tq-pill">Needed for Practise</span>} />
          <div className="tq-stage-prog">
            <div className="row">
              <b>{state.doneCount} of {state.total} topics done</b>
              <span>{pct}%</span>
            </div>
            <Bar2 percent={pct} label={`${state.doneCount} of ${state.total} topics done`} />
          </div>
          <Topics programId={programId} data={data} state={state} />
        </section>
        <section className="tq-card tq-sidecard" aria-labelledby="how-h">
          <CardHead icon="list" id="how-h" title="How a topic works" />
          <ol className="tq-vsteps">
            {(data.steps || []).map((x, i) => (
              <li key={x.key}>
                <span className="tq-dot todo">{i + 1}</span>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <b style={{ fontSize: 'var(--tq-t-small)' }}>{x.name}</b>
                  <span className="tq-small">{x.note}</span>
                </span>
              </li>
            ))}
          </ol>
          {/* G-07: hands-on practice moved out of the topic */}
          <p className="tq-small">Hands-on practice is in Practise.</p>
        </section>
      </div>
      {/* 23 Dec 2026: "More ways to sell" (Calling, Emails) left Sales learning; kept for Practise later. RETIRED:
      <BetaCards programId={programId} beta={data.beta} product={view?.program?.product?.name} /> */}
    </div>
  );
}
