import { useState } from 'react';
import { Breadcrumb, Button, Card, Col, Collapse, Empty, List, Progress, Result, Row, Space, Spin, Tag, Typography } from 'antd';
import {
  ArrowRightOutlined, AuditOutlined, CheckCircleOutlined, CheckCircleTwoTone, LockOutlined, MessageOutlined, ReadOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../../services/api.js';
import { PageHeader, StatTile } from '../../components/ui.jsx';
import AssistantDrawer from '../../components/AssistantDrawer.jsx';
import { moduleAction, pct } from './courseNav.js';
import { groupBySection } from '../../constants/courseSections.js';

/** The module's main button: Learn / Continue / Review, Take the quiz, or Locked (Rohit, 8 Dec). */
function ModuleButton({ m, primary }) {
  const navigate = useNavigate();
  const action = moduleAction(m);
  if (action.kind === 'locked') return <Button icon={<LockOutlined />} disabled>Locked</Button>;
  if (!action.to) return null;
  return (
    // Only the module that is up next gets the filled button, so it stands out
    <Button
      type={primary ? 'primary' : 'default'}
      icon={action.kind === 'quiz' ? <AuditOutlined /> : <ReadOutlined />}
      onClick={(e) => {
        e.stopPropagation(); // the button sits in the panel header; do not fold the panel
        navigate(action.to);
      }}
    >
      {action.label}
    </Button>
  );
}

/**
 * The course's modules under their sections (doc 15, Phase 6): product learning, then sales
 * skill training. The order and the locks stay those of the whole course. A course with only
 * one section shows no section headings.
 */
function CourseSections({ view }) {
  const groups = groupBySection(view.modules);
  const firstOpenIncomplete = view.modules.find((m) => m.unlocked && !m.complete);
  if (groups.length < 2) return <ModuleList view={view} modules={view.modules} upNext={firstOpenIncomplete} />;
  return groups.map(({ section, modules }) => {
    const done = modules.filter((m) => m.complete).length;
    return (
      <section key={section.key} className="mw-course-section" aria-label={section.title}>
        <div className="mw-course-section-head">
          <div>
            <Typography.Title level={5} style={{ margin: 0 }}>{section.title}</Typography.Title>
            <Typography.Text type="secondary">{section.text}</Typography.Text>
          </div>
          <Space size={10}>
            <Typography.Text type="secondary">{done}/{modules.length} modules</Typography.Text>
            <Progress type="circle" size={34} strokeWidth={10} percent={pct(done, modules.length)} strokeColor={{ '0%': 'var(--mw-primary)', '100%': 'var(--mw-primary-hover)' }} format={() => ''} />
          </Space>
        </div>
        <ModuleList view={view} modules={modules} upNext={firstOpenIncomplete} />
      </section>
    );
  });
}

function ModuleList({ view, modules, upNext: firstOpenIncomplete }) {
  const navigate = useNavigate();
  const openHere = modules.some((m) => m.id === firstOpenIncomplete?.id);
  return (
    <Collapse
      // Re-keyed when the up-next module changes (e.g. after a quiz pass, once fresh data arrives)
      key={firstOpenIncomplete?.id || 'all-done'}
      defaultActiveKey={openHere ? [firstOpenIncomplete.id] : []}
      items={modules.map((m) => ({
        key: m.id,
        collapsible: m.unlocked ? undefined : 'disabled',
        extra: <ModuleButton m={m} primary={m.id === firstOpenIncomplete?.id} />,
        label: (
          <Space wrap>
            {m.complete ? <CheckCircleTwoTone twoToneColor="#22A05C" /> : !m.unlocked ? <LockOutlined /> : <ReadOutlined style={{ color: 'var(--mw-primary)' }} />}
            <b>{m.sort_order}. {m.title}</b>
            <Typography.Text type="secondary">{m.lessonsDone}/{m.lessonsTotal} lessons</Typography.Text>
            {m.hasQuiz && <Tag color={m.quizPassed ? 'green' : 'default'}>{m.quizPassed ? 'quiz passed' : 'quiz'}</Tag>}
            {!m.unlocked && <Typography.Text type="secondary">Finish the module before this one to open it</Typography.Text>}
          </Space>
        ),
        children: (
          <>
            {m.summary && <Typography.Paragraph type="secondary">{m.summary}</Typography.Paragraph>}
            <List
              size="small"
              dataSource={m.lessons}
              renderItem={(l) => (
                <List.Item
                  style={{ cursor: 'pointer' }}
                  onClick={() => navigate(`/learn/lessons/${l.id}`)}
                  extra={l.completed ? <Tag color="green" style={{ marginLeft: 12 }}>done</Tag> : null}
                >
                  {l.sort_order}. {l.title}
                </List.Item>
              )}
            />
            {m.hasQuiz && (
              <Space style={{ marginTop: 8 }}>
                <Button
                  type={m.lessonsDone === m.lessonsTotal && !m.quizPassed ? 'primary' : 'default'}
                  // Admins preview freely; learners open the quiz once every lesson is read
                  disabled={!view.isAdmin && m.lessonsDone < m.lessonsTotal}
                  onClick={() => navigate(`/learn/modules/${m.id}/quiz`)}
                >
                  Module quiz
                </Button>
                <Typography.Text type="secondary">
                  {m.quizPassed ? 'Passed' : m.lessonsDone === m.lessonsTotal ? 'Pass it to open the next module' : 'Opens when every lesson is read'}
                </Typography.Text>
              </Space>
            )}
          </>
        ),
      }))}
    />
  );
}

/** One course: progress, then every module with its Learn button and lessons. */
export default function CoursePage() {
  const { programId } = useParams();
  const navigate = useNavigate();
  const [assistantOpen, setAssistantOpen] = useState(false);
  const { data: view, isLoading, error } = useQuery({
    queryKey: ['learn-program', programId],
    queryFn: () => api.get(`/learn/programs/${programId}`).then((r) => r.data),
    retry: false,
  });

  if (error) {
    return <Result status="warning" title={errorMessage(error)} extra={<Button onClick={() => navigate('/learn')}>Back to the dashboard</Button>} />;
  }
  if (isLoading || !view) return <Spin />;
  const { totals } = view;
  const nextModule = view.modules.find((m) => m.unlocked && !m.complete);
  const nextAction = nextModule && moduleAction(nextModule);

  return (
    <>
      <PageHeader
        breadcrumb={<Breadcrumb style={{ marginBottom: 12 }} items={[{ title: <Link to="/learn">Dashboard</Link> }, { title: view.program.name }]} />}
        eyebrow="Course"
        title={view.program.name}
        subtitle={totals.modules ? `${totals.modules} modules · ${totals.lessons} lessons. Work through the modules in order and pass each quiz to open the next one.` : 'This course is being prepared.'}
        extra={<Button icon={<MessageOutlined />} onClick={() => setAssistantOpen(true)}>Ask the assistant</Button>}
      />
      {totals.modules === 0 ? (
        <Card><Empty description="Modules appear here once the course is published." /></Card>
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
              <div className="mw-stat mw-stat-accent">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="mw-stat-label">{nextModule ? 'Up next' : 'All modules complete'}</div>
                  <Typography.Text strong ellipsis style={{ display: 'block', color: 'var(--mw-ink)', fontSize: 15 }}>
                    {nextModule ? `${nextModule.sort_order}. ${nextModule.title}` : 'Practise with AI buyers next'}
                  </Typography.Text>
                </div>
                <Button
                  type="primary"
                  shape="circle"
                  icon={<ArrowRightOutlined />}
                  aria-label="Go on"
                  onClick={() => navigate(nextAction?.to || `/learn/programs/${programId}/roleplay`)}
                />
              </div>
            </Col>
          </Row>
          <CourseSections view={view} />
        </>
      )}
      <AssistantDrawer open={assistantOpen} onClose={() => setAssistantOpen(false)} programId={programId} />
    </>
  );
}
