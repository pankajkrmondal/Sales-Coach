import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Spin } from 'antd';
import { useAuth } from './context/AuthContext.jsx';
import { ADMIN_ROLES, REVIEW_ROLES, homePathFor } from './constants/roles.js';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import FullPageMessage from './components/FullPageMessage.jsx';
import AppLayout from './layouts/AppLayout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ChangePasswordPage from './pages/ChangePasswordPage.jsx';
import NotFound from './pages/NotFound.jsx';
import LearnerDashboard from './pages/learner/LearnerDashboard.jsx';
import CoursePage from './pages/learner/CoursePage.jsx';
import LessonPage from './pages/learner/LessonPage.jsx';
import QuizPage from './pages/learner/QuizPage.jsx';
import RoleplayHub from './pages/learner/RoleplayHub.jsx';
import Drill from './pages/learner/Drill.jsx';
import RoleplaySession from './pages/learner/RoleplaySession.jsx';
import ReadinessPage from './pages/learner/ReadinessPage.jsx';
import SalesHome from './pages/learner/sales/SalesHome.jsx';
import SalesTopic from './pages/learner/sales/SalesTopic.jsx';
import SalesMore from './pages/learner/sales/SalesMore.jsx';
import SignupPage from './pages/SignupPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import TeamReadiness from './pages/manager/TeamReadiness.jsx';
import VerifyCertificate from './pages/verify/VerifyCertificate.jsx';

// The Admin Panel is a separate bundle: learners never download it
// 8A (29 Dec 2026): RETIRED, the old admin is switched off. const AdminApp = lazy(() => import('./pages/admin/AdminApp.jsx'));
const AdminGate = lazy(() => import('./pages/admin2/AdminGate.jsx'));

// Phase 1 clickable prototype (example data only, no API calls). Development and staging builds
// only: in a production build this is null and the prototype is not bundled at all.
const PrototypeApp = import.meta.env.MODE !== 'production' ? lazy(() => import('./prototype/PrototypeApp.jsx')) : null;
// Package 5A: the sample screens, built with the real parts of src/tq. Same rule: never in production.
const SamplesApp = import.meta.env.MODE !== 'production' ? lazy(() => import('./prototype/samples/SamplesApp.jsx')) : null;

/** A saved sign-in that the server could not confirm: nobody is signed out for that. */
function ServerAway() {
  const { retry } = useAuth();
  return (
    <FullPageMessage
      title="The server cannot be reached"
      text="You are still signed in. Check your internet connection, or wait a minute, then try again."
      action="Try again"
      onAction={retry}
    />
  );
}

function RequireAuth({ roles, children }) {
  const { user, loading, unreachable } = useAuth();
  const location = useLocation();
  if (loading) return <Spin fullscreen />;
  if (!user && unreachable) return <ServerAway />;
  // Remember the page asked for, so sign-in (and a forced password change) can return to it
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  // An admin-created account (or a reset password) must choose its own password first (G1)
  if (user.must_change_password && location.pathname !== '/change-password') return <Navigate to="/change-password" state={{ from: location }} replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homePathFor(user.role)} replace />;
  return children;
}

function Home() {
  const { user, loading, unreachable } = useAuth();
  if (loading) return <Spin fullscreen />;
  if (!user && unreachable) return <ServerAway />;
  if (user?.must_change_password) return <Navigate to="/change-password" replace />;
  return <Navigate to={user ? homePathFor(user.role) : '/login'} replace />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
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
          <Route path="/learn/programs/:programId/roleplay/basics/:topicId" element={<Drill />} />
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

        {/* Admin Panel. Addresses of the old admin (/admin/classic/...) are sent on in AdminRoutes.jsx */}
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

        {/* 8A (29 Dec 2026): RETIRED, the old admin is switched off. Its files are in archive/frontend/src/pages/admin/.
        <Route
          path="/admin/classic/*"
          element={<RequireAuth roles={ADMIN_ROLES}><Suspense fallback={<Spin fullscreen />}><AdminApp /></Suspense></RequireAuth>}
        /> */}

        {SamplesApp && (
          <Route
            path="/prototype/samples/*"
            element={
              <Suspense fallback={<Spin fullscreen />}>
                <SamplesApp />
              </Suspense>
            }
          />
        )}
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
    </ErrorBoundary>
  );
}
