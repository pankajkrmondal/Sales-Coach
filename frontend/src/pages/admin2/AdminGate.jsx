import { App as AntApp, ConfigProvider } from 'antd';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROLES } from '../../constants/roles.js';
import { protoTheme } from '../../tq/theme.js';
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
      {/* Pop-ups and messages in the TrainIQ look, as in the prototype */}
      <ConfigProvider theme={protoTheme}>
        {/* tq-app as in PrototypeApp: line height, link colour and underline, the page glow */}
        <AntApp className="tq-app">
          <AdminRoutes />
        </AntApp>
      </ConfigProvider>
    </TqScope>
  );
}
