import { useEffect, useRef, useState } from 'react';
import { useProto } from '../../store.jsx';
import { Button, StatusPill } from '../../ui.jsx';
import { courseView, stagesFor } from '../../selectors.js';

const CLOSING = 'Thanks. Send me the details in writing and we will see.';
const PROTO_REPLIES = 3;

/**
 * The prototype's stand-in for the AI's score: longer answers and a question to the buyer
 * score higher. In the app the AI scores the call on the six skills.
 */
export function scoreFor(replies) {
  const words = replies.join(' ').split(/\s+/).filter(Boolean).length;
  const asked = replies.some((t) => t.includes('?'));
  return Math.min(90, 46 + Math.min(32, Math.round(words / 2)) + (asked ? 8 : 0));
}

/** Score, "Went well" and "Work on". */
export function CallResult({ score, buyer, target, targetLabel = 'target' }) {
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span className="tq-title-font" style={{ fontSize: 32, fontWeight: 600, letterSpacing: '-0.02em' }}>
          {score}%
        </span>
        <span style={{ fontSize: 14, color: '#5B5773' }}>
          {targetLabel} {target}%
        </span>
      </div>
      <p className="tq-p">
        <strong style={{ color: '#120E35' }}>Went well:</strong> {buyer.wentWell}
        <br />
        <strong style={{ color: '#120E35' }}>Work on:</strong> {buyer.workOn}
      </p>
    </>
  );
}

/**
 * A call with an AI buyer, in a pop-up: the chat, then the score. kind "practice" adds to
 * the practice calls and moves the six skills; kind "cert" is the scored certification
 * call, passed at the readiness target. Admins previewing the course save nothing.
 */
export default function CallRoom({ kind = 'practice', buyer, preview, onBegin, onClose }) {
  const { state, act } = useProto();
  const cert = kind === 'cert';
  const [turns, setTurns] = useState([{ from: 'buyer', text: buyer.opening }]);
  const [draft, setDraft] = useState('');
  const [score, setScore] = useState(null);
  const end = useRef(null);
  const mine = turns.filter((t) => t.from === 'me');
  const view = courseView(state);
  const passScore = view.settings.readiness;
  // The stage when the call started, to say so when this call finishes Practise
  const startStage = useRef(stagesFor(state, view).current);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [turns]);

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    if (mine.length === 0) onBegin?.();
    setTurns((t) => [...t, { from: 'me', text }, { from: 'buyer', text: mine.length === 0 ? buyer.followUp : CLOSING }]);
    setDraft('');
  };

  const finish = () => {
    const s = scoreFor(mine.map((t) => t.text));
    if (!preview) {
      if (cert) act('CERT_CALL_DONE', { buyer: buyer.id, score: s, passScore });
      else act('CALL_DONE', { buyer: buyer.id, score: s });
    }
    setScore(s);
  };

  if (score !== null) {
    const stages = stagesFor(state, view);
    if (cert) {
      const passed = score >= passScore;
      const certified = passed && !!state.learner.certificate;
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>{passed ? <StatusPill status="done">Passed</StatusPill> : <span className="tq-pill warn">Not passed yet</span>}</div>
          <CallResult score={score} buyer={buyer} target={passScore} targetLabel="to pass" />
          {certified && <p className="tq-p">Your certificate is issued. You can download it and share a link that customers can check.</p>}
          {passed && !certified && !preview && (
            <p className="tq-p">
              Passed. {stages.cert.need - stages.cert.passed} more certification call{stages.cert.need - stages.cert.passed === 1 ? '' : 's'} to go.
            </p>
          )}
          {!passed && <p className="tq-p">You can try again, up to 3 tries a day. Practice calls stay open in the meantime.</p>}
          {preview && <p className="tq-small">Preview: this call is not saved.</p>}
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button kind="primary" onClick={onClose}>
              {certified ? 'See my certificate' : 'Done'}
            </Button>
          </div>
        </div>
      );
    }
    const target = view.settings.readiness;
    const justFinished = !preview && startStage.current === 'practise' && stages.practise.done;
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <CallResult score={score} buyer={buyer} target={target} />
        <div className="tq-rowline">
          <span>Your readiness now</span>
          <strong>
            {view.readiness}% · target {target}%
          </strong>
        </div>
        {justFinished && <p className="tq-p">Practise is finished. Certification is open.</p>}
        {preview && <p className="tq-small">Preview: this call is not saved.</p>}
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button kind="primary" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    );
  }

  const canSend = mine.length < PROTO_REPLIES;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {cert && <p className="tq-small">Scored call: {passScore}% or more passes.</p>}
      <div className="tq-chat" aria-live="polite">
        {turns.map((t, k) => (
          <div key={k} className={`tq-bubble ${t.from === 'me' ? 'you' : 'buyer'}`}>
            <span className="who">{t.from === 'me' ? 'You' : buyer.name}</span>
            {t.text}
          </div>
        ))}
        <div ref={end} />
      </div>
      {canSend ? (
        <div className="tq-field">
          <label htmlFor="call-reply" className="tq-label">
            Your reply
          </label>
          <textarea
            id="call-reply"
            className="tq-textarea"
            rows={3}
            placeholder="Type your reply. Enter sends; Shift+Enter makes a new line."
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
          />
          <p className="tq-help">
            In the app a call is up to 12 of your messages. In this prototype the buyer answers {PROTO_REPLIES}; longer answers and
            questions to the buyer score higher.
          </p>
        </div>
      ) : (
        <p className="tq-small">The buyer has answered. End the call to get your score.</p>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        {canSend ? (
          <Button onClick={send} disabled={!draft.trim()} icon="send">
            Send
          </Button>
        ) : (
          <span />
        )}
        <Button kind="primary" disabled={mine.length === 0} onClick={finish}>
          End call and get my score
        </Button>
      </div>
    </div>
  );
}
