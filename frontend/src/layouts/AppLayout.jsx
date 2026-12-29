import { Tag } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOutlined, CheckCircleFilled, CodeSandboxOutlined, HomeOutlined, LockOutlined, MessageOutlined, SafetyCertificateOutlined, TeamOutlined,
} from '@ant-design/icons';
import { useAuth } from '../context/AuthContext.jsx';
import { ProgramProvider, useCurrentProgram } from '../context/ProgramContext.jsx';
import api from '../services/api.js';
import { ADMIN_ROLES, REVIEW_ROLES } from '../constants/roles.js';
import SidebarShell, { AdminPortalIcon, PortalSwitch } from './SidebarShell.jsx';
import { useSales } from '../pages/learner/sales/useSales.js';

/** Which sidebar entry an address belongs to. */
function sectionFor(pathname) {
  if (pathname === '/learn' || pathname === '/learn/') return 'home';
  if (/\/roleplay(\/|$)/.test(pathname)) return 'practise';
  if (/\/sales(\/|$)/.test(pathname)) return 'sales';
  if (/\/readiness\/?$/.test(pathname)) return 'certification';
  if (pathname.startsWith('/learn')) return 'learn';
  if (pathname.startsWith('/manager')) return 'team';
  return '';
}

// G-07 (23 Dec 2026). RETIRED: sales: 'Sales training'
const TITLES = { home: 'Home', learn: 'Product learning', sales: 'Sales learning', practise: 'Practise', certification: 'Certification', team: 'Team readiness' };

/**
 * Menu label with a mark on the right: a lock while the stage is closed, a tick once it is done,
 * or a count such as "3 of 5" (G-07: Sales learning while the learner is on it).
 */
function navLabel(text, mark) {
  return (
    <span className="mw-nav-label">
      <span>{text}</span>
      {mark === 'locked' && <LockOutlined className="mw-nav-mark" aria-label="locked" />}
      {mark === 'done' && <CheckCircleFilled className="mw-nav-mark done" aria-label="done" />}
      {mark && mark !== 'locked' && mark !== 'done' && <span className="mw-nav-count">{mark}</span>}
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

  // Same queries as the course pages, so the stage marks follow progress without an extra request
  const sales = useSales(programId);
  const { view } = sales;
  const courseDone = sales.learning.complete;
  const salesNeeded = sales.available && !sales.complete;
  const admin = !!view?.isAdmin;
  // Practise opens when Product learning and (where there is one) Sales training are finished
  const practiceOpen = admin || view?.program?.settings?.practice_requires_course === false || (courseDone && !salesNeeded);

  // P11 (29 Dec 2026): certification also waits for Practise; the server decides (same query as Home and Certification)
  const { data: readiness } = useQuery({
    queryKey: ['readiness', programId],
    queryFn: () => api.get(`/learn/programs/${programId}/readiness`).then((r) => r.data),
    enabled: !!programId && !!view && !admin,
  });
  const certificationOpen = readiness?.certification ? readiness.certification.open : courseDone && !salesNeeded;

  const paths = {
    home: '/learn',
    learn: programId && `/learn/programs/${programId}`,
    sales: programId && `/learn/programs/${programId}/sales`,
    practise: programId && `/learn/programs/${programId}/roleplay`,
    certification: programId && `/learn/programs/${programId}/readiness`,
    team: '/manager',
  };
  const training = [
    { key: 'home', icon: <HomeOutlined />, label: navLabel('Home') },
    ...(programId
      ? [
          // G-07 (23 Dec 2026): one Learning group with its two parts (Antd submenu; the arrow folds it).
          // RETIRED: Product learning and Sales training were two entries of their own:
          // { key: 'learn', icon: <BookOutlined />, label: navLabel('Product learning', view && courseDone ? 'done' : null) },
          // ...(sales.available ? [{ key: 'sales', icon: <AimOutlined />, label: navLabel('Sales training', sales.complete ? 'done' : !sales.open ? 'locked' : null) }] : []),
          {
            key: 'g-learning',
            icon: <BookOutlined />,
            label: navLabel('Learning', view && courseDone && (!sales.available || sales.complete) ? 'done' : null),
            children: [
              { key: 'learn', label: navLabel('Product learning', view && courseDone ? 'done' : null) },
              ...(sales.available
                ? [{
                    key: 'sales',
                    label: navLabel(
                      'Sales learning',
                      // The topic count is on the Sales learning page, not repeated here.
                      // RETIRED: sales.complete ? 'done' : !sales.open ? 'locked' : sales.state ? `${sales.state.doneCount} of ${sales.state.total}` : null,
                      sales.complete ? 'done' : !sales.open ? 'locked' : null,
                    ),
                  }]
                : []),
            ],
          },
          { key: 'practise', icon: <MessageOutlined />, label: navLabel('Practise', view && !practiceOpen ? 'locked' : null) },
          { key: 'certification', icon: <SafetyCertificateOutlined />, label: navLabel('Certification', view && !admin && !certificationOpen ? 'locked' : null) },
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
      defaultOpenKeys={['g-learning']}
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
