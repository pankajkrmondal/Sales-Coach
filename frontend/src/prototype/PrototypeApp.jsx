import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { App as AntApp, ConfigProvider } from 'antd';
// Fonts ship with the prototype (Google Fonts is too slow on some networks)
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
import { protoTheme } from './theme.js';
import { ProtoProvider } from './store.jsx';
import { PRODUCT_NAME } from './data.js';
import ProtoShell, { Allow } from './ProtoShell.jsx';
import Start from './pages/Start.jsx';
import AdminHome from './pages/AdminHome.jsx';
import Products from './pages/Products.jsx';
import AddProduct from './pages/AddProduct.jsx';
import ProductPage from './pages/ProductPage.jsx';
import People from './pages/People.jsx';
import Companies from './pages/Companies.jsx';
import ActivityLog from './pages/ActivityLog.jsx';
import ActivityDetail from './pages/ActivityDetail.jsx';
import Tracks from './pages/Tracks.jsx';
import TrackSettings from './pages/TrackSettings.jsx';
import Settings from './pages/Settings.jsx';
import LearnerHome from './pages/learner/LearnerHome.jsx';
import Lesson from './pages/learner/Lesson.jsx';
import Quiz from './pages/learner/Quiz.jsx';
import Practise from './pages/learner/Practise.jsx';
import Drill from './pages/learner/Drill.jsx';
import RoleplayRoom from './pages/learner/RoleplayRoom.jsx';
import Certification from './pages/learner/Certification.jsx';
import SalesTraining from './pages/learner/SalesTraining.jsx';
import SalesTopic from './pages/learner/SalesTopic.jsx';
import SalesBeta from './pages/learner/SalesBeta.jsx';
import './tq.css';

/**
 * Phase 1 prototype: the three roles (Super Admin, Company Admin, User) click through the
 * approved screens with shared example data. Open /prototype in development or staging.
 * It is not part of production builds (see App.jsx) and never calls the API.
 */
const SUPER = ['super_admin'];
const ADMINS = ['super_admin', 'company_admin'];
const BETA = ['sales_manager', 'product_manager'];

export default function PrototypeApp() {
  useEffect(() => {
    const previous = document.title;
    document.title = `${PRODUCT_NAME} · prototype`;
    // The look is scoped to .tq on <body>, so pop-ups (added at the end of <body>) get it too
    document.body.classList.add('tq');
    return () => {
      document.title = previous;
      document.body.classList.remove('tq');
    };
  }, []);

  return (
    <ConfigProvider theme={protoTheme}>
      <AntApp className="tq-app">
        <ProtoProvider>
          <Routes>
            <Route index element={<Start />} />
            <Route element={<ProtoShell />}>
              <Route path="admin" element={<Allow roles={ADMINS} what="the admin home"><AdminHome /></Allow>} />
              <Route path="admin/products" element={<Allow roles={SUPER} what="Products"><Products /></Allow>} />
              <Route path="admin/products/new" element={<Allow roles={SUPER} what="Add a product"><AddProduct /></Allow>} />
              <Route path="admin/products/:productId" element={<Allow roles={SUPER} what="a product page"><ProductPage /></Allow>} />
              <Route path="admin/people" element={<Allow roles={ADMINS} what="People"><People /></Allow>} />
              <Route path="admin/companies" element={<Allow roles={SUPER} what="Companies"><Companies /></Allow>} />
              <Route path="admin/tracks" element={<Allow roles={SUPER} what="Tracks"><Tracks /></Allow>} />
              <Route path="admin/tracks/:trackId" element={<Allow roles={SUPER} what="a track"><TrackSettings /></Allow>} />
              <Route path="admin/activity" element={<Allow roles={ADMINS} what="the Activity log"><ActivityLog /></Allow>} />
              <Route path="admin/activity/:entryId" element={<Allow roles={ADMINS} what="the Activity log"><ActivityDetail /></Allow>} />
              <Route path="admin/settings" element={<Allow roles={ADMINS} what="Settings"><Settings /></Allow>} />
              <Route path="learn" element={<LearnerHome />} />
              <Route path="learn/lesson/:n/:i" element={<Lesson />} />
              <Route path="learn/quiz/:n" element={<Quiz />} />
              <Route path="learn/sales" element={<SalesTraining />} />
              <Route path="learn/sales/calling" element={<SalesBeta id="calling" />} />
              <Route path="learn/sales/emails" element={<SalesBeta id="emails" />} />
              <Route path="learn/sales/:topicId/:step" element={<SalesTopic />} />
              <Route path="learn/practise" element={<Practise />} />
              {/* G-07: a drill of Practise the basics */}
              <Route path="learn/practise/basics/:topicId" element={<Drill />} />
              {/* G-07: a practice conversation with one role's buyer */}
              <Route path="learn/practise/role/:roleId" element={<RoleplayRoom />} />
              <Route path="learn/certification" element={<Certification />} />
              {/* "My progress" was folded into Home and the stage pages (Design v2) */}
              <Route path="learn/progress" element={<Navigate to="/prototype/learn" replace />} />
              <Route path="beta" element={<Allow roles={BETA} what="the Beta settings"><Settings beta /></Allow>} />
              <Route path="*" element={<Navigate to="/prototype" replace />} />
            </Route>
          </Routes>
        </ProtoProvider>
      </AntApp>
    </ConfigProvider>
  );
}
