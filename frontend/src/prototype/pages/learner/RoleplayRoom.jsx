import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Popconfirm } from 'antd';
import { useProto } from '../../store.jsx';
import { BUYERS, PERSONAS } from '../../data.js';
import { ROLES, SCRIPTS, SENTIMENT, STAGES, STAGE_HELP, STAGE_NAME, STAGE_TIP, TURN_CAP, concernReview, respond, startConvo } from '../../roleplayData.js';
import Icon from '../../icons.jsx';
import { Button, Crumbs, LinkButton, PageHead } from '../../ui.jsx';
import { PRACTISE_PATH, callsLeft, courseView, initials, stagesFor } from '../../selectors.js';
import LockedStage from './LockedStage.jsx';
import { CallResult, scoreFor } from './CallRoom.jsx';
import { Msg, ReplyBox, Typing, useStickToEnd } from './ChatParts.jsx';
import { col } from './SalesSteps.jsx';

/**
 * A practice conversation with the buyer of one role (G-07, approved image 09), on a page of
 * its own instead of the pop-up: the four stages, the buyer's sentiment, the concerns the buyer
 * has raised, and the scorecard with a review of every concern at the end. It counts as a
 * practice call: readiness and the six skills move as before (CALL_DONE).
 *
 * In the app the AI plays the buyer. The prototype follows the buyer's script
 * (roleplayData.js), and the score is the prototype's stand-in (scoreFor), with settled
 * concerns adding to it and open ones taking away.
 */

const ROLES_PATH = `${PRACTISE_PATH}#roles`;
const TYPING_MS = 900;
// The real app's sentiment colours (bars) with darker text for contrast on white
const LEVEL_BAR = ['#94a3b8', '#e0a030', '#1f9d55', '#6b4de6'];
const LEVEL_TEXT = ['#5b5773', '#7a4e00', '#0f7a3d', '#4f2fb8'];
const REVIEW = {
  settled: { label: 'Settled', icon: 'check' },
  open: { label: 'Raised, not settled', icon: 'warn' },
  missed: { label: 'Not uncovered', icon: 'search' },
};

/** The score of the conversation: the prototype's stand-in, moved by the concerns. */
function scoreOf(texts, review) {
  const settled = review.filter((r) => r.status === 'settled').length;
  const open = review.filter((r) => r.status === 'open').length;
  return Math.max(35, Math.min(92, scoreFor(texts) + 3 * settled - 4 * open));
}

function StageBoxes({ stage }) {
  const at = STAGES.indexOf(stage);
  return (
    <ol className="tq-rp-stages" aria-label="Stages of the conversation">
      {STAGES.map((s, i) => {
        const state = i < at ? 'done' : i === at ? 'now' : 'todo';
        return (
          <li key={s} className={state} aria-current={state === 'now' ? 'step' : undefined}>
            <span className="n" aria-hidden="true">
              {state === 'done' ? <Icon name="check" size={14} width={3} /> : i + 1}
            </span>
            <span>
              <b>
                {STAGE_NAME[s]}
                {state === 'now' ? ' · now' : ''}
                <span className="tq-sr">{state === 'done' ? ', done' : ''}</span>
              </b>
              <span className="t">{STAGE_HELP[s]}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Sentiment({ level, change }) {
  const label = SENTIMENT[level - 1];
  return (
    <div className="tq-sentiment">
      <div className="row">
        <b style={{ fontSize: 15, color: '#120E35' }}>Buyer sentiment</b>
        <span className="bar" role="img" aria-label={`Buyer sentiment: ${label}, ${level} of 4`}>
          {SENTIMENT.map((s, i) => (
            <i key={s} style={i < level ? { background: LEVEL_BAR[level - 1] } : undefined} />
          ))}
        </span>
        <b style={{ fontSize: 15, color: LEVEL_TEXT[level - 1] }}>{label}</b>
        {change && (
          <span className={`tq-pill ${change === 'up' ? 'good' : 'warn'}`} role="status">
            {change === 'up' ? '▲ That landed well' : '▼ That cooled the buyer'}
          </span>
        )}
      </div>
      <span className="scale">{SENTIMENT.join(' · ')}</span>
    </div>
  );
}

/** The concerns the buyer has said out loud, settled or still open. */
function Concerns({ script, convo }) {
  const raised = convo.raised.map((id) => script.concerns.find((x) => x.id === id));
  const settled = raised.filter((x) => convo.settled.includes(x.id)).length;
  return (
    <section className="tq-card" aria-labelledby="concerns-h" style={{ gap: 14 }}>
      <div style={col(2)}>
        <h2 id="concerns-h" className="tq-h2">
          Concerns
        </h2>
        <span className="tq-p" style={{ color: '#5B5773' }}>
          {raised.length ? `${raised.length} raised · ${settled} settled` : 'None raised yet'}
        </span>
      </div>
      {raised.length > 0 && (
        <ul className="tq-concerns">
          {raised.map((x) => {
            const ok = convo.settled.includes(x.id);
            return (
              <li key={x.id} className={ok ? 'settled' : undefined}>
                <span style={{ color: ok ? '#0F7A3D' : '#7A4E00', marginTop: 2 }}>
                  <Icon name={ok ? 'check' : 'warn'} size={18} width={2.2} />
                </span>
                <span style={col(2)}>
                  <q>{x.said}</q>
                  <span className="st">{ok ? 'Settled' : 'Still open: address this before you close'}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <p className="tq-small">Only what the buyer has said out loud shows here. Answer each one before you ask for a next step.</p>
    </section>
  );
}

/** At the end: every concern the buyer had, how it went, and what would have settled it (as in the app). */
function ConcernReview({ review }) {
  const count = (s) => review.filter((r) => r.status === s).length;
  return (
    <section className="tq-card" aria-labelledby="review-h" style={{ gap: 14 }}>
      <div style={col(2)}>
        <h2 id="review-h" className="tq-h2">
          Buyer concerns review
        </h2>
        <span className="tq-small">
          {count('settled')} settled · {count('open')} left open · {count('missed')} not uncovered
        </span>
      </div>
      <p className="tq-p" style={{ margin: 0 }}>
        Every concern this buyer had in mind, and what would have settled it. Use it to plan your questions for the next conversation.
      </p>
      <ul className="tq-concerns">
        {review.map((r) => (
          <li key={r.id} className={r.status === 'settled' ? 'settled' : r.status === 'missed' ? 'missed' : undefined}>
            <span style={{ color: r.status === 'settled' ? '#0F7A3D' : r.status === 'open' ? '#7A4E00' : '#5B5773', marginTop: 2 }}>
              <Icon name={REVIEW[r.status].icon} size={18} width={2.2} />
            </span>
            <span style={col(3)}>
              <q>{r.said}</q>
              <span className="st">{REVIEW[r.status].label}</span>
              {r.status !== 'settled' && (
                <span className="how">
                  <b>What would settle it:</b> {r.how}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Room({ role, buyer, script, preview, onAgain }) {
  const { state, act } = useProto();
  const navigate = useNavigate();
  const view = courseView(state);
  const target = view.settings.readiness;
  // The stage when the conversation started, to say so when it finishes Practise
  const startStage = useRef(stagesFor(state, view).current);
  const first = buyer.name.split(' ')[0];
  const buyerInitials = initials(buyer.name);
  const myInitials = initials(PERSONAS.learner.name);
  const [turns, setTurns] = useState([{ from: 'buyer', text: script.first }]);
  const [convo, setConvo] = useState(startConvo);
  const [draft, setDraft] = useState('');
  const [typing, setTyping] = useState(false);
  const [change, setChange] = useState(null);
  const [ratings, setRatings] = useState({});
  const [result, setResult] = useState(null);
  const timer = useRef(null);
  // The buyer's answer while it is being "typed", so ending then still counts the last message
  const pending = useRef(null);
  const log = useStickToEnd([turns, typing]);
  const mine = turns.filter((t) => t.from === 'me').map((t) => t.text);
  // Like and dislike sit on the buyer's latest reply (not the opening line), as on image 09
  const lastReply = turns.length > 1 && turns[turns.length - 1].from === 'buyer' ? turns.length - 1 : -1;

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [result]);

  const finish = (c, texts, ended) => {
    const review = concernReview(script, c);
    const score = scoreOf(texts, review);
    if (!preview) act('CALL_DONE', { buyer: buyer.id, score });
    setResult({ score, ended, review });
  };

  const send = (typed = draft) => {
    const text = typed.trim();
    if (!text || typing || result) return;
    const out = respond(script, convo, text);
    const texts = [...mine, text];
    pending.current = out;
    setTurns((t) => [...t, { from: 'me', text }]);
    setDraft('');
    setTyping(true);
    timer.current = setTimeout(() => {
      pending.current = null;
      setTyping(false);
      setTurns((t) => [...t, { from: 'buyer', text: out.reply.text }]);
      setConvo(out.convo);
      setChange(out.change);
      if (out.ended) finish(out.convo, texts, out.ended);
    }, TYPING_MS);
  };

  const end = () => {
    // Nothing said yet: no call to score, so back to Practise
    if (!mine.length) {
      navigate(ROLES_PATH);
      return;
    }
    clearTimeout(timer.current);
    setTyping(false);
    finish(pending.current?.convo ?? convo, mine, 'me');
  };

  const rate = (k, good) => {
    setRatings((r) => ({ ...r, [k]: good ? 1 : -1 }));
    if (!preview) act('BUYER_REPLY_RATED', { buyer: buyer.id, good });
  };

  const crumbs = <Crumbs items={[{ label: 'Practise', to: PRACTISE_PATH }, { label: 'Practise by role', to: ROLES_PATH }, { label: role.label }]} />;
  const org = buyer.org || script.org;

  if (result) {
    const stages = stagesFor(state, view);
    const justFinished = !preview && startStage.current === 'practise' && stages.practise.done;
    // Today's limit counts this call too
    const again = preview || callsLeft(state) > 0;
    const how = { buyer: `${first} agreed a next step.`, cap: `You used all ${TURN_CAP} of your messages.`, me: 'You ended the conversation.' }[result.ended];
    return (
      <>
        <PageHead crumbs={crumbs} title={`Your scorecard: ${buyer.name}, ${role.label}`} lead={`${how} The conversation is scored on the six skills.`} />
        <div className="tq-chatgrid">
          <section className="tq-card" aria-labelledby="score-h" style={{ flex: '1 1 380px', gap: 14 }}>
            <h2 id="score-h" className="tq-h2">
              Your score
            </h2>
            <CallResult score={result.score} buyer={buyer} target={target} />
            <div className="tq-rowline">
              <span>Your readiness now</span>
              <strong>
                {view.readiness}% · target {target}%
              </strong>
            </div>
            {justFinished && <p className="tq-p">Practise is finished. Certification is open.</p>}
            {preview && <p className="tq-small">Preview: this conversation is not saved.</p>}
            {!again && <p className="tq-small">You have used today&apos;s practice calls. You get more tomorrow.</p>}
            <p className="tq-help">In the app the AI scores the conversation on the six skills. This prototype scores the length of your messages, your questions and the concerns you settled.</p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Button onClick={onAgain} disabled={!again}>
                Practise again
              </Button>
              <LinkButton kind="primary" arrow to={PRACTISE_PATH}>
                Back to Practise
              </LinkButton>
            </div>
          </section>
          <div style={{ flex: '1 1 460px', minWidth: 0 }}>
            <ConcernReview review={result.review} />
          </div>
        </div>
      </>
    );
  }

  const left = TURN_CAP - mine.length;
  return (
    <>
      <p className="tq-crumb">{crumbs}</p>
      <section className="tq-card tq-rp-head" aria-labelledby="buyer-h">
        <div className="tq-rp-top">
          <div className="tq-rp-buyer">
            <span className="tq-rp-avatar" aria-hidden="true">
              {buyerInitials}
            </span>
            <span style={col(2)}>
              <h1 id="buyer-h">{buyer.name}</h1>
              <span className="line">
                {role.label}
                {org ? ` · ${org}` : ''}
              </span>
              {typing && <span className="typing">{first} is typing…</span>}
            </span>
          </div>
          <div className="tq-rp-side">
            <div className="tq-chips">
              <span className="tq-pill info">Practice</span>
              <span className="tq-pill new">Realistic buyer</span>
              <span className="tq-pill warn">Example chat</span>
            </div>
            <div className="row">
              <span style={{ fontSize: 15, color: '#5B5773' }}>
                <b style={{ color: '#120E35' }}>
                  {mine.length} of {TURN_CAP}
                </b>{' '}
                messages used
              </span>
              {mine.length ? (
                <Popconfirm title="End this conversation?" description="You cannot continue it afterwards." okText="End conversation" cancelText="Keep talking" onConfirm={end}>
                  {/* A plain element for the pop-up to anchor to (antd needs a ref; our Button has none) */}
                  <span style={{ display: 'inline-flex' }}>
                    <Button kind="danger">End conversation</Button>
                  </span>
                </Popconfirm>
              ) : (
                <Button kind="danger" onClick={end}>
                  End conversation
                </Button>
              )}
            </div>
          </div>
        </div>
        <StageBoxes stage={convo.stage} />
      </section>
      <div className="tq-chatgrid">
        <section className="tq-chatcard main" aria-label={`Conversation with ${buyer.name}`}>
          <Sentiment level={convo.interest} change={change} />
          <div className="tq-chatlog" ref={log} aria-live="polite">
            {turns.map((t, k) =>
              t.from === 'me' ? (
                <Msg key={k} me name="You" initials={myInitials}>
                  {t.text}
                </Msg>
              ) : (
                <Msg
                  key={k}
                  name={buyer.name}
                  initials={buyerInitials}
                  marks={
                    k === lastReply && (
                      <span className="marks">
                        <button type="button" aria-label="Realistic reply" title="Realistic reply" aria-pressed={ratings[k] === 1} disabled={!!ratings[k]} onClick={() => rate(k, true)}>
                          <Icon name="thumbUp" size={16} />
                        </button>
                        <button type="button" aria-label="Unrealistic or wrong" title="Unrealistic or wrong" aria-pressed={ratings[k] === -1} disabled={!!ratings[k]} onClick={() => rate(k, false)}>
                          <Icon name="thumbDown" size={16} />
                        </button>
                      </span>
                    )
                  }
                >
                  {t.text}
                </Msg>
              ),
            )}
            {typing && <Typing initials={buyerInitials} name={buyer.name} />}
          </div>
          <ReplyBox
            id="rp-reply"
            value={draft}
            onChange={setDraft}
            onSend={send}
            disabled={typing}
            hint="Your scorecard comes when the conversation ends"
            // The pace tip, from 4 messages left (the app's inline note); "move to close" until the talk is there
            before={
              left <= 4 && (
                <p className="tq-pace" role="status">
                  <b>
                    {left} message{left === 1 ? '' : 's'} left{convo.stage === 'close' ? '.' : ': move to close.'}
                  </b>{' '}
                  {STAGE_TIP.close}
                </p>
              )
            }
          />
        </section>
        <aside className="side" aria-label="Concerns and tips">
          <Concerns script={script} convo={convo} />
          <div className="tq-stagetip">
            <b>Stage tip: {STAGE_NAME[convo.stage]}</b>
            <p>{STAGE_TIP[convo.stage]}</p>
          </div>
        </aside>
      </div>
    </>
  );
}

/** Practise by role: the conversation with one role's buyer, at learn/practise/role/:roleId. */
export default function RoleplayRoom() {
  const { roleId } = useParams();
  const { state } = useProto();
  const [run, setRun] = useState(0);
  const view = courseView(state);
  const stages = stagesFor(state, view);
  const role = ROLES.find((r) => r.id === roleId);
  const buyer = role && BUYERS.find((b) => b.id === role.buyer);
  const preview = state.role !== 'learner';
  // Read when the page opens: the call that ends here may use the last call of the day
  const [canStart] = useState(() => preview || callsLeft(state) > 0);

  if (!stages.practise.open) {
    return <LockedStage stage="practise" view={view} stages={stages} attempt={buyer ? `a practice call with ${buyer.name}` : null} />;
  }
  if (!role || !canStart) {
    return (
      <section className="tq-card" style={{ alignItems: 'flex-start', padding: '32px 28px' }}>
        <h1 className="tq-h1">{role ? 'No practice calls left today' : 'This role is not here'}</h1>
        <p className="tq-lead">
          {role ? `You have used today's ${state.learner.dailyCallLimit} practice calls. You get more tomorrow.` : 'It may have moved. The roles are on the Practise page.'}
        </p>
        <LinkButton to={ROLES_PATH} kind="primary" arrow>
          Back to Practise
        </LinkButton>
      </section>
    );
  }
  return <Room key={`${roleId}:${run}`} role={role} buyer={buyer} script={SCRIPTS[buyer.id]} preview={preview} onAgain={() => setRun((r) => r + 1)} />;
}
