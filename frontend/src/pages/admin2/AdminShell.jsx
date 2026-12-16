import { useLocation, Outlet, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { menuFor, getActiveMenuItem } from './nav.js';
import { Brand } from '../../tq/ui.jsx';
import Icon from '../../tq/icons.jsx';
import './AdminShell.css';

export default function AdminShell() {
  const { user } = useAuth();
  const location = useLocation();
  const menu = menuFor(user.role);
  const context = user.role === 'super_admin' ? 'All companies' : user.organization?.name ?? 'Your company';
  const active = getActiveMenuItem(location.pathname, user.role);

  return (
    <div className="tq-frame">
      <nav className="tq-nav">
        <div className="tq-nav-top">
          <Brand />
          <span className="tq-ctx">
            <Icon name="products" size={14} width={2} />
            {context}
          </span>
        </div>

        {menu.map((group) => (
          <div key={group.label} className="tq-nav-group">
            <p className="tq-nav-label">{group.label}</p>
            <div className="tq-nav-items">
              {group.items.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="tq-nav-item"
                  aria-current={active?.to === item.to ? 'page' : undefined}
                >
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          </div>
        ))}

        <div className="tq-usercard">
          <div className="av">{user.name?.charAt(0).toUpperCase()}</div>
          <div>
            <div className="nm">{user.name}</div>
            <div className="sb">{user.role.replace(/_/g, ' ')}</div>
          </div>
        </div>
      </nav>

      <main className="tq-main">
        <div className="tq-col">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
