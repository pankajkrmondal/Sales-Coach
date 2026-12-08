import { Tag } from 'antd';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AppstoreOutlined, PhoneOutlined, ReadOutlined, TeamOutlined, TrophyOutlined } from '@ant-design/icons';
import { useAuth } from '../context/AuthContext.jsx';
import { ProgramProvider, useCurrentProgram } from '../context/ProgramContext.jsx';
import { ADMIN_ROLES, REVIEW_ROLES } from '../constants/roles.js';
import SidebarShell, { AdminPortalIcon, PortalSwitch } from './SidebarShell.jsx';

/** Which sidebar entry an address belongs to. */
function sectionFor(pathname) {
  if (pathname === '/learn' || pathname === '/learn/') return 'dashboard';
  if (/\/roleplay(\/|$)/.test(pathname)) return 'roleplay';
  if (/\/readiness\/?$/.test(pathname)) return 'readiness';
  if (pathname.startsWith('/learn')) return 'course';
  if (pathname.startsWith('/manager')) return 'team';
  return '';
}

const TITLES = {
  dashboard: 'Dashboard',
  course: 'My course',
  roleplay: 'Roleplay practice',
  readiness: 'Readiness and certificate',
  team: 'Team readiness',
};

/** Learner portal: learning, roleplay, readiness and (for managers) the team view. */
function LearnerShell() {
  const { user } = useAuth();
  const { programId } = useCurrentProgram();
  const navigate = useNavigate();
  const location = useLocation();
  const section = sectionFor(location.pathname);

  // Course links need a course; they are hidden until the learner has one
  const paths = {
    dashboard: '/learn',
    course: programId && `/learn/programs/${programId}`,
    roleplay: programId && `/learn/programs/${programId}/roleplay`,
    readiness: programId && `/learn/programs/${programId}/readiness`,
    team: '/manager',
  };
  const items = [
    { key: 'dashboard', icon: <AppstoreOutlined />, label: 'Dashboard' },
    ...(programId
      ? [
          { key: 'course', icon: <ReadOutlined />, label: 'My course' },
          { key: 'roleplay', icon: <PhoneOutlined />, label: 'Roleplay practice' },
          { key: 'readiness', icon: <TrophyOutlined />, label: 'Readiness' },
        ]
      : []),
    ...(REVIEW_ROLES.includes(user.role)
      ? [{ type: 'divider' }, { key: 'team', icon: <TeamOutlined />, label: 'Team' }]
      : []),
  ];

  return (
    <SidebarShell
      items={items}
      selectedKey={section}
      onSelect={(key) => paths[key] && navigate(paths[key])}
      title={TITLES[section] || ''}
      topbarExtra={
        <>
          {user.status === 'pending' && <Tag color="orange" style={{ borderRadius: 999 }}>Waiting for approval</Tag>}
          {ADMIN_ROLES.includes(user.role) && <PortalSwitch icon={<AdminPortalIcon />} label="Admin Panel" to="/admin" />}
        </>
      }
    >
      <Outlet />
    </SidebarShell>
  );
}

export default function AppLayout() {
  return (
    <ProgramProvider>
      <LearnerShell />
    </ProgramProvider>
  );
}
