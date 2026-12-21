import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { App, Modal } from 'antd';
import dayjs from 'dayjs';
import { useProto } from '../../store.jsx';
import { BUYERS, PERSONAS } from '../../data.js';
import { ArrowLink, Brand, Button, CardHead, CheckItem, Hl, IconTile, LinkButton, PageHead, SkillBars, StatusPill, TBox } from '../../ui.jsx';
import { certBuyer, certCallsToday, courseView, dayWhen, initials, shortTitle, stageOf, stagesFor } from '../../selectors.js';
import CallRoom from './CallRoom.jsx';
import LockedStage from './LockedStage.jsx';

const TRIES_A_DAY = 3;
const day = (at) => (at ? dayjs(at).format('D MMM') : '');

/** One line of advice for each skill, for "Before you start". */
const TIPS = {
  Closing: 'agree a clear next step before the call ends',
  'Handling objections': 'answer price questions with what the buyer gets',
  'Product knowledge': 'answer technical questions before you pitch',
  'Understanding the customer': "ask about the buyer's team before you pitch",
  Pitching: 'tie each feature to a problem the buyer named',
  Communication: 'keep your answers short and clear',
};

function tipFor(weakest) {
  const tips = weakest.map((k) => TIPS[k]).filter(Boolean);
  if (!tips.length) return '';
  const text = tips.join(', and ');
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

/** The certificate: small and "Not issued yet" before the call, full size once issued. */
function Certificate({ title, name, issued, note, small }) {
  return (
    <div className={`tq-cert${small ? ' small' : ''}`}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <Brand size={small ? 28 : 36} nameSize={small ? 13 : 15} bySize={9} />
        {issued ? (
          <span style={{ fontSize: 12, color: '#5B5773' }}>Certificate no. {issued.no}</span>
        ) : (
          <StatusPill status="locked">Not issued yet</StatusPill>
        )}
      </div>
      <p className="tq-label-caps violet" style={small ? undefined : { marginTop: 8 }}>
        Certificate
      </p>
      <p className="tq-cert-title">{title}</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontSize: 13, color: '#5B5773' }}>Awarded to</span>
        <span className="tq-cert-name">{name}</span>
      </div>
      {note && <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, color: '#4A465E', maxWidth: 560 }}>{note}</p>}
      <div className="tq-cert-foot">
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 12, color: '#5B5773' }}>Issued</span>
          <span style={{ fontSize: 14, fontWeight: 600, color: '#120E35' }}>{issued ? dayjs(issued.at).format('D MMM YYYY') : 'When you pass the call'}</span>
        </span>
        {issued ? <IconTile icon="award" tone="cert" size={56} iconSize={26} /> : <IconTile icon="award" tone="grey" size={40} iconSize={18} />}
      </div>
      {issued && <p className="tq-small">Anyone can check this certificate online with its number.</p>}
    </div>
  );
}

function CertCalls({ calls }) {
  if (!calls.length) {
    return (
      <div className="tq-empty-box">
        <IconTile icon="calls" tone="grey" />
        <span style={{ fontSize: 15, fontWeight: 600, color: '#120E35' }}>No certification calls yet</span>
        <span style={{ fontSize: 14, color: '#5B5773' }}>Your tries and scores will appear here.</span>
      </div>
    );
  }
  const rows = [...calls].sort((a, b) => (a.at < b.at ? 1 : -1));
  return (
    <TBox
      label="Your certification calls"
      minWidth={380}
      cols={[
        { label: 'When', width: '24%' },
        { label: 'Buyer', width: '40%' },
        { label: 'Score', width: '16%', num: true },
        { label: 'Result', width: '20%' },
      ]}
    >
      {rows.map((c) => {
        const b = BUYERS.find((x) => x.id === c.buyer);
        return (
          <tr key={c.id}>
            <th scope="row">{dayWhen(c.at)}</th>
            <td>
              {b.name}, {shortTitle(b.title)}
            </td>
            <td className="num">
              <strong>{c.score}%</strong>
            </td>
            <td>{c.passed ? <StatusPill status="done">Passed</StatusPill> : <span className="tq-pill warn">Not passed</span>}</td>
          </tr>
        );
      })}
    </TBox>
  );
}

/** Ready: the V2Certification board. */
function Ready({ state, view, stages, preview, onStart }) {
  const s = view.settings;
  const L = state.learner;
  const buyer = certBuyer(state);
  const triesLeft = Math.max(0, TRIES_A_DAY - certCallsToday(state));
  const canCall = preview || triesLeft > 0;
  const { need, passed } = stages.cert;
  const sales = stages.sales.view;
  const allLive = view.liveCount === view.modules.length;
  const about = `${buyer.note.split('. ')[0].replace(/\.$/, '')}.`;

  return (
    <>
      <PageHead
        kicker={`${stageOf(stages, 'cert')} · Certification`}
        title="Your certification call"
        lead={
          need > 1
            ? `${need} scored calls with certification buyers. Pass them and your certificate is issued straight away.`
            : 'One scored call with a certification buyer. Pass it and your certificate is issued straight away.'
        }
      />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'stretch' }}>
        <section className="tq-card ready" aria-labelledby="go-h" style={{ flex: '3 1 520px' }}>
          <CardHead icon="award" tone="cert" title="Ready when you are" id="go-h" />
          <ul className="tq-checks">
            {!stages.learnOff && (
              <CheckItem
                done
                title="Every module quiz passed"
                note={`${allLive ? `${view.modules.length} of ${view.modules.length}` : `${view.liveDone} of ${view.liveCount} live modules`} · finished ${day(L.finished?.learning)}`}
              />
            )}
            <CheckItem done title="Every Sales basics quiz passed" note={`${sales.doneCount} of ${sales.total} topics · finished ${day(L.finished?.sales)}`} />
            <CheckItem
              done
              title={`Readiness of ${s.readiness}% or more${stages.practise.minCalls ? ` in ${stages.practise.minCalls} or more calls` : ''}`}
              note={`${view.readiness}%${stages.practise.minCalls ? ` · ${L.calls.length} calls` : ''} · finished ${day(L.finished?.practise)}`}
            />
            <CheckItem
              title={`Pass ${need} certification call${need === 1 ? '' : 's'}`}
              note={need > 1 ? `${passed} of ${need} passed · score ${s.readiness}% or more each time` : `Score ${s.readiness}% or more with the certification buyer`}
            />
          </ul>

          <div style={{ background: '#FFFFFF', border: '1px solid #E5E1F3', borderRadius: 16, padding: '18px 20px', display: 'flex', gap: 14, alignItems: 'flex-start' }}>
            <span className="tq-buyer-avatar md" aria-hidden="true">
              {initials(buyer.name)}
            </span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
              <p className="tq-label-caps">Your certification buyer</p>
              <span style={{ fontSize: 16, fontWeight: 600, color: '#120E35' }}>
                {buyer.name}, {buyer.title}
              </span>
              <span style={{ fontSize: 14, lineHeight: 1.5, color: '#5B5773' }}>{about}</span>
            </div>
          </div>

          <div className="tq-iconfacts">
            <span>
              <IconTile icon="target" tone="mist" size={32} />
              {s.readiness}% to pass
            </span>
            <span>
              <IconTile icon="clock" tone="mist" size={32} />
              Up to {TRIES_A_DAY} tries a day
            </span>
            <span>
              <IconTile icon="calls" tone="mist" size={32} />
              Up to 12 of your messages
            </span>
          </div>

          {!canCall && <p className="tq-p">You have used today&apos;s {TRIES_A_DAY} tries. You can try again tomorrow, and practise in the meantime.</p>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <Button kind="primary" size="lg" after="phone" disabled={!canCall} onClick={onStart}>
              Start certification call
            </Button>
            <LinkButton to="/prototype/learn/practise" size="lg" className="strong">
              Practise once more
            </LinkButton>
          </div>
        </section>

        <section className="tq-card mist" aria-labelledby="get-h" style={{ flex: '2 1 320px' }}>
          <p className="tq-label-caps violet">What you get</p>
          <h2 id="get-h" className="tq-h2 lg">
            Your certificate
          </h2>
          <Certificate small title={s.certTitle} name={PERSONAS.learner.name} />
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: '#5B5773' }}>Download it as a PDF and share a link that customers can check.</p>
        </section>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'stretch' }}>
        <section className="tq-card" aria-labelledby="tips-h" style={{ flex: '1 1 420px' }}>
          <CardHead icon="target" tone="practise" title="Before you start" sub="Your two lowest skills from practice" id="tips-h" />
          {view.scored && <SkillBars skills={view.skills} target={s.readiness} weakest={view.weakest} only={view.weakest} />}
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: '#222222' }}>{tipFor(view.weakest)}</p>
        </section>
        <section className="tq-card" aria-labelledby="hist-h" style={{ flex: '1 1 420px' }}>
          <CardHead icon="award" title="Certification calls" id="hist-h" />
          <CertCalls calls={L.certCalls ?? []} />
        </section>
      </div>
    </>
  );
}

/** Certified: the V2Certified board. */
function Certified({ state, view, stages, preview }) {
  const { act } = useProto();
  const { message } = App.useApp();
  const L = state.learner;
  const cert = L.certificate;
  const certCalls = L.certCalls ?? [];
  const tries = certCalls.length;
  const allLive = view.liveCount === view.modules.length;
  const share = (how) => {
    if (!preview) act('CERT_SHARE', { how });
    message.success(how === 'pdf' ? 'In the app this downloads the certificate as a PDF.' : 'Check link copied. In the app anyone can open it to check the certificate.');
  };

  return (
    <>
      <PageHead
        kicker={`Certified · ${dayjs(cert.at).format('D MMM YYYY')}`}
        title={
          <>
            You are <Hl>certified</Hl>
          </>
        }
        lead={`You passed the certification call with ${cert.score}%. Your certificate is ready to download and share.`}
      />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'stretch' }}>
        <div className="tq-cert-frame" style={{ flex: '3 1 560px', minWidth: 0 }}>
          <Certificate
            title={view.settings.certTitle}
            name={PERSONAS.learner.name}
            issued={cert}
            note={`For completing the ${view.product.name} ${stages.learnOff ? 'sales learning' : 'product learning and sales learning'}, reaching ${view.readiness}% sales readiness in practice calls and passing the certification call with ${cert.score}%.`}
          />
        </div>
        <div style={{ flex: '2 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <section className="tq-card" aria-labelledby="share-h">
            <h2 id="share-h" className="tq-h2">
              Share it
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <Button kind="primary" size="lg" className="block" after="download" onClick={() => share('pdf')}>
                Download PDF
              </Button>
              <Button size="lg" className="block strong" after="link" onClick={() => share('link')}>
                Copy check link
              </Button>
            </div>
            <p className="tq-small">Anyone with the link can check that the certificate is real.</p>
          </section>
          <section className="tq-card" aria-labelledby="rec2-h">
            <h2 id="rec2-h" className="tq-h2">
              Your record
            </h2>
            <TBox
              label="Your record"
              minWidth={300}
              cols={[
                { label: 'Stage', width: '36%' },
                { label: 'Result', width: '42%' },
                { label: 'Done', width: '22%' },
              ]}
            >
              {!stages.learnOff && (
                <tr>
                  <th scope="row">Product learning</th>
                  <td>{allLive ? `${view.modules.length} modules` : `${view.liveDone} live modules`}</td>
                  <td className="nowrap">{day(L.finished?.learning)}</td>
                </tr>
              )}
              <tr>
                <th scope="row">Sales learning</th>
                <td>{stages.sales.view.doneCount} topics</td>
                <td className="nowrap">{day(L.finished?.sales)}</td>
              </tr>
              <tr>
                <th scope="row">Practise</th>
                <td>
                  {view.readiness}% · {L.calls.length} call{L.calls.length === 1 ? '' : 's'}
                </td>
                <td className="nowrap">{day(L.finished?.practise)}</td>
              </tr>
              <tr>
                <th scope="row">Certification</th>
                <td>
                  {cert.score}%, {tries <= 1 ? 'first try' : `${tries} tries`}
                </td>
                <td className="nowrap">{day(L.finished?.cert ?? cert.at)}</td>
              </tr>
            </TBox>
            <ArrowLink to="/prototype/learn/practise">Practise stays open</ArrowLink>
          </section>
        </div>
      </div>
    </>
  );
}

/**
 * Certification: the last stage. Locked until Practise is finished; the certificate once
 * passed. The call's pop-up lives here, so its result stays on screen while the page
 * behind it turns into the certificate.
 */
export default function Certification() {
  const { state } = useProto();
  const [params, setParams] = useSearchParams();
  // The buyer of the call on screen, kept from the first message: passing changes certBuyer
  const [onCall, setOnCall] = useState(null);
  const view = courseView(state);
  const stages = stagesFor(state, view);
  const preview = state.role !== 'learner';
  const asked = !!params.get('start');

  if (!stages.cert.open) {
    return <LockedStage stage="cert" view={view} stages={stages} attempt={asked ? 'a certification call' : null} />;
  }

  const certified = stages.cert.done && !!state.learner.certificate;
  const buyer = BUYERS.find((b) => b.id === onCall) ?? certBuyer(state);
  const canCall = preview || certCallsToday(state) < TRIES_A_DAY || !!onCall;
  // An old "start" link opens nothing once certified; a call already under way stays open
  const open = asked && (!certified || !!onCall);
  const close = () => {
    setOnCall(null);
    setParams({});
  };

  return (
    <>
      {certified ? (
        <Certified state={state} view={view} stages={stages} preview={preview} />
      ) : (
        <Ready state={state} view={view} stages={stages} preview={preview} onStart={() => setParams({ start: '1' })} />
      )}
      <Modal open={open} title={`Certification call with ${buyer.name}, ${buyer.title}`} footer={null} width={640} onCancel={close} destroyOnHidden>
        {open && canCall && <CallRoom key="cert" kind="cert" buyer={buyer} preview={preview} onBegin={() => setOnCall(buyer.id)} onClose={close} />}
        {open && !canCall && <p className="tq-p">You have used today&apos;s tries. You can try again tomorrow.</p>}
      </Modal>
    </>
  );
}
