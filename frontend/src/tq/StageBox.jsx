import Icon from './icons.jsx';
import { Bar2, IconTile, StatusPill, cx } from './ui.jsx';

/**
 * The stage boxes of the learner's Home: Learning, Practise, Certification.
 * status: done, here or locked. foot: { k, v }, what finishes the stage. go: the link of the current one.
 */
export function StageBox({ status, icon, tone, n, title, what, children, foot, go }) {
  return (
    <div className={cx('tq-stage', status === 'here' && 'here', status === 'locked' && 'locked')}>
      <div className="tq-stage-top">
        <IconTile icon={status === 'done' ? 'check' : icon} tone={status === 'done' ? 'done' : status === 'locked' ? 'grey' : tone} />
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

export function StageProgress({ left, right, percent, tone, label }) {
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

/** Why a stage is locked: what opens it. */
export function StageOpens({ children }) {
  return (
    <p className="opens">
      <Icon name="lock" size={16} />
      <span>{children}</span>
    </p>
  );
}

/** The boxes in a row, with an arrow between them. boxes: elements with a key. */
export function Stages({ boxes }) {
  return (
    <ol className="tq-stages" aria-label="Your stages">
      {boxes.map((box, i) => (
        <li key={box.key}>
          {box}
          {i < boxes.length - 1 && (
            <span className="tq-stage-arrow" aria-hidden="true">
              <Icon name="right" size={16} width={2} />
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}
