import { useEffect, useRef, useState } from 'react';
import { App, Popconfirm } from 'antd';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useParams } from 'react-router-dom';
import api, { errorMessage, postStream } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDictation } from '../../hooks/useDictation.js';
import { END_REASON } from './RoleplayHub.jsx';
import Scorecard from '../../components/Scorecard.jsx';
import { BuyerAvatar } from '../../components/RoleArt.jsx';
import { Msg, RateReply, ReplyBox, Typing } from '../../tq/Chat.jsx';
import { initials } from '../../tq/format.js';
import Icon from '../../tq/icons.jsx';
import { Band, Button, Crumbs, Failed, LinkButton, Loading, Pill, cx } from '../../tq/ui.jsx';
import usePageTitle from '../../tq/usePageTitle.js';

/** Scorecard of an ended call; the page refreshes it while scoring runs. */
function SessionScorecard({ sessionId, programId }) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [retrying, setRetrying] = useState(false);
  const { data, error, refetch, isFetching } = useQuery({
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

  if (error) return <Failed title="The scorecard could not be loaded" onRetry={() => refetch()} retrying={isFetching}>{errorMessage(error)}</Failed>;
  if (!data) return <Loading>Loading the scorecard</Loading>;
  return <Scorecard evaluation={data.evaluation} scorable={data.scorable} reason={data.reason} onRetry={retry} retrying={retrying} />;
}

const STAGES = ['discovery', 'pitch', 'objections', 'close'];
const STAGE_NAME = { discovery: 'Discovery', pitch: 'Pitch', objections: 'Objections', close: 'Close' };
const STAGE_HELP = {
  discovery: 'Learn about the buyer',
  pitch: 'Link the product to their problems',
  objections: 'Handle their concerns',
  close: 'Agree a next step',
};
// tip: always in view. more: the long part, folded away under its question
const STAGE_TIP = {
  discovery: { tip: 'Ask about their work and what is hard about it, before you pitch.' },
  pitch: { tip: 'Time to show how the product solves the problems they told you about.' },
  objections: { tip: 'Ask what is holding them back, and answer their concerns.' },
  close: {
    tip: 'Propose a concrete next step now (what, who, when).',
    ask: 'What if a concern is still open?',
    more: 'Make settling it part of the step: for example, written confirmation by Thursday, then a demo with their team.',
  },
};

const INTRO_WAIT_MS = 1400; // typing dots before the opening question
const INTRO_STEP_MS = 22; // per 2 characters of the opening question
const WORD_STEP_MS = 60; // one word of a buyer reply

// Buyer sentiment (the buyer's interest 1 to 4 from the backend); the colours are in tq.css
const SENTIMENT = ['Sceptical', 'Neutral', 'Interested', 'Ready to commit'];
const MOOD_LABEL = { easy: 'Easy buyer', realistic: 'Realistic buyer', tough: 'Tough buyer' };

/** The four stages: done, now, still to come. After the end nothing is "now". */
function StageBoxes({ state }) {
  const at = Math.max(0, STAGES.indexOf(state.stage));
  const running = state.status === 'active';
  return (
    <ol className="tq-rp-stages" aria-label="Stages of the conversation">
      {STAGES.map((s, i) => {
        const done = i < at || (i === at && state.end_reason === 'next_step');
        const now = i === at && !done;
        return (
          <li key={s} className={done ? 'done' : now ? 'now' : undefined} aria-current={now && running ? 'step' : undefined}>
            <span className="n" aria-hidden="true">{done ? <Icon name="check" size={14} width={3} /> : i + 1}</span>
            <span>
              <b>
                {STAGE_NAME[s]}
                {now && (running ? ' · now' : ' · ended here')}
                {done && <span className="tq-sr">, done</span>}
              </b>
              <span className="t">{STAGE_HELP[s]}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** How the buyer feels about the deal right now (practice only), with a nudge when it changes. */
function Sentiment({ mood, previous }) {
  const level = Math.min(4, Math.max(1, mood.interest));
  const change = previous && mood.interest !== previous ? (mood.interest > previous ? 'up' : 'down') : null;
  const label = SENTIMENT[level - 1];
  return (
    <div className="tq-sentiment">
      <div className="row">
        <b>Buyer sentiment</b>
        <span className={`bar l${level}`} role="img" aria-label={`Buyer sentiment: ${label}, ${level} of 4`}>
          {SENTIMENT.map((s, i) => <i key={s} className={i < level ? 'on' : undefined} />)}
        </span>
        <b className={`name l${level}`}>{label}</b>
        <span role="status">
          {change && <Pill tone={change === 'up' ? 'good' : 'warn'}>{change === 'up' ? '▲ That landed well' : '▼ That cooled the buyer'}</Pill>}
        </span>
      </div>
      <span className="scale">{SENTIMENT.join(' · ')}</span>
    </div>
  );
}

/** The concerns the buyer has said out loud. How many they hold back is not shown. */
function Concerns({ concerns }) {
  const settled = concerns.filter((c) => c.resolved).length;
  return (
    <section className="tq-card" aria-labelledby="concerns-h">
      <h2 id="concerns-h" className="tq-h2">Concerns</h2>
      <p className="tq-p">{concerns.length ? `${concerns.length} raised · ${settled} settled` : 'None raised yet'}</p>
      {concerns.length > 0 && (
        <ul className="tq-concerns">
          {concerns.map((c) => (
            <li key={c.id} className={c.resolved ? 'settled' : undefined}>
              <Icon name={c.resolved ? 'check' : 'warn'} size={18} width={2.2} />
              <span className="text">
                <q>{c.text}</q>
                <span className="st">{c.resolved ? 'Settled' : 'Still open: address this before you close'}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="tq-small">Only what the buyer has said out loud shows here. Answer each one before you ask for a next step.</p>
    </section>
  );
}

const REVIEW_STATUS = {
  settled: { label: 'Settled', icon: 'check' },
  open: { label: 'Raised, not settled', icon: 'warn' },
  missed: { label: 'Not uncovered', icon: 'search' },
};

/** After a practice conversation: every concern the buyer had, how it went, and what would have settled it. */
function ConcernsReview({ review }) {
  const count = (k) => review.filter((r) => r.status === k).length;
  return (
    <section className="tq-card" aria-labelledby="review-h">
      <h2 id="review-h" className="tq-h2">Buyer concerns review</h2>
      <p className="tq-p">{count('settled')} settled · {count('open')} left open · {count('missed')} not uncovered</p>
      <ul className="tq-concerns">
        {review.map((r) => (
          <li key={r.id} className={r.status === 'open' ? undefined : r.status}>
            <Icon name={REVIEW_STATUS[r.status].icon} size={18} width={2.2} />
            <span className="text">
              <q>{r.text}</q>
              <span className="st">{REVIEW_STATUS[r.status].label}</span>
              {r.settle && r.status !== 'settled' && <span className="how"><b>What would settle it:</b> {r.settle}</span>}
            </span>
          </li>
        ))}
      </ul>
      <p className="tq-small">Use it to plan your questions for the next conversation.</p>
    </section>
  );
}

function MoreTip({ tip }) {
  if (!tip.more) return null;
  return (
    <details>
      <summary>{tip.ask}</summary>
      <p>{tip.more}</p>
    </details>
  );
}

function StageTip({ stage }) {
  const tip = STAGE_TIP[stage] || STAGE_TIP.discovery;
  return (
    <section className="tq-stagetip" aria-labelledby="tip-h">
      <h2 id="tip-h">Stage tip: {STAGE_NAME[stage] || STAGE_NAME.discovery}</h2>
      <p>{tip.tip}</p>
      <MoreTip tip={tip} />
    </section>
  );
}

/** Too few messages left for the stage: one line, the advice folded away. */
function Pace({ tip }) {
  return (
    <div className="tq-pace">
      <p role="status"><b>{tip.left} message{tip.left === 1 ? '' : 's'} left: move to {tip.target}.</b></p>
      <details>
        <summary>How do I do that?</summary>
        <p>{STAGE_TIP[tip.target].tip}</p>
      </details>
    </div>
  );
}

/** Why the conversation is over, in words that fit who reads it. */
function endText(state, own) {
  if (state.end_reason === 'learner_ended' && !own) return 'the learner ended it';
  return END_REASON[state.end_reason]?.text || state.status;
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
  // An admin who came from the product's list of role plays goes back there (6A, RoleplaysView.jsx)
  const back = useLocation().state?.back;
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

  const { data, error: loadError, refetch, isFetching } = useQuery({
    queryKey: ['roleplay-session', sessionId],
    queryFn: () => api.get(`/learn/roleplay/sessions/${sessionId}`).then((r) => r.data),
  });
  usePageTitle(data?.persona.name);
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

  if (!data || !state) {
    return (
      <div className="tq tq-themed tq-in-app">
        {loadError ? <Failed title="This conversation could not be loaded" onRetry={() => refetch()} retrying={isFetching}>{errorMessage(loadError)}</Failed> : <Loading>Loading the conversation</Loading>}
      </div>
    );
  }
  const { persona } = data;
  const own = data.session.user?.id === user.id;
  const active = state.status === 'active' && own;
  const refreshLists = () => {
    queryClient.invalidateQueries({ queryKey: ['roleplay-hub', data.session.programId] });
    queryClient.invalidateQueries({ queryKey: ['roleplay-session', sessionId] });
  };

  async function send(typed = text) {
    const said = typed.trim();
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
      message.success(rating > 0 ? 'Thanks. Your rating is saved.' : 'Thanks. Your rating is saved, so that we can check this reply.');
    } catch (err) {
      message.error(errorMessage(err));
    }
  }

  const certification = state.mode === 'certification';
  const tip = active ? paceTip({ ...state, reached: state.reached || state.stage }) : null;
  const home = { label: certification ? 'Certification' : 'Practise', to: `/learn/programs/${data.session.programId}/${certification ? 'readiness' : 'roleplay'}` };
  const parent = back || home;
  const first = persona.name.split(' ')[0];
  const typing = busy || intro;
  const face = <BuyerAvatar name={persona.name} size={36} />;
  // Like and dislike sit on the buyer's latest reply, as on the approved picture
  const last = turns.length - 1;
  const about = [persona.title || 'Buyer', persona.company?.name, persona.company?.employees && `${persona.company.employees} people`].filter(Boolean).join(' · ');
  const mic = dictation.supported
    ? { on: dictation.listening, toggle: () => (dictation.listening ? dictation.stop() : dictation.start({ lang: speechLang, before: text })) }
    : null;

  return (
    <div className="tq tq-themed tq-in-app">
      <p className="tq-crumb"><Crumbs items={[parent, { label: persona.name }]} /></p>
      <section className="tq-card tq-rp-head" aria-labelledby="buyer-h">
        <div className="tq-rp-top">
          <div className="tq-rp-buyer">
            <span className={cx('tq-rp-face', active && 'on')} aria-hidden="true"><BuyerAvatar name={persona.name} size={60} /></span>
            <span className="who">
              <h1 id="buyer-h" className="tq-h1">{persona.name}</h1>
              <span className="line">{about}</span>
              {typing && <span className="typing">{first} is typing…</span>}
            </span>
          </div>
          <div className="tq-rp-side">
            <div className="tq-chips">
              <Pill tone="info">{certification ? 'Certification' : 'Practice'}</Pill>
              {/* BUYER-MOODS (23 Dec 2026): the buyer's mood from real calls ("Busy buyer"), else the level */}
              {!certification && <Pill tone="new">{persona.mood_label ? `${persona.mood_label} buyer` : MOOD_LABEL[state.difficulty] || MOOD_LABEL.realistic}</Pill>}
              {state.is_preview && <Pill tone="warn">Admin preview</Pill>}
              {!own && <Pill tone="warn">Transcript of {data.session.user?.name}</Pill>}
            </div>
            <div className="row">
              <span className="count"><b>{state.learnerTurns} of {state.turnCap}</b> messages used</span>
              {active && (
                <Popconfirm title="End this conversation?" description="You cannot continue it afterwards." okText="End conversation" cancelText="Keep talking" okButtonProps={{ danger: true }} onConfirm={endCall} disabled={busy}>
                  {/* A plain element for the pop-up to anchor to (antd needs a ref; our Button has none) */}
                  <span><Button kind="danger-outline" disabled={busy}>End conversation</Button></span>
                </Popconfirm>
              )}
            </div>
          </div>
        </div>
        <StageBoxes state={state} />
      </section>

      <div className="tq-chatgrid">
        <section className="tq-chatcard main" aria-label={`Conversation with ${persona.name}`}>
          {mood && <Sentiment mood={mood} previous={prevInterest} />}
          {/* aria-busy: a screen reader waits for the whole reply, not for every word of it */}
          <div className="tq-chatlog tq-rp-log" ref={listRef} role="log" aria-label="Messages" aria-busy={typing} tabIndex={0}>
            {turns.length === 0 && (
              <p className="tq-p">{active ? `You start the conversation. Introduce yourself and start finding out what ${first} needs.` : 'Nobody has said anything yet.'}</p>
            )}
            {turns.map((t, i) => {
              if (t.speaker === 'learner') {
                const name = own ? 'You' : data.session.user?.name || 'Learner';
                return <Msg key={`t${i}`} me name={name} initials={initials(own ? user?.name || 'You' : name)}>{t.content}</Msg>;
              }
              if (t.pending && !t.content) return <Typing key={`t${i}`} initials={face} name={persona.name} />;
              return (
                <Msg
                  key={`t${i}`}
                  name={persona.name}
                  initials={face}
                  marks={i === last && i > 0 && t.id && !t.pending && own && <RateReply value={ratings[t.id]} onRate={(n) => rate(t, n)} />}
                >
                  {t.content || '…'}
                </Msg>
              );
            })}
          </div>
          {active ? (
            <ReplyBox
              id="rp-reply"
              value={text}
              onChange={setText}
              onSend={send}
              busy={busy}
              disabled={intro}
              mic={mic}
              maxLength={2000}
              hint="Your scorecard comes when the conversation ends"
              before={(
                <>
                  {error && <Band tone="bad" icon="warn"><p className="tq-p">{error}</p></Band>}
                  {tip && <Pace tip={tip} />}
                </>
              )}
            />
          ) : (
            <div className="tq-rp-chatfoot" role="status">
              {state.status === 'active' ? (
                <p className="tq-p"><b>This conversation is still going on.</b></p>
              ) : (
                <p className="tq-p"><b>Conversation ended: {endText(state, own)}.</b> The scorecard is below.</p>
              )}
              {!back && <LinkButton to={home.to}>Back to {home.label}</LinkButton>}
            </div>
          )}
        </section>
        {(active || mood?.review?.length > 0) && <aside className="side" aria-label={active ? 'Concerns and tips' : 'After the conversation'}>
          {active && mood && <Concerns concerns={mood.concerns} />}
          {active && certification && (
            <section className="tq-card" aria-labelledby="cert-h">
              <h2 id="cert-h" className="tq-h2">Certification call</h2>
              <p className="tq-p">This is the test, so the buyer&apos;s sentiment and concerns are not shown. Listen for them.</p>
            </section>
          )}
          {active && <StageTip stage={state.stage} />}
          {!active && mood?.review?.length > 0 && <ConcernsReview review={mood.review} />}
        </aside>}
      </div>
      {state.status !== 'active' && <SessionScorecard sessionId={sessionId} programId={data.session.programId} />}
    </div>
  );
}
