import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { Modal } from 'antd';
import { useProto } from '../../store.jsx';
import { BUYERS } from '../../data.js';
import { BASICS, drillTitle } from '../../salesData.js';
import { ROLES, TURN_CAP, roleOfBuyer } from '../../roleplayData.js';
import Icon from '../../icons.jsx';
// G-07: Button and initials were used by the retired buyer cards (end of this file)
import { ArrowLink, Band, CardHead, IconTile, LinkButton, PageHead, Pill, ReadinessRing, SkillBars, StatusPill, TBox } from '../../ui.jsx';
import { callRows, callsLeft, courseView, dayWhen, drillPath, recommendedBuyer, rolePath, shortTitle, stageOf, stagesFor, whyBuyer } from '../../selectors.js';
// G-07: the CallRoom pop-up is retired here (see the end of this file); Certification still uses it
import { CallResult } from './CallRoom.jsx';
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

/**
 * Practise the basics (G-07, approved image 06): a drill for each Sales basics topic, in any
 * order. A warm-up: drills never change readiness.
 */
function BasicsBand({ drills, product }) {
  const ref = useRef(null);
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === '#basics') ref.current?.scrollIntoView({ block: 'start' });
  }, [hash]);
  return (
    <section ref={ref} id="basics" className="tq-card basics" aria-labelledby="basics-h">
      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
        <IconTile icon="practise" tone="practise" size={52} iconSize={22} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h2 id="basics-h" className="tq-h2 lg tq-title-font">
              Practise the basics
            </h2>
            <span className="tq-pill info">New</span>
            <Pill tone="new">Warm-up</Pill>
          </div>
          <p className="tq-p" style={{ margin: 0 }}>
            A short AI chat for each {BASICS.name} topic, with a {product} buyer. You get feedback on the topic’s steps. Warm-ups do not count towards
            your readiness.
          </p>
        </div>
      </div>
      <ol className="tq-drills">
        {BASICS.topics.map((t, i) => {
          const d = drills[t.id];
          const name = `${i + 1}. ${t.title}: ${drillTitle(t)}`;
          return (
            <li key={t.id}>
              <span className={`mark${d ? ' done' : ''}`} aria-hidden="true">
                {d ? <Icon name="check" size={16} width={2.5} /> : i + 1}
              </span>
              <span className="what">
                <b>{name}</b>
                <span>
                  {t.tryIt.who}: “{t.tryIt.text}”
                </span>
              </span>
              <span className="end">
                {d && (
                  <span className="result">
                    Done · {d.best} of {d.of} steps
                  </span>
                )}
                <LinkButton to={drillPath(t)} kind={d ? 'outline' : 'practise'} arrow={!d} aria-label={`${d ? 'Do again' : 'Start'}: drill ${name}`}>
                  {d ? 'Again' : 'Start'}
                </LinkButton>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/**
 * Practise by role (G-07, approved image 06): one card for each decision-maker role. The
 * recommended buyer's role is marked, with why. A card opens the role play page.
 */
function RoleCards({ rec, why, canCall }) {
  const ref = useRef(null);
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === '#roles') ref.current?.scrollIntoView({ block: 'start' });
  }, [hash]);
  const recRole = roleOfBuyer(rec.id);
  return (
    <section ref={ref} id="roles" aria-labelledby="roles-h" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h2 id="roles-h" className="tq-h2 lg tq-title-font">
          Practise by role
        </h2>
        <p className="tq-p" style={{ margin: 0 }}>
          Select the decision-maker you want to practise with. Each role raises the questions and concerns that matter most in that position.
        </p>
      </div>
      <div className="tq-roles">
        {ROLES.map((r) => {
          const b = BUYERS.find((x) => x.id === r.buyer);
          const here = b.id === rec.id;
          const body = (
            <>
              <span className="mark" aria-hidden="true">
                {r.mark}
              </span>
              <b>{r.label}</b>
              {here && (
                <span className="tq-pill" style={{ alignSelf: 'flex-start' }}>
                  Recommended for you
                </span>
              )}
              <span className="t">{b.name}. Practise a conversation with this role.</span>
            </>
          );
          return canCall ? (
            <Link key={r.id} to={rolePath(r)} className={`tq-role${here ? ' here' : ''}`} aria-label={`Practise with the ${r.label}, ${b.name}${here ? ', recommended for you' : ''}`}>
              {body}
            </Link>
          ) : (
            <div key={r.id} className="tq-role" aria-disabled="true">
              {body}
            </div>
          );
        })}
      </div>
      {recRole && (
        <p className="tq-small">
          <b>Recommended for you: {recRole.label}.</b> {why}
        </p>
      )}
    </section>
  );
}

/** Practise: the V2Practise board, after Learning (G-07: Practise the basics, then Practise by role). */
export default function Practise() {
  const { state } = useProto();
  const [params] = useSearchParams();
  const [scorecard, setScorecard] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const view = courseView(state);
  const stages = stagesFor(state, view);
  // G-07: an old link to a call (?buyer=) opens the role play page of that buyer's role
  const asked = roleOfBuyer(params.get('buyer'));
  if (asked) return <Navigate to={rolePath(asked)} replace />;
  // Retired by G-07: const active = BUYERS.find((b) => b.id === params.get('buyer'));

  if (!stages.practise.open) {
    // Retired by G-07: attempt={active ? `a practice call with ${active.name}` : null}
    return <LockedStage stage="practise" view={view} stages={stages} />;
  }

  const preview = state.role !== 'learner';
  const left = callsLeft(state);
  const canCall = preview || left > 0;
  const rec = recommendedBuyer(state);
  // Retired by G-07: const others = BUYERS.filter((b) => b.id !== rec.id);
  const target = view.settings.readiness;
  const rows = callRows(state);
  const shown = showAll ? rows : rows.slice(0, LATEST);
  // Retired by G-07: const start = (id) => setParams({ buyer: id });

  return (
    <>
      <PageHead
        kicker={`${stageOf(stages, 'practise')} · Practise`}
        title="Practise selling"
        // Retired by G-07: lead="Talk to AI buyers as you would to real customers. A call is up to 12 of your messages, and Hinglish is fine."
        lead={`Practise with AI buyers as you would with real customers: understand their needs, answer their questions, address their concerns and agree a clear next step. A conversation is up to ${TURN_CAP} of your messages, and Hinglish is fine.`}
        extra={
          <span className={`tq-pill${left ? '' : ' warn'}`}>
            <Icon name="phone" size={12} width={2} />
            {left} practice call{left === 1 ? '' : 's'} left today
          </span>
        }
      />

      {/* G-07: the drills come first, as warm-ups before the calls */}
      <BasicsBand drills={state.learner.drills ?? {}} product={view.product.name} />

      {!canCall && (
        <Band tone="warn" icon="warn">
          You have used today&apos;s {state.learner.dailyCallLimit} practice calls. You get more tomorrow.
        </Band>
      )}

      {/* G-07: Practise by role replaces "Recommended for you" and "Other buyers" (end of this file) */}
      <RoleCards rec={rec} why={whyBuyer(state, rec)} canCall={canCall} />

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
          <p className="tq-small">Practise the basics does not change it.</p>
        </section>

        {/* G-07: Certification beside the readiness (approved image 06); "Recommended for you" moved onto the role cards */}
        <section className="tq-card tq-certcard" aria-labelledby="cert-h" style={{ flex: '2 1 300px', gap: 14 }}>
          <h2 id="cert-h" className="tq-h2 lg tq-title-font">
            Certification
          </h2>
          <p className="tq-p" style={{ margin: 0 }}>
            {stages.cert.done
              ? 'You are certified. Your certificate is on the Certification page.'
              : stages.practise.done
                ? `Your readiness reached ${target}%. Take your certification conversation.`
                : `When your readiness reaches ${target}%, take your certification conversation.`}
          </p>
          <LinkButton to="/prototype/learn/certification" arrow style={{ alignSelf: 'flex-start' }}>
            Go to Certification
          </LinkButton>
        </section>
      </div>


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

      {/* Retired by G-07: the practice call pop-up (CallRoom); a call is now the role play page, RoleplayRoom.jsx. Kept at the end of this file. */}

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

/*
 * Retired by G-07 (21 Dec 2026): "Recommended for you" and "Other buyers" became the role
 * cards of Practise by role (RoleCards above), and the practice call pop-up became the role
 * play page (RoleplayRoom.jsx). Kept here, commented out, as they were in Practise():
 *
 *         <section className="tq-card here" aria-labelledby="rec-h" style={{ flex: '2 1 320px' }}>
 *           <p className="tq-label-caps violet">Recommended for you</p>
 *           <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
 *             <span className="tq-buyer-avatar lg" aria-hidden="true">
 *               {initials(rec.name)}
 *             </span>
 *             <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
 *               <h2 id="rec-h" className="tq-h2 lg">
 *                 {rec.name}
 *               </h2>
 *               <span style={{ fontSize: 14, color: '#5B5773' }}>{rec.title}</span>
 *             </span>
 *           </div>
 *           <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: '#222222' }}>{whyBuyer(state, rec)}</p>
 *           <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-start' }}>
 *             <Button kind="primary" size="lg" after="phone" disabled={!canCall} onClick={() => start(rec.id)}>
 *               Start practice call
 *             </Button>
 *             <span style={{ fontSize: 13, color: '#5B5773' }}>Scored on the six skills when you finish.</span>
 *           </div>
 *         </section>
 *
 *       <section aria-labelledby="buyers-h" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
 *         <h2 id="buyers-h" className="tq-h2 lg tq-title-font">
 *           Other buyers
 *         </h2>
 *         <div className="tq-buyers">
 *           {others.map((b) => (
 *             <div key={b.id} className="tq-buyer tq-lift">
 *               <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
 *                 <span className="tq-buyer-avatar" aria-hidden="true">
 *                   {initials(b.name)}
 *                 </span>
 *                 <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
 *                   <span style={{ fontSize: 15, fontWeight: 600, color: '#120E35' }}>{b.name}</span>
 *                   <span style={{ fontSize: 13, color: '#5B5773' }}>{b.title}</span>
 *                 </span>
 *               </div>
 *               <div className="tq-facts">
 *                 {b.facts.map((f) => (
 *                   <span key={f} className="tq-fact">
 *                     {f}
 *                   </span>
 *                 ))}
 *               </div>
 *               <div style={{ marginTop: 'auto' }}>
 *                 <Button size="sm" w6 disabled={!canCall} onClick={() => start(b.id)} aria-label={`Practise with ${b.name}`}>
 *                   Practise
 *                 </Button>
 *               </div>
 *             </div>
 *           ))}
 *         </div>
 *       </section>
 *
 *       <Modal
 *         open={!!active}
 *         title={active ? `Practice call with ${active.name}, ${active.title}` : ''}
 *         footer={null}
 *         width={640}
 *         onCancel={() => setParams({})}
 *         destroyOnHidden
 *       >
 *         {active && canCall && <CallRoom key={active.id} kind="practice" buyer={active} preview={preview} onClose={() => setParams({})} />}
 *         {active && !canCall && <p className="tq-p">You have used today&apos;s practice calls. You get more tomorrow.</p>}
 *       </Modal>
 *
 */
