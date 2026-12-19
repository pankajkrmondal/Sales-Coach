import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Spin } from 'antd';
import { useAuth } from './context/AuthContext.jsx';
import { ADMIN_ROLES, REVIEW_ROLES, homePathFor } from './constants/roles.js';
import AppLayout from './layouts/AppLayout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ChangePasswordPage from './pages/ChangePasswordPage.jsx';
import NotFound from './pages/NotFound.jsx';
import LearnerDashboard from './pages/learner/LearnerDashboard.jsx';
import CoursePage from './pages/learner/CoursePage.jsx';
import LessonPage from './pages/learner/LessonPage.jsx';
import QuizPage from './pages/learner/QuizPage.jsx';
import RoleplayHub from './pages/learner/RoleplayHub.jsx';
import RoleplaySession from './pages/learner/RoleplaySession.jsx';
import ReadinessPage from './pages/learner/ReadinessPage.jsx';
import SalesHome from './pages/learner/sales/SalesHome.jsx';
import SalesTopic from './pages/learner/sales/SalesTopic.jsx';
import SalesMore from './pages/learner/sales/SalesMore.jsx';
import SignupPage from './pages/SignupPage.jsx';
import TeamReadiness from './pages/manager/TeamReadiness.jsx';
import VerifyCertificate from './pages/verify/VerifyCertificate.jsx';

// The Admin Panel is a separate bundle: learners never download it
const AdminApp = lazy(() => import('./pages/admin/AdminApp.jsx'));
const AdminGate = lazy(() => import('./pages/admin2/AdminGate.jsx'));

// Phase 1 clickable prototype (example data only, no API calls). Development and staging builds
// only: in a production build this is null and the prototype is not bundled at all.
const PrototypeApp = import.meta.env.MODE !== 'production' ? lazy(() => import('./prototype/PrototypeApp.jsx')) : null;

function RequireAuth({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spin fullscreen />;
  // Remember the page asked for, so sign-in (and a forced password change) can return to it
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  // An admin-created account (or a reset password) must choose its own password first (G1)
  if (user.must_change_password && location.pathname !== '/change-password') return <Navigate to="/change-password" state={{ from: location }} replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homePathFor(user.role)} replace />;
  return children;
}

function Home() {
  const { user, loading } = useAuth();
  if (loading) return <Spin fullscreen />;
  if (user?.must_change_password) return <Navigate to="/change-password" replace />;
  return <Navigate to={user ? homePathFor(user.role) : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      {/* Public: the certificate QR code opens this page */}
      <Route path="/verify/:code" element={<VerifyCertificate />} />
      <Route path="/change-password" element={<RequireAuth><ChangePasswordPage /></RequireAuth>} />

      <Route
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route path="/learn" element={<LearnerDashboard />} />
        <Route path="/learn/programs/:programId" element={<CoursePage />} />
        <Route path="/learn/lessons/:lessonId" element={<LessonPage />} />
        <Route path="/learn/modules/:moduleId/quiz" element={<QuizPage />} />
        <Route path="/learn/programs/:programId/roleplay" element={<RoleplayHub />} />
        <Route path="/learn/roleplay/:sessionId" element={<RoleplaySession />} />
        <Route path="/learn/programs/:programId/readiness" element={<ReadinessPage />} />
        <Route path="/learn/programs/:programId/sales" element={<SalesHome />} />
        <Route path="/learn/programs/:programId/sales/topics/:topicId/:step?" element={<SalesTopic />} />
        <Route path="/learn/programs/:programId/sales/more/:categoryId" element={<SalesMore />} />
        <Route
          path="/manager"
          element={
            <RequireAuth roles={REVIEW_ROLES}>
              <TeamReadiness />
            </RequireAuth>
          }
        />
      </Route>

      {/* Admin Panel: gate to new TrainIQ shell or old screens by role */}
      <Route
        path="/admin/*"
        element={
          <RequireAuth roles={ADMIN_ROLES}>
            <Suspense fallback={<Spin fullscreen />}>
              <AdminGate />
            </Suspense>
          </RequireAuth>
        }
      />

      {/* Old admin screens at /admin/classic for Product Managers and legacy access */}
      <Route
        path="/admin/classic/*"
        element={
          <RequireAuth roles={ADMIN_ROLES}>
            <Suspense fallback={<Spin fullscreen />}>
              <AdminApp />
            </Suspense>
          </RequireAuth>
        }
      />

      {PrototypeApp && (
        <Route
          path="/prototype/*"
          element={
            <Suspense fallback={<Spin fullscreen />}>
              <PrototypeApp />
            </Suspense>
          }
        />
      )}

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
