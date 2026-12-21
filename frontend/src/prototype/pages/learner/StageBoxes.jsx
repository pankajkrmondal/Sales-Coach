import dayjs from 'dayjs';
import Icon from '../../icons.jsx';
import { ArrowLink, Bar2, CheckItem, IconTile, StatusPill, cx } from '../../ui.jsx';
// trackNames was used by the retired Product learning box (G-07)
import { SALES_PATH, learnPath, stageOf } from '../../selectors.js';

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
    sales: `You pass all ${stages.sales.view.total} Sales basics quizzes at ${stages.sales.view.category.passMark}% or more.`,
    // G-07: Learning is finished when both of its parts are
    learn: stages.learnOff
      ? `You pass all ${stages.sales.view.total} Sales basics quizzes at ${stages.sales.view.category.passMark}% or more.`
      : s.passMark === stages.sales.view.category.passMark
        ? `You pass every module quiz and all ${stages.sales.view.total} Sales basics quizzes at ${s.passMark}% or more.`
        : `You pass every module quiz at ${s.passMark}% and all ${stages.sales.view.total} Sales basics quizzes at ${stages.sales.view.category.passMark}% or more.`,
    practise: min
      ? `Your readiness reaches ${s.readiness}% and you have made ${min} scored calls.`
      : `Your readiness reaches ${s.readiness}% in practice calls.`,
    cert: `You pass ${plural(s.certBuyers, 'certification call')}.`,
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
        <p className="tq-label-caps">{n}</p>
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
 * The stage boxes of Home: Learning (Product learning and Sales learning), Practise and
 * Certification (G-07; four boxes before, three with Product learning switched off). Each box
 * shows its stage, a status, progress, what finishes it, and an action on the current one.
 * They appear on Home only (the user's comment of 14 Dec).
 */
export default function StageBoxes({ state, view, stages, preview }) {
  const s = view.settings;
  const fw = finishesWhen(view, stages);
  const total = view.modules.length;
  const { learning, practise, cert } = stages;
  const calls = state.learner.calls.length;
  const passedCert = (state.learner.certCalls ?? []).filter((c) => c.passed);
  const lastPassed = passedCert[passedCert.length - 1];
  const certTries = (state.learner.certCalls ?? []).length;

  // G-07 (21 Dec 2026): one Learning box with its two parts, Product learning and Sales learning
  const { sales } = stages;
  const { doneCount, total: topics } = sales.view;
  const learnBox = (() => {
    const learnWhat = stages.learnOff
      ? 'Learn how to sell: read, see an example, pass the quiz.'
      : 'Know the product, then learn how to sell: read, see an example, pass the quiz.';
    const notLive = total - view.liveCount;
    const productRow = !stages.learnOff && (
      <Progress
        left="Product learning"
        right={learning.done ? (view.doneCount === total ? `${view.doneCount} of ${total} modules` : notLive ? `${notLive} coming soon` : `${total - view.doneCount} new to read`) : `${view.doneCount} of ${total} modules`}
        percent={learning.done ? 100 : Math.round((view.doneCount / total) * 100)}
        tone={learning.done ? 'green' : undefined}
        label={`Product learning: ${view.doneCount} of ${total} modules`}
      />
    );
    const salesRow = (
      <Progress
        left="Sales learning"
        right={sales.open ? `${doneCount} of ${topics} topics` : 'Opens after Product learning'}
        percent={sales.done ? 100 : Math.round((doneCount / topics) * 100)}
        tone={sales.done ? 'green' : undefined}
        label={`Sales learning: ${doneCount} of ${topics} topics`}
      />
    );
    if (stages.learn.done) {
      return (
        <Box status="done" n={stageOf(stages, 'learning')} title="Learning" what={learnWhat} foot={{ k: 'Finished', v: day(sales.at) || 'Today' }}>
          {productRow}
          {salesRow}
        </Box>
      );
    }
    const inProduct = !stages.learnOff && !learning.done;
    return (
      <Box
        status="here"
        tile="learn"
        tone="learn"
        n={stageOf(stages, 'learning')}
        title="Learning"
        what={learnWhat}
        foot={{ k: 'Finishes when', v: fw.learn }}
        go={inProduct ? <ArrowLink to={learnPath(view)}>Open Product learning</ArrowLink> : <ArrowLink to={SALES_PATH}>Open Sales learning</ArrowLink>}
      >
        {productRow}
        {salesRow}
      </Box>
    );
  })();

  // Retired by G-07: Product learning and Sales training had a box each (four stages)
  // const learnWhat = `${trackNames(view.product)}: read each module, then pass its quiz.`;
  // let learnBox;
  // if (learning.done) {
  //   const notLive = total - view.liveCount;
  //   const right = view.doneCount === total ? 'All passed' : notLive ? `${notLive} coming soon` : `${total - view.doneCount} new to read`;
  //   learnBox = (
  //     <Box status="done" n={stageOf(stages, 'learning')} title="Product learning" what={learnWhat} foot={{ k: 'Finished', v: day(learning.at) || 'Today' }}>
  //       <Progress left={`${view.doneCount} of ${total} modules`} right={right} percent={100} tone="green" label={`Product learning: ${view.doneCount} of ${total} modules`} />
  //     </Box>
  //   );
  // } else {
  //   const pct = Math.round((view.doneCount / total) * 100);
  //   learnBox = (
  //     <Box
  //       status="here"
  //       tile="learn"
  //       tone="learn"
  //       n={stageOf(stages, 'learning')}
  //       title="Product learning"
  //       what={learnWhat}
  //       foot={{ k: 'Finishes when', v: fw.learning }}
  //       go={<ArrowLink to={learnPath(view)}>Open the course</ArrowLink>}
  //     >
  //       <Progress left={`${view.doneCount} of ${total} modules`} right={`${pct}%`} percent={pct} label={`Product learning: ${view.doneCount} of ${total} modules`} />
  //     </Box>
  //   );
  // }
  //
  // // Sales training
  // let salesBox;
  // const { sales } = stages;
  // const { doneCount, total: topics } = sales.view;
  // const salesWhat = 'Learn how to sell: see it, try it, then pass the quiz.';
  // if (!sales.open) {
  //   salesBox = (
  //     <Box status="locked" tile="target" n={stageOf(stages, 'sales')} title="Sales training" what={salesWhat} foot={{ k: 'Finishes when', v: fw.sales }} go={preview && <ArrowLink to={SALES_PATH}>Preview Sales training</ArrowLink>}>
  //       <Opens>Opens when Product learning is finished.</Opens>
  //     </Box>
  //   );
  // } else if (sales.done) {
  //   salesBox = (
  //     <Box status="done" n={stageOf(stages, 'sales')} title="Sales training" what={salesWhat} foot={{ k: 'Finished', v: day(sales.at) || 'Today' }}>
  //       <Progress left={`${doneCount} of ${topics} topics`} right="All passed" percent={100} tone="green" label={`Sales training: ${doneCount} of ${topics} topics`} />
  //     </Box>
  //   );
  // } else {
  //   const pct = Math.round((doneCount / topics) * 100);
  //   salesBox = (
  //     <Box status="here" tile="target" tone="pink" n={stageOf(stages, 'sales')} title="Sales training" what={salesWhat} foot={{ k: 'Finishes when', v: fw.sales }} go={<ArrowLink to={SALES_PATH}>Open Sales training</ArrowLink>}>
  //       <Progress left={`${doneCount} of ${topics} topics`} right={`${pct}%`} percent={pct} label={`Sales training: ${doneCount} of ${topics} topics`} />
  //     </Box>
  //   );
  // }

  // Practise
  let practiseBox;
  // G-07: drills first. Retired: 'Practise with AI buyers until you are ready.'
  const practiseWhat = 'Warm up with short AI drills, then practise with AI buyers until you are ready.';
  if (!practise.open) {
    practiseBox = (
      <Box status="locked" tile="practise" n={stageOf(stages, 'practise')} title="Practise" what={practiseWhat} foot={{ k: 'Finishes when', v: fw.practise }}>
        <Opens>Opens when Learning is finished.</Opens>
      </Box>
    );
  } else if (practise.done) {
    practiseBox = (
      <Box status="done" n={stageOf(stages, 'practise')} title="Practise" what={practiseWhat} foot={{ k: 'Finished', v: day(practise.at) || 'Today' }}>
        <Progress left={`${view.readiness}% readiness`} right={plural(calls, 'call')} percent={100} tone="green" label={`Practise: ${view.readiness}% readiness`} />
      </Box>
    );
  } else {
    const go = <ArrowLink to="/prototype/learn/practise">Go to Practise</ArrowLink>;
    practiseBox = (
      <Box status="here" tile="practise" tone="practise" n={stageOf(stages, 'practise')} title="Practise" what={practiseWhat} foot={{ k: 'Finishes when', v: fw.practise }} go={go}>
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
      <Box status="locked" tile="award" n={stageOf(stages, 'cert')} title="Certification" what={certWhat} foot={{ k: 'Finishes when', v: fw.cert }}>
        <Opens>Opens when Practise is finished.</Opens>
      </Box>
    );
  } else if (cert.done) {
    certBox = (
      <Box status="done" n={stageOf(stages, 'cert')} title="Certification" what={certWhat} foot={{ k: 'Finished', v: `${day(cert.at) || 'Today'} · certificate issued` }}>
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
        n={stageOf(stages, 'cert')}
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

  // Retired by G-07: four boxes (Product learning, Sales training, Practise, Certification)
  // <ol className={cx('tq-stages', !stages.learnOff && 'four')} ...> with a learnBox <li> (left out with Product learning off) and a salesBox <li>
  return (
    <ol className="tq-stages" aria-label="Your stages">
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
