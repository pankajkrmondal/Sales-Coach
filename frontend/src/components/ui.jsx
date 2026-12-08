import { Link } from 'react-router-dom';
import AapnaLogo from './AapnaLogo.jsx';

/** The official aapna lockup (with the CMMI and Great Place To Work marks), as the ATS uses it. */
export const AAPNA_LOGO_URL = 'https://www.aapnainfotech.com/wp-content/uploads/2021/09/aapna-gptw-black.png';

/** The aapna rotor symbol on its own, for the collapsed sidebar rail. */
export function BrandMark({ size = 30 }) {
  return <AapnaLogo title="aapna Sales Coach" style={{ width: size, height: size, color: 'var(--mw-ink)', flexShrink: 0 }} />;
}

/**
 * Site heading, laid out like the ATS sidebar: the aapna logo, a thin divider,
 * then the product label ("SALES COACH"). `sub` adds a second, muted label line
 * (e.g. "Admin Panel"). In dark mode the logo sits on a light chip, as in the ATS,
 * because its certification badges are in colour and cannot be inverted.
 */
export function Brand({ to = '/', sub }) {
  return (
    <Link to={to} className="mw-brand" aria-label="aapna Sales Coach home">
      <span className="mw-brand-logo">
        <img src={AAPNA_LOGO_URL} alt="aapna" />
      </span>
      <span className="mw-brand-label">
        <span>Sales Coach</span>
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
        <div className="mw-auth-foot">© {new Date().getFullYear()} Sales Coach</div>
      </aside>
      <main className="mw-auth-main">
        <div className="mw-auth-card">{children}</div>
      </main>
    </div>
  );
}
