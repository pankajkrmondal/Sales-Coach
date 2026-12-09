import { useState } from 'react';
import { Alert, App, Breadcrumb, Button, Card, Col, Divider, List, Progress, Result, Row, Space, Spin, Tag, Typography } from 'antd';
import {
  ArrowLeftOutlined, ArrowRightOutlined, AuditOutlined, CheckCircleFilled, CheckOutlined, LockOutlined, MessageOutlined, ReadOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../../services/api.js';
import Markdown from '../../components/Markdown.jsx';
import AssistantDrawer from '../../components/AssistantDrawer.jsx';
import SourceLink from '../../components/SourceLink.jsx';
import { useRememberProgram } from '../../context/ProgramContext.jsx';
import { coursePath, moduleAction, pct } from './courseNav.js';
import { groupBySection, sectionOf } from '../../constants/courseSections.js';

/**
 * Side panel of the lesson page (Sachin, 8 Dec: "side information, main information"):
 * this module's lessons and quiz, then every module of the course.
 */
function LessonSidePanel({ programId, moduleId, lessonId }) {
  const navigate = useNavigate();
  const { data: view } = useQuery({
    queryKey: ['learn-program', programId],
    queryFn: () => api.get(`/learn/programs/${programId}`).then((r) => r.data),
  });
  if (!view) return <Card size="small" loading className="mw-lesson-side" />;
  const mod = view.modules.find((m) => m.id === moduleId);
  if (!mod) return null;
  const allRead = mod.lessonsTotal > 0 && mod.lessonsDone === mod.lessonsTotal;

  return (
    <Card size="small" className="mw-lesson-side" styles={{ body: { padding: 16 } }}>
      <Link to={coursePath(programId)} className="mw-side-back"><ArrowLeftOutlined /> Course overview</Link>
      <div className="mw-eyebrow" style={{ marginBottom: 4 }}>
        Module {mod.sort_order}{groupBySection(view.modules).length > 1 ? ` · ${sectionOf(mod.kind).title}` : ''}
      </div>
      <div className="mw-side-title">{mod.title}</div>
      <Progress
        percent={pct(mod.lessonsDone, mod.lessonsTotal)}
        size="small"
        format={() => `${mod.lessonsDone}/${mod.lessonsTotal}`}
        strokeColor={{ '0%': 'var(--mw-primary)', '100%': 'var(--mw-primary-hover)' }}
      />
      <ul className="mw-side-list">
        {mod.lessons.map((l) => (
          <li key={l.id}>
            <button
              type="button"
              className={`mw-side-item${l.id === lessonId ? ' active' : ''}`}
              aria-current={l.id === lessonId ? 'page' : undefined}
              onClick={() => navigate(`/learn/lessons/${l.id}`)}
            >
              {l.completed ? <CheckCircleFilled className="done" /> : <span className="mw-side-dot" />}
              <span>{l.sort_order}. {l.title}</span>
            </button>
          </li>
        ))}
        {mod.hasQuiz && (
          <li>
            <button
              type="button"
              className="mw-side-item"
              disabled={!allRead}
              title={allRead ? undefined : 'Opens when every lesson is read'}
              onClick={() => navigate(`/learn/modules/${mod.id}/quiz`)}
            >
              {mod.quizPassed ? <CheckCircleFilled className="done" /> : <AuditOutlined />}
              <span>Module quiz{mod.quizPassed ? ' (passed)' : ''}</span>
            </button>
          </li>
        )}
      </ul>

      <Divider style={{ margin: '14px 0 10px' }} />
      {/* Grouped by section (doc 15, Phase 6); one section keeps the single "All modules" list */}
      {(() => {
        const groups = groupBySection(view.modules);
        return groups.map(({ section, modules }) => (
          <div key={section.key}>
            <div className="mw-side-sub">{groups.length > 1 ? section.title : 'All modules'}</div>
            <ul className="mw-side-list compact">
              {modules.map((m) => {
                const action = moduleAction(m);
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      className={`mw-side-item${m.id === moduleId ? ' active' : ''}`}
                      disabled={!action.to}
                      title={action.kind === 'locked' ? 'Finish the module before this one to open it' : undefined}
                      onClick={() => navigate(action.to)}
                    >
                      {m.complete ? <CheckCircleFilled className="done" /> : !m.unlocked ? <LockOutlined /> : <ReadOutlined />}
                      <span>{m.sort_order}. {m.title}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ));
      })()}
    </Card>
  );
}

/** Lesson player (doc 09 step 3.1): side panel with the course, and the lesson itself. */
export default function LessonPage() {
  const { lessonId } = useParams();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [assistantOpen, setAssistantOpen] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ['learn-lesson', lessonId],
    queryFn: () => api.get(`/learn/lessons/${lessonId}`).then((r) => r.data),
    retry: false,
  });
  useRememberProgram(data?.program?.id);
  const complete = useMutation({
    mutationFn: () => api.post(`/learn/lessons/${lessonId}/complete`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['learn-program'] });
      const fresh = await queryClient.fetchQuery({
        queryKey: ['learn-lesson', lessonId],
        queryFn: () => api.get(`/learn/lessons/${lessonId}`).then((r) => r.data),
      });
      if (fresh.next) navigate(`/learn/lessons/${fresh.next.id}`);
      else message.success('Lesson complete');
    },
    onError: (err) => message.error(errorMessage(err)),
  });

  if (isLoading) return <Spin />;
  if (error) {
    return <Result status="warning" title={errorMessage(error)} extra={<Button onClick={() => navigate('/learn')}>Back to the dashboard</Button>} />;
  }
  const { lesson, module, program, prev, next } = data;

  return (
    <>
      <Breadcrumb
        style={{ marginBottom: 12 }}
        items={[
          { title: <Link to="/learn">Dashboard</Link> },
          { title: <Link to={coursePath(program.id)}>{program.name}</Link> },
          { title: `${module.sort_order}. ${module.title}` },
          { title: lesson.title },
        ]}
      />
      <Row gutter={[20, 20]}>
        {/* Below lg the lesson comes first and the course panel follows it */}
        <Col xs={{ span: 24, order: 2 }} lg={{ span: 7, order: 1 }} xxl={6}>
          <LessonSidePanel programId={program.id} moduleId={module.id} lessonId={lesson.id} />
        </Col>
        <Col xs={{ span: 24, order: 1 }} lg={{ span: 17, order: 2 }} xxl={18}>
          <Card
            className="mw-lesson-card"
            title={
              <Space wrap>
                <span>{lesson.title}</span>
                {lesson.completed && <Tag color="green">done</Tag>}
              </Space>
            }
            extra={<Button icon={<MessageOutlined />} onClick={() => setAssistantOpen(true)}>Ask about this module</Button>}
          >
            <div style={{ maxWidth: 760 }}>
              <Markdown>{lesson.content_md}</Markdown>
            </div>
            {lesson.key_points?.length > 0 && (
              <Alert
                type="info"
                style={{ margin: '16px 0', maxWidth: 760 }}
                message="Remember"
                description={<List size="small" split={false} dataSource={lesson.key_points} renderItem={(k) => <List.Item style={{ padding: '2px 0' }}>• {k}</List.Item>} />}
              />
            )}
            {lesson.source_refs?.length > 0 && (
              <Typography.Paragraph type="secondary" style={{ fontSize: 13 }}>
                Sources:{' '}
                {lesson.source_refs.map((r, i) => (
                  <span key={r.url}>{i > 0 && ' · '}<SourceLink url={r.url} short /></span>
                ))}
              </Typography.Paragraph>
            )}
            <Space className="mw-lesson-actions" style={{ marginTop: 8 }} wrap>
              <Button icon={<ArrowLeftOutlined />} disabled={!prev} onClick={() => navigate(`/learn/lessons/${prev.id}`)}>Previous</Button>
              {!lesson.completed ? (
                <Button type="primary" icon={<CheckOutlined />} loading={complete.isPending} onClick={() => complete.mutate()}>
                  Mark as complete{next ? ' and continue' : ''}
                </Button>
              ) : (
                next && <Button type="primary" icon={<ArrowRightOutlined />} onClick={() => navigate(`/learn/lessons/${next.id}`)}>Next: {next.title}</Button>
              )}
              {module.hasQuiz && module.lessonsDone === module.lessonsTotal && (
                <Button type={module.quizPassed ? 'default' : 'primary'} onClick={() => navigate(`/learn/modules/${module.id}/quiz`)}>
                  {module.quizPassed ? 'Module quiz (passed)' : 'Take the module quiz'}
                </Button>
              )}
            </Space>
          </Card>
        </Col>
      </Row>
      <AssistantDrawer
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        programId={program.id}
        moduleId={module.id}
        moduleTitle={`${module.sort_order}. ${module.title}`}
      />
    </>
  );
}
