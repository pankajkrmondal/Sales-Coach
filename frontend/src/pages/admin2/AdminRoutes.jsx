import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import AdminShell from './AdminShell.jsx';
import AdminHome from './AdminHome.jsx';
import Products from './Products.jsx';
import AddProduct from './AddProduct.jsx';
import ProductPage from './ProductPage.jsx';
import People from './People.jsx';
import Companies from './Companies.jsx';
import Settings from './Settings.jsx';
import ActivityLog from './ActivityLog.jsx';
import Refused from './Refused.jsx';
import NotHere from './NotHere.jsx';
import Tracks from './Tracks.jsx';

/**
 * Pages only the Super Admin may open (prototype rule: a Company Admin is refused Companies).
 * Products, product pages and Tracks stay open to a Company Admin: the server shows their own
 * company's products, read only where they may not edit (F-05, F-17, F-19).
 */
function SuperOnly({ what, children }) {
  const { user } = useAuth();
  return user.role === 'super_admin' ? children : <Refused roles={['super_admin']} what={what} />;
}

/** Addresses of the old admin that moved: a bookmark still opens the right page. */
const MOVED = {
  users: '/admin/people',
  teams: '/admin/people?tab=teams',
  activity: '/admin/activity-log',
  // No new screen yet: these stay on the classic admin
  signups: '/admin/classic/signups',
  'ai-cost': '/admin/classic/ai-cost',
};

export default function AdminRoutes() {
  return (
    <Routes>
      <Route element={<AdminShell />}>
        <Route index element={<AdminHome />} />
        <Route path="home" element={<Navigate to="/admin" replace />} />
        <Route path="products" element={<Products />} />
        <Route path="products/new" element={<AddProduct />} />
        <Route path="products/:id/*" element={<ProductPage />} />
        <Route path="tracks" element={<Tracks />} />
        <Route path="people/*" element={<People />} />
        <Route path="companies/*" element={<SuperOnly what="Companies"><Companies /></SuperOnly>} />
        <Route path="settings/*" element={<Settings />} />
        <Route path="activity-log/*" element={<ActivityLog />} />
        {Object.entries(MOVED).map(([from, to]) => (
          <Route key={from} path={`${from}/*`} element={<Navigate to={to} replace />} />
        ))}
        <Route path="*" element={<NotHere />} />
      </Route>
    </Routes>
  );
}
