import { Tag } from 'antd';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BookOutlined, CheckCircleFilled, CodeSandboxOutlined, HomeOutlined, LockOutlined, MessageOutlined, SafetyCertificateOutlined, TeamOutlined,
} from '@ant-design/icons';
import { useAuth } from '../context/AuthContext.jsx';
import { ProgramProvider, useCurrentProgram } from '../context/ProgramContext.jsx';
import { ADMIN_ROLES, REVIEW_ROLES } from '../constants/roles.js';
import api from '../services/api.js';
import SidebarShell, { AdminPortalIcon, PortalSwitch } from './SidebarShell.jsx';

/** Which sidebar entry an address belongs to. */
function sectionFor(pathname) {
  if (pathname === '/learn' || pathname === '/learn/') return 'home';
  if (/\/roleplay(\/|$)/.test(pathname)) return 'practise';
  if (/\/readiness\/?$/.test(pathname)) return 'certification';
  if (pathname.startsWith('/learn')) return 'learn';
  if (pathname.startsWith('/manager')) return 'team';
  return '';
}

const TITLES = { home: 'Home', learn: 'Learn', practise: 'Practise', certification: 'Certification', team: 'Team readiness' };

/** Menu label with a mark on the right: a lock while the stage is closed, a tick once it is done. */
function navLabel(text, mark) {
  return (
    <span className="mw-nav-label">
      <span>{text}</span>
      {mark === 'locked' && <LockOutlined className="mw-nav-mark" aria-label="locked" />}
      {mark === 'done' && <CheckCircleFilled className="mw-nav-mark done" aria-label="done" />}
    </span>
  );
}

/** Learner portal: Home, Learn, Practise, Certification and (for managers) the team view. */
function LearnerShell() {
  const { user } = useAuth();
  const { programId } = useCurrentProgram();
  const navigate = useNavigate();
  const location = useLocation();
  const section = sectionFor(location.pathname);

  // Same query as the course pages, so the stage marks follow progress without an extra request
  const { data: view } = useQuery({
    queryKey: ['learn-program', programId],
    queryFn: () => api.get(`/learn/programs/${programId}`).then((r) => r.data),
    enabled: Boolean(programId),
  });
  const totals = view?.totals;
  const courseDone = !!totals && totals.modules > 0 && totals.modulesComplete === totals.modules;
  const admin = !!view?.isAdmin;
  const practiceOpen = admin || view?.program?.settings?.practice_requires_course === false || courseDone;

  const paths = {
    home: '/learn',
    learn: programId && `/learn/programs/${programId}`,
    practise: programId && `/learn/programs/${programId}/roleplay`,
    certification: programId && `/learn/programs/${programId}/readiness`,
    team: '/manager',
  };
  const training = [
    { key: 'home', icon: <HomeOutlined />, label: navLabel('Home') },
    ...(programId
      ? [
          { key: 'learn', icon: <BookOutlined />, label: navLabel('Learn', view && courseDone ? 'done' : null) },
          { key: 'practise', icon: <MessageOutlined />, label: navLabel('Practise', view && !practiceOpen ? 'locked' : null) },
          { key: 'certification', icon: <SafetyCertificateOutlined />, label: navLabel('Certification', view && !admin && !courseDone ? 'locked' : null) },
        ]
      : []),
  ];
  const items = [
    { key: 'g-training', type: 'group', label: 'Your training', children: training },
    ...(REVIEW_ROLES.includes(user.role)
      ? [{ key: 'g-team', type: 'group', label: 'Your team', children: [{ key: 'team', icon: <TeamOutlined />, label: 'Team readiness' }] }]
      : []),
  ];

  return (
    <SidebarShell
      items={items}
      selectedKey={section}
      onSelect={(key) => paths[key] && navigate(paths[key])}
      title={TITLES[section] || ''}
      context={view?.program?.name ? { icon: <CodeSandboxOutlined />, label: view.program.name } : null}
      footer={(
        <>
          {user.status === 'pending' && <Tag color="orange" style={{ borderRadius: 999, margin: 0 }}>Waiting for approval</Tag>}
          {ADMIN_ROLES.includes(user.role) && <PortalSwitch icon={<AdminPortalIcon />} label="Admin Panel" to="/admin" />}
        </>
      )}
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
