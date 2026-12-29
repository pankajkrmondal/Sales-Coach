import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { ORG_ADMIN_ROLES } from '../../constants/roles.js';
import AdminShell from './AdminShell.jsx';
import AdminHome from './AdminHome.jsx';
import Products from './Products.jsx';
import AddProduct from './AddProduct.jsx';
import ProductPage from './ProductPage.jsx';
import People from './People.jsx';
import Companies from './Companies.jsx';
import Settings from './Settings.jsx';
import AiCost from './AiCost.jsx';
import ActivityLog from './ActivityLog.jsx';
import Refused from './Refused.jsx';
import NotHere from './NotHere.jsx';
import Tracks from './Tracks.jsx';
import { newAddress } from './oldAddresses.js';

/**
 * Pages only the Super Admin may open (prototype rule: a Company Admin is refused Companies).
 * Products, product pages and Tracks stay open to a Company Admin: the server shows their own
 * company's products, read only where they may not edit (F-05, F-17, F-19).
 */
function SuperOnly({ what, children }) {
  const { user } = useAuth();
  return user.role === 'super_admin' ? children : <Refused roles={['super_admin']} what={what} />;
}

/** Pages for a whole company: a Product Manager looks after products only, as on the server (orgAdmins). */
function OrgAdmins({ what, children }) {
  const { user } = useAuth();
  return ORG_ADMIN_ROLES.includes(user.role) ? children : <Refused roles={['company_admin', 'super_admin']} what={what} />;
}

/** Addresses of the old admin that moved: a bookmark still opens the right page. */
const MOVED = {
  users: '/admin/people',
  teams: '/admin/people?tab=teams',
  activity: '/admin/activity-log',
  // 8A (29 Dec 2026): RETIRED, the old admin is switched off. signups: '/admin/classic/signups',
  signups: '/admin/people?status=pending',
  // G-06 (28 Dec 2026): RETIRED, the new admin has its own page (AiCost.jsx). 'ai-cost': '/admin/classic/ai-cost',
};

/** 8A: every address of the old admin opens its new page. */
function OldAddress() {
  const { '*': path } = useParams();
  const { search } = useLocation();
  return <Navigate to={newAddress(path, search)} replace />;
}

export default function AdminRoutes() {
  return (
    <Routes>
      <Route element={<AdminShell />}>
        <Route index element={<AdminHome />} />
        <Route path="home" element={<Navigate to="/admin" replace />} />
        <Route path="products" element={<Products />} />
        <Route path="products/new" element={<OrgAdmins what="Add a product"><AddProduct /></OrgAdmins>} />
        <Route path="products/:id/*" element={<ProductPage />} />
        <Route path="tracks" element={<Tracks />} />
        <Route path="people/*" element={<OrgAdmins what="People"><People /></OrgAdmins>} />
        <Route path="companies/*" element={<SuperOnly what="Companies"><Companies /></SuperOnly>} />
        <Route path="ai-cost/*" element={<SuperOnly what="AI cost"><AiCost /></SuperOnly>} />
        <Route path="settings/*" element={<OrgAdmins what="Settings"><Settings /></OrgAdmins>} />
        <Route path="activity-log/*" element={<OrgAdmins what="Activity log"><ActivityLog /></OrgAdmins>} />
        {Object.entries(MOVED).map(([from, to]) => (
          <Route key={from} path={`${from}/*`} element={<Navigate to={to} replace />} />
        ))}
        <Route path="classic/*" element={<OldAddress />} />
        <Route path="*" element={<NotHere />} />
      </Route>
    </Routes>
  );
}
