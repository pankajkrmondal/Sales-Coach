import { Link } from 'react-router-dom';
import Icon, { LogoMark } from './icons.jsx';
import { STAGE_LABEL } from './data.js';

const cx = (...names) => names.filter(Boolean).join(' ');

function initials(name) {
  return (name || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

export function Pill({ tone = 'mist', sm, children, style }) {
  return (
    <span className={cx('tq-pill', tone, sm && 'sm')} style={style}>
      {children}
    </span>
  );
}

export function PageHead({ crumbs, kicker, title, pill, sub, lead, extra, tight }) {
  return (
    <div className="tq-head">
      <div className={cx('tq-head-text', tight && 'tight')} style={{ flex: '1 1 480px' }}>
        {crumbs && <p className="tq-crumb">{crumbs}</p>}
        {kicker && <p className="tq-label-caps violet">{kicker}</p>}
        <div className="tq-titlerow">
          <h1 className="tq-h1">{title}</h1>
          {pill}
        </div>
        {sub && <p className="tq-sub">{sub}</p>}
        {lead && <p className="tq-lead">{lead}</p>}
      </div>
      {extra}
    </div>
  );
}

export function Crumbs({ items }) {
  return items.map((item, i) => (
    <span key={i}>
      {i > 0 && ' / '}
      {item.to ? <Link to={item.to}>{item.label}</Link> : item.label}
    </span>
  ));
}

export function Card({ title, dim, size, extra, children, className, style, as: Tag = 'section', headAlign, ...rest }) {
  const id = rest['aria-labelledby'];
  return (
    <Tag className={cx('tq-card', className)} style={style} {...rest}>
      {(title || extra) && (
        <div className={cx('tq-cardhead', headAlign === 'center' && 'center')}>
          {title && (
            <h2 id={id} className={cx('tq-h2', size)}>
              {title}
              {dim && <span className="tq-dim"> · {dim}</span>}
            </h2>
          )}
          {extra}
        </div>
      )}
      {children}
    </Tag>
  );
}

export function Button({ kind = 'outline', size, arrow, icon, after, w6, children, className, type = 'button', ...rest }) {
  return (
    <button type={type} className={cx('tq-btn', kind, size, w6 && 'w6', className)} {...rest}>
      {icon && <Icon name={icon} size={16} />}
      {children}
      {after && <Icon name={after} size={16} width={2} />}
      {arrow && <Icon name="arrow" size={16} width={2} />}
    </button>
  );
}

export function LinkButton({ to, kind = 'outline', size, arrow, after, w6, children, className, ...rest }) {
  return (
    <Link to={to} className={cx('tq-btn', kind, size, w6 && 'w6', className)} {...rest}>
      {children}
      {after && <Icon name={after} size={16} width={2} />}
      {arrow && <Icon name="arrow" size={16} width={2} />}
    </Link>
  );
}

export function Field({ label, htmlFor, help, error, sm, optional, children, style }) {
  return (
    <div className="tq-field" style={style}>
      {label && (
        <label htmlFor={htmlFor} className={cx('tq-label', sm && 'sm')}>
          {label}
          {optional && <span style={{ fontWeight: 400, color: '#5B5773' }}> (optional)</span>}
        </label>
      )}
      {children}
      {help && <p className="tq-help">{help}</p>}
      {error && (
        <p className="tq-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function Note({ children }) {
  return (
    <div className="tq-note">
      <Icon name="info" size={18} stroke="#5B5773" style={{ marginTop: 2 }} />
      <span>{children}</span>
    </div>
  );
}

export function Switch({ checked, onChange, labelledBy, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      aria-label={label}
      disabled={disabled}
      className="tq-switch"
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}

export function Seg({ items, value, onChange, label }) {
  return (
    <div className="tq-seg" role="tablist" aria-label={label}>
      {items.map((item) => (
        <button key={item.key} type="button" role="tab" aria-selected={item.key === value} onClick={() => onChange(item.key)}>
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function ArrowLink({ to, onClick, children, ...rest }) {
  if (to) {
    return (
      <Link to={to} className="tq-arrow" {...rest}>
        {children}
        <Icon name="arrow" size={16} width={2} />
      </Link>
    );
  }
  return (
    <button type="button" className="tq-arrow" onClick={onClick} {...rest}>
      {children}
      <Icon name="arrow" size={16} width={2} />
    </button>
  );
}

export function BetaTag({ sm = true }) {
  return (
    <Pill tone="warn" sm={sm}>
      Beta
    </Pill>
  );
}

export function Avatar({ name, size }) {
  return <span className={cx('tq-avatar', size)}>{initials(name)}</span>;
}

export function StagePill({ stage }) {
  return (
    <span className={cx('tq-pill', stage !== 'learning' && `st-${stage}`)}>
      <span className="pdot" />
      {STAGE_LABEL[stage]}
    </span>
  );
}

export function Band({ children, tone, icon = 'info' }) {
  return (
    <div className={cx('tq-band', tone)} role="note">
      <Icon name={icon} size={20} stroke={tone === 'warn' ? '#7A4E00' : '#3D22A3'} style={{ marginTop: 1 }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  );
}

export function CompanySelect({ id = 'company', value, onChange, options, label = 'Company' }) {
  return (
    <div className="tq-field g6">
      <label htmlFor={id} className="tq-label sm">
        {label}
      </label>
      <select id={id} className="tq-select" style={{ width: 220 }} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

// ---- Design v2 (approved 14 Dec 2026) ------------------------------------------------


/** One word of a page title in mera.work's blue highlight. */
export function Hl({ children }) {
  return <span className="tq-hl">{children}</span>;
}

/** The name as a lockup: the IQ mark on its tile, small spaced "AAPNA AI" over "TrainIQ". */
export function Brand({ size = 38, nameSize = 19, bySize = 10 }) {
  return (
    <div className="tq-lockup" style={{ gap: size < 36 ? 10 : 12 }}>
      <span className="tq-lockup-mark" style={{ width: size, height: size, borderRadius: Math.round(size * 0.29) }}>
        <LogoMark size={size} />
      </span>
      <span className="tq-lockup-text">
        <span className="tq-lockup-by" style={{ fontSize: bySize }}>
          AAPNA AI
        </span>
        <span className="tq-lockup-name" style={{ fontSize: nameSize }}>
          Train<span>IQ</span>
        </span>
      </span>
    </div>
  );
}

/** A gradient icon tile. tone: learn (violet), practise, cert, done, plum, pink, mist, grey. */
export function IconTile({ icon, tone = 'learn', size = 44, iconSize, label }) {
  const glyph = iconSize ?? (size >= 44 ? 20 : size >= 36 ? 18 : size >= 32 ? 15 : 14);
  return (
    <span className={cx('tq-itile', size !== 44 && `s${size}`, tone !== 'learn' && tone)} role={label ? 'img' : undefined} aria-label={label}>
      <Icon name={icon} size={glyph} width={2} />
    </span>
  );
}

/** A card heading as on the v2 boards: tile, title, one line under it, and something on the right. */
export function CardHead({ icon, tone = 'mist', title, sub, id, extra, level = 2 }) {
  const H = `h${level}`;
  return (
    <div className="tq-chead">
      <div className="tq-chead-left">
        {icon && <IconTile icon={icon} tone={tone} size={40} />}
        <div className="tq-chead-text">
          <H id={id} className="tq-h2">
            {title}
          </H>
          {sub && <span className="tq-chead-sub">{sub}</span>}
        </div>
      </div>
      {extra}
    </div>
  );
}


export function Bar2({ percent, tone, h, tick, label }) {
  const p = Math.min(100, Math.max(0, percent));
  return (
    <div className={cx('tq-bar2', tone, h && `h${h}`)} role="img" aria-label={label}>
      <span className="fill" style={{ width: `${p}%` }} />
      {tick !== undefined && <span className="tick" style={{ left: `${tick}%` }} />}
    </div>
  );
}

export function Stat({ kicker, value, note }) {
  return (
    <div className="tq-stat">
      <p className="tq-label-caps">{kicker}</p>
      <span className="tq-stat-value">{value}</span>
      {note && <span className="tq-stat-note">{note}</span>}
    </div>
  );
}

/** A table in a rounded box; cols: [{ label, width, num }]. */
export function TBox({ cols, minWidth = 420, label, children }) {
  return (
    <div className="tq-tbox">
      <table className="tq-t" style={{ minWidth }} aria-label={label}>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c.label} scope="col" className={c.num ? 'num' : undefined} style={c.width ? { width: c.width } : undefined}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/** A step's dot: a tick when done, its number (or icon) otherwise. */
export function Dot({ state, n, icon }) {
  if (state === 'done') {
    return (
      <span className="tq-dot done">
        <Icon name="check" size={16} stroke="#FFFFFF" width={2.5} />
      </span>
    );
  }
  if (state === 'action' || state === 'working') return <span className={cx('tq-dot', state)} />;
  return (
    <span className={cx('tq-dot', state === 'current' ? 'current' : 'todo')}>
      {icon ? <Icon name={icon} size={14} width={2.5} /> : n}
    </span>
  );
}

/** Add, Build, Review, Go live (and Keep up to date once live). */
export function StepTracker({ steps, active, onPick }) {
  return (
    <ol aria-label="Steps" className={cx('tq-steps', steps.length > 4 && 'five')}>
      {steps.map((s, idx) => {
        const body = (
          <>
            <Dot state={s.state} n={idx + 1} icon={s.icon} />
            <span className="tq-step-text">
              <span className="tq-step-label">{s.label}</span>
              <span className={cx('tq-step-note', s.noteTone)}>{s.note}</span>
            </span>
          </>
        );
        const clickable = onPick && s.state !== 'todo' && s.key !== active;
        return (
          <li key={s.key} className={cx('tq-step', s.state === 'todo' && 'todo')} aria-current={s.key === active ? 'step' : undefined}>
            {clickable ? (
              <button type="button" className="tq-step-btn" onClick={() => onPick(s.key)}>
                {body}
              </button>
            ) : (
              body
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** A topic's or stage's status: Done (tick), Locked (padlock), or a violet dot with a label. */
export function StatusPill({ status, children }) {
  if (status === 'done') {
    return (
      <span className="tq-pill good">
        <Icon name="check" size={12} width={2.5} />
        {children ?? 'Done'}
      </span>
    );
  }
  if (status === 'locked') {
    return (
      <span className="tq-pill locked">
        <Icon name="lock" size={12} width={2} />
        {children ?? 'Locked'}
      </span>
    );
  }
  return (
    <span className="tq-pill">
      <span className="pdot" />
      {children ?? 'You are here'}
    </span>
  );
}

/** A checklist row: a tick when done, an empty ring otherwise. */
export function CheckItem({ done, title, note }) {
  return (
    <li>
      {done ? (
        <span className="tq-check done">
          <Icon name="check" size={13} width={2.5} />
        </span>
      ) : (
        <span className="tq-check now" role="img" aria-label="Not yet" />
      )}
      <span className="tq-check-text">
        <b>{title}</b>
        {note && <span>{note}</span>}
      </span>
    </li>
  );
}
