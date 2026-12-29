import { useEffect, useRef, useState } from 'react';
import { ChatHead, ModelReply, Msg, ReplyBox, StepChecks, Typing, useStickToEnd } from '../../tq/Chat.jsx';
import { ArrowLink, Button, Crumbs, LinkButton, PageHead, Pill } from '../../tq/ui.jsx';
import { BASICS, DRILL_MESSAGES, checkDrill, drillSteps } from '../salesData.js';

const HOME = '/prototype/samples/learner-home';
const TYPING_MS = 700;
const topic = BASICS.topics.find((t) => t.id === 'questions');
const { tryIt, drill } = topic;
const WHO = tryIt.who;

/** Sample 6: a drill of Practise the basics (approved images 07 and 08), in the real shared parts. */
function Run({ onAgain }) {
  const [turns, setTurns] = useState([{ text: tryIt.text }]);
  const [draft, setDraft] = useState('');
  const [typing, setTyping] = useState(false);
  const [checks, setChecks] = useState(null);
  const timer = useRef(null);
  const log = useStickToEnd([turns, typing]);
  const mine = turns.filter((t) => t.me).map((t) => t.text);

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [checks]);

  const finish = (texts) => {
    clearTimeout(timer.current);
    setTyping(false);
    setChecks(checkDrill(tryIt, texts));
  };
  const send = (typed) => {
    const text = typed.trim();
    if (!text || typing) return;
    const texts = [...mine, text];
    setTurns((t) => [...t, { me: true, text }]);
    setDraft('');
    setTyping(true);
    timer.current = setTimeout(() => {
      setTyping(false);
      setTurns((t) => [...t, { text: drill.replies[texts.length - 1] }]);
      if (texts.length >= drill.replies.length) finish(texts);
    }, TYPING_MS);
  };

  const head = (
    <PageHead
      crumbs={<Crumbs items={[{ label: 'Practise' }, { label: 'Practise the basics' }, { label: topic.title }]} />}
      tags={<Pill tone="new">Warm-up · does not count towards readiness</Pill>}
      title="Drill 3: ask before you pitch"
      sub={checks ? 'See which steps you used, and try again when you like.' : `${drill.lead} Up to ${DRILL_MESSAGES} messages, then your feedback.`}
    />
  );

  if (checks) {
    return (
      <>
        {head}
        <div className="tq-chatgrid">
          <section className="tq-card side" aria-labelledby="chat-h">
            <div className="tq-cardhead">
              <h2 id="chat-h" className="tq-h2">
                The chat
              </h2>
              <span className="tq-small">
                {turns.length} of {DRILL_MESSAGES} messages
              </span>
            </div>
            <div className="tq-chatlog flat">
              {turns.map((t, k) => (
                <Msg key={k} me={t.me} name={t.me ? 'You' : WHO}>
                  {t.text}
                </Msg>
              ))}
            </div>
          </section>
          <section className="tq-card side" aria-label="Your feedback">
            <StepChecks heading="Your feedback" checks={checks} />
            <ModelReply text={tryIt.model} />
            <div className="tq-chips">
              <LinkButton kind="primary" arrow to={HOME}>
                Next drill
              </LinkButton>
              <Button onClick={onAgain}>Try again</Button>
            </div>
          </section>
        </div>
      </>
    );
  }

  return (
    <>
      {head}
      <div className="tq-chatgrid">
        <section className="tq-chatcard main" aria-label={`Drill chat with the ${WHO}`}>
          <ChatHead
            initials="FH"
            name={WHO}
            sub="Practice buyer for Acme Basics"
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
            <Button disabled={!mine.length} title={mine.length ? undefined : 'Opens after your first message'} onClick={() => finish(mine)}>
              End drill
            </Button>
          </ChatHead>
          <div className="tq-chatlog" ref={log} aria-live="polite">
            {turns.map((t, k) => (
              <Msg key={k} me={t.me} name={t.me ? 'You' : WHO} initials={t.me ? 'AR' : 'FH'}>
                {t.text}
              </Msg>
            ))}
            {typing && <Typing initials="FH" name={WHO} />}
          </div>
          <ReplyBox id="drill-reply" value={draft} onChange={setDraft} onSend={send} disabled={typing} />
        </section>
        <aside className="side" aria-label="Your goal">
          <section className="tq-card" aria-labelledby="goal-h">
            <h2 id="goal-h" className="tq-h2">
              Your goal: {drill.goal.toLowerCase()}
            </h2>
            <ol className="tq-goal">
              {drillSteps(topic).map((s, i) => (
                <li key={s.name}>
                  <span className="n">{i + 1}</span>
                  <span className="tq-fb-text">
                    <b>{s.name}</b>
                    <span className="t">{s.text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
          <div className="tq-remember">
            <b>Remember</b>
            <p>Ask one question at a time, then wait for the answer.</p>
          </div>
          <ArrowLink to={HOME}>Read the topic again</ArrowLink>
        </aside>
      </div>
    </>
  );
}

export default function Drill() {
  const [run, setRun] = useState(0);
  return <Run key={run} onAgain={() => setRun((r) => r + 1)} />;
}
