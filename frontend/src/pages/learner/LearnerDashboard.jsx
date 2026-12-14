import { Alert, Button, Card, Col, Empty, Progress, Row, Space, Spin, Typography } from 'antd';
import {
  ArrowRightOutlined, AuditOutlined, CheckCircleOutlined, PhoneOutlined,
  ReadOutlined, SafetyCertificateOutlined, TrophyOutlined,
} from '@ant-design/icons';
import { IconTile, StatTile } from '../../components/ui.jsx';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import api from '../../services/api.js';
import { pct } from './courseNav.js';
import { groupBySection } from '../../constants/courseSections.js';

const PATH = [
  { icon: <ReadOutlined />, color: 'violet', title: 'Learn the product', text: 'Product learning, then sales skill training.' },
  { icon: <AuditOutlined />, color: 'blue', title: 'Pass each quiz', text: 'Score 80% to open the next module.' },
  { icon: <PhoneOutlined />, color: 'cyan', title: 'Practise selling', text: 'Roleplay calls with AI buyers.' },
  { icon: <TrophyOutlined />, color: 'amber', title: 'Certification', text: 'A scored call on six sales skills.' },
  { icon: <SafetyCertificateOutlined />, color: 'green', title: 'Certificate', text: 'Shareable, with QR verification.' },
];

/** Progress per section (doc 15, Phase 6), shown only when the course has both sections. */
function SectionProgress({ modules }) {
  const groups = groupBySection(modules);
  if (groups.length < 2) return null;
  return (
    <div className="mw-section-progress">
      {groups.map(({ section, modules: list }) => {
        const done = list.filter((m) => m.complete).length;
        return (
          <div key={section.key}>
            <div className="mw-section-progress-label">
              <span>{section.title}</span>
              <Typography.Text type="secondary">{done}/{list.length} modules</Typography.Text>
            </div>
            <Progress percent={pct(done, list.length)} showInfo={false} size="small" strokeColor={{ '0%': 'var(--mw-primary)', '100%': 'var(--mw-primary-hover)' }} />
          </div>
        );
      })}
    </div>
  );
}

/** One course on the dashboard: progress, what is next, and the way into the course page. */
function ProgramCard({ programId }) {
  const navigate = useNavigate();
  const { data: view, isLoading } = useQuery({
    queryKey: ['learn-program', programId],
    queryFn: () => api.get(`/learn/programs/${programId}`).then((r) => r.data),
  });
  if (isLoading || !view) return <Spin />;
  const { totals } = view;
  const next = view.modules.find((m) => m.unlocked && !m.complete)?.lessons.find((l) => !l.completed);

  return (
    <Card style={{ marginBottom: 24 }} styles={{ body: { padding: 28 } }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start', marginBottom: 24 }}>
        <Space size={16} align="start">
          <IconTile icon={<ReadOutlined />} color="violet" />
          <div>
            <Typography.Title level={4} style={{ margin: 0 }}>{view.program.name}</Typography.Title>
            <Typography.Text type="secondary">
              {totals.modules ? `${totals.modules} modules · ${totals.lessons} lessons` : 'Course being prepared'}
            </Typography.Text>
          </div>
        </Space>
        <Space wrap>
          <Button type="primary" icon={<ReadOutlined />} onClick={() => navigate(`/learn/programs/${programId}`)}>Open course</Button>
          <Button icon={<PhoneOutlined />} onClick={() => navigate(`/learn/programs/${programId}/roleplay`)}>Roleplay</Button>
          <Button icon={<TrophyOutlined />} onClick={() => navigate(`/learn/programs/${programId}/readiness`)}>Certificate</Button>
        </Space>
      </div>
      {totals.modules === 0 ? (
        <Empty description="Modules appear here once the course is published." />
      ) : (
        <>
          <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
            <Col xs={24} md={8}>
              <div className="mw-stat">
                <Progress type="circle" size={64} strokeWidth={9} percent={pct(totals.modulesComplete, totals.modules)} strokeColor={{ '0%': 'var(--mw-primary)', '100%': 'var(--mw-primary-hover)' }} />
                <div>
                  <div className="mw-stat-value" style={{ fontSize: 22 }}>{totals.modulesComplete}/{totals.modules}</div>
                  <div className="mw-stat-label">Modules complete</div>
                </div>
              </div>
            </Col>
            <Col xs={24} md={8}>
              <StatTile icon={<CheckCircleOutlined />} color="green" value={`${totals.lessonsComplete}/${totals.lessons}`} label="Lessons read" />
            </Col>
            <Col xs={24} md={8}>
              {next ? (
                <div className="mw-stat mw-stat-accent">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="mw-stat-label">{totals.lessonsComplete ? 'Up next' : 'Start here'}</div>
                    <Typography.Text strong ellipsis style={{ display: 'block', color: 'var(--mw-ink)', fontSize: 15 }}>{next.title}</Typography.Text>
                  </div>
                  <Button type="primary" shape="circle" icon={<ArrowRightOutlined />} onClick={() => navigate(`/learn/lessons/${next.id}`)} aria-label={`Open ${next.title}`} />
                </div>
              ) : (
                <StatTile icon={<TrophyOutlined />} color="amber" value="Done" label="All lessons read" />
              )}
            </Col>
          </Row>
          <SectionProgress modules={view.modules} />
        </>
      )}
    </Card>
  );
}

/** Learner home: path to certification, courses with progress and the module tree. */
export default function LearnerDashboard() {
  const { user } = useAuth();
  const pending = user.status === 'pending';
  const { data: programs, isLoading } = useQuery({
    queryKey: ['learn-programs'],
    queryFn: () => api.get('/learn/programs').then((r) => r.data.programs),
    enabled: !pending,
  });

  const firstName = (user.name || '').split(' ')[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <>
      <section className="mw-hero">
        <div className="mw-eyebrow">{greeting}</div>
        <h1>
          Hi {firstName}, let’s get you <span className="mw-gradient-text">sales ready</span>
        </h1>
        <p>Learn the product, pass each quiz, practise with AI buyers and earn a certificate your customers can verify.</p>
      </section>

      {pending && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 24, borderRadius: 14 }}
          message="Your account is waiting for approval"
          description="An administrator will approve your account soon. Training opens after approval."
        />
      )}

      <div className="mw-eyebrow" style={{ marginBottom: 12 }}>Your path to certification</div>
      <Row gutter={[16, 16]} style={{ marginBottom: 32 }}>
        {PATH.map((s, i) => (
          <Col key={s.title} flex="1 1 200px">
            <div className="mw-step">
              <span className="mw-step-num">0{i + 1}</span>
              <IconTile icon={s.icon} color={s.color} />
              <h4>{s.title}</h4>
              <p>{s.text}</p>
            </div>
          </Col>
        ))}
      </Row>

      {!pending && isLoading && <Spin />}
      {!pending && programs?.length === 0 && (
        <Card><Empty description="You are not enrolled in a course yet. Ask your administrator." /></Card>
      )}
      {programs?.length > 0 && <div className="mw-eyebrow" style={{ marginBottom: 12 }}>Your courses</div>}
      {programs?.map((p) => <ProgramCard key={p.id} programId={p.id} />)}
    </>
  );
}
