import { useEffect, useState } from 'react';
import { useLocation, useNavigate, Outlet, Link } from 'react-router-dom';
import { Dropdown } from 'antd';
import { useAuth } from '../../context/AuthContext.jsx';
import ChangePasswordModal from '../../components/ChangePasswordModal.jsx';
import { menuFor, getActiveMenuItem } from './nav.js';
import { Brand, Button, cx, PressCard, SkipLink } from '../../tq/ui.jsx';
import usePageTitle from '../../tq/usePageTitle.js';
import Icon from '../../tq/icons.jsx';
import './AdminShell.css';

export default function AdminShell() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [pwOpen, setPwOpen] = useState(false);
  const menu = menuFor(user.role);
  const context = user.role === 'super_admin' ? 'All companies' : (user.organization?.name ?? 'Your company');
  const active = getActiveMenuItem(location.pathname, user.role);
  // On a phone the menu opens from a slim bar; a new page closes it
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [location.pathname]);
  usePageTitle(active?.label, { frame: true });

  // The user card opens the account menu: the learner side, password, log out
  const accountMenu = {
    items: [
      // Company Admins and Product Managers already have "Course preview" in the sidebar
      ...(user.role === 'super_admin'
        ? [
            {
              key: 'learn',
              icon: <Icon name="preview" size={16} />,
              label: 'Learner view',
            },
          ]
        : []),
      {
        key: 'password',
        icon: <Icon name="lock" size={16} />,
        label: 'Change password',
      },
      { type: 'divider' },
      {
        key: 'logout',
        icon: <Icon name="arrow" size={16} />,
        label: 'Log out',
        danger: true,
      },
    ],
    onClick: ({ key }) => {
      if (key === 'learn') navigate('/learn');
      if (key === 'password') setPwOpen(true);
      if (key === 'logout') {
        logout();
        navigate('/login', { replace: true });
      }
    },
  };

  return (
    <div className="tq-frame">
      <SkipLink />
      <div className="tq-phonebar">
        <Brand size={32} nameSize={17} bySize={9} />
        <Button size="sm" aria-expanded={menuOpen} aria-controls="admin-menu" onClick={() => setMenuOpen((o) => !o)}>
          {menuOpen ? 'Close menu' : 'Menu'}
        </Button>
      </div>
      <nav id="admin-menu" className={cx('tq-nav', !menuOpen && 'shut')} aria-label="Main menu">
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
                <Link key={item.to} to={item.to} className="tq-nav-item" aria-current={active?.to === item.to ? 'page' : undefined}>
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          </div>
        ))}

        {/* No theme picker here: the TrainIQ admin screens do not follow the theme yet (F-22, 18 Dec) */}
        <div className="tq-nav-foot">
          <Dropdown menu={accountMenu} trigger={['click']} placement="topLeft">
            <PressCard className="tq-usercard tq-usercard-btn" aria-label={`Account menu for ${user.name}`} aria-haspopup="menu">
              <span className="av" aria-hidden="true">
                {user.name?.charAt(0).toUpperCase()}
              </span>
              <span className="tq-usercard-text">
                <span className="nm">{user.name}</span>
                <span className="sb">{user.role.replace(/_/g, ' ')}</span>
              </span>
              <Icon name="chevron" size={16} />
            </PressCard>
          </Dropdown>
        </div>
      </nav>
      <ChangePasswordModal open={pwOpen} onClose={() => setPwOpen(false)} />

      <main id="main" tabIndex={-1} className="tq-main">
        <div className="tq-col">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
