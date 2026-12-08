import { useRef, useState } from 'react';
import { Avatar, Button, Dropdown, Layout, Menu } from 'antd';
import { useNavigate } from 'react-router-dom';
import { KeyOutlined, LogoutOutlined, MenuFoldOutlined, MenuUnfoldOutlined, SettingOutlined, UserOutlined } from '@ant-design/icons';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { roleLabel } from '../constants/roles.js';
import { Brand, BrandMark } from '../components/ui.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import ChangePasswordModal from '../components/ChangePasswordModal.jsx';

const COLLAPSED_KEY = 'sc.sidebarCollapsed';

/**
 * The app frame shared by the learner portal and the Admin Panel, laid out like the
 * ATS (Sachin, 8 Dec review): a left sidebar that collapses to an icon rail, and a
 * slim top bar with the page title, page-specific controls and the user menu.
 *
 *   items        AntD Menu items (keys are what onSelect receives)
 *   selectedKey  the highlighted item
 *   onSelect     called with an item's key
 *   title        page title in the top bar
 *   brandSub     line under "Sales Coach" in the sidebar
 *   topbarExtra  controls before the user menu (portal switch, product picker…)
 *   className    extra class on the outer frame (e.g. to tint the Admin Panel)
 */
export default function SidebarShell({ items, selectedKey, onSelect, title, brandSub, topbarExtra, className = '', children }) {
  const { user, logout } = useAuth();
  const { isDark } = useTheme();
  const navigate = useNavigate();
  const [pwOpen, setPwOpen] = useState(false);

  // The user's own choice is kept for wide screens; a narrow screen folds the
  // sidebar without overwriting that choice, and widening restores it.
  const storedCollapsed = () => localStorage.getItem(COLLAPSED_KEY) === 'true';
  const [collapsed, setCollapsedState] = useState(storedCollapsed);
  const narrow = useRef(false);
  const setCollapsed = (value) => {
    setCollapsedState(value);
    if (!narrow.current) localStorage.setItem(COLLAPSED_KEY, String(value));
  };
  const onBreakpoint = (broken) => {
    narrow.current = broken;
    setCollapsedState(broken || storedCollapsed());
  };

  const userMenu = {
    items: [
      {
        key: 'who',
        disabled: true,
        label: (
          <div className="mw-user-head">
            <div className="mw-user-name">{user.name}</div>
            <div className="mw-user-role">{roleLabel(user.role)}</div>
            <div className="mw-user-email">{user.email}{user.organization?.name ? ` · ${user.organization.name}` : ''}</div>
          </div>
        ),
      },
      { type: 'divider' },
      { key: 'password', icon: <KeyOutlined />, label: 'Change password' },
      { key: 'logout', icon: <LogoutOutlined />, label: 'Log out', danger: true },
    ],
    onClick: ({ key }) => {
      if (key === 'password') setPwOpen(true);
      if (key === 'logout') {
        logout();
        navigate('/login');
      }
    },
  };

  return (
    <Layout className={`mw-glow ${className}`} style={{ minHeight: '100vh', background: 'var(--mw-canvas)' }}>
      <Layout.Sider
        className="mw-sider"
        theme={isDark ? 'dark' : 'light'}
        width={248}
        collapsedWidth={72}
        collapsible
        collapsed={collapsed}
        trigger={null}
        breakpoint="lg"
        onBreakpoint={onBreakpoint}
      >
        <div className={`mw-sider-brand${collapsed ? ' collapsed' : ''}`}>
          {collapsed ? <BrandMark size={30} /> : <Brand to="/" sub={brandSub} />}
        </div>
        <Menu mode="inline" selectedKeys={[selectedKey]} items={items} onClick={({ key }) => onSelect(key)} />
      </Layout.Sider>

      <Layout style={{ background: 'transparent', minWidth: 0 }}>
        <header className="mw-topbar">
          <Button
            type="text"
            aria-label={collapsed ? 'Show the menu' : 'Fold the menu'}
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed(!collapsed)}
            style={{ width: 36, height: 36, fontSize: 16 }}
          />
          <div className="mw-topbar-title">{title}</div>
          <ThemeToggle />
          {topbarExtra}
          <Dropdown menu={userMenu} trigger={['click']} placement="bottomRight">
            <button type="button" className="mw-avatar-btn" aria-label={`${user.name}: account menu`} title={user.name}>
              <Avatar size={36} icon={<UserOutlined />} style={{ background: 'var(--mw-grad-primary)' }} />
            </button>
          </Dropdown>
        </header>
        <main className="mw-content">{children}</main>
      </Layout>
      <ChangePasswordModal open={pwOpen} onClose={() => setPwOpen(false)} />
    </Layout>
  );
}

/** Admin glyph from the ATS: a person with a small gear badge. */
export function AdminPortalIcon() {
  return (
    <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', lineHeight: 0 }}>
      <UserOutlined />
      <SettingOutlined style={{ position: 'absolute', right: '-0.32em', bottom: '-0.16em', fontSize: '0.62em' }} />
    </span>
  );
}

/** Top-bar button that switches between the learner portal and the Admin Panel. */
export function PortalSwitch({ icon, label, to }) {
  const navigate = useNavigate();
  return (
    <Button className="mw-top-btn" type="text" icon={icon} aria-label={label} title={label} onClick={() => navigate(to)}>
      <span className="mw-btn-label">{label}</span>
    </Button>
  );
}
