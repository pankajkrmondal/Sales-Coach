import { Card, Col, Row, Typography } from 'antd';
import { DollarOutlined, ShoppingOutlined, SyncOutlined, UserAddOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { ORG_ADMIN_ROLES, ROLES } from '../../constants/roles.js';
import { IconTile, PageHeader, StatTile } from '../../components/ui.jsx';
import { useAdminProduct } from './AdminProduct.jsx';
import { adminGroupsFor } from './adminNav.jsx';
import { usd } from './AdminPanels.jsx';

/** A stat tile that opens its section. */
function StatLink({ to, ...tile }) {
  return (
    <Link to={to} className="mw-card-hover" style={{ display: 'block', height: '100%', borderRadius: 16 }}>
      <StatTile {...tile} />
    </Link>
  );
}

/**
 * Admin Panel home: what is waiting for a person, then a card per section.
 * Figures come from the same requests the section pages make (shared cache).
 */
export default function AdminDashboard() {
  const { user } = useAuth();
  const isOrgAdmin = ORG_ADMIN_ROLES.includes(user.role);
  const isSuper = user.role === ROLES.SUPER_ADMIN;
  const { products, isLoading: loadingProducts } = useAdminProduct();

  const pending = useQuery({
    queryKey: ['pending-users'],
    queryFn: () => api.get('/admin/users/pending').then((r) => r.data.users),
    enabled: isOrgAdmin,
  });
  const updates = useQuery({
    queryKey: ['content-updates-counts'],
    queryFn: () => api.get('/admin/content-updates').then((r) => r.data.counts || {}),
  });
  const cost = useQuery({
    queryKey: ['ai-usage'],
    queryFn: () => api.get('/admin/ai/usage').then((r) => r.data),
    enabled: isSuper,
  });

  const tiles = [
    { to: '/admin/products', icon: <ShoppingOutlined />, color: 'violet', value: products.length, label: products.length === 1 ? 'Product' : 'Products', loading: loadingProducts },
    { to: '/admin/website-updates', icon: <SyncOutlined />, color: 'cyan', value: updates.data?.pending ?? 0, label: 'Website updates to review', loading: updates.isLoading },
    ...(isOrgAdmin
      ? [{ to: '/admin/signups', icon: <UserAddOutlined />, color: 'amber', value: pending.data?.length ?? 0, label: 'Sign-ups waiting for approval', loading: pending.isLoading }]
      : []),
    ...(isSuper
      ? [{
          to: '/admin/ai-cost', icon: <DollarOutlined />, color: 'green',
          value: usd(cost.data?.day?.totalUsd),
          label: `AI spend today, of ${usd(cost.data?.day?.capUsd)} cap`,
          loading: cost.isLoading,
        }]
      : []),
  ];

  const sections = adminGroupsFor(user.role).filter((g) => g.key !== 'overview');
  const subtitle = user.role === ROLES.PRODUCT_MANAGER
    ? 'Course content, buyer personas, website updates and certificates of the products assigned to you.'
    : 'Products and their courses, people and teams, and platform settings in one place.';

  return (
    <>
      <PageHeader eyebrow="Admin Panel" title="Welcome," accent={(user.name || '').split(' ')[0]} subtitle={subtitle} />

      <Row gutter={[16, 16]} style={{ marginBottom: 32 }}>
        {tiles.map((t) => (
          <Col key={t.to} xs={24} sm={12} xl={24 / tiles.length}>
            <StatLink {...t} />
          </Col>
        ))}
      </Row>

      {sections.map((g) => (
        <div key={g.key} style={{ marginBottom: 28 }}>
          <div className="mw-eyebrow" style={{ marginBottom: 12 }}>{g.label}</div>
          <Row gutter={[16, 16]}>
            {g.items.map((i) => (
              <Col key={i.key} xs={24} md={12} xl={8}>
                <Link to={i.path} style={{ display: 'block', height: '100%' }}>
                  <Card className="mw-card-hover" style={{ height: '100%' }} styles={{ body: { display: 'flex', gap: 16, alignItems: 'flex-start' } }}>
                    <IconTile icon={i.icon} color="violet" small />
                    <div style={{ minWidth: 0 }}>
                      <Typography.Text strong style={{ fontSize: 15, color: 'var(--mw-ink)' }}>{i.label}</Typography.Text>
                      <Typography.Paragraph type="secondary" style={{ margin: '4px 0 0', fontSize: 13 }}>{i.description}</Typography.Paragraph>
                    </div>
                  </Card>
                </Link>
              </Col>
            ))}
          </Row>
        </div>
      ))}
    </>
  );
}
