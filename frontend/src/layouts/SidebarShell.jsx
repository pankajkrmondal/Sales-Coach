import { useEffect, useState } from 'react';
import { Button, Dropdown, Layout, Menu } from 'antd';
import { useLocation, useNavigate } from 'react-router-dom';
import { BgColorsOutlined, KeyOutlined, LogoutOutlined, MenuOutlined, SettingOutlined, UserOutlined } from '@ant-design/icons';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { roleLabel } from '../constants/roles.js';
import { Brand, BrandMark } from '../components/ui.jsx';
import ChangePasswordModal from '../components/ChangePasswordModal.jsx';
import { SkipLink } from '../tq/ui.jsx';
import usePageTitle from '../tq/usePageTitle.js';

const THEMES = [
  { key: 'skyline', label: 'Skyline' },
  { key: 'light', label: 'Light' },
  { key: 'dark', label: 'Dark' },
];

const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';

/**
 * The TrainIQ app frame shared by the learner portal and the Admin Panel: a left
 * sidebar with the brand, a context pill (the course, or the company in view), the
 * grouped menu and the signed-in user at the foot. Wide screens have no top bar; below
 * the lg breakpoint a slim bar with a menu button opens the sidebar over the page.
 *
 *   items        AntD Menu items (keys are what onSelect receives); groups allowed
 *   selectedKey  the highlighted item
 *   onSelect     called with an item's key
 *   title        page name, shown in the slim bar on small screens
 *   context      { icon, label } pill under the brand
 *   footer       extra controls above the user card (portal switch, approval note…)
 *   className    extra class on the outer frame (e.g. to tint the Admin Panel)
 *   defaultOpenKeys  submenus open at first (G-07: the learner's Learning group)
 */
export default function SidebarShell({ items, selectedKey, onSelect, title, context, footer, className = '', defaultOpenKeys, children }) {
  const { user, logout } = useAuth();
  const { isDark, mode, setTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [pwOpen, setPwOpen] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [open, setOpen] = useState(false);
  usePageTitle(title, { frame: true });

  // A new page closes the sidebar on small screens and starts at the top
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const userMenu = {
    items: [
      {
        key: 'who',
        disabled: true,
        label: (
          <div className="mw-user-head">
            <div className="mw-user-name">{user.name}</div>
            <div className="mw-user-email">{user.email}</div>
          </div>
        ),
      },
      { type: 'divider' },
      {
        key: 'theme',
        icon: <BgColorsOutlined />,
        label: 'Theme',
        children: THEMES.map((t) => ({ key: `theme:${t.key}`, label: t.key === mode ? `${t.label} ✓` : t.label })),
      },
      { key: 'password', icon: <KeyOutlined />, label: 'Change password' },
      { key: 'logout', icon: <LogoutOutlined />, label: 'Log out', danger: true },
    ],
    onClick: ({ key }) => {
      if (key.startsWith('theme:')) setTheme(key.slice(6));
      if (key === 'password') setPwOpen(true);
      if (key === 'logout') {
        logout();
        navigate('/login');
      }
    },
  };

  const org = user.organization?.name;
  return (
    <Layout className={`mw-glow ${className}`} style={{ minHeight: '100vh', background: 'var(--mw-canvas)' }}>
      <SkipLink />
      {narrow && open && <div className="mw-side-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}
      <Layout.Sider
        className={`mw-sider${narrow ? ' narrow' : ''}${narrow && open ? ' open' : ''}`}
        theme={isDark ? 'dark' : 'light'}
        width={248}
        collapsedWidth={0}
        collapsed={narrow && !open}
        trigger={null}
        breakpoint="lg"
        onBreakpoint={(broken) => { setNarrow(broken); setOpen(false); }}
      >
        <div className="mw-side">
          <div className="mw-sider-brand"><Brand to="/" /></div>
          {context?.label && (
            <div className="mw-side-context" title={context.label}>
              {context.icon}
              <span>{context.label}</span>
            </div>
          )}
          <Menu mode="inline" selectedKeys={[selectedKey]} defaultOpenKeys={defaultOpenKeys} items={items} onClick={({ key }) => onSelect(key)} />
          <div className="mw-side-foot">
            {footer}
            <Dropdown menu={userMenu} trigger={['click']} placement="topLeft">
              <button type="button" className="mw-side-user" aria-label={`${user.name}: account menu`}>
                <span className="mw-side-user-avatar">{initials(user.name)}</span>
                <span className="mw-side-user-text">
                  <b>{user.name}</b>
                  <span>{roleLabel(user.role)}{org ? ` · ${org}` : ''}</span>
                </span>
                <SettingOutlined className="mw-side-user-gear" />
              </button>
            </Dropdown>
          </div>
        </div>
      </Layout.Sider>

      <Layout style={{ background: 'transparent', minWidth: 0 }}>
        {narrow && (
          <header className="mw-topbar">
            <Button type="text" aria-label="Open the menu" icon={<MenuOutlined />} onClick={() => setOpen(true)} style={{ width: 36, height: 36, fontSize: 16 }} />
            <BrandMark size={28} />
            <div className="mw-topbar-title">{title}</div>
            <Dropdown menu={userMenu} trigger={['click']} placement="bottomRight">
              <button type="button" className="mw-avatar-btn" aria-label={`${user.name}: account menu`}>
                <span className="mw-side-user-avatar">{initials(user.name) || <UserOutlined />}</span>
              </button>
            </Dropdown>
          </header>
        )}
        <main id="main" tabIndex={-1} className="mw-content">{children}</main>
      </Layout>
      <ChangePasswordModal themed open={pwOpen} onClose={() => setPwOpen(false)} />
    </Layout>
  );
}

/** Admin glyph: a person with a small gear badge. */
export function AdminPortalIcon() {
  return (
    <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', lineHeight: 0 }}>
      <UserOutlined />
      <SettingOutlined style={{ position: 'absolute', right: '-0.32em', bottom: '-0.16em', fontSize: '0.62em' }} />
    </span>
  );
}

/** Sidebar-foot button that switches between the learner portal and the Admin Panel. */
export function PortalSwitch({ icon, label, to }) {
  const navigate = useNavigate();
  return (
    <Button className="mw-side-switch" block icon={icon} onClick={() => navigate(to)}>
      {label}
    </Button>
  );
}
