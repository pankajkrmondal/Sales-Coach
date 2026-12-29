import { App as AntApp, ConfigProvider } from 'antd';
import { protoTheme } from '../../tq/theme.js';
import TqScope from '../../tq/TqScope.jsx';
import AdminRoutes from './AdminRoutes.jsx';
// 8A (29 Dec 2026): RETIRED, the old admin is switched off. import AdminApp from '../admin/AdminApp.jsx';

export default function AdminGate() {
  // G-06 (28 Dec 2026): RETIRED, Product Managers work in the new admin too (P3).
  // if (user.role === ROLES.PRODUCT_MANAGER || import.meta.env.VITE_ADMIN_UI === 'classic') {
  // 8A (29 Dec 2026): RETIRED, the old admin is switched off. if (import.meta.env.VITE_ADMIN_UI === 'classic') return <AdminApp />;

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
