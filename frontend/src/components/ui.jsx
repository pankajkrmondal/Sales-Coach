import { Link } from 'react-router-dom';

/** Product name, shown in the sidebar, the sign-in pages and the browser tab. */
export const APP_NAME = 'TrainIQ';
export const APP_MAKER = 'AAPNA AI';

/** The aapna lockup (with the CMMI and Great Place To Work marks), kept for pages that credit aapna. */
export const AAPNA_LOGO_URL = 'https://www.aapnainfotech.com/wp-content/uploads/2021/09/aapna-gptw-black.png';

/** TrainIQ app mark: a violet tile with "I" and a speech-bubble "Q" (learning by conversation). */
export function BrandMark({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" role="img" aria-label="TrainIQ" style={{ flexShrink: 0, display: 'block' }}>
      <defs>
        <linearGradient id="mw-mark-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7d5cf0" />
          <stop offset="1" stopColor="#4a22c4" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#mw-mark-grad)" />
      <rect x="8" y="11" width="4.2" height="18" rx="2.1" fill="#fff" />
      <path d="M24.5 10.5c5.2 0 9 3.9 9 9s-3.8 9-9 9c-1.3 0-2.5-.2-3.6-.7l-4.4 1.9 1.3-4.1c-1.4-1.6-2.3-3.7-2.3-6.1 0-5.1 3.8-9 9-9z" fill="none" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
      <path d="M21 17.6h7M21 21.4h4.6" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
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

/** Split-screen shell for login, sign-up and other public screens. */
export function AuthShell({ children, title, accent, lead, features = [] }) {
  return (
    <div className="mw-auth">
      <aside className="mw-auth-side">
        <Brand to="/login" />
        <div>
          <h1>
            {title} <span className="mw-gradient-text">{accent}</span>
          </h1>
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
        <div className="mw-auth-card">{children}</div>
      </main>
    </div>
  );
}
