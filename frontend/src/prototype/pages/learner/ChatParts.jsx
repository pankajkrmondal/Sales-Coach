import { useEffect, useRef, useState } from 'react';
import Icon from '../../icons.jsx';
import { Button } from '../../ui.jsx';

/**
 * The parts the chats of Practise share (G-07, approved images 07 to 09): the buyer's header,
 * a message, the buyer typing, and the reply box with the mic. The drill (Drill.jsx) and the
 * role play (RoleplayRoom.jsx) use them, as the real app's role play chat has them.
 */

const Recognition = typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null;

/**
 * Speech to text from the browser, as in the app. Null when the browser has none: the mic is
 * then left out, not shown switched off.
 */
function useDictation(onText) {
  const [on, setOn] = useState(false);
  const rec = useRef(null);
  useEffect(() => () => rec.current?.abort(), []);
  if (!Recognition) return null;
  const toggle = () => {
    if (on) {
      rec.current?.stop();
      return;
    }
    const r = new Recognition();
    r.lang = 'en-IN';
    r.interimResults = false;
    r.onresult = (e) => onText(Array.from(e.results).map((x) => x[0].transcript).join(' '));
    r.onend = () => setOn(false);
    r.onerror = () => setOn(false);
    rec.current = r;
    try {
      r.start();
      setOn(true);
    } catch {
      setOn(false);
    }
  };
  return { on, toggle };
}

/** The buyer's name and role, "Typing…" while the buyer writes, the message count and the end button. */
export function ChatHead({ initials, name, sub, typing, count, children }) {
  return (
    <div className="tq-chathead">
      <span className="tq-buyer-avatar md" aria-hidden="true">
        {initials}
      </span>
      <span className="who">
        <span className="name">{name}</span>
        <span className="sub">{sub}</span>
        {typing && <span className="typing">● Typing…</span>}
      </span>
      <span className="count">{count}</span>
      {children}
    </div>
  );
}

/** One message. Without initials it has no avatar, as in the transcript beside the feedback. */
export function Msg({ me, name, initials, marks, children }) {
  return (
    <div className={`tq-msg${me ? ' me' : ''}`}>
      {initials && (
        <span className="av" aria-hidden="true">
          {initials}
        </span>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: me ? 'flex-end' : 'flex-start', minWidth: 0 }}>
        <div className="bub">
          <span className="from">{name}</span>
          {children}
          {marks}
        </div>
      </div>
    </div>
  );
}

export function Typing({ initials, name }) {
  return (
    <div className="tq-msg">
      <span className="av" aria-hidden="true">
        {initials}
      </span>
      <span className="tq-dots" role="status" aria-label={`${name} is typing`}>
        <span />
        <span />
        <span />
      </span>
    </div>
  );
}

/** "Your reply": Enter sends, Shift + Enter makes a new line; the mic adds what is said. */
export function ReplyBox({ id, value, onChange, onSend, disabled, before, hint }) {
  const dictation = useDictation((text) => onChange((v) => (v.trim() ? `${v.trim()} ${text}` : text)));
  const canSend = !disabled && !!value.trim();
  return (
    <div className="tq-replybox">
      {before}
      <label htmlFor={id} className="tq-label">
        Your reply
      </label>
      <div className="row">
        <textarea
          id={id}
          className="tq-textarea"
          rows={2}
          maxLength={600}
          placeholder={`Type what you say to the buyer (Enter to send)${dictation ? ', or press the mic and speak' : ''}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              // The text in the box now, not the last render's: a fast Enter after typing still sends it
              if (!disabled && e.currentTarget.value.trim()) onSend(e.currentTarget.value);
            }
          }}
        />
        {dictation && (
          <button
            type="button"
            className="tq-mic"
            aria-pressed={dictation.on}
            aria-label={dictation.on ? 'Stop the mic' : 'Use the mic'}
            disabled={disabled}
            onClick={dictation.toggle}
          >
            <Icon name="mic" size={20} width={2} />
          </button>
        )}
        <Button kind="primary" size="lg" arrow disabled={!canSend} onClick={() => onSend(value)}>
          Send
        </Button>
      </div>
      <span className="tq-small">Enter to send · Shift + Enter for a new line{hint ? ` · ${hint}` : ''}</span>
    </div>
  );
}

/** Keeps the newest message in view inside the chat (not the whole page). */
export function useStickToEnd(deps) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}
