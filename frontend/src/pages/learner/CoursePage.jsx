import { useState } from 'react';
import { Card, Tag } from 'antd';
import {
  ArrowRightOutlined, AuditOutlined, CheckCircleFilled, LockOutlined, TrophyOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api from '../../services/api.js';
import AssistantDrawer from '../../components/AssistantDrawer.jsx';
import LoadFailed from '../../components/LoadFailed.jsx';
import { Button, Empty, Loading } from '../../components/scoped.jsx';
import { PressCard } from '../../tq/ui.jsx';
import { moduleAction, quizPassMark, quizUpdating } from './courseNav.js';
import { salesPath, useSales } from './sales/useSales.js';
import { sectionOf } from '../../constants/courseSections.js';
import CourseTree from './CourseTree.jsx';

/**
 * Learn (new UI): the course tree on the left, and on the right the module being worked
 * on (or the one named in ?module=): what it covers, its lessons and its quiz.
 */
export default function CoursePage() {
  const { programId } = useParams();
  const sales = useSales(programId);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [assistantOpen, setAssistantOpen] = useState(false);
  const { data: view, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['learn-program', programId],
    queryFn: () => api.get(`/learn/programs/${programId}`).then((r) => r.data),
    retry: false,
  });

  if (error && !view) return <LoadFailed title="This course could not be loaded" error={error} onRetry={refetch} retrying={isFetching} home />;
  if (isLoading || !view) return <Loading />;
  const { totals } = view;
  if (totals.modules === 0) return <Card><Empty title="No modules yet">Modules appear here once the course is published.</Empty></Card>;

  const courseDone = totals.modulesComplete === totals.modules;
  const asked = view.modules.find((m) => m.id === params.get('module'));
  const mod = asked || view.modules.find((m) => m.unlocked && !m.complete) || view.modules[view.modules.length - 1];
  const n = view.modules.indexOf(mod) + 1;
  const action = moduleAction(mod);
  const updating = quizUpdating(mod);
  const quizReady = (view.isAdmin || mod.lessonsDone >= mod.lessonsTotal) && !updating;

  return (
    <div className="mw-learn">
      <aside className="mw-learn-side"><CourseTree view={view} focusId={mod.id} /></aside>
      <Card className="mw-learn-main" styles={{ body: { padding: '24px 32px 28px' } }}>
        <div className="mw-learn-crumb">Product learning / {view.program.name}</div>
        {courseDone && !asked && (
          <div className="mw-learn-done">
            <TrophyOutlined />
            <div>
              <b>Product learning is finished: every module quiz is passed.</b>
              <span>{sales.available ? 'Sales learning' : 'Practise'} is open. Read any module again from the list on the left.</span>
            </div>
            <Button arrow kind="primary" onClick={() => navigate(sales.available ? salesPath(programId) : `/learn/programs/${programId}/roleplay`)}>
              Go to {sales.available ? 'Sales learning' : 'Practise'}
            </Button>
          </div>
        )}
        <div className="mw-learn-meta">
          <span>Module {n} of {totals.modules} · {sectionOf(mod.kind).title} track</span>
          <Button icon="practise" onClick={() => setAssistantOpen(true)}>Ask about this module</Button>
        </div>
        <h1 className="mw-learn-title">{mod.title}</h1>
        {mod.summary && <p className="mw-learn-lead">{mod.summary}</p>}
        {mod.objectives?.length > 0 && (
          <div className="mw-quiz-box">
            <h3>What you will learn</h3>
            <ul>{mod.objectives.map((o) => <li key={o}>{o}</li>)}</ul>
          </div>
        )}
        <div className="mw-lesson-rows" style={{ marginTop: 16 }}>
          {mod.lessons.map((l) => (
            <PressCard key={l.id} className={`mw-lesson-row${l.completed ? ' done' : ''}`} disabled={!mod.unlocked} onClick={() => navigate(`/learn/lessons/${l.id}`)}>
              <span className="mw-lesson-no">{l.completed ? <CheckCircleFilled /> : l.sort_order}</span>
              <span className="mw-lesson-name">
                <span className="mw-lesson-kicker">Lesson {l.sort_order}</span>
                {l.title}
              </span>
              {mod.unlocked && <span className="mw-lesson-go">{l.completed ? 'Read again' : 'Start'} <ArrowRightOutlined /></span>}
            </PressCard>
          ))}
          {mod.hasQuiz && (
            <PressCard
              className={`mw-lesson-row quiz${mod.quizPassed ? ' done' : ''}`}
              disabled={!mod.unlocked || !quizReady}
              onClick={() => navigate(`/learn/modules/${mod.id}/quiz`)}
            >
              <span className="mw-lesson-no">{mod.quizPassed ? <CheckCircleFilled /> : <AuditOutlined />}</span>
              <span className="mw-lesson-name">
                <span className="mw-lesson-kicker">Module quiz</span>
                {mod.quizPassed ? `Passed · best ${Math.round(mod.quiz?.best ?? 0)}%` : updating ? 'Being updated. Please come back soon.' : quizReady ? `Pass it at ${quizPassMark(view)}% to open the next module` : mod.lessonsTotal === 1 ? 'Opens after this lesson' : `Opens after these ${mod.lessonsTotal} lessons`}
              </span>
              {mod.unlocked && quizReady && <span className="mw-lesson-go">{mod.quizPassed ? 'Try again' : 'Take the quiz'} <ArrowRightOutlined /></span>}
            </PressCard>
          )}
        </div>
        <div className="mw-learn-foot">
          <span className="mw-learn-foot-note">
            {mod.complete ? <Tag color="green">Done</Tag>
              : !mod.unlocked ? <><LockOutlined /> Opens when module {n - 1} is finished.</>
                : updating && mod.lessonsDone >= mod.lessonsTotal ? 'Every lesson is read. The quiz is being updated; please come back soon.'
                  : `${mod.lessonsDone} of ${mod.lessonsTotal} lessons read`}
          </span>
          {action.to && (
            <Button arrow kind="primary" size="lg" onClick={() => navigate(action.to)}>
              {action.kind === 'quiz' ? 'Take the quiz' : action.label === 'Learn' ? 'Start the module' : action.label === 'Continue' ? 'Continue the module' : 'Read again'}
            </Button>
          )}
        </div>
      </Card>
      <AssistantDrawer open={assistantOpen} onClose={() => setAssistantOpen(false)} programId={programId} moduleId={mod.id} moduleTitle={`${n}. ${mod.title}`} />
    </div>
  );
}
