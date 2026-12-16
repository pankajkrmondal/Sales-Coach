import { useAuth } from '../../context/AuthContext.jsx';
import { ROLES } from '../../constants/roles.js';
import TqScope from '../../tq/TqScope.jsx';
import AdminRoutes from './AdminRoutes.jsx';
import AdminApp from '../admin/AdminApp.jsx';

export default function AdminGate() {
  const { user } = useAuth();

  if (user.role === ROLES.PRODUCT_MANAGER || import.meta.env.VITE_ADMIN_UI === 'classic') {
    return <AdminApp />;
  }

  return (
    <TqScope>
      <AdminRoutes />
    </TqScope>
  );
}
