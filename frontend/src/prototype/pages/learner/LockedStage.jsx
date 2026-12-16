import { useEffect, useRef } from 'react';
import { useProto } from '../../store.jsx';
import { IconTile, LinkButton } from '../../ui.jsx';
import { learnPath } from '../../selectors.js';

/**
 * What a locked stage shows, from the menu or an old link (V2Stages board, "Opening a
 * locked stage early"), instead of a blank screen. A link that tries to start a call here
 * (?buyer= or ?start=) is refused and written to the Activity log.
 */
export default function LockedStage({ stage, view, stages, attempt }) {
  const { state, act } = useProto();
  const logged = useRef('');
  const s = view.settings;
  const practise = stage === 'practise';

  useEffect(() => {
    // Once per attempt (React runs effects twice in development); previews log nothing
    if (!attempt || state.role !== 'learner' || logged.current === attempt) return;
    logged.current = attempt;
    act('STAGE_REFUSED', {
      what: attempt,
      why: practise ? 'Practise opens when Learning is finished' : 'Certification opens when Practise is finished',
    });
  }, [attempt, practise, state.role, act]);

  let why;
  let cta;
  if (practise) {
    why = `You have finished ${view.doneCount} of ${view.modules.length} modules. Pass the rest of the module quizzes and Practise opens by itself.`;
    cta = { to: learnPath(view), label: 'Continue learning' };
  } else if (stages.practise.open) {
    const min = stages.practise.minCalls;
    const calls = state.learner.calls.length;
    why = view.scored
      ? `Your readiness is ${view.readiness}%. Reach ${s.readiness}% in practice calls${min ? ` and make at least ${min} scored calls (${calls} so far)` : ''}, and Certification opens by itself.`
      : `Make your first practice call to get a readiness score. Reach ${s.readiness}% and Certification opens by itself.`;
    cta = { to: '/prototype/learn/practise', label: 'Practise a call' };
  } else {
    why = 'Finish Learning, then Practise. Certification opens by itself after that.';
    cta = { to: learnPath(view), label: 'Continue learning' };
  }

  return (
    <section className="tq-lockpage" aria-labelledby="lock-h">
      <div className="tq-lockpage-in">
        <IconTile icon="lock" tone="grey" size={56} iconSize={26} />
        <p className="tq-label-caps">{practise ? 'Stage 2 of 3 · Practise' : 'Stage 3 of 3 · Certification'}</p>
        <h1 id="lock-h">{practise ? 'Practise opens when Learning is finished' : 'Certification opens when Practise is finished'}</h1>
        <p className="why">{why}</p>
        <LinkButton to={cta.to} kind="primary" size="lg" arrow>
          {cta.label}
        </LinkButton>
      </div>
    </section>
  );
}
