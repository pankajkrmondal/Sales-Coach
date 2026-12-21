/**
 * Admin Panel sections (Sachin, 8 Dec: a separate admin panel with a left sidebar,
 * as in the ATS). One list drives the sidebar, the routes, the page headers and
 * who may open each page. Everything about one product (course, buyers, content
 * review, website updates, certificates) lives on its product page (doc 15, Phase 4).
 */
import {
  ApartmentOutlined, BankOutlined, HomeOutlined, DollarOutlined, SettingOutlined, ShoppingOutlined, TeamOutlined, UserAddOutlined,
} from '@ant-design/icons';
import { ADMIN_ROLES, ORG_ADMIN_ROLES, ROLES } from '../../constants/roles.js';
import { CompaniesPanel, TeamsPanel, UsersPanel } from './UserAdmin.jsx';
import ProductList from './ProductList.jsx';
import { CostPanel, PendingUsersPanel } from './AdminPanels.jsx';
import SettingsPage from './SettingsPage.jsx';
import { withoutClassic } from './base.js';

const SUPER = [ROLES.SUPER_ADMIN];

export const ADMIN_GROUPS = [
  {
    key: 'overview',
    label: 'Overview',
    items: [
      { key: 'dashboard', path: '/admin', icon: <HomeOutlined />, label: 'Home', roles: ADMIN_ROLES },
    ],
  },
  {
    key: 'manage',
    label: 'Manage',
    items: [
      {
        key: 'products', path: '/admin/products', icon: <ShoppingOutlined />, label: 'Products', roles: ADMIN_ROLES,
        description: 'Every product, the companies it is assigned to, and its course. Open one to set up its sources and run the onboarding steps.',
        render: () => <ProductList />,
      },
      {
        key: 'users', path: '/admin/users', icon: <TeamOutlined />, label: 'People', roles: ORG_ADMIN_ROLES,
        description: 'Create, edit and disable users, set roles and reset passwords.',
        render: () => <UsersPanel />,
      },
      {
        key: 'teams', path: '/admin/teams', icon: <ApartmentOutlined />, label: 'Teams', roles: ORG_ADMIN_ROLES,
        description: 'Sales teams and the managers who follow them.',
        render: () => <TeamsPanel />,
      },
      {
        key: 'signups', path: '/admin/signups', icon: <UserAddOutlined />, label: 'Sign-up approvals', roles: ORG_ADMIN_ROLES,
        description: 'People who signed up and wait for approval, and the public sign-up switch.',
        render: () => <PendingUsersPanel />,
      },
      {
        key: 'companies', path: '/admin/companies', icon: <BankOutlined />, label: 'Companies', roles: SUPER,
        description: 'Client companies (tenants) on the platform; enable or disable them.',
        render: () => <CompaniesPanel />,
      },
    ],
  },
  {
    key: 'system',
    label: 'System',
    items: [
      {
        key: 'ai-cost', path: '/admin/ai-cost', icon: <DollarOutlined />, label: 'AI cost', roles: SUPER,
        description: 'AI spend against the caps, and by company, product, route and model for any dates.',
        render: () => <CostPanel />,
      },
      {
        key: 'settings', path: '/admin/settings', icon: <SettingOutlined />, label: 'Settings', roles: SUPER,
        description: 'The limits that keep AI spend under control, the rules new products start with, and the parts marked Beta.',
        render: () => <SettingsPage />,
      },
    ],
  },
];

/**
 * The product sections of Phase 2 now open on the product page (tab and review section).
 * Old addresses and bookmarks go to the product last opened (doc 15, Phase 4).
 */
export const PRODUCT_SECTION_REDIRECTS = {
  course: { tab: 'review', sub: 'learning' },
  personas: { tab: 'review', sub: 'roleplay' },
  'content-review': { tab: 'review', sub: 'content' },
  'website-updates': { tab: 'review', sub: 'updates' },
  certificates: { tab: 'review', sub: 'certificates' },
};

export const ADMIN_ITEMS =ADMIN_GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label })));

/** The section an address belongs to (sub-paths count for their section). */
export function adminItemFor(pathname) {
  // The old screens also open at /admin/classic: match against the /admin/... paths
  const path = withoutClassic(pathname).replace(/\/+$/, '') || '/admin';
  return (
    ADMIN_ITEMS.filter((i) => i.path !== '/admin' && (path === i.path || path.startsWith(`${i.path}/`)))[0]
    || ADMIN_ITEMS.find((i) => i.path === '/admin')
  );
}

/** Sidebar groups and items this role may open. */
export function adminGroupsFor(role) {
  return ADMIN_GROUPS
    .map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role)) }))
    .filter((g) => g.items.length > 0);
}
