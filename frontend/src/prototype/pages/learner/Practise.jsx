import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Modal } from 'antd';
import { useProto } from '../../store.jsx';
import { BUYERS } from '../../data.js';
import Icon from '../../icons.jsx';
import { ArrowLink, Band, Button, CardHead, PageHead, ReadinessRing, SkillBars, StatusPill, TBox } from '../../ui.jsx';
import { callRows, callsLeft, courseView, dayWhen, initials, recommendedBuyer, shortTitle, stageOf, stagesFor, whyBuyer } from '../../selectors.js';
import CallRoom, { CallResult } from './CallRoom.jsx';
import LockedStage from './LockedStage.jsx';

const LATEST = 5;

/** "18 more points", "2 more calls": what is still missing to finish Practise. */
function stillNeeded(view, stages) {
  const target = view.settings.readiness;
  const { minCalls, calls, readinessMet, callsMet } = stages.practise;
  const parts = [];
  if (!readinessMet) {
    const points = view.scored ? target - view.readiness : null;
    if (points !== null) parts.push(`${points} more point${points === 1 ? '' : 's'}`);
  }
  if (!callsMet) parts.push(`${minCalls - calls} more call${minCalls - calls === 1 ? '' : 's'}`);
  return parts;
}

function ReadinessText({ view, stages }) {
  const target = view.settings.readiness;
  const { minCalls } = stages.practise;
  if (stages.practise.done) {
    return (
      <>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.55, color: '#222222' }}>
          Practise is finished. Your readiness is <strong>{view.readiness}%</strong>
          {stages.cert.done ? '.' : ', and Certification is open.'}
        </p>
        <p className="tq-p" style={{ color: '#5B5773' }}>
          {stages.cert.done ? 'Practise stays open: keep your skills sharp with more calls.' : 'You can keep practising before the certification call.'}
        </p>
        {!stages.cert.done && <ArrowLink to="/prototype/learn/certification">Go to your certification call</ArrowLink>}
      </>
    );
  }
  const need = stillNeeded(view, stages);
  return (
    <>
      <p style={{ margin: 0, fontSize: 16, lineHeight: 1.55, color: '#222222' }}>
        Practise is finished when your readiness reaches <strong>{target}%</strong>
        {minCalls ? (
          <>
            {' '}
            and you have made <strong>{minCalls} scored calls</strong>
          </>
        ) : null}
        .{' '}
        {view.scored ? (
          need.length > 0 && (
            <>
              You need{' '}
              {need.map((n, i) => (
                <span key={n}>
                  {i > 0 && ' and '}
                  <strong>{n}</strong>
                </span>
              ))}
              .
            </>
          )
        ) : (
          <>Your first practice call gives you a score.</>
        )}
      </p>
      <p className="tq-p" style={{ color: '#5B5773' }}>
        Readiness comes from the six skills{view.scored ? ' below' : ''}, scored on each practice call.
      </p>
    </>
  );
}

function ChangeCell({ change }) {
  if (change === null) return <span style={{ color: '#5B5773' }}>First call</span>;
  if (change > 0) return <span style={{ color: '#0F7A3D', fontWeight: 600 }}>+{change}</span>;
  if (change < 0) return <span style={{ color: '#B42318', fontWeight: 600 }}>−{-change}</span>;
  return <span style={{ color: '#5B5773' }}>0</span>;
}

/** Practise: the V2Practise board, after Sales training. */
export default function Practise() {
  const { state } = useProto();
  const [params, setParams] = useSearchParams();
  const [scorecard, setScorecard] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const view = courseView(state);
  const stages = stagesFor(state, view);
  const active = BUYERS.find((b) => b.id === params.get('buyer'));

  if (!stages.practise.open) {
    return <LockedStage stage="practise" view={view} stages={stages} attempt={active ? `a practice call with ${active.name}` : null} />;
  }

  const preview = state.role !== 'learner';
  const left = callsLeft(state);
  const canCall = preview || left > 0;
  const rec = recommendedBuyer(state);
  const others = BUYERS.filter((b) => b.id !== rec.id);
  const target = view.settings.readiness;
  const rows = callRows(state);
  const shown = showAll ? rows : rows.slice(0, LATEST);
  const start = (id) => setParams({ buyer: id });

  return (
    <>
      <PageHead
        kicker={`${stageOf(stages, 'practise')} · Practise`}
        title="Practise selling"
        lead="Talk to AI buyers as you would to real customers. A call is up to 12 of your messages, and Hinglish is fine."
        extra={
          <span className={`tq-pill${left ? '' : ' warn'}`}>
            <Icon name="phone" size={12} width={2} />
            {left} practice call{left === 1 ? '' : 's'} left today
          </span>
        }
      />

      {!canCall && (
        <Band tone="warn" icon="warn">
          You have used today&apos;s {state.learner.dailyCallLimit} practice calls. You get more tomorrow.
        </Band>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'stretch' }}>
        <section className="tq-card" aria-labelledby="ready-h" style={{ flex: '3 1 520px' }}>
          <CardHead
            icon="target"
            tone="practise"
            title="Your readiness"
            id="ready-h"
            extra={stages.practise.done ? <StatusPill status="done">Target reached</StatusPill> : <span className="tq-pill warn">Training required</span>}
          />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 28, alignItems: 'center' }}>
            <ReadinessRing value={view.readiness} target={target} />
            <div style={{ flex: '1 1 260px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
              <ReadinessText view={view} stages={stages} />
            </div>
          </div>
          {view.scored && <SkillBars skills={view.skills} target={target} weakest={view.weakest} />}
        </section>

        <section className="tq-card here" aria-labelledby="rec-h" style={{ flex: '2 1 320px' }}>
          <p className="tq-label-caps violet">Recommended for you</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span className="tq-buyer-avatar lg" aria-hidden="true">
              {initials(rec.name)}
            </span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <h2 id="rec-h" className="tq-h2 lg">
                {rec.name}
              </h2>
              <span style={{ fontSize: 14, color: '#5B5773' }}>{rec.title}</span>
            </span>
          </div>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: '#222222' }}>{whyBuyer(state, rec)}</p>
          <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-start' }}>
            <Button kind="primary" size="lg" after="phone" disabled={!canCall} onClick={() => start(rec.id)}>
              Start practice call
            </Button>
            <span style={{ fontSize: 13, color: '#5B5773' }}>Scored on the six skills when you finish.</span>
          </div>
        </section>
      </div>

      <section aria-labelledby="buyers-h" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h2 id="buyers-h" className="tq-h2 lg tq-title-font">
          Other buyers
        </h2>
        <div className="tq-buyers">
          {others.map((b) => (
            <div key={b.id} className="tq-buyer tq-lift">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className="tq-buyer-avatar" aria-hidden="true">
                  {initials(b.name)}
                </span>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                  <span style={{ fontSize: 15, fontWeight: 600, color: '#120E35' }}>{b.name}</span>
                  <span style={{ fontSize: 13, color: '#5B5773' }}>{b.title}</span>
                </span>
              </div>
              <div className="tq-facts">
                {b.facts.map((f) => (
                  <span key={f} className="tq-fact">
                    {f}
                  </span>
                ))}
              </div>
              <div style={{ marginTop: 'auto' }}>
                <Button size="sm" w6 disabled={!canCall} onClick={() => start(b.id)} aria-label={`Practise with ${b.name}`}>
                  Practise
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="tq-card" aria-labelledby="calls-h">
        <CardHead
          icon="calls"
          title="Your calls"
          id="calls-h"
          sub={rows.length ? `${rows.length} scored call${rows.length === 1 ? '' : 's'} · newest first` : 'Each call is scored on the six skills'}
          extra={
            rows.length > LATEST && (
              <ArrowLink onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}>
                {showAll ? `Show the latest ${LATEST}` : 'See all scorecards'}
              </ArrowLink>
            )
          }
        />
        {rows.length ? (
          <TBox
            label="Your practice calls"
            minWidth={560}
            cols={[
              { label: 'When', width: '22%' },
              { label: 'Buyer', width: '38%' },
              { label: 'Score', width: '14%', num: true },
              { label: 'Change', width: '12%', num: true },
              { label: 'Scorecard', width: '14%' },
            ]}
          >
            {shown.map((c) => (
              <tr key={c.id}>
                <th scope="row">{dayWhen(c.at)}</th>
                <td>
                  {c.buyerInfo.name}, {shortTitle(c.buyerInfo.title)}
                </td>
                <td className="num">
                  <strong>{c.score}%</strong>
                </td>
                <td className="num">
                  <ChangeCell change={c.change} />
                </td>
                <td>
                  <ArrowLink onClick={() => setScorecard(c)} aria-label={`Open the scorecard of the call with ${c.buyerInfo.name}, ${dayWhen(c.at)}`}>
                    Open
                  </ArrowLink>
                </td>
              </tr>
            ))}
          </TBox>
        ) : (
          <div className="tq-empty-box">
            <span className="tq-itile grey">
              <Icon name="calls" size={20} width={2} />
            </span>
            <span style={{ fontSize: 15, fontWeight: 600, color: '#120E35' }}>No calls yet</span>
            <span style={{ fontSize: 14, color: '#5B5773' }}>Your scores and what to work on appear here after your first call.</span>
          </div>
        )}
      </section>

      <Modal
        open={!!active}
        title={active ? `Practice call with ${active.name}, ${active.title}` : ''}
        footer={null}
        width={640}
        onCancel={() => setParams({})}
        destroyOnHidden
      >
        {active && canCall && <CallRoom key={active.id} kind="practice" buyer={active} preview={preview} onClose={() => setParams({})} />}
        {active && !canCall && <p className="tq-p">You have used today&apos;s practice calls. You get more tomorrow.</p>}
      </Modal>

      <Modal
        open={!!scorecard}
        title={scorecard ? `Scorecard: ${scorecard.buyerInfo.name}, ${dayWhen(scorecard.at)}` : ''}
        footer={null}
        width={560}
        onCancel={() => setScorecard(null)}
        destroyOnHidden
      >
        {scorecard && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <CallResult score={scorecard.score} buyer={scorecard.buyerInfo} target={target} />
            <p className="tq-small">In the app the scorecard also shows each of the six skills for this call, with the lines that earned them.</p>
          </div>
        )}
      </Modal>
    </>
  );
}
