import { Link } from 'react-router-dom';
import { BETA_CATEGORIES, TOPIC_STEPS } from '../../salesData.js';
import { SALES_PATH, topicPath } from '../../selectors.js';
import { ArrowLink, BetaTag, IconTile, StatusPill, TBox } from '../../ui.jsx';

/** Pieces of Sales training used by its own page and by Home (approved images 01, 02, 07). */

const WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six'];

/** The dark band's content while the learner is in Sales training: the next topic and step. */
export function salesBand(view) {
  const t = view.next;
  const step = TOPIC_STEPS[t.now];
  const length = step.minutes ? `about ${step.minutes} minutes` : `${t.quiz.length} questions`;
  const left = view.total - view.doneCount - 1;
  let after = 'This is the last topic before Practise opens.';
  if (t.n === 1 && !t.count) after = 'Then an example, a try of your own, and a quiz.';
  else if (left === 1) after = 'After this topic, only one is left.';
  else if (left > 1) after = `After this topic, ${WORDS[left] ?? left} are left.`;
  return {
    title: t.title,
    line: `Topic ${t.n} of ${view.total}, step ${t.now + 1} of ${TOPIC_STEPS.length}: ${step.name} · ${length}. ${after}`,
    cta: t.count ? 'Continue the topic' : 'Start the topic',
    to: topicPath(t),
    dots: (
      <div className="tq-dark-steps" role="img" aria-label={`Step ${t.now + 1} of ${TOPIC_STEPS.length} now: ${step.name}`}>
        {TOPIC_STEPS.map((s, k) => (
          <span key={s.key} className={`s${k < t.now ? ' on' : k === t.now ? ' half' : ''}`} />
        ))}
      </div>
    ),
  };
}

function quizCell(t) {
  if (t.status === 'done') return `${t.quizResult.best}%`;
  if (t.status === 'locked') return <span className="tq-muted">Not yet</span>;
  if (t.quizResult) return <span className="tq-muted">{t.quizResult.last}%, not passed</span>;
  return <span className="tq-muted">{t.nextStep === 'quiz' ? 'Open now' : 'After See it'}</span>; // G-07: was 'After Try it'
}

/** The topics of Sales basics with quiz and status; a topic that is open links to itself. */
export function TopicTable({ view, short, preview }) {
  return (
    <TBox
      label="Sales basics topics"
      minWidth={460}
      cols={[
        { label: 'Topic', width: '54%' },
        { label: 'Quiz', width: '20%' },
        { label: 'Status', width: '26%' },
      ]}
    >
      {view.topics.map((t) => (
        <tr key={t.id}>
          <th scope="row">
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {preview || t.status !== 'locked' ? (
                <Link to={topicPath(t)} className="tq-topic-link">
                  {t.n}. {t.title}
                </Link>
              ) : (
                <span>
                  {t.n}. {t.title}
                </span>
              )}
              {!short && <span style={{ fontSize: 13, fontWeight: 400, color: '#5B5773' }}>{t.note}</span>}
            </span>
          </th>
          <td className="nowrap">{quizCell(t)}</td>
          <td>
            <StatusPill status={t.status}>{t.status === 'here' ? (t.count || t.quizResult ? 'In progress' : 'Start here') : undefined}</StatusPill>
          </td>
        </tr>
      ))}
    </TBox>
  );
}

/** Calling and Emails, Beta: previews that are never needed for Practise. */
export function BetaCards() {
  return (
    <section aria-labelledby="more-h" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h2 id="more-h" className="tq-sec">
          More ways to sell
        </h2>
        <p className="tq-sub">Early previews. The final list comes from the MeraWork sales team.</p>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20 }}>
        {BETA_CATEGORIES.map((c) => (
          <section key={c.id} className="tq-card tq-betacard" style={{ flex: '1 1 300px' }} aria-labelledby={`beta-${c.id}`}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <IconTile icon={c.icon} tone="mist" size={40} />
                <h3 id={`beta-${c.id}`} className="tq-h2">
                  {c.name}
                </h3>
              </span>
              <BetaTag />
            </div>
            <p className="tq-p">{c.text}</p>
            <div className="tq-facts">
              {c.short.map((s) => (
                <span key={s} className="tq-fact">
                  {s}
                </span>
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginTop: 'auto' }}>
              <span className="tq-small">Optional. Not needed to open Practise.</span>
              <ArrowLink to={`${SALES_PATH}/${c.id}`} aria-label={`Preview ${c.name}`}>
                Preview
              </ArrowLink>
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}
