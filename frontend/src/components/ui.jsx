import { Link } from 'react-router-dom';

/**
 * Sales Coach platform mark: a coaching speech bubble with a rising trend arrow
 * on a gradient tile. Product-neutral: products (MeraWork and later ones) live
 * under the platform and never appear in its brand.
 */
export function BrandMark({ size = 38 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id="sc-mark-tile" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8B6CF9" />
          <stop offset="1" stopColor="#4A2FC0" />
        </linearGradient>
        <linearGradient id="sc-mark-trend" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#5B3FD6" />
          <stop offset="1" stopColor="#17B6DE" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="13" fill="url(#sc-mark-tile)" />
      <path d="M16 11h16a6 6 0 0 1 6 6v9a6 6 0 0 1-6 6H22l-6 5v-5a6 6 0 0 1-6-6v-9a6 6 0 0 1 6-6z" fill="#fff" />
      <path d="M15.5 26l5.5-5 4 3 8-8M28.5 16H33v4.5" fill="none" stroke="url(#sc-mark-trend)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Brand({ to = '/', sub = 'AI sales training' }) {
  return (
    <Link to={to} className="mw-brand" aria-label="Sales Coach home">
      <BrandMark />
      <span className="mw-brand-word">
        <b>Sales Coach</b>
        <span>{sub}</span>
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
        <div className="mw-auth-foot">© {new Date().getFullYear()} Sales Coach</div>
      </aside>
      <main className="mw-auth-main">
        <div className="mw-auth-card">{children}</div>
      </main>
    </div>
  );
}
