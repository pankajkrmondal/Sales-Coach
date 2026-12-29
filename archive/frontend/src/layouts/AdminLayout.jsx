import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { CodeSandboxOutlined, ReadOutlined } from '@ant-design/icons';
import { ROLES } from '../constants/roles.js';
import { useAuth } from '../context/AuthContext.jsx';
import { AdminProductProvider } from '../pages/admin/AdminProduct.jsx';
import { adminGroupsFor, adminItemFor } from '../pages/admin/adminNav.jsx';
import SidebarShell, { PortalSwitch } from './SidebarShell.jsx';
import { useAdminPath } from '../pages/admin/base.js';

/**
 * The Admin Panel: its own shell at /admin/*, separate from the learner portal
 * (Sachin, 8 Dec, "a different admin panel", as in the ATS). Sidebar sections by
 * group. The product comes from the product page address (doc 15, Phase 4), so there is
 * no product picker in the top bar any more.
 */
export default function AdminLayout() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const at = useAdminPath();
  const location = useLocation();
  const current = adminItemFor(location.pathname);
  const groups = adminGroupsFor(user.role);

  const items = groups.map((g) => ({
    key: `group-${g.key}`,
    type: 'group',
    label: g.label,
    children: g.items.map((i) => ({ key: i.key, icon: i.icon, label: i.label })),
  }));
  const pathOf = Object.fromEntries(groups.flatMap((g) => g.items.map((i) => [i.key, at(i.path)])));

  return (
    <AdminProductProvider>
      <SidebarShell
        className="mw-admin"
        items={items}
        selectedKey={current?.key}
        onSelect={(key) => pathOf[key] && navigate(pathOf[key])}
        title={current?.label}
        context={{ icon: <CodeSandboxOutlined />, label: user.role === ROLES.SUPER_ADMIN ? 'All companies' : user.organization?.name || 'Your company' }}
        footer={<PortalSwitch icon={<ReadOutlined />} label="Learner portal" to="/learn" />}
      >
        <Outlet />
      </SidebarShell>
    </AdminProductProvider>
  );
}
