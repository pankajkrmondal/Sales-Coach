import { Spin } from 'antd';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import AdminLayout from '../../layouts/AdminLayout.jsx';
import { useAdminProduct } from './AdminProduct.jsx';
import AdminDashboard from './AdminDashboard.jsx';
import AdminSectionPage from './AdminSectionPage.jsx';
import ProductPage from './ProductPage.jsx';
import { ADMIN_ITEMS, PRODUCT_SECTION_REDIRECTS } from './adminNav.jsx';

/** An old product section address (/admin/course…) opens that part of the last product's page. */
function ProductSectionRedirect({ tab, sub }) {
  const { productId, isLoading } = useAdminProduct();
  if (isLoading) return <Spin />;
  if (!productId) return <Navigate to="/admin/products" replace />;
  return <Navigate to={`/admin/products/${productId}?tab=${tab}&sub=${sub}`} replace />;
}

/**
 * Every route of the Admin Panel (/admin/*). Loaded on demand from App.jsx, so the
 * admin screens stay out of the learner's download. A section the role may not
 * open sends the user to the Admin Panel home (the API refuses it as well).
 */
export default function AdminApp() {
  const { user } = useAuth();
  const sections = ADMIN_ITEMS.filter((i) => i.render);
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route index element={<AdminDashboard />} />
        <Route path="products/:productId" element={<ProductPage />} />
        {Object.entries(PRODUCT_SECTION_REDIRECTS).map(([path, to]) => (
          <Route key={path} path={path} element={<ProductSectionRedirect {...to} />} />
        ))}
        {sections.map((item) => (
          <Route
            key={item.key}
            path={item.path.replace(/^\/admin\//, '')}
            element={item.roles.includes(user.role) ? <AdminSectionPage item={item} /> : <Navigate to="/admin" replace />}
          />
        ))}
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  );
}
