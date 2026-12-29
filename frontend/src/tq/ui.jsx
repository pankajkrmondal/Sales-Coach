import { forwardRef, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Popover } from 'antd';
import Icon, { LogoMark } from './icons.jsx';
import { STAGE_LABEL } from './data.js';
import { initials } from './format.js';
import usePageTitle from './usePageTitle.js';

/**
 * The building blocks of the approved boards, as small React parts. The look lives in
 * tq.css; these only put the right classes and markup together.
 */

const cx = (...names) => names.filter(Boolean).join(' ');

export function Pill({ tone = 'mist', sm, children, style }) {
  return (
    <span className={cx('tq-pill', tone, sm && 'sm')} style={style}>
      {children}
    </span>
  );
}

export function BetaTag({ sm = true }) {
  return (
    <Pill tone="warn" sm={sm}>
      Beta
    </Pill>
  );
}

/**
 * Page title block: breadcrumb or a spaced label (kicker), h1 with an optional pill, one
 * line under it, and an optional field on the right. Its title also names the browser tab;
 * give tab when the title is not plain text.
 */
export function PageHead({ crumbs, tags, kicker, title, pill, sub, lead, extra, tight, tab }) {
  usePageTitle(tab ?? title);
  return (
    <div className="tq-head">
      <div className={cx('tq-head-text', tight && 'tight')} style={{ flex: '1 1 480px' }}>
        {crumbs && <p className="tq-crumb">{crumbs}</p>}
        {tags && <div className="tq-chips">{tags}</div>}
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

/** A white card section with an optional heading row. */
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

/** A message in the page. tone: none (violet), warn, or bad (something failed: read out at once). */
export function Band({ children, tone, icon = 'info' }) {
  return (
    <div className={cx('tq-band', tone)} role={tone === 'bad' ? 'alert' : 'note'}>
      <Icon name={icon} size={20} stroke={`var(--tq-${{ warn: 'warn', bad: 'bad' }[tone] ?? 'violet-dark'})`} style={{ marginTop: 1 }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 0 }}>{children}</div>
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

export function Tile({ kicker, value, label, labelTone }) {
  return (
    <div className="tq-tile">
      {kicker && <span className="tq-tile-kicker">{kicker}</span>}
      <span className="tq-tile-value">{value}</span>
      {label && (
        <span className="tq-tile-label" style={labelTone === 'good' ? { color: '#0F7A3D' } : labelTone === 'warn' ? { color: '#7A4E00' } : undefined}>
          {label}
        </span>
      )}
    </div>
  );
}

export function Bar({ percent, h, tone, marker, mist, label }) {
  const p = Math.min(100, Math.max(0, percent));
  return (
    <div
      className={cx('tq-bar', h && `h${h}`, tone, mist && 'mist')}
      role="progressbar"
      aria-valuenow={Math.round(p)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <span className="fill" style={{ width: `${p}%` }} />
      {marker !== undefined && <span className="marker" style={{ left: `${marker}%` }} />}
    </div>
  );
}

export function Avatar({ name, size }) {
  return <span className={cx('tq-avatar', size)}>{initials(name)}</span>;
}

/** Done, current or upcoming step circle. */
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

/** Add, Build, Review, Go live (and Keep up to date once live). oneLine: the finished steps show only their name. */
export function StepTracker({ steps, active, onPick, oneLine }) {
  return (
    <ol aria-label="Steps" className={cx('tq-steps', steps.length > 4 && 'five', oneLine && 'oneline')}>
      {steps.map((s, idx) => {
        const body = (
          <>
            <Dot state={s.state} n={idx + 1} icon={s.icon} />
            <span className="tq-step-text">
              <span className="tq-step-label">{s.label}</span>
              <span className={oneLine && s.state === 'done' ? 'tq-sr' : cx('tq-step-note', s.noteTone)}>{s.note}</span>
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

/**
 * Buttons as on the boards: primary (violet) for the one main action, outline (white) for the rest,
 * danger (red) for what cannot be undone, chip; sizes sm and lg; block for the full width.
 * loading: the text stays, and a second click does nothing.
 */
export function Button({ kind = 'outline', size, arrow, icon, after, w6, block, loading = false, disabled, children, className, type = 'button', ...rest }) {
  return (
    <button
      type={type}
      className={cx('tq-btn', kind, size, w6 && 'w6', block && 'block', className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <span className="tq-spin" aria-hidden="true" />}
      {icon && !loading && <Icon name={icon} size={16} />}
      {children}
      {after && <Icon name={after} size={16} width={2} />}
      {arrow && <Icon name="arrow" size={16} width={2} />}
    </button>
  );
}

/** after: an icon after the text, as the v2 boards put the phone on "Start practice call". */
export function LinkButton({ to, kind = 'outline', size, arrow, after, w6, children, className, ...rest }) {
  return (
    <Link to={to} className={cx('tq-btn', kind, size, w6 && 'w6', className)} {...rest}>
      {children}
      {after && <Icon name={after} size={16} width={2} />}
      {arrow && <Icon name="arrow" size={16} width={2} />}
    </Link>
  );
}

/** A small square button with only a picture. label: what it does, for screen readers and as its tooltip. */
export function IconButton({ icon, label, plain, size = 16, ...rest }) {
  return (
    <button type="button" className={plain ? 'tq-iconbtn plain' : 'tq-iconbtn'} aria-label={label} title={label} {...rest}>
      <Icon name={icon} size={size} width={2} />
    </button>
  );
}

/** The × on a tag. */
export function RemoveTag({ label, onClick }) {
  return (
    <button type="button" aria-label={label} onClick={onClick}>
      ×
    </button>
  );
}

/** A wide line that opens and closes what is below it. controls: the id of that part. */
export function Fold({ open, onToggle, controls, children }) {
  return (
    <button type="button" className="tq-disclosure" aria-expanded={open} aria-controls={open ? controls : undefined} onClick={onToggle}>
      {children}
      <Icon name="chevron" />
    </button>
  );
}

/** A whole block that can be pressed: a part of a checklist, the account card. className gives its look. */
export const PressCard = forwardRef(function PressCard({ className, children, ...rest }, ref) {
  return (
    <button ref={ref} type="button" className={className} {...rest}>
      {children}
    </button>
  );
});

/** D11: why the buttons beside an editor are locked. */
export function SaveFirst({ show }) {
  return show ? (
    <p className="tq-help full" role="status">
      Save your changes first. That opens the locked buttons.
    </p>
  ) : null;
}

export function TextLink({ onClick, children, w5, ...rest }) {
  return (
    <button type="button" className={cx('tq-linkbtn', w5 && 'w5')} onClick={onClick} {...rest}>
      {children}
    </button>
  );
}

/** A label, a control, its help and its error. Both texts are linked to the control, for screen readers. */
export function Field({ label, htmlFor, help, error, sm, optional, children, style }) {
  const box = useRef(null);
  const id = useId();
  const texts = [help && `${id}help`, error && `${id}error`].filter(Boolean).join(' ');
  const invalid = !!error;

  // The control may sit deep inside the children, so it is found on the page. What it sets itself stays.
  useEffect(() => {
    const control = (htmlFor && box.current.querySelector(`[id="${htmlFor}"]`)) || box.current.querySelector('input, select, textarea');
    if (!control) return undefined;
    const added = Object.entries({ 'aria-describedby': texts, 'aria-invalid': invalid && 'true' }).filter(([k, v]) => v && !control.hasAttribute(k));
    added.forEach(([k, v]) => control.setAttribute(k, v));
    return () => added.forEach(([k]) => control.removeAttribute(k));
  });

  return (
    <div className="tq-field" style={style} ref={box}>
      {label && (
        <label htmlFor={htmlFor} className={cx('tq-label', sm && 'sm')}>
          {label}
          {optional && <span style={{ fontWeight: 400, color: '#5B5773' }}> (optional)</span>}
        </label>
      )}
      {children}
      {help && (
        <p id={`${id}help`} className="tq-help">
          {help}
        </p>
      )}
      {error && (
        <p id={`${id}error`} className="tq-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** A password with Show / Hide. The button says "Show", not "Show password", so that the field keeps its own name. */
export function PasswordInput(props) {
  const [shown, setShown] = useState(false);
  return (
    <div className="tq-pass">
      <input className="tq-input" {...props} type={shown ? 'text' : 'password'} />
      <button type="button" className="tq-linkbtn" onClick={() => setShown((s) => !s)}>
        {shown ? 'Hide' : 'Show'}
      </button>
    </div>
  );
}

// ---- Loading, empty, failed: the same three on every screen (D5) --------------------------

export function Loading({ children = 'Loading' }) {
  return (
    <div className="tq-state" role="status">
      <span className="tq-spin" aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}

/** Nothing here yet. title says that, children says what brings something, action is an optional button. */
export function Empty({ title, children, action }) {
  return (
    <div className="tq-state">
      <p className="title">{title}</p>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

/** Something could not be loaded: what happened (errorMessage(error)) and one button. */
export function Failed({ title = 'This could not be loaded', children, onRetry, retrying }) {
  return (
    <div className="tq-state" role="alert">
      <p className="title">{title}</p>
      {children && <p>{children}</p>}
      {onRetry && (
        <Button onClick={onRetry} loading={retrying}>
          Try again
        </Button>
      )}
    </div>
  );
}

// The only three terms that plain words cannot replace (D13). Do not add more: use plain words.
const TERMS = {
  readiness: ['Readiness', 'How ready a learner is to sell, from 0 to 100%. It is the average of six sales skills, scored by the AI in role plays.'],
  pilot: ['Pilot certificate', 'A certificate given while the AI scores were still being checked against the scores of a sales lead.'],
  certificationBuyer: ['Certification buyer', 'The buyer in the final role play. The learner meets this buyer only there, and the score decides about the certificate.'],
};

/** The small "?" beside one of the three terms. */
export function Explain({ term }) {
  const [open, setOpen] = useState(false);
  const [name, text] = TERMS[term];
  return (
    <Popover trigger="click" open={open} onOpenChange={setOpen} content={<div style={{ maxWidth: 280 }}>{text}</div>}>
      <button
        type="button"
        className="tq-explain"
        aria-label={`What is ${name}?`}
        aria-expanded={open}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
          else if (e.key === 'Enter') e.stopPropagation(); // in a table head that sorts
        }}
      >
        ?
      </button>
    </Popover>
  );
}

/** First thing the Tab key reaches in a layout; the page itself is <main id="main" tabIndex={-1}>. */
export function SkipLink() {
  return (
    <a
      className="skip-link"
      href="#main"
      onClick={(e) => {
        e.preventDefault();
        document.getElementById('main')?.focus();
      }}
    >
      Skip to content
    </a>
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

/** Two or more pill tabs (People / Teams, Actions / AI calls). */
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

/** A link that stands alone: violet, not underlined, with an arrow. */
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

/** Status pills of the stage boxes: Done (tick), You are here (dot), Locked (lock). */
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

/** A learner's stage as a pill, for admins: Not started, then the four stages, then Certified. */
export function StagePill({ stage }) {
  return (
    <span className={cx('tq-pill', stage !== 'learning' && `st-${stage}`)}>
      <span className="pdot" />
      {STAGE_LABEL[stage]}
    </span>
  );
}

/** v2 bar: tone learn (violet), blue, amber or green; tick marks the target. */
export function Bar2({ percent, tone, h, tick, label }) {
  const p = Math.min(100, Math.max(0, percent));
  return (
    <div className={cx('tq-bar2', tone, h && `h${h}`)} role="img" aria-label={label}>
      <span className="fill" style={{ width: `${p}%` }} />
      {tick !== undefined && <span className="tick" style={{ left: `${tick}%` }} />}
    </div>
  );
}

/** The six skills against the target. The two weakest are amber, marked "improve". */
export function SkillBars({ skills, target, weakest, only }) {
  // With `only`, in that order (the weakest first)
  const entries = only ? only.filter((k) => k in skills).map((k) => [k, skills[k]]) : Object.entries(skills);
  return (
    <div className={only ? undefined : 'tq-skills'} style={only ? { display: 'flex', flexDirection: 'column', gap: 14 } : undefined}>
      {entries.map(([skill, score]) => {
        const weak = weakest.includes(skill);
        return (
          <div key={skill} className="tq-skill">
            <span className={cx('tq-skill-row', weak && 'weak')}>
              <span>
                {skill}
                {weak && ' · improve'}
              </span>
              <b>{score}</b>
            </span>
            <Bar2 percent={score} tone={weak ? 'amber' : 'blue'} h={6} tick={target} label={`${skill} ${score}, target ${target}`} />
          </div>
        );
      })}
    </div>
  );
}

/** Readiness ring: blue-to-cyan arc, the target as a dark tick. */
export function ReadinessRing({ value, target, size = 148 }) {
  const c = 2 * Math.PI * 58;
  const angle = ((target / 100) * 360 - 90) * (Math.PI / 180);
  const at = (r) => [70 + r * Math.cos(angle), 70 + r * Math.sin(angle)];
  const [x1, y1] = at(49);
  const [x2, y2] = at(67);
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} viewBox="0 0 140 140" role="img" aria-label={`Readiness ${value}%, target ${target}%`}>
        <defs>
          <linearGradient id="tq-ringfill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2F6BF0" />
            <stop offset="1" stopColor="#16B6D8" />
          </linearGradient>
        </defs>
        <circle cx="70" cy="70" r="58" fill="none" stroke="#ECE8FA" strokeWidth="12" />
        {value > 0 && (
          <circle
            cx="70"
            cy="70"
            r="58"
            fill="none"
            stroke="url(#tq-ringfill)"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={`${((Math.min(100, value) / 100) * c).toFixed(1)} ${c.toFixed(1)}`}
            transform="rotate(-90 70 70)"
          />
        )}
        <line x1={x1.toFixed(1)} y1={y1.toFixed(1)} x2={x2.toFixed(1)} y2={y2.toFixed(1)} stroke="#120E35" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <span className="tq-title-font" style={{ fontSize: 32, lineHeight: 1.1, fontWeight: 600, letterSpacing: '-0.02em', color: '#120E35' }}>
          {value}%
        </span>
        <span style={{ fontSize: 12, color: '#5B5773' }}>target {target}%</span>
      </div>
    </div>
  );
}

/** Small number tile: spaced label, the number, one line. */
export function Stat({ kicker, value, note }) {
  return (
    <div className="tq-stat">
      <p className="tq-label-caps">{kicker}</p>
      <span className="tq-stat-value">{value}</span>
      {note && <span className="tq-stat-note">{note}</span>}
    </div>
  );
}

/** A table in a rounded box; cols: [{ label, width, num, hidden }]. */
export function TBox({ cols, minWidth = 420, label, children }) {
  return (
    <div className="tq-tbox">
      <table className="tq-t" style={{ minWidth }} aria-label={label}>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c.label} scope="col" className={c.num ? 'num' : undefined} style={c.width ? { width: c.width } : undefined}>
                {c.hidden ? <span className="tq-sr">{c.label}</span> : c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/** One line of a checklist: done (green tick) or the one the learner is on. */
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

export { cx };
