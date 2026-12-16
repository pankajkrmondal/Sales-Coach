import dayjs from 'dayjs';
import Icon from '../../icons.jsx';
import { ArrowLink, Bar2, CheckItem, IconTile, StatusPill, cx } from '../../ui.jsx';
import { learnPath, trackNames } from '../../selectors.js';

const day = (at) => (at ? dayjs(at).format('D MMM YYYY') : '');
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** What finishes each stage, in the words of the V2Stages board. */
export function finishesWhen(view, stages) {
  const s = view.settings;
  const allLive = view.liveCount === view.modules.length;
  const min = stages.practise.minCalls;
  return {
    learning: allLive
      ? `You pass all ${view.modules.length} module quizzes at ${s.passMark}% or more.`
      : `You pass every module quiz at ${s.passMark}% or more.`,
    practise: min
      ? `Your readiness reaches ${s.readiness}% and you have made ${min} scored calls.`
      : `Your readiness reaches ${s.readiness}% in practice calls.`,
    cert: `You pass ${plural(s.certBuyers, 'certification call')}. The certificate is issued straight away.`,
    certNow: `You pass ${plural(s.certBuyers, 'certification call')} at ${s.readiness}% or more.`,
  };
}

function Box({ status, tile, tone, n, title, what, children, foot, go }) {
  return (
    <div className={cx('tq-stage', status === 'here' && 'here', status === 'locked' && 'locked')}>
      <div className="tq-stage-top">
        {status === 'done' ? (
          <IconTile icon="check" tone="done" />
        ) : status === 'locked' ? (
          <IconTile icon={tile} tone="grey" />
        ) : (
          <IconTile icon={tile} tone={tone} />
        )}
        <StatusPill status={status} />
      </div>
      <div className="tq-stage-name">
        <p className="tq-label-caps">Stage {n} of 3</p>
        <h3>{title}</h3>
        <p className="what">{what}</p>
      </div>
      {children}
      <div className="tq-stage-foot">
        <span className="k">{foot.k}</span>
        <span className="v">{foot.v}</span>
      </div>
      {go && <div className="tq-stage-go">{go}</div>}
    </div>
  );
}

function Progress({ left, right, percent, tone, label }) {
  return (
    <div className="tq-stage-prog">
      <div className="row">
        <b>{left}</b>
        <span>{right}</span>
      </div>
      <Bar2 percent={percent} tone={tone} label={label} />
    </div>
  );
}

function Opens({ children }) {
  return (
    <p className="opens">
      <Icon name="lock" size={16} />
      <span>{children}</span>
    </p>
  );
}

/**
 * The three stage boxes of the V2Home board: Learning, Practise, Certification. Each box
 * shows its stage, a status, progress, what finishes it, and an action on the current one.
 * They appear on Home only (the user's comment of 14 Dec).
 */
export default function StageBoxes({ state, view, stages }) {
  const s = view.settings;
  const fw = finishesWhen(view, stages);
  const total = view.modules.length;
  const { learning, practise, cert } = stages;
  const calls = state.learner.calls.length;
  const passedCert = (state.learner.certCalls ?? []).filter((c) => c.passed);
  const lastPassed = passedCert[passedCert.length - 1];
  const certTries = (state.learner.certCalls ?? []).length;

  // Learning covers every track the learner has (option A on the Learning tracks page)
  const learnWhat = `${trackNames(view.product)}: read each module, then pass its quiz.`;
  let learnBox;
  if (learning.done) {
    const notLive = total - view.liveCount;
    const right = view.doneCount === total ? 'All quizzes passed' : notLive ? `${notLive} coming soon` : `${total - view.doneCount} new to read`;
    learnBox = (
      <Box status="done" n={1} title="Learning" what={learnWhat} foot={{ k: 'Finished', v: day(learning.at) || 'Today' }}>
        <Progress left={`${view.doneCount} of ${total} modules`} right={right} percent={100} tone="green" label={`Learning: ${view.doneCount} of ${total} modules`} />
      </Box>
    );
  } else {
    const pct = Math.round((view.doneCount / total) * 100);
    learnBox = (
      <Box
        status="here"
        tile="learn"
        tone="learn"
        n={1}
        title="Learning"
        what={learnWhat}
        foot={{ k: 'Finishes when', v: fw.learning }}
        go={<ArrowLink to={learnPath(view)}>Open the course</ArrowLink>}
      >
        <Progress left={`${view.doneCount} of ${total} modules`} right={`${pct}%`} percent={pct} label={`Learning: ${view.doneCount} of ${total} modules`} />
      </Box>
    );
  }

  // Practise
  let practiseBox;
  const practiseWhat = 'Practise with AI buyers until you are ready.';
  if (!practise.open) {
    practiseBox = (
      <Box status="locked" tile="practise" n={2} title="Practise" what={practiseWhat} foot={{ k: 'Finishes when', v: fw.practise }}>
        <Opens>Opens when Learning is finished.</Opens>
      </Box>
    );
  } else if (practise.done) {
    practiseBox = (
      <Box status="done" n={2} title="Practise" what={practiseWhat} foot={{ k: 'Finished', v: day(practise.at) || 'Today' }}>
        <Progress left={`${view.readiness}% readiness`} right={plural(calls, 'call')} percent={100} tone="green" label={`Practise: ${view.readiness}% readiness`} />
      </Box>
    );
  } else {
    const go = <ArrowLink to="/prototype/learn/practise">Practise a call</ArrowLink>;
    practiseBox = (
      <Box status="here" tile="practise" tone="practise" n={2} title="Practise" what={practiseWhat} foot={{ k: 'Finishes when', v: fw.practise }} go={go}>
        {practise.minCalls ? (
          <ul className="tq-checks" style={{ gap: 10 }}>
            <CheckItem done={practise.readinessMet} title={view.scored ? `Readiness ${view.readiness}%` : 'Readiness not scored yet'} note={`Target ${s.readiness}%`} />
            <CheckItem done={practise.callsMet} title={`${Math.min(calls, practise.minCalls)} of ${practise.minCalls} practice calls`} note="Minimum set by the Super Admin" />
          </ul>
        ) : (
          <Progress
            left={view.scored ? `${view.readiness}% readiness` : 'No calls yet'}
            right={`target ${s.readiness}%`}
            percent={(view.readiness / s.readiness) * 100}
            tone="blue"
            label={`Practise: ${view.readiness}% readiness`}
          />
        )}
      </Box>
    );
  }

  // Certification
  let certBox;
  const certWhat = 'Pass a scored call with a certification buyer.';
  if (!cert.open) {
    certBox = (
      <Box status="locked" tile="award" n={3} title="Certification" what={certWhat} foot={{ k: 'Finishes when', v: fw.cert }}>
        <Opens>Opens when Practise is finished.</Opens>
      </Box>
    );
  } else if (cert.done) {
    certBox = (
      <Box status="done" n={3} title="Certification" what={certWhat} foot={{ k: 'Finished', v: `${day(cert.at) || 'Today'} · certificate issued` }}>
        <Progress
          left={lastPassed ? `Passed with ${lastPassed.score}%` : 'Passed'}
          right={certTries <= 1 ? 'First try' : `${certTries} tries`}
          percent={100}
          tone="green"
          label="Certification: passed"
        />
      </Box>
    );
  } else {
    certBox = (
      <Box
        status="here"
        tile="award"
        tone="cert"
        n={3}
        title="Certification"
        what={certWhat}
        foot={{ k: 'Finishes when', v: fw.certNow }}
        go={<ArrowLink to="/prototype/learn/certification">Start certification call</ArrowLink>}
      >
        <Progress
          left={`${cert.passed} of ${plural(cert.need, 'call')} passed`}
          right={`${s.readiness}% to pass`}
          percent={(cert.passed / cert.need) * 100}
          tone="amber"
          label={`Certification: ${cert.passed} of ${cert.need} passed`}
        />
      </Box>
    );
  }

  const arrow = (
    <span className="tq-stage-arrow" aria-hidden="true">
      <Icon name="right" size={16} width={2} />
    </span>
  );

  return (
    <ol className="tq-stages" aria-label="Your three stages">
      <li>
        {learnBox}
        {arrow}
      </li>
      <li>
        {practiseBox}
        {arrow}
      </li>
      <li>{certBox}</li>
    </ol>
  );
}
