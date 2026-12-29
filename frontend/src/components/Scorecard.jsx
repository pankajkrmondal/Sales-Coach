import { Tooltip } from 'antd';
import Icon from '../tq/icons.jsx';
import { Band, Bar2, Button, Card, Loading, Pill, Tile } from '../tq/ui.jsx';
import '../tq/tq.css';

export const BAND = {
  ready: { tone: 'good', text: 'Sales ready' },
  training_required: { tone: 'warn', text: 'Training required' },
};

const OBJECTION_STATUS = {
  handled: { tone: 'good', text: 'handled' },
  partly: { tone: 'warn', text: 'partly handled' },
  missed: { tone: 'bad', text: 'missed' },
  not_raised: { tone: 'new', text: 'not raised' },
};

/** For text and bars inside a .tq box. */
export const scoreColor = (score, passMark = 80) => `var(--tq-${score >= passMark ? 'good' : score >= passMark - 20 ? 'warn' : 'bad'})`;

/** One dimension: bar with the pass mark, score, evidence quote and reason. */
export function DimensionRow({ d, passMark = 80, showRuns = false }) {
  return (
    <div className="tq tq-themed tq-dimension">
      <div className="top">
        <b>{d.name}</b>
        <span>
          {showRuns && d.run_scores?.length > 1 && <Tooltip title="Score of each scoring run (median kept)"><span className="tq-small">runs {d.run_scores.join(' / ')}</span></Tooltip>}
          {d.roleplay_score !== undefined && <Tooltip title="Roleplay score, blended 50/50 with your quiz average"><span className="tq-small">chat {d.roleplay_score}</span></Tooltip>}
          <b>{d.score}</b>
        </span>
      </div>
      <Bar2 percent={d.score} tone={d.score >= passMark ? 'green' : 'amber'} tick={passMark} label={`${d.name}: ${d.score}, pass mark ${passMark}`} />
      {d.evidence_quote && <p className="tq-small"><i>“{d.evidence_quote}”</i></p>}
      {d.reason && <p className="tq-p">{d.reason}</p>}
    </div>
  );
}

function Points({ title, items = [], icon, tone }) {
  if (!items.length) return null;
  return (
    <section>
      <h3 className="tq-h2 md">{title}</h3>
      <ul className="tq-points">
        {items.map((s) => <li key={s}><Icon name={icon} size={16} width={2} stroke={`var(--tq-${tone})`} /><span>{s}</span></li>)}
      </ul>
    </section>
  );
}

/**
 * Scorecard of one roleplay (doc 08 "Evaluation"; concept doc layout): overall
 * readiness, six skills with evidence, strengths (✓), gaps (!), product facts to
 * correct, the buyer's concerns (practice only) and recommended modules.
 */
export default function Scorecard(props) {
  return <div className="tq tq-themed"><Content {...props} /></div>;
}

function Content({ evaluation, scorable = true, reason, onRetry, retrying = false }) {
  const again = onRetry && <Button size="sm" icon="refresh" loading={retrying} onClick={onRetry}>Score again</Button>;
  if (!scorable) return <Band><p><strong>No scorecard for this chat</strong></p>{reason && <p>{reason}</p>}</Band>;
  if (!evaluation || evaluation.status === 'pending') {
    return (
      <Card>
        <Loading>Scoring your chat on the six skills… this takes up to a minute{evaluation?.mode === 'certification' ? ' (certification chats are scored three times)' : ''}.</Loading>
      </Card>
    );
  }
  if (evaluation.status === 'failed') return <Band tone="warn" icon="warn"><p>{evaluation.error}</p>{again && <div>{again}</div>}</Band>;

  const fb = evaluation.feedback || {};
  const band = BAND[evaluation.band];
  return (
    <Card title="Scorecard" extra={evaluation.reviewer && again}>
      <div className="tq-scorecard">
        <div className="overall">
          <Tile value={`${evaluation.overall}%`} label={`Overall sales readiness · pass mark ${evaluation.passMark}%`} />
          {band && <div><Pill tone={band.tone}>{band.text}</Pill></div>}
          {evaluation.runs?.length > 1 && <p className="tq-small">Scoring runs: {evaluation.runs.map((r) => r.overall).join(' / ')}</p>}
          {fb.summary && <p className="tq-p">{fb.summary}</p>}
        </div>
        <div>{evaluation.dimensions.map((d) => <DimensionRow key={d.key} d={d} passMark={evaluation.passMark} showRuns={!!evaluation.runs} />)}</div>
        <Points title="What went well" items={fb.strengths} icon="check" tone="good" />
        <Points title="What to improve" items={fb.improvements} icon="up" tone="warn" />
      </div>
      {fb.factual_errors?.length > 0 && (
        <section>
          <h3 className="tq-h2 md">Product facts to correct</h3>
          <ul className="tq-points">
            {fb.factual_errors.map((e) => <li key={e.claim}><span><del>{e.claim}</del><br />{e.correct_fact}</span></li>)}
          </ul>
        </section>
      )}
      {fb.objections?.length > 0 && (
        <section>
          <h3 className="tq-h2 md">The buyer&apos;s concerns</h3>
          <ul className="tq-points">
            {fb.objections.map((o, i) => <li key={i}><Pill sm tone={OBJECTION_STATUS[o.status]?.tone ?? 'new'}>{OBJECTION_STATUS[o.status]?.text || o.status}</Pill><span>{o.note}</span></li>)}
          </ul>
        </section>
      )}
      {fb.recommended_modules?.length > 0 && (
        <Band icon="learn"><p><strong>Recommended learning:</strong> {fb.recommended_modules.map((m) => `Module ${m.sort_order}: ${m.title}`).join(' · ')}</p></Band>
      )}
    </Card>
  );
}
