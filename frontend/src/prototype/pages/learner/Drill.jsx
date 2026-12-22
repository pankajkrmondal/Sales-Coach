import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useProto } from '../../store.jsx';
import { PERSONAS } from '../../data.js';
import { BASICS, DRILL_MESSAGES, checkDrill, drillSteps, drillTitle } from '../../salesData.js';
import { ArrowLink, Button, Crumbs, LinkButton, PageHead } from '../../ui.jsx';
import { BASICS_PATH, PRACTISE_PATH, courseView, drillPath, initials, stagesFor, topicPath } from '../../selectors.js';
import LockedStage from './LockedStage.jsx';
import { ModelReply, StepChecks, col } from './SalesSteps.jsx';
import { ChatHead, Msg, ReplyBox, Typing, useStickToEnd } from './ChatParts.jsx';

/**
 * A drill of Practise the basics (G-07, approved images 07 and 08): a short chat with a
 * practice buyer on one Sales basics topic, then feedback on the topic's steps. A warm-up:
 * it never changes readiness, the six skills or the stages.
 *
 * In the app the AI plays the buyer and reads the messages. The prototype calls no AI: the
 * buyer opens with the topic's customer line (`tryIt.text`) and answers with its scripted
 * lines (`drill.replies`); the last one ends the chat. The feedback looks for words
 * (`checkDrill`).
 */

// How long the buyer "types" before a reply
const TYPING_MS = 900;
const COUNT_WORD = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six' };
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const article = (who) => (/^(HR|[AEIOU])/.test(who) ? 'an' : 'a');

function DrillRun({ topic, n, preview, product, onAgain }) {
  const { act } = useProto();
  const navigate = useNavigate();
  const { tryIt, drill } = topic;
  const who = tryIt.who;
  const buyerInitials = initials(who);
  const myInitials = initials(PERSONAS.learner.name);
  const [turns, setTurns] = useState([{ from: 'buyer', text: tryIt.text }]);
  const [draft, setDraft] = useState('');
  const [typing, setTyping] = useState(false);
  const [ended, setEnded] = useState(null);
  const [checks, setChecks] = useState(null);
  const timer = useRef(null);
  const log = useStickToEnd([turns, typing]);
  const mine = turns.filter((t) => t.from === 'me').map((t) => t.text);
  const next = BASICS.topics[n];

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [checks]);

  const finish = (by, texts) => {
    const result = checkDrill(tryIt, texts);
    if (!preview) act('DRILL_DONE', { topic: topic.id, used: result.filter((c) => c.used).length, of: result.length });
    setEnded(by);
    setChecks(result);
  };

  const send = (typed = draft) => {
    const text = typed.trim();
    if (!text || typing || ended) return;
    const texts = [...mine, text];
    const reply = drill.replies[mine.length];
    setTurns((t) => [...t, { from: 'me', text }]);
    setDraft('');
    setTyping(true);
    timer.current = setTimeout(() => {
      setTyping(false);
      setTurns((t) => [...t, { from: 'buyer', text: reply }]);
      // The buyer's last scripted line ends the drill
      if (texts.length >= drill.replies.length) finish('buyer', texts);
    }, TYPING_MS);
  };

  const endDrill = () => {
    // Nothing said yet: nothing to give feedback on, so back to Practise
    if (!mine.length) {
      navigate(BASICS_PATH);
      return;
    }
    clearTimeout(timer.current);
    setTyping(false);
    finish('me', mine);
  };

  const role = drill.role;
  const head = (lead) => (
    <PageHead
      crumbs={<Crumbs items={[{ label: 'Practise', to: PRACTISE_PATH }, { label: 'Practise the basics', to: BASICS_PATH }, { label: topic.title }]} />}
      tags={
        <>
          <span className="tq-pill new">Warm-up · does not count towards readiness</span>
          <span className="tq-pill warn">Example chat</span>
        </>
      }
      title={`Drill ${n}: ${drillTitle(topic)}`}
      lead={lead}
    />
  );

  if (checks) {
    const used = checks.filter((c) => c.used).length;
    return (
      <>
        {head(
          `Your buyer: ${article(who)} ${who}, ${product}’s approved practice buyer${role ? ` for the ${role} role` : ''} · up to ${DRILL_MESSAGES} messages`,
        )}
        <div className="tq-chatgrid">
          <section className="tq-card" aria-labelledby="chat-h" style={{ flex: '1 1 420px', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <h2 id="chat-h" className="tq-h2">
                The chat
              </h2>
              <span className="tq-small">
                {turns.length} of {DRILL_MESSAGES} messages
              </span>
            </div>
            <div className="tq-chatlog flat">
              {turns.map((t, k) => (
                <Msg key={k} me={t.from === 'me'} name={t.from === 'me' ? 'You' : `Customer · ${who}`}>
                  {t.text}
                </Msg>
              ))}
            </div>
            <p className="tq-chatend">{ended === 'buyer' ? 'The buyer ended the chat.' : 'You ended the drill.'} Your feedback is ready.</p>
          </section>
          <section className="tq-card" aria-label="Your feedback" style={{ flex: '1 1 460px', gap: 18 }}>
            <StepChecks heading="Your feedback" checks={checks} />
            <ModelReply text={tryIt.model} />
            <p className="tq-small">
              The AI checks your messages against this topic’s {COUNT_WORD[checks.length] ?? checks.length} steps. It uses {product}’s approved buyer and facts.
            </p>
            <p className="tq-help">
              In this prototype the buyer’s lines are scripted, and the feedback only looks for a few words, so it can miss a good message that is worded
              differently. {used === checks.length ? '' : 'Try again to use every step.'}
            </p>
            {preview && <p className="tq-small">Preview: this drill is not saved.</p>}
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Button onClick={onAgain}>Try again</Button>
              {next ? (
                <LinkButton kind="practise" arrow to={drillPath(next)}>
                  Next drill: {next.title}
                </LinkButton>
              ) : (
                <LinkButton kind="primary" arrow to={PRACTISE_PATH}>
                  Back to Practise
                </LinkButton>
              )}
            </div>
          </section>
        </div>
      </>
    );
  }

  const steps = drillSteps(topic);
  return (
    <>
      {head(`${drill.lead} Up to ${DRILL_MESSAGES} messages, then your feedback.`)}
      <div className="tq-chatgrid">
        <section className="tq-chatcard main" aria-label={`Drill chat with the ${who}`}>
          <ChatHead
            initials={buyerInitials}
            name={who}
            sub={`${product} practice buyer${role ? ` · ${role} role` : ''}`}
            typing={typing}
            count={
              <>
                <b>
                  {turns.length} of {DRILL_MESSAGES}
                </b>{' '}
                messages
              </>
            }
          >
            <Button onClick={endDrill}>End drill</Button>
          </ChatHead>
          <div className="tq-chatlog" ref={log} aria-live="polite">
            {turns.map((t, k) => (
              <Msg key={k} me={t.from === 'me'} name={t.from === 'me' ? 'You' : who} initials={t.from === 'me' ? myInitials : buyerInitials}>
                {t.text}
              </Msg>
            ))}
            {typing && <Typing initials={buyerInitials} name={who} />}
          </div>
          <ReplyBox id="drill-reply" value={draft} onChange={setDraft} onSend={send} disabled={typing} />
        </section>
        <aside className="side" aria-label="Your goal">
          <section className="tq-card" aria-labelledby="goal-h" style={{ gap: 14 }}>
            <div style={col(4)}>
              <p className="tq-label-caps violet">Your goal</p>
              <h2 id="goal-h" className="tq-h2">
                {drill.goal}
              </h2>
            </div>
            <ol className="tq-goal">
              {steps.map((s, i) => (
                <li key={s.name}>
                  <span className="n">{i + 1}</span>
                  <span style={col(2)}>
                    <b>{s.name}</b>
                    <span className="t">{s.text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
          <div className="tq-remember">
            <b>Remember</b>
            <p>{capital(topic.learn.remember)}</p>
          </div>
          <p className="tq-p">Your feedback comes when the drill ends: the steps you used, and a model reply.</p>
          <ArrowLink to={topicPath(topic, 'learn')}>Read the topic again</ArrowLink>
        </aside>
      </div>
    </>
  );
}

/** Practise the basics: one drill, at learn/practise/basics/:topicId. Open in any order once Practise is open. */
export default function Drill() {
  const { topicId } = useParams();
  const { state } = useProto();
  const [run, setRun] = useState(0);
  const view = courseView(state);
  const stages = stagesFor(state, view);
  const at = BASICS.topics.findIndex((t) => t.id === topicId);
  const topic = BASICS.topics[at];

  if (!stages.practise.open) {
    return <LockedStage stage="practise" view={view} stages={stages} attempt={topic ? `the drill “${drillTitle(topic)}”` : null} />;
  }
  if (!topic) {
    return (
      <section className="tq-card" style={{ alignItems: 'flex-start', padding: '32px 28px' }}>
        <h1 className="tq-h1">This drill is not here</h1>
        <p className="tq-lead">It may have moved. The drills are on the Practise page.</p>
        <LinkButton to={BASICS_PATH} kind="primary" arrow>
          Go to Practise the basics
        </LinkButton>
      </section>
    );
  }
  return (
    <DrillRun
      key={`${topicId}:${run}`}
      topic={topic}
      n={at + 1}
      preview={state.role !== 'learner'}
      product={view.product.name}
      onAgain={() => setRun((r) => r + 1)}
    />
  );
}
