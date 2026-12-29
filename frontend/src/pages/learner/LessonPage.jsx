import { useState } from 'react';
import { App, Card, Tag } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../../services/api.js';
import Markdown from '../../components/Markdown.jsx';
import AssistantDrawer from '../../components/AssistantDrawer.jsx';
import LoadFailed from '../../components/LoadFailed.jsx';
import { Band, Button, Loading } from '../../components/scoped.jsx';
import usePageTitle from '../../tq/usePageTitle.js';
import { useRememberProgram } from '../../context/ProgramContext.jsx';
import { coursePath, quizUpdating } from './courseNav.js';
import CourseTree from './CourseTree.jsx';
import { inlineLinks } from './inlineLinks.js';

/** The course tree, from the cached course view. */
function TreeFor({ programId, moduleId, lessonId }) {
  const { data: view } = useQuery({
    queryKey: ['learn-program', programId],
    queryFn: () => api.get(`/learn/programs/${programId}`).then((r) => r.data),
  });
  if (!view) return <Card loading className="mw-tree" />;
  return <CourseTree view={view} focusId={moduleId} lessonId={lessonId} />;
}

/** Lesson player (doc 09 step 3.1): side panel with the course, and the lesson itself. */
export default function LessonPage() {
  const { lessonId } = useParams();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [assistantOpen, setAssistantOpen] = useState(false);

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['learn-lesson', lessonId],
    queryFn: () => api.get(`/learn/lessons/${lessonId}`).then((r) => r.data),
    retry: false,
  });
  useRememberProgram(data?.program?.id);
  usePageTitle(data?.lesson?.title);
  const complete = useMutation({
    mutationFn: () => api.post(`/learn/lessons/${lessonId}/complete`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['learn-program'] });
      const fresh = await queryClient.fetchQuery({
        queryKey: ['learn-lesson', lessonId],
        queryFn: () => api.get(`/learn/lessons/${lessonId}`).then((r) => r.data),
      });
      // The last lesson can be read before the others; the quiz opens when all of them are read
      const quizDue = fresh.module.lessonsDone >= fresh.module.lessonsTotal && fresh.module.hasQuiz && !fresh.module.quizPassed;
      if (fresh.next) navigate(`/learn/lessons/${fresh.next.id}`);
      else if (quizDue && quizUpdating(fresh.module)) {
        message.success('Every lesson is read. The module quiz is being updated; please come back soon.', 6);
      } else if (quizDue) {
        message.success('Every lesson is read: the module quiz is open');
        navigate(`/learn/modules/${fresh.module.id}/quiz`);
      } else message.success('Lesson read. Your progress is saved.');
    },
    onError: (err) => message.error(errorMessage(err)),
  });

  if (isLoading) return <Loading />;
  if (error && !data) return <LoadFailed title="This lesson could not be loaded" error={error} onRetry={refetch} retrying={isFetching} home />;
  const { lesson, module, program, prev, next } = data;
  const words = String(lesson.content_md || '').split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.round(words / 200));
  const quizReady = module.hasQuiz && !quizUpdating(module) && module.lessonsDone === module.lessonsTotal;

  return (
    <>
      <div className="mw-learn">
        <aside className="mw-learn-side"><TreeFor programId={program.id} moduleId={module.id} lessonId={lesson.id} /></aside>
        <Card className="mw-learn-main" styles={{ body: { padding: '24px 32px 28px' } }}>
          <div className="mw-learn-crumb"><Link to={coursePath(program.id)}>Product learning</Link> / Module {module.sort_order}: {module.title}</div>
          <div className="mw-learn-meta">
            <span>Lesson {lesson.sort_order} of {module.lessonsTotal} · about {minutes} minute{minutes === 1 ? '' : 's'}{lesson.completed && <Tag color="green" style={{ marginLeft: 8 }}>Read</Tag>}</span>
            <Button icon="practise" onClick={() => setAssistantOpen(true)}>Ask about this lesson</Button>
          </div>
          <h1 className="mw-learn-title">{lesson.title}</h1>
          <div className="mw-learn-body">
            <Markdown>{inlineLinks(lesson.content_md, lesson.resources)}</Markdown>
          </div>
          {lesson.key_points?.length > 0 && (
            <Band>
              <p><strong>Remember</strong></p>
              {lesson.key_points.map((k) => <p key={k}>• {k}</p>)}
            </Band>
          )}
          <div className="mw-learn-foot">
            <div className="mw-learn-foot-left">
              {prev && <Button onClick={() => navigate(`/learn/lessons/${prev.id}`)}>Previous</Button>}
              <span>Lesson {lesson.sort_order} of {module.lessonsTotal} in this module</span>
            </div>
            {!lesson.completed ? (
              <Button arrow kind="primary" size="lg" loading={complete.isPending} onClick={() => complete.mutate()}>
                {next ? 'Mark as read and continue' : 'Mark as read'}
              </Button>
            ) : next ? (
              <Button arrow kind="primary" size="lg" onClick={() => navigate(`/learn/lessons/${next.id}`)}>Next: {next.title}</Button>
            ) : quizReady ? (
              <Button arrow kind="primary" size="lg" onClick={() => navigate(`/learn/modules/${module.id}/quiz`)}>
                {module.quizPassed ? 'Module quiz (passed)' : 'Take the module quiz'}
              </Button>
            ) : (
              <Button size="lg" icon="learn" onClick={() => navigate(coursePath(program.id))}>Back to the course</Button>
            )}
          </div>
        </Card>
      </div>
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
