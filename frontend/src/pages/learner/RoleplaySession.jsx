import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert, App, Breadcrumb, Button, Card, Col, Input, Popconfirm, Result, Row, Space, Spin, Steps, Tag, Tooltip, Typography,
} from 'antd';
import {
  AudioOutlined, CheckCircleFilled, DislikeOutlined, ExclamationCircleOutlined, LikeOutlined, SendOutlined,
} from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage, postStream } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDictation } from '../../hooks/useDictation.js';
import { END_REASON } from './RoleplayHub.jsx';
import Scorecard from '../../components/Scorecard.jsx';
import { BuyerAvatar, BuyerPassport } from '../../components/RoleArt.jsx';

/** Scorecard of an ended call; the page refreshes it while scoring runs. */
function SessionScorecard({ sessionId, programId }) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [retrying, setRetrying] = useState(false);
  const { data, error } = useQuery({
    queryKey: ['roleplay-evaluation', sessionId],
    queryFn: () => api.get(`/learn/roleplay/sessions/${sessionId}/evaluation`).then((r) => r.data),
    refetchInterval: (q) => {
      const d = q.state.data;
      return d?.scorable && (!d.evaluation || d.evaluation.status === 'pending') ? 4000 : false;
    },
  });
  useEffect(() => {
    if (data?.evaluation?.status === 'done') {
      queryClient.invalidateQueries({ queryKey: ['roleplay-hub', programId] });
      queryClient.invalidateQueries({ queryKey: ['readiness', programId] });
    }
  }, [data?.evaluation?.status, programId, queryClient]);

  async function retry() {
    setRetrying(true);
    try {
      await api.post(`/learn/roleplay/sessions/${sessionId}/evaluation`);
      await queryClient.invalidateQueries({ queryKey: ['roleplay-evaluation', sessionId] });
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      setRetrying(false);
    }
  }

  if (error) return <Alert type="error" showIcon message={errorMessage(error)} />;
  if (!data) return <Spin />;
  return <Scorecard evaluation={data.evaluation} scorable={data.scorable} reason={data.reason} onRetry={retry} retrying={retrying} />;
}

const STAGES = ['discovery', 'pitch', 'objections', 'close'];
const STAGE_HELP = {
  discovery: 'Learn about the buyer',
  pitch: 'Link the product to their problems',
  objections: 'Handle their concerns',
  close: 'Agree a next step',
};
const STAGE_TIP = {
  pitch: 'Time to show how the product solves the problems they told you about.',
  objections: 'Ask what is holding them back, and answer their concerns.',
  close: 'Propose a concrete next step now (what, who, when). If a concern is still open, make settling it part of the step: for example, written confirmation by Thursday, then a demo with their team.',
};

/** Three bouncing dots: the buyer is writing (until their first words arrive). */
function TypingDots() {
  return <span className="mw-typing" role="status" aria-label="typing"><i /><i /><i /></span>;
}

const INTRO_WAIT_MS = 1400; // typing dots before the opening question
const INTRO_STEP_MS = 22; // per 2 characters of the opening question
const WORD_STEP_MS = 60; // one word of a buyer reply

// Buyer sentiment levels (the buyer's interest 1-4 from the backend), shown as a percentage
const INTEREST_STEPS = [
  { n: 1, label: 'Sceptical', pct: 25, color: '#94a3b8' },
  { n: 2, label: 'Neutral', pct: 50, color: '#f59e0b' },
  { n: 3, label: 'Interested', pct: 75, color: '#22c55e' },
  { n: 4, label: 'Ready to commit', pct: 100, color: '#7c3aed' },
];
const MOOD_LABEL = { easy: 'Easy buyer', realistic: 'Realistic buyer', tough: 'Tough buyer' };

/** How the buyer feels about the deal right now (practice only), with a nudge when it changes. */
function InterestMeter({ mood, previous }) {
  const level = INTEREST_STEPS[Math.min(4, Math.max(1, mood.interest)) - 1];
  const change = previous && mood.interest !== previous ? (mood.interest > previous ? 'up' : 'down') : null;
  return (
    <div className="mw-rp-meter" aria-label={`Buyer sentiment: ${level.label}, ${level.n} of 4`}>
      <Tooltip title="How positive the buyer feels about your offer. Good questions and relevant answers raise it; generic pitches and ignored concerns lower it.">
        <span className="mw-rp-meter-title">Buyer sentiment</span>
      </Tooltip>
      <span className="mw-rp-meter-pills" aria-hidden="true">
        {INTEREST_STEPS.map((st) => (
          <i key={st.n} style={st.n <= level.n ? { background: level.color } : undefined} />
        ))}
      </span>
      <b className="mw-rp-meter-label" style={{ color: level.color }}>{level.label}</b>
      {change && <span className={`mw-rp-meter-change ${change}`}>{change === 'up' ? '▲ That landed well' : '▼ That cooled the buyer'}</span>}
    </div>
  );
}

/** Concerns the buyer has raised so far (said out loud), and which are settled; shown below the conversation. */
function ConcernsStrip({ mood }) {
  const settled = mood.concerns.filter((c) => c.resolved).length;
  // How many concerns the buyer holds back is not shown: only what they have said
  return (
    <div className="mw-rp-concernbar">
      <span className="mw-rp-concernbar-title">
        Concerns <span>{mood.concerns.length ? `${mood.concerns.length} raised · ${settled} settled` : 'none raised yet'}</span>
      </span>
      {mood.concerns.length === 0 ? (
        <span className="mw-rp-concernbar-hint">
          When the buyer raises a concern, it appears here. Answer each one before you ask for a next step.
        </span>
      ) : (
        <span className="mw-rp-concernbar-list">
          {mood.concerns.map((c) => (
            <Tooltip key={c.id} title={c.resolved ? 'Settled' : 'Still open: address this before you close'}>
              <span className={`mw-rp-concern${c.resolved ? ' done' : ''}`}>
                {c.resolved ? <CheckCircleFilled /> : <ExclamationCircleOutlined />}
                <span>“{c.text}”</span>
              </span>
            </Tooltip>
          ))}
        </span>
      )}
    </div>
  );
}

const REVIEW_STATUS = {
  settled: { color: 'green', label: 'Settled', icon: <CheckCircleFilled /> },
  open: { color: 'orange', label: 'Raised, not settled', icon: <ExclamationCircleOutlined /> },
  missed: { color: 'default', label: 'Not uncovered', icon: <ExclamationCircleOutlined /> },
};

/** After a practice conversation: every concern the buyer had, how it went, and what would have settled it. */
function ConcernsReview({ review }) {
  const count = (k) => review.filter((r) => r.status === k).length;
  return (
    <Card
      className="mw-rp-review"
      title={<span>Buyer concerns review <Typography.Text type="secondary" style={{ fontWeight: 400, fontSize: 13 }}>{count('settled')} settled · {count('open')} left open · {count('missed')} not uncovered</Typography.Text></span>}
      style={{ marginTop: 16 }}
    >
      <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
        Every concern this buyer had in mind, and what would have settled it. Use it to plan your questions for the next conversation.
      </Typography.Paragraph>
      <div className="mw-rp-review-list">
        {review.map((r) => {
          const st = REVIEW_STATUS[r.status];
          return (
            <div key={r.id} className={`mw-rp-review-item ${r.status}`}>
              <div className="mw-rp-review-top">
                <span className="mw-rp-review-text">“{r.text}”</span>
                <Tag color={st.color} icon={st.icon} style={{ marginInlineEnd: 0 }}>{st.label}</Tag>
              </div>
              {r.settle && r.status !== 'settled' && <div className="mw-rp-review-how"><b>What would settle it:</b> {r.settle}</div>}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/** Same clock as the buyer (backend pacingNote): each stage owns a quarter of the messages, the last four are for the close. */
function paceTip({ learnerTurns, turnCap, reached }) {
  const left = turnCap - learnerTurns;
  if (left <= 0) return null;
  const next = learnerTurns + 1;
  const expected = left <= 4 ? 3 : Math.min(3, Math.floor(((next - 1) * STAGES.length) / turnCap));
  const at = Math.max(0, STAGES.indexOf(reached));
  if (at >= expected) return null;
  // Near the end the close comes next, whatever was skipped (same as the buyer's clock)
  return { left, target: left <= 4 ? 'close' : STAGES[at + 1] };
}

/** A roleplay call (doc 09 step 5.2): the buyer's replies stream in; the state line never reaches the page. */
export default function RoleplaySession() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [turns, setTurns] = useState([]);
  const [state, setState] = useState(null); // { status, stage, end_reason, learnerTurns, turnCap }
  const [mood, setMood] = useState(null); // practice only: { interest, label, total, concerns }
  const [prevInterest, setPrevInterest] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [intro, setIntro] = useState(false); // the opening question is being "typed"
  // Speak instead of typing (free browser speech recognition); the words land in the box to check before sending
  const speechLang = window.sessionStorage.getItem('rp-speech-lang') || 'en-IN';
  const dictation = useDictation({ onText: setText, onError: (m) => setError(m) });
  const [error, setError] = useState(null);
  const [ratings, setRatings] = useState({});
  const abortRef = useRef(null);
  const listRef = useRef(null); // the scrolling message list
  const scrolledRef = useRef(false);

  const { data, isLoading, error: loadError } = useQuery({
    queryKey: ['roleplay-session', sessionId],
    queryFn: () => api.get(`/learn/roleplay/sessions/${sessionId}`).then((r) => r.data),
  });
  useEffect(() => {
    if (!data) return undefined;
    setState(data.session);
    setMood(data.mood);
    // A new chat: the buyer "types" the opening question once (not again on reload)
    const first = data.turns[0];
    const introKey = `rp-intro-${sessionId}`;
    const fresh = data.turns.length === 1 && first?.speaker === 'counterpart' && data.session.status === 'active'
      && data.session.user?.id === user.id && !window.sessionStorage.getItem(introKey);
    if (!fresh) {
      setTurns(data.turns);
      return undefined;
    }
    setIntro(true);
    setTurns([{ ...first, content: '', pending: true }]);
    let shown = 0;
    let timer = null;
    const wait = setTimeout(() => {
      timer = window.setInterval(() => {
        shown += 2;
        const done = shown >= first.content.length;
        setTurns([{ ...first, content: first.content.slice(0, shown), pending: !done }]);
        if (done) {
          window.clearInterval(timer);
          setIntro(false);
          window.sessionStorage.setItem(introKey, '1');
        }
      }, INTRO_STEP_MS);
    }, INTRO_WAIT_MS);
    return () => {
      clearTimeout(wait);
      window.clearInterval(timer);
    };
  }, [data, sessionId, user.id]);
  useEffect(() => {
    // Scroll only the message list, never the page (matters on phones)
    const el = listRef.current;
    if (!el) return;
    // First fill jumps (layout may still be settling); later messages glide
    if (scrolledRef.current) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      return;
    }
    scrolledRef.current = true;
    el.scrollTop = el.scrollHeight;
    // Web fonts can re-wrap the text after this; snap to the bottom again once they load
    document.fonts?.ready.then(() => { el.scrollTop = el.scrollHeight; });
  }, [turns]);
  useEffect(() => () => abortRef.current?.abort(), []);

  // The conversation card fills the window down to the bottom edge
  // (less the room the concerns strip below it needs while the conversation runs)
  const chatEl = useRef(null);
  const belowRef = useRef(0);
  const [chatH, setChatH] = useState(null);
  const fitChat = useCallback(() => {
    const el = chatEl.current;
    if (!el) return;
    const next = Math.max(520, Math.round(window.innerHeight - el.getBoundingClientRect().top - 16 - belowRef.current));
    setChatH((h) => (h === next ? h : next));
  }, []);
  const chatRef = useCallback((el) => { chatEl.current = el; if (el) fitChat(); }, [fitChat]);
  useEffect(() => {
    window.addEventListener('resize', fitChat);
    return () => window.removeEventListener('resize', fitChat);
  }, [fitChat]);

  // Celebrate each new stage the conversation reaches
  const stageSeen = useRef(null);
  const stageNow = state ? Math.max(0, STAGES.indexOf(state.reached || state.stage)) : null;
  useEffect(() => {
    if (stageNow === null) return;
    if (stageSeen.current !== null && stageNow > stageSeen.current && state?.status === 'active') {
      message.success({ content: `Stage reached: ${STAGES[stageNow][0].toUpperCase()}${STAGES[stageNow].slice(1)}`, duration: 2.5 });
    }
    stageSeen.current = stageNow;
  }, [stageNow, state?.status, message]);

  // Room for the concerns strip under the card while the conversation runs
  const hasBelow = !!(state && data && mood && state.status === 'active' && data.session.user?.id === user.id);
  belowRef.current = hasBelow ? 64 : 0;
  useEffect(() => { fitChat(); }, [hasBelow, fitChat]);

  if (isLoading || !state) return loadError ? <Alert type="error" showIcon message={errorMessage(loadError)} /> : <Spin />;
  const { persona } = data;
  const own = data.session.user?.id === user.id;
  const active = state.status === 'active' && own;
  const refreshLists = () => {
    queryClient.invalidateQueries({ queryKey: ['roleplay-hub', data.session.programId] });
    queryClient.invalidateQueries({ queryKey: ['roleplay-session', sessionId] });
  };

  async function send() {
    const said = text.trim();
    if (!said || busy || intro) return;
    dictation.stop();
    setText('');
    setError(null);
    setBusy(true);
    setTurns((t) => [...t, { speaker: 'learner', content: said, pending: true }, { speaker: 'counterpart', content: '', pending: true }]);
    const updateLast = (fn) => setTurns((t) => [...t.slice(0, -1), fn(t[t.length - 1])]);

    // Word-by-word reveal: the AI often sends a short reply in one or two big pieces, so
    // streamed text is queued and shown one word at a time, whatever size the pieces are
    let queue = '';
    let shown = '';
    let finished = null; // the 'done' payload, applied once every word is on screen
    let ticker = null;
    let drained;
    const allShown = new Promise((resolve) => { drained = resolve; });
    const finish = () => {
      window.clearInterval(ticker);
      ticker = null;
      if (!finished) return drained();
      const payload = finished;
      setTurns((t) => [...t.slice(0, -2), { ...t[t.length - 2], pending: false }, { ...payload.turn, pending: false }]);
      setState((s) => ({ ...s, ...payload.session }));
      if (payload.mood) {
        setPrevInterest((p) => (mood?.interest ?? p));
        setMood(payload.mood);
      }
      if (payload.session.status !== 'active') refreshLists();
      return drained();
    };
    const tick = () => {
      const next = queue.match(/^\s*\S+\s*/); // one word with the spaces around it
      if (next) {
        queue = queue.slice(next[0].length);
        shown += next[0];
        const visible = shown;
        updateLast((b) => ({ ...b, content: visible }));
      } else if (finished) {
        finish();
      }
    };
    const startTicker = () => {
      if (!ticker) ticker = window.setInterval(tick, WORD_STEP_MS);
    };

    abortRef.current = new AbortController();
    try {
      await postStream(
        `/learn/roleplay/sessions/${sessionId}/turns`,
        { text: said },
        (event, payload) => {
          if (event === 'delta') {
            queue += payload.text;
            startTicker();
          } else if (event === 'done') {
            finished = payload;
            // Text the stream never sent (for example a cached reply) still appears word by word
            const full = payload.turn.content || '';
            if (full.startsWith(shown + queue) && full.length > (shown + queue).length) queue += full.slice((shown + queue).length);
            startTicker();
          } else if (event === 'error') throw new Error(payload.message);
        },
        { signal: abortRef.current.signal },
      );
      // The stream closed without its 'done' event: nothing was saved, so let the learner resend
      if (!finished) throw new Error('The reply was interrupted. Please send your message again.');
      await allShown;
    } catch (err) {
      window.clearInterval(ticker);
      if (err.name !== 'AbortError') {
        setError(errorMessage(err));
        setTurns((t) => t.slice(0, -2)); // nothing was saved or counted
        setText(said);
        if (err.response?.status === 409) refreshLists(); // the conversation closed: show it as ended
      }
    } finally {
      setBusy(false);
    }
  }

  async function endCall() {
    try {
      const r = await api.post(`/learn/roleplay/sessions/${sessionId}/finish`);
      setState(r.data.session);
      refreshLists();
    } catch (err) {
      message.error(errorMessage(err));
    }
  }

  async function rate(turn, rating) {
    try {
      await api.post('/feedback', { target_type: 'roleplay_turn', target_id: turn.id, rating });
      setRatings((r) => ({ ...r, [turn.id]: rating }));
      message.success(rating > 0 ? 'Thanks for the feedback' : 'Thanks. We will review this reply.');
    } catch (err) {
      message.error(errorMessage(err));
    }
  }

  const stageIndex = Math.max(0, STAGES.indexOf(state.stage));
  const tip = own && state.status === 'active' ? paceTip({ ...state, reached: state.reached || state.stage }) : null;
  const ended = END_REASON[state.end_reason];

  return (
    <>
      <Breadcrumb
        style={{ marginBottom: 12 }}
        items={[
          { title: <Link to={`/learn/programs/${data.session.programId}/${state.mode === 'certification' ? 'readiness' : 'roleplay'}`}>{state.mode === 'certification' ? 'Certification' : 'Practise'}</Link> },
          { title: persona.name },
        ]}
      />
      <Card size="small" className="mw-rp-stagebar mw-rp-head" style={{ marginBottom: 16 }}>
        <div className="mw-rp-head-person">
          <BuyerPassport name={persona.name} online={active} />
          <div className="mw-rp-head-name">
            <b>{persona.name}</b>
            <span>{persona.title || 'Buyer'}</span>
            {persona.company && <span className="mw-rp-head-company">{persona.company.name}</span>}
            <small className={busy || intro ? 'typing' : ''}>{busy || intro ? `${persona.name.split(' ')[0]} is typing…` : active ? 'In the conversation' : 'Conversation ended'}</small>
          </div>
        </div>
        <div className="mw-rp-head-main">
          <div className="mw-rp-stagebar-top">
            <Space wrap size={6}>
              <Typography.Text strong>Conversation stage</Typography.Text>
              <Tag color={state.mode === 'certification' ? 'purple' : 'blue'} style={{ marginInlineEnd: 0 }}>{state.mode}</Tag>
              {/* BUYER-MOODS (23 Dec 2026): the buyer's mood from real calls ("Busy buyer"), else the level. RETIRED: {MOOD_LABEL[state.difficulty] || MOOD_LABEL.realistic} */}
              {state.mode !== 'certification' && <Tag style={{ marginInlineEnd: 0 }}>{data.persona?.mood_label ? `${data.persona.mood_label} buyer` : MOOD_LABEL[state.difficulty] || MOOD_LABEL.realistic}</Tag>}
              {state.is_preview && <Tag style={{ marginInlineEnd: 0 }}>admin preview</Tag>}
              {!own && <Tag color="gold" style={{ marginInlineEnd: 0 }}>transcript of {data.session.user?.name}</Tag>}
            </Space>
            <Space size={12} wrap>
              <Typography.Text type="secondary">{state.learnerTurns}/{state.turnCap} of your messages used</Typography.Text>
              {active && (
                <Popconfirm title="End this conversation?" description="You cannot continue it afterwards." okText="End conversation" onConfirm={endCall} disabled={busy}>
                  <Button danger disabled={busy}>End conversation</Button>
                </Popconfirm>
              )}
            </Space>
          </div>
          <Steps
            size="small"
            current={stageIndex}
            items={STAGES.map((s) => ({ title: s[0].toUpperCase() + s.slice(1), description: STAGE_HELP[s] }))}
          />
          {tip && (
            <Alert
              type="warning"
              showIcon
              style={{ marginTop: 12 }}
              message={`${tip.left} message${tip.left === 1 ? '' : 's'} left: move to ${tip.target}`}
              description={STAGE_TIP[tip.target]}
            />
          )}
        </div>
      </Card>
      <Row gutter={16}>
        <Col span={24} style={{ marginBottom: 16 }}>
          <div ref={chatRef}>
          <Card
            className="mw-rp-chat"
            // Fixed height: the messages scroll inside the card, never the page
            style={{ height: chatH || 'calc(100vh - 120px)', display: 'flex', flexDirection: 'column' }}
            styles={{ body: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, padding: 0 } }}
          >
            {mood && <InterestMeter mood={mood} previous={prevInterest} />}
            <div ref={listRef} style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', padding: 16 }}>
              {turns.length === 0 && (
                <Typography.Paragraph type="secondary" style={{ textAlign: 'center', marginTop: 24 }}>
                  You start the conversation. Introduce yourself and start finding out what {persona.name.split(' ')[0]} needs.
                </Typography.Paragraph>
              )}
              {turns.map((t, i) => (
                <div key={`t${i}`} className={`mw-rp-row ${t.speaker === 'learner' ? 'me' : 'them'}`}>
                  {t.speaker !== 'learner' && <BuyerAvatar name={persona.name} size={32} />}
                  <div className="mw-rp-bubble">
                    <span className="mw-rp-bubble-who">
                      {t.speaker === 'learner' ? 'You' : `${persona.name}${t.pending && !t.content ? ' is typing…' : ''}`}
                    </span>
                    <div style={{ whiteSpace: 'pre-wrap' }}>
                      {t.content || (t.pending ? <TypingDots /> : <Typography.Text type="secondary">…</Typography.Text>)}
                    </div>
                    {t.speaker === 'counterpart' && t.id && !t.pending && own && (
                      <Space size={0}>
                        <Tooltip title="Realistic reply"><Button size="small" type="text" icon={<LikeOutlined />} disabled={!!ratings[t.id]} onClick={() => rate(t, 1)} /></Tooltip>
                        <Tooltip title="Unrealistic or wrong"><Button size="small" type="text" danger={ratings[t.id] === -1} icon={<DislikeOutlined />} disabled={!!ratings[t.id]} onClick={() => rate(t, -1)} /></Tooltip>
                      </Space>
                    )}
                  </div>
                  {t.speaker === 'learner' && <span className="mw-buyer-avatar mw-rp-me" style={{ width: 32, height: 32, fontSize: 12 }}>{(user?.name || 'You').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')}</span>}
                </div>
              ))}
            </div>
            <div style={{ borderTop: '1px solid var(--mw-border)', padding: 12 }}>
              {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 8 }} closable onClose={() => setError(null)} />}
              {tip && tip.left <= 4 && (
                <Alert
                  type="warning"
                  showIcon
                  banner
                  style={{ marginBottom: 8, borderRadius: 8 }}
                  message={<span><b>{tip.left} message{tip.left === 1 ? '' : 's'} left.</b> {STAGE_TIP[tip.target]}</span>}
                />
              )}
              {active ? (
                <Space.Compact style={{ width: '100%' }}>
                  <Input.TextArea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onPressEnter={(e) => {
                      if (!e.shiftKey) {
                        e.preventDefault();
                        send();
                      }
                    }}
                    placeholder={dictation.listening ? 'Listening… speak now' : `Type what you say to the buyer (Enter to send)${dictation.supported ? ', or press the mic and speak' : ''}`}
                    autoSize={{ minRows: 1, maxRows: 3 }}
                    maxLength={2000}
                    disabled={busy}
                  />
                  {dictation.supported && (
                    <Tooltip title={dictation.listening ? 'Stop listening' : 'Speak your message'}>
                      <Button
                        className={dictation.listening ? 'mw-mic on' : 'mw-mic'}
                        icon={<AudioOutlined />}
                        aria-label={dictation.listening ? 'Stop listening' : 'Speak your message'}
                        aria-pressed={dictation.listening}
                        disabled={busy || intro}
                        onClick={() => (dictation.listening ? dictation.stop() : dictation.start({ lang: speechLang, before: text }))}
                      />
                    </Tooltip>
                  )}
                  <Button type="primary" icon={<SendOutlined />} loading={busy} disabled={intro} onClick={send} />
                </Space.Compact>
              ) : null}
              {active ? null : (
                <Result
                  status={state.end_reason === 'next_step' ? 'success' : 'info'}
                  title={state.status === 'active' ? 'Conversation in progress' : `Conversation ended: ${ended?.text || state.status}`}
                  subTitle={state.status === 'active' ? null : 'Your scorecard is below.'}
                  extra={(
                    <Space wrap style={{ justifyContent: 'center' }}>
                      <Button onClick={() => navigate(`/learn/programs/${data.session.programId}/roleplay`)}>Back to Practise</Button>
                      {own && <Button onClick={() => navigate(`/learn/programs/${data.session.programId}/readiness`)}>My certificate</Button>}
                    </Space>
                  )}
                  // Compact so the transcript keeps most of the fixed-height card
                  className="mw-result-compact"
                  style={{ padding: 8 }}
                />
              )}
            </div>
          </Card>
          </div>
          {active && mood && <div className="mw-rp-concerns-below"><ConcernsStrip mood={mood} /></div>}
          {!active && mood?.review?.length > 0 && <ConcernsReview review={mood.review} />}
        </Col>
      </Row>
      {state.status !== 'active' && (
        <div style={{ marginTop: 16 }}>
          <SessionScorecard sessionId={sessionId} programId={data.session.programId} />
        </div>
      )}
    </>
  );
}
