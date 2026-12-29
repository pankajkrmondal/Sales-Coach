import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDictation } from '../../hooks/useDictation.js';
import { ChatHead, ModelReply, Msg, ReplyBox, StepChecks, Typing, useStickToEnd } from '../../tq/Chat.jsx';
import { initials } from '../../tq/format.js';
import { ArrowLink, Band, Button, Crumbs, Empty, Failed, LinkButton, Loading, PageHead, Pill } from '../../tq/ui.jsx';
import PractiseLocked from './PractiseLocked.jsx';
import { salesPath, useSales } from './sales/useSales.js';
import { basicsPath, drillPath, practisePath, useDrills } from './useDrills.js';

const MAX_REPLY = 1200; // as the server
const AI_WAIT_MS = 120_000; // the last answer brings the feedback too
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** What the learner said, beside the steps they used, a model reply and the next drill. */
function Feedback({ drill, topic, next, messages, programId, blocked, limitText, onAgain }) {
  const ref = useRef(null);
  const { feedback } = drill;
  useEffect(() => {
    // The focus reads the feedback out, and on a phone it brings it into view (it sits below the chat there)
    window.scrollTo(0, 0);
    ref.current?.focus();
  }, []);
  return (
    <div className="tq-chatgrid">
      <section className="tq-card side" aria-labelledby="chat-h">
        <div className="tq-cardhead">
          <h2 id="chat-h" className="tq-h2">The chat</h2>
          <span className="tq-small">{drill.turns.length} of {messages} messages</span>
        </div>
        <div className="tq-chatlog flat">
          {drill.turns.map((t, i) => (
            <Msg key={i} me={t.from === 'learner'} name={t.from === 'learner' ? 'You' : `Customer · ${topic.who}`}>{t.text}</Msg>
          ))}
        </div>
        <p className="tq-chatend">{drill.end_reason === 'learner_ended' ? 'You ended the drill.' : 'That was the last message.'}</p>
      </section>
      <section className="tq-card side tq-drill-feedback" aria-label="Your feedback" ref={ref} tabIndex={-1}>
        <StepChecks heading="Your feedback" checks={feedback.steps.map((s) => ({ name: s.name, used: s.used, done: s.note, add: s.note }))} />
        <ModelReply text={feedback.model} />
        <p className="tq-small">
          {feedback.source === 'words'
            ? 'The AI could not check your messages this time. This feedback only looked for certain words, so it can miss a good message that is worded differently.'
            : 'The AI checked your messages against the steps of this topic.'}
        </p>
        {blocked && <Band tone="warn"><p className="tq-p">{limitText}</p></Band>}
        <div className="tq-chips">
          {next && !blocked ? (
            <LinkButton kind="primary" arrow to={drillPath(programId, next.id)}>Next drill: {next.title}</LinkButton>
          ) : (
            <LinkButton kind="primary" arrow to={practisePath(programId)}>Back to Practise</LinkButton>
          )}
          {!blocked && <Button onClick={onAgain}>Try again</Button>}
        </div>
      </section>
    </div>
  );
}

/** One drill, from the customer's first line to the feedback. Starting again makes a new one (key). */
function DrillRun({ programId, topic, n, next, messages, preview, left, limitText, remember, onAgain }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [drill, setDrill] = useState(null); // the server's last answer; null until the first message is saved
  const [pending, setPending] = useState(null); // the message on its way
  const [ending, setEnding] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState(null); // { text, moved }: moved = the drill ended or moved on in another window
  const dictation = useDictation({ onText: setText, onError: (m) => setError({ text: m }) });
  const turns = [...(drill?.turns ?? [{ from: 'customer', text: topic.opener }]), ...(pending ? [{ from: 'learner', text: pending }] : [])];
  const log = useStickToEnd([turns.length, pending]);
  const busy = !!pending || ending;
  // One that was started can always be finished
  const blocked = !drill && left === 0;

  const url = `/learn/programs/${programId}/drills/${topic.id}`;
  // A preview is not saved: the page sends the chat so far instead of an id
  const ref = !drill ? {} : preview ? { turns: drill.turns } : { drillId: drill.id };
  const post = async (path, body) => {
    const r = await api.post(`${url}/${path}`, body, { timeout: AI_WAIT_MS });
    setDrill(r.data.drill);
    queryClient.invalidateQueries({ queryKey: ['drills', programId] });
  };
  const failed = (err) => setError({ text: errorMessage(err), moved: !!drill && err.response?.status === 409 });

  async function send(typed) {
    const said = typed.trim();
    if (!said || busy || blocked) return;
    dictation.stop();
    setError(null);
    setText('');
    setPending(said);
    try {
      await post('messages', { text: said, ...ref });
    } catch (err) {
      failed(err);
      setText(said); // nothing was saved
    } finally {
      setPending(null);
    }
  }

  async function end() {
    if (!drill) {
      navigate(basicsPath(programId)); // nothing said, so nothing to give feedback on
      return;
    }
    dictation.stop();
    setError(null);
    setEnding(true);
    try {
      await post('end', ref);
    } catch (err) {
      failed(err);
    } finally {
      setEnding(false);
    }
  }

  const done = drill?.status === 'done';
  const mic = dictation.supported
    ? { on: dictation.listening, toggle: () => (dictation.listening ? dictation.stop() : dictation.start({ before: text })) }
    : null;
  const who = initials(topic.who);
  return (
    <>
      <PageHead
        crumbs={<Crumbs items={[{ label: 'Practise', to: practisePath(programId) }, { label: 'Practise the basics', to: basicsPath(programId) }, { label: topic.title }]} />}
        tags={
          <>
            <Pill tone="new">Warm-up · does not count towards readiness</Pill>
            {preview && <Pill tone="warn">Preview: this drill is not saved</Pill>}
          </>
        }
        title={`Drill ${n}: ${topic.name}`}
        sub={done ? 'See which steps you used, and try again when you like.' : `${topic.lead} Up to ${messages} messages, then your feedback.`}
      />
      {done ? (
        <Feedback {...{ drill, topic, next, messages, programId, limitText, onAgain }} blocked={left === 0} />
      ) : (
        <div className="tq-chatgrid">
          <section className="tq-chatcard main" aria-label={`Drill chat with the ${topic.who}`}>
            <ChatHead initials={who} name={topic.who} sub="AI customer" typing={!!pending} count={<><b>{turns.length} of {messages}</b> messages</>}>
              <Button onClick={end} loading={ending} disabled={!!pending}>End drill</Button>
            </ChatHead>
            <div className="tq-chatlog" ref={log} aria-live="polite">
              {turns.map((t, i) => (
                <Msg key={i} me={t.from === 'learner'} name={t.from === 'learner' ? 'You' : topic.who} initials={t.from === 'learner' ? initials(user.name) : who}>{t.text}</Msg>
              ))}
              {pending && <Typing initials={who} name={topic.who} />}
            </div>
            <ReplyBox
              id="drill-reply"
              value={text}
              onChange={setText}
              onSend={send}
              busy={busy}
              disabled={blocked}
              mic={mic}
              maxLength={MAX_REPLY}
              before={(
                <>
                  {blocked && <Band tone="warn"><p className="tq-p">{limitText}</p></Band>}
                  {error && (
                    <Band tone="bad" icon="warn">
                      <p className="tq-p">{error.text}</p>
                      {error.moved && <div className="tq-chips"><Button size="sm" onClick={end}>Show my feedback</Button></div>}
                    </Band>
                  )}
                </>
              )}
            />
          </section>
          <aside className="side" aria-label="Your goal">
            <section className="tq-card" aria-labelledby="goal-h">
              <h2 id="goal-h" className="tq-h2">Your goal: {topic.goal.charAt(0).toLowerCase() + topic.goal.slice(1)}</h2>
              <ol className="tq-goal">
                {topic.steps.map((s, i) => (
                  <li key={s.name}>
                    <span className="n" aria-hidden="true">{i + 1}</span>
                    <span className="tq-fb-text"><b>{s.name}</b><span className="t">{s.text}</span></span>
                  </li>
                ))}
              </ol>
            </section>
            {remember && <div className="tq-remember"><b>Remember</b><p>{capital(remember)}</p></div>}
            <ArrowLink to={salesPath(programId, topic.id, 'learn')}>Read the topic again</ArrowLink>
          </aside>
        </div>
      )}
    </>
  );
}

/** A drill of Practise the basics (P9, approved pictures 07 and 08). It never changes readiness, the skills or the stages. */
export default function Drill() {
  const { programId, topicId } = useParams();
  const [run, setRun] = useState(0);
  const { data, error, refetch, isFetching, left, limitText } = useDrills(programId);
  const sales = useSales(programId);
  const page = (children) => <div className="tq tq-themed tq-in-app">{children}</div>;

  if (!data) {
    return page(error
      ? <Failed title="This drill could not be loaded" onRetry={() => refetch()} retrying={isFetching}>{errorMessage(error)}</Failed>
      : <Loading>Loading the drill</Loading>);
  }
  if (!data.open && !data.preview) {
    if (sales.error) return page(<Failed title="Your progress could not be loaded" onRetry={sales.retry} retrying={sales.retrying}>{errorMessage(sales.error)}</Failed>);
    if (sales.isLoading) return page(<Loading>Loading your progress</Loading>);
    const { done, total, complete } = sales.learning;
    return <PractiseLocked programId={programId} sales={sales} modulesDone={done} modules={total} courseComplete={complete} />;
  }
  const at = data.topics.findIndex((t) => t.id === topicId);
  if (at < 0) {
    return page(
      <Empty title="This drill is not here" action={<LinkButton kind="primary" arrow to={basicsPath(programId)}>Go to Practise the basics</LinkButton>}>
        It may have moved. All drills are on the Practise page.
      </Empty>,
    );
  }
  return page(
    <DrillRun
      key={`${topicId}:${run}`}
      programId={programId}
      topic={data.topics[at]}
      n={at + 1}
      next={data.topics[at + 1]}
      messages={data.messages}
      preview={data.preview}
      left={left}
      limitText={limitText}
      remember={sales.data?.basics?.topics.find((t) => t.id === topicId)?.learn?.remember}
      onAgain={() => setRun((r) => r + 1)}
    />,
  );
}
