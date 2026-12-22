import { useEffect, useRef } from 'react';
import { useProto } from '../../store.jsx';
import { IconTile, LinkButton } from '../../ui.jsx';
import { SALES_PATH, learnPath, stageOf, topicPath } from '../../selectors.js';

/**
 * What a locked stage shows, from the menu or an old link (V2Stages board, "Opening a
 * locked stage early"), instead of a blank screen. A link that tries to start a call here
 * (?buyer= or ?start=) is refused and written to the Activity log.
 */
export default function LockedStage({ stage, view, stages, attempt }) {
  const { state, act } = useProto();
  const logged = useRef('');
  const s = view.settings;
  // G-07: Sales learning is a part of Learning, and Practise opens when both parts are finished.
  // Retired: sales: 'Sales training opens when Product learning is finished',
  // Retired: practise: 'Practise opens when Sales training is finished',
  const title = {
    sales: 'Sales learning opens when Product learning is finished',
    practise: 'Practise opens when Learning is finished',
    cert: 'Certification opens when Practise is finished',
  }[stage];
  // Retired: { sales: 'Sales training', practise: 'Practise', cert: 'Certification' }
  const name = { sales: 'Learning · Sales learning', practise: 'Practise', cert: 'Certification' }[stage];

  useEffect(() => {
    // Once per attempt (React runs effects twice in development); previews log nothing
    if (!attempt || state.role !== 'learner' || logged.current === attempt) return;
    logged.current = attempt;
    act('STAGE_REFUSED', { what: attempt, why: title });
  }, [attempt, title, state.role, act]);

  const { sales } = stages;
  // The order of the parts still to finish: "Finish Product learning, then Sales learning."
  const before = `Finish ${stages.learning.done ? 'Sales learning' : 'Product learning, then Sales learning'}`;
  let why;
  let cta;
  if (stage === 'sales') {
    why = `You have finished ${view.doneCount} of ${view.modules.length} modules. Pass the rest of the module quizzes and Sales learning opens by itself.`;
    cta = { to: learnPath(view), label: 'Continue Product learning' };
  } else if (stage === 'practise' && sales.open) {
    why = `You have finished ${sales.view.doneCount} of ${sales.view.total} Sales basics topics. Pass the rest of the topic quizzes and Practise opens by itself.`;
    cta = { to: sales.view.next ? topicPath(sales.view.next) : SALES_PATH, label: 'Continue Sales learning' };
  } else if (stage === 'practise') {
    why = `${before}. Practise opens by itself after that.`;
    cta = { to: learnPath(view), label: 'Continue Product learning' };
  } else if (stages.practise.open) {
    const min = stages.practise.minCalls;
    const calls = state.learner.calls.length;
    why = view.scored
      ? `Your readiness is ${view.readiness}%. Reach ${s.readiness}% in practice calls${min ? ` and make at least ${min} scored calls (${calls} so far)` : ''}, and Certification opens by itself.`
      : `Make your first practice call to get a readiness score. Reach ${s.readiness}% and Certification opens by itself.`;
    cta = { to: '/prototype/learn/practise', label: 'Go to Practise' };
  } else {
    why = `${before}, then Practise. Certification opens by itself after that.`;
    cta = sales.open ? { to: SALES_PATH, label: 'Continue Sales learning' } : { to: learnPath(view), label: 'Continue Product learning' };
  }

  return (
    <section className="tq-lockpage" aria-labelledby="lock-h">
      <div className="tq-lockpage-in">
        <IconTile icon="lock" tone="grey" size={56} iconSize={26} />
        <p className="tq-label-caps">{`${stageOf(stages, stage)} · ${name}`}</p>
        <h1 id="lock-h">{title}</h1>
        <p className="why">{why}</p>
        <LinkButton to={cta.to} kind="primary" size="lg" arrow>
          {cta.label}
        </LinkButton>
        {stage === 'sales' && (
          <p className="tq-small" style={{ maxWidth: 440 }}>
            Already know {view.product.name}? Ask your admin to switch Product learning off for you.
          </p>
        )}
      </div>
    </section>
  );
}
