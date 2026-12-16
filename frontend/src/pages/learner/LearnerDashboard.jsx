import { Alert, Button, Card, Empty, Progress, Spin, Tag } from 'antd';
import {
  ArrowRightOutlined, BookOutlined, CheckOutlined, ClockCircleOutlined, LockOutlined, MessageOutlined, SafetyCertificateOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCurrentProgram } from '../../context/ProgramContext.jsx';
import { IconTile } from '../../components/ui.jsx';
import api from '../../services/api.js';
import { pct } from './courseNav.js';
import { groupBySection } from '../../constants/courseSections.js';

const QUIZ_PASS_MARK = 80;
const STAGE_NAMES = ['Learning', 'Practise', 'Certification'];

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}

/** Where the learner is: 1 learning, 2 practise, 3 certification, 4 certified. */
function stageOf({ courseDone, readiness, certificate }) {
  if (certificate?.status === 'valid') return 4;
  if (!courseDone) return 1;
  const r = readiness?.readiness;
  return r && r.overall !== null && r.overall >= r.passMark ? 3 : 2;
}

/** The one thing to do next, for the dark banner at the top. */
function nextStep({ stage, view, readiness, programId }) {
  const base = `/learn/programs/${programId}`;
  if (stage === 1) {
    const idx = view.modules.findIndex((m) => m.unlocked && !m.complete);
    const mod = view.modules[idx];
    if (!mod) return { title: 'Keep learning', text: 'New modules open here once they are published.', cta: 'Open the course', to: base };
    const lesson = mod.lessons.find((l) => !l.completed);
    const n = idx + 1;
    if (lesson) {
      const pos = mod.lessons.indexOf(lesson) + 1;
      const left = mod.lessonsTotal - mod.lessonsDone;
      return {
        title: `Module ${n}: ${mod.title}`,
        text: `Lesson ${pos} of ${mod.lessonsTotal}, ${lesson.title}.${mod.hasQuiz ? ` After ${left === 1 ? 'this lesson' : `${left} more lessons`}, the module ${n} quiz opens.` : ''}`,
        cta: mod.lessonsDone ? 'Continue lesson' : 'Start lesson',
        to: `/learn/lessons/${lesson.id}`,
      };
    }
    return {
      title: `Module ${n} quiz: ${mod.title}`,
      text: `You have read every lesson. Score ${QUIZ_PASS_MARK}% or more to finish the module.`,
      cta: mod.quiz ? 'Try the quiz again' : 'Start the quiz',
      to: `/learn/modules/${mod.id}/quiz`,
    };
  }
  const r = readiness?.readiness;
  if (stage === 2) {
    return {
      title: 'Practise with AI buyers',
      text: r?.overall === null || !r
        ? 'Have your first practice conversation. Your readiness appears after it is scored.'
        : `Your readiness is ${Math.round(r.overall)}%. Reach ${r.passMark}% to open certification.`,
      cta: 'Start practising',
      to: `${base}/roleplay`,
    };
  }
  if (stage === 3) {
    return {
      title: 'Take your certification conversation',
      text: 'You are ready. Pass one scored conversation with a certification buyer and your certificate is issued straight away.',
      cta: 'Go to certification',
      to: `${base}/roleplay`,
    };
  }
  return {
    title: 'You are certified',
    text: 'Your certificate is ready to download and share with a link that customers can check.',
    cta: 'View certificate',
    to: `${base}/readiness`,
  };
}

/** One of the three stage cards on the path to the certificate. */
function StageCard({ n, stage, icon, title, text, finishes, children, link, open = false }) {
  const state = stage > n ? 'done' : stage === n ? 'current' : open ? 'open' : 'locked';
  return (
    <div className={`mw-path-card ${state}`}>
      <div className="mw-path-top">
        <IconTile small icon={icon} color={state === 'locked' ? 'muted' : 'violet'} />
        {state === 'current' && <span className="mw-path-badge here">● You are here</span>}
        {state === 'locked' && <span className="mw-path-badge"><LockOutlined /> Locked</span>}
        {state === 'done' && <span className="mw-path-badge done"><CheckOutlined /> Done</span>}
        {state === 'open' && <span className="mw-path-badge done">Open now</span>}
      </div>
      <div className="mw-eyebrow">Stage {n} of 3</div>
      <h3>{title}</h3>
      <p>{text}</p>
      {state === 'locked' && n > 1 && <p className="mw-path-lock"><LockOutlined /> Opens when {STAGE_NAMES[n - 2]} is finished.</p>}
      {children}
      <div className="mw-path-finish">
        <span>Finishes when</span>
        <p>{finishes}</p>
      </div>
      {link && state !== 'locked' && <Link to={link.to} className="mw-path-link">{link.label} <ArrowRightOutlined /></Link>}
    </div>
  );
}

function quizText(m) {
  if (m.quiz && m.quiz.best !== null) return `${Math.round(m.quiz.best)}% · ${m.quiz.tries} ${m.quiz.tries === 1 ? 'try' : 'tries'}`;
  if (!m.hasQuiz) return 'No quiz';
  if (!m.unlocked) return 'Not yet';
  return m.lessonsDone < m.lessonsTotal ? `After lesson ${m.lessonsTotal}` : 'Ready to take';
}

function statusTag(m, current) {
  if (m.complete) return <Tag color="green" icon={<CheckOutlined />}>Done</Tag>;
  if (m.id === current) return <Tag color="purple">● In progress</Tag>;
  if (m.unlocked) return <Tag color="blue">Open</Tag>;
  return <Tag icon={<LockOutlined />}>Locked</Tag>;
}

/** Home for one course: next step, the three stages, the course table and this week. */
function CourseHome({ programId, firstName }) {
  const navigate = useNavigate();
  const { data: view, isLoading } = useQuery({
    queryKey: ['learn-program', programId],
    queryFn: () => api.get(`/learn/programs/${programId}`).then((r) => r.data),
  });
  const { data: readiness } = useQuery({
    queryKey: ['readiness', programId],
    queryFn: () => api.get(`/learn/programs/${programId}/readiness`).then((r) => r.data),
  });
  if (isLoading || !view) return <Spin />;

  const { totals } = view;
  const courseDone = totals.modules > 0 && totals.modulesComplete === totals.modules;
  const stage = stageOf({ courseDone, readiness, certificate: readiness?.certificate });
  const step = nextStep({ stage, view, readiness, programId });
  const currentIdx = view.modules.findIndex((m) => m.unlocked && !m.complete);
  const current = view.modules[currentIdx]?.id;
  const r = readiness?.readiness;
  const tracks = groupBySection(view.modules);
  const start = Math.max(0, Math.min(currentIdx < 0 ? 0 : currentIdx - 2, view.modules.length - 5));
  const shown = view.modules.slice(start, start + 5);
  const lastQuiz = [...view.modules].filter((m) => m.quiz?.last).sort((a, b) => new Date(b.quiz.last) - new Date(a.quiz.last))[0];
  const intro = {
    1: `You are in stage 1 of 3: Learning. Finish every module to open Practise.`,
    2: `You are in stage 2 of 3: Practise. Reach your readiness target to open Certification.`,
    3: `You are in stage 3 of 3: Certification. One scored conversation stands between you and your certificate.`,
    4: `You are certified. Keep practising to stay sharp.`,
  }[stage];

  return (
    <>
      <header className="mw-home-head">
        <div className="mw-eyebrow">{view.program.name}</div>
        <h1 className="mw-page-title">{greeting()}, <span className="mw-gradient-text">{firstName}</span></h1>
        <p className="mw-page-sub">{intro}</p>
      </header>

      {totals.modules === 0 ? (
        <Card><Empty description="Your course is being prepared. Modules appear here once they are published." /></Card>
      ) : (
        <>
          <section className="mw-next">
            <div className="mw-next-text">
              <div className="mw-next-eyebrow">Your next step</div>
              <h2>{step.title}</h2>
              <p>{step.text}</p>
            </div>
            <div className="mw-next-side">
              <div className="mw-next-stages" aria-label={`Stage ${Math.min(stage, 3)} of 3`}>
                {[1, 2, 3].map((n) => (
                  <span key={n} className={stage > n ? 'done' : stage === n ? 'now' : ''}>
                    {stage === n && n === 1 && <i style={{ width: `${pct(totals.modulesComplete, totals.modules)}%` }} />}
                  </span>
                ))}
                {stage < 4 ? <LockOutlined /> : <SafetyCertificateOutlined />}
              </div>
              <Button size="large" className="mw-next-btn" onClick={() => navigate(step.to)}>
                {step.cta} <ArrowRightOutlined />
              </Button>
            </div>
          </section>

          <h2 className="mw-section-title">Your path to the certificate</h2>
          <p className="mw-section-sub">Each stage opens when the one before it is finished.</p>
          <div className="mw-path">
            <StageCard
              n={1}
              stage={stage}
              icon={<BookOutlined />}
              title="Learning"
              text={`${tracks.map((t) => t.section.title).join(' and ') || 'The course'}: read each module, then pass its quiz.`}
              finishes={`You pass every module quiz at ${QUIZ_PASS_MARK}% or more.`}
              link={{ to: `/learn/programs/${programId}`, label: 'Open the course' }}
            >
              {stage === 1 && (
                <div className="mw-path-progress">
                  <div><b>{totals.modulesComplete} of {totals.modules} modules</b><span>{pct(totals.modulesComplete, totals.modules)}%</span></div>
                  <Progress percent={pct(totals.modulesComplete, totals.modules)} showInfo={false} size="small" strokeColor="var(--mw-primary)" />
                </div>
              )}
            </StageCard>
            <StageCard
              n={2}
              stage={stage}
              icon={<MessageOutlined />}
              open
              title="Practise"
              text="Practise with AI buyers until you are ready. You can start any time, even while you learn."
              finishes={`Your readiness reaches ${r?.passMark ?? 80}% in practice conversations.`}
              link={{ to: `/learn/programs/${programId}/roleplay`, label: 'Practise' }}
            >
              {stage === 2 && r?.overall !== null && r && (
                <div className="mw-path-progress">
                  <div><b>Readiness {Math.round(r.overall)}%</b><span>target {r.passMark}%</span></div>
                  <Progress percent={Math.min(100, Math.round((r.overall / r.passMark) * 100))} showInfo={false} size="small" strokeColor="var(--mw-primary)" />
                </div>
              )}
            </StageCard>
            <StageCard
              n={3}
              stage={stage}
              icon={<SafetyCertificateOutlined />}
              title="Certification"
              text="Pass a scored conversation with a certification buyer."
              finishes="You pass 1 certification conversation. The certificate is issued straight away."
              link={{ to: `/learn/programs/${programId}/readiness`, label: stage === 4 ? 'View certificate' : 'Certification' }}
            />
          </div>

          <div className="mw-home-grid">
            <Card className="mw-home-card">
              <div className="mw-home-card-head">
                <div className="mw-home-card-title">
                  <IconTile small icon={<BookOutlined />} color="violet" />
                  <div>
                    <h3>Your course</h3>
                    <span>{totals.modulesComplete} of {totals.modules} modules done · pass mark {QUIZ_PASS_MARK}%</span>
                  </div>
                </div>
                <Link to={`/learn/programs/${programId}`} className="mw-path-link">All {totals.modules} modules <ArrowRightOutlined /></Link>
              </div>
              <table className="mw-home-table">
                <thead><tr><th>Module</th><th>Quiz</th><th aria-label="Status" /></tr></thead>
                <tbody>
                  {shown.map((m) => {
                    const n = view.modules.indexOf(m) + 1;
                    return (
                      <tr key={m.id} className={m.id === current ? 'now' : ''}>
                        <td>{m.unlocked ? <Link to={`/learn/programs/${programId}`}>{n}. {m.title}</Link> : <span className="muted">{n}. {m.title}</span>}</td>
                        <td className="muted">{quizText(m)}</td>
                        <td style={{ textAlign: 'right' }}>{statusTag(m, current)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {totals.modules > shown.length && (
                <p className="mw-home-foot">{totals.modules - totals.modulesComplete > 0 ? `Modules open one by one as you pass each quiz. Your best quiz score counts.` : 'Every module is done.'}</p>
              )}
            </Card>

            <Card className="mw-home-card">
              <div className="mw-home-card-title" style={{ marginBottom: 14 }}>
                <IconTile small icon={<ClockCircleOutlined />} color="blue" />
                <h3>This week</h3>
              </div>
              <div className="mw-week">
                <div className="mw-week-stat">
                  <span className="mw-eyebrow">Lessons finished</span>
                  <b>{totals.lessonsThisWeek ?? 0}</b>
                  <span>in the last 7 days · {totals.lessonsComplete} of {totals.lessons} in all</span>
                </div>
                <div className="mw-week-stat">
                  <span className="mw-eyebrow">Quiz results</span>
                  <b>{lastQuiz ? `${Math.round(lastQuiz.quiz.best)}%` : '–'}</b>
                  <span>{lastQuiz
                    ? `Module ${view.modules.indexOf(lastQuiz) + 1} quiz, ${lastQuiz.quizPassed ? (lastQuiz.quiz.tries === 1 ? 'passed first time' : 'passed') : 'not passed yet'}`
                    : 'No quiz taken yet'}</span>
                </div>
                <div className="mw-week-stat">
                  <span className="mw-eyebrow">Modules done</span>
                  <b>{totals.modulesComplete} of {totals.modules}</b>
                  <span>{courseDone ? 'Learning finished: Certification is open' : `${totals.modules - totals.modulesComplete} to go before Certification opens`}</span>
                </div>
              </div>
            </Card>
          </div>

          <section className="mw-home-end">
            <div className="mw-eyebrow">At the end</div>
            <h3>Your {view.program.name} certificate</h3>
            <p>Issued the moment you pass the certification conversation. Download it as a PDF and share a link that customers can check.</p>
          </section>
        </>
      )}
    </>
  );
}

/** Learner Home (new UI): the current course's next step, path, progress and this week. */
export default function LearnerDashboard() {
  const { user } = useAuth();
  const { programs, programId, loading } = useCurrentProgram();
  const navigate = useNavigate();
  const pending = user.status === 'pending';
  const firstName = (user.name || '').split(' ')[0];

  if (pending) {
    return (
      <>
        <header className="mw-home-head">
          <h1 className="mw-page-title">{greeting()}, <span className="mw-gradient-text">{firstName}</span></h1>
        </header>
        <Alert
          type="warning"
          showIcon
          style={{ borderRadius: 14 }}
          message="Your account is waiting for approval"
          description="An administrator will approve your account soon. Training opens after approval."
        />
      </>
    );
  }
  if (loading) return <Spin />;
  if (!programId) {
    return (
      <>
        <header className="mw-home-head">
          <h1 className="mw-page-title">{greeting()}, <span className="mw-gradient-text">{firstName}</span></h1>
        </header>
        <Card><Empty description="You are not enrolled in a course yet. Ask your administrator." /></Card>
      </>
    );
  }
  return (
    <>
      {programs.length > 1 && (
        <div className="mw-course-switch">
          <span>Your courses:</span>
          {programs.map((p) => (
            <Button key={p.id} size="small" type={p.id === programId ? 'primary' : 'default'} onClick={() => navigate(`/learn/programs/${p.id}`)}>{p.name}</Button>
          ))}
        </div>
      )}
      <CourseHome programId={programId} firstName={firstName} />
    </>
  );
}
