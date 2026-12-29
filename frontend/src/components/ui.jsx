import { Link } from 'react-router-dom';
import '../tq/tq.css';
import { LogoMark } from '../tq/icons.jsx';
import usePageTitle from '../tq/usePageTitle.js';

/** Product name, shown in the sidebar, the sign-in pages and the browser tab. */
export const APP_NAME = 'TrainIQ';
export const APP_MAKER = 'AAPNA AI';

/** The aapna lockup (with the CMMI and Great Place To Work marks), kept for pages that credit aapna. */
export const AAPNA_LOGO_URL = 'https://www.aapnainfotech.com/wp-content/uploads/2021/09/aapna-gptw-black.png';

/** TrainIQ app mark: the same tile as in the Admin Panel (tq/ui.jsx Brand). */
export function BrandMark({ size = 36 }) {
  return (
    <span className="mw-brand-mark" role="img" aria-label="TrainIQ" style={{ width: size, height: size, borderRadius: Math.round(size * 0.29) }}>
      <LogoMark size={size} />
    </span>
  );
}

/** TrainIQ lockup: the mark, "AAPNA AI" above "TrainIQ". `sub` adds a muted line (e.g. "Certificate verification"). */
export function Brand({ to = '/', sub, size = 36 }) {
  return (
    <Link to={to} className="mw-brand" aria-label={`${APP_MAKER} ${APP_NAME} home`}>
      <BrandMark size={size} />
      <span className="mw-brand-label">
        <span className="mw-brand-maker">{APP_MAKER}</span>
        <span className="mw-brand-name">Train<b>IQ</b></span>
        {sub && <span className="mw-brand-sub">{sub}</span>}
      </span>
    </Link>
  );
}

/**
 * Page title block. `accent` is the part of the title shown in the blue→cyan gradient,
 * e.g. <PageHeader title="Team" accent="readiness" />.
 */
export function PageHeader({ eyebrow, title, accent, subtitle, extra, breadcrumb }) {
  usePageTitle([title, accent].every((t) => !t || typeof t === 'string') ? [title, accent].filter(Boolean).join(' ') : null);
  return (
    <>
      {breadcrumb}
      <div className="mw-page-head">
        <div>
          {eyebrow && <div className="mw-eyebrow">{eyebrow}</div>}
          <h1 className="mw-page-title">
            {title}
            {accent && <> <span className="mw-gradient-text">{accent}</span></>}
          </h1>
          {subtitle && <p className="mw-page-sub">{subtitle}</p>}
        </div>
        {extra && <div>{extra}</div>}
      </div>
    </>
  );
}

export function IconTile({ icon, color = 'violet', small = false }) {
  return <span className={`mw-icon-tile mw-tile-${color}${small ? ' sm' : ''}`}>{icon}</span>;
}

export function StatTile({ icon, color, value, label, loading }) {
  return (
    <div className="mw-stat">
      {icon && <IconTile icon={icon} color={color} />}
      <div style={{ minWidth: 0 }}>
        <div className="mw-stat-value">{loading ? '…' : value}</div>
        <div className="mw-stat-label">{label}</div>
      </div>
    </div>
  );
}

/**
 * Split screen for login, sign-up and the other sign-in screens. title and accent are the claim on the
 * left (hidden on a phone); heading and sub are the page's own title. Inside, use the parts of tq/ui.jsx.
 */
export function AuthShell({ children, title, accent, lead, heading, sub, features = [] }) {
  usePageTitle(heading);
  return (
    <div className="mw-auth tq tq-themed">
      <aside className="mw-auth-side">
        <Brand to="/login" />
        <div>
          <p className="mw-auth-claim">
            {title} <span className="mw-gradient-text">{accent}</span>
          </p>
          {lead && <p className="lead">{lead}</p>}
          {features.length > 0 && (
            <div className="mw-auth-feats">
              {features.map((f) => (
                <div key={f.title} className="mw-auth-feat">
                  <IconTile icon={f.icon} color={f.color} small />
                  <div className="mw-auth-feat-text">
                    <b>{f.title}</b>
                    <span>{f.text}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="mw-auth-foot">© {new Date().getFullYear()} AAPNA AI TrainIQ</div>
      </aside>
      <main className="mw-auth-main">
        <div className="mw-auth-card">
          <div className="tq-head-text">
            <h1 className="tq-h1">{heading}</h1>
            {sub && <p className="tq-sub">{sub}</p>}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
