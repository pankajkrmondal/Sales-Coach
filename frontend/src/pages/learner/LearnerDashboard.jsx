import { Card, Progress, Tag } from 'antd';
import {
  AimOutlined, ArrowRightOutlined, BookOutlined, CheckOutlined, ClockCircleOutlined, LockOutlined, MessageOutlined, SafetyCertificateOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCurrentProgram } from '../../context/ProgramContext.jsx';
import LoadFailed from '../../components/LoadFailed.jsx';
import { Band, Button, Empty, Loading, Seg } from '../../components/scoped.jsx';
import { IconTile } from '../../components/ui.jsx';
import api from '../../services/api.js';
import { pct, quizPassMark, quizUpdating } from './courseNav.js';
import { groupBySection } from '../../constants/courseSections.js';
import { salesPath, useSales } from './sales/useSales.js';
import { TopicTable, salesNext } from './sales/SalesHome.jsx';

// G-07 (23 Dec 2026): three stages; Product learning and Sales learning are the two parts of Learning.
// RETIRED: const STAGE_TITLES = { learning: 'Product learning', sales: 'Sales training', practise: 'Practise', certification: 'Certification' };
const STAGE_TITLES = { learn: 'Learning', practise: 'Practise', certification: 'Certification' };
/** G-07: the stage a part belongs to (Product learning and Sales learning are both Learning). */
const stageKey = (key) => (key === 'learning' || key === 'sales' ? 'learn' : key);

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}

/** Where the learner is: a stage key, or 'certified'. */
function stageOf({ learningDone, salesNeeded, certification, certificate }) {
  if (certificate?.status === 'valid') return 'certified';
  if (!learningDone) return 'learning';
  if (salesNeeded) return 'sales';
  // P11 (29 Dec 2026): the server says when Practise is finished; whoever started certification stays there
  return certification?.practiceComplete || certification?.started ? 'certification' : 'practise';
}

/** The one thing to do next, for the dark banner at the top. */
function nextStep({ stage, view, learning, sales, readiness, programId }) {
  const base = `/learn/programs/${programId}`;
  if (stage === 'learning') {
    const mod = learning.modules.find((m) => m.unlocked && !m.complete);
    if (!mod) return { title: 'Keep learning', text: 'New modules open here once they are published.', cta: 'Open the course', to: base };
    const n = view.modules.indexOf(mod) + 1;
    const lesson = mod.lessons.find((l) => !l.completed);
    if (lesson) {
      const pos = mod.lessons.indexOf(lesson) + 1;
      const left = mod.lessonsTotal - mod.lessonsDone;
      return {
        title: `Module ${n}: ${mod.title}`,
        text: `Lesson ${pos} of ${mod.lessonsTotal}, ${lesson.title}.${mod.hasQuiz && !quizUpdating(mod) ? ` After ${left === 1 ? 'this lesson' : `${left} more lessons`}, the module ${n} quiz opens.` : ''}`,
        cta: mod.lessonsDone ? 'Continue lesson' : 'Start lesson',
        to: `/learn/lessons/${lesson.id}`,
      };
    }
    if (quizUpdating(mod)) {
      return {
        title: `Module ${n} quiz: being updated`,
        text: `You have read every lesson of ${mod.title}. Its quiz opens again soon; until then, you can read the lessons again.`,
        cta: 'Open the module',
        to: `${base}?module=${mod.id}`,
      };
    }
    return {
      title: `Module ${n} quiz: ${mod.title}`,
      text: `You have read every lesson. Score ${quizPassMark(view)}% or more to finish the module.`,
      cta: mod.quiz ? 'Try the quiz again' : 'Start the quiz',
      to: `/learn/modules/${mod.id}/quiz`,
    };
  }
  if (stage === 'sales') return salesNext(programId, sales.data, sales.state);
  const r = readiness?.readiness;
  if (stage === 'practise') {
    return {
      title: 'Practise with AI buyers',
      text: r?.overall === null || !r
        ? 'Have your first practice conversation. Your readiness appears after it is scored.'
        : `Still needed to open certification: ${(readiness.certification?.missing || []).map((m) => m.text).join(' · ')}.`,
      cta: 'Start practising',
      to: `${base}/roleplay`,
    };
  }
  if (stage === 'certification') {
    return {
      title: 'Take your certification conversation',
      text: 'You are ready. Pass one scored conversation with a certification buyer and your certificate is issued straight away.',
      cta: 'Go to certification',
      to: `${base}/readiness`,
    };
  }
  return {
    title: 'You are certified',
    text: 'Your certificate is ready to download and share with a link that customers can check.',
    cta: 'View certificate',
    to: `${base}/readiness`,
  };
}

/** One stage card on the path to the certificate. */
function StageCard({ n, total, state, prevTitle, icon, title, text, finishes, children, link }) {
  return (
    <div className={`mw-path-card ${state}`}>
      <div className="mw-path-top">
        <IconTile small icon={icon} color={state === 'locked' ? 'muted' : state === 'done' ? 'green' : 'violet'} />
        {state === 'current' && <span className="mw-path-badge here">● You are here</span>}
        {state === 'locked' && <span className="mw-path-badge"><LockOutlined /> Locked</span>}
        {state === 'done' && <span className="mw-path-badge done"><CheckOutlined /> Done</span>}
        {state === 'open' && <span className="mw-path-badge done">Open now</span>}
      </div>
      <div className="mw-eyebrow">Stage {n} of {total}</div>
      <h3>{title}</h3>
      <p>{text}</p>
      {state === 'locked' && prevTitle && <p className="mw-path-lock"><LockOutlined /> Opens when {prevTitle} is finished.</p>}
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
  if (quizUpdating(m)) return 'Being updated';
  return m.lessonsDone < m.lessonsTotal ? `After lesson ${m.lessonsTotal}` : 'Ready to take';
}

function statusTag(m, current) {
  if (m.complete) return <Tag color="green" icon={<CheckOutlined />}>Done</Tag>;
  if (m.id === current) return <Tag color="purple">● In progress</Tag>;
  if (m.unlocked) return <Tag color="blue">Open</Tag>;
  return <Tag icon={<LockOutlined />}>Locked</Tag>;
}

/** Home for one course: next step, the stages, the current stage's table and this week. */
function CourseHome({ programId, firstName }) {
  const navigate = useNavigate();
  const sales = useSales(programId);
  const { view, learning } = sales;
  const { data: readiness } = useQuery({
    queryKey: ['readiness', programId],
    queryFn: () => api.get(`/learn/programs/${programId}/readiness`).then((r) => r.data),
  });
  // 7A: without the course there is no Home; say so, with "Try again"
  if (sales.viewError) return <LoadFailed title="Your course could not be loaded" error={sales.viewError} onRetry={sales.retry} retrying={sales.retrying} />;
  // Without the Sales learning answer (an error), Home shows Learning without its Sales part
  if (!view || (!sales.data && !sales.error)) return <Loading />;

  const { totals } = view;
  const hasSales = sales.available;
  const salesNeeded = hasSales && !sales.complete;
  const certification = readiness?.certification;
  const passMark = quizPassMark(view);
  const stage = stageOf({ learningDone: learning.complete, salesNeeded, certification, certificate: readiness?.certificate });
  // G-07: three stages whatever the course has. RETIRED: const keys = hasSales ? ['learning', 'sales', 'practise', 'certification'] : ['learning', 'practise', 'certification'];
  const keys = ['learn', 'practise', 'certification'];
  const total = keys.length;
  // 7A: a product can have the lock on Practise off; the server and the menu follow the same setting
  const practiseFree = view.isAdmin || view.program.settings?.practice_requires_course === false;
  const stageNo = stage === 'certified' ? total + 1 : keys.indexOf(stageKey(stage)) + 1;
  const stateOf = (key, open = false) => {
    const n = keys.indexOf(key) + 1;
    return stageNo > n ? 'done' : stageNo === n ? 'current' : open ? 'open' : 'locked';
  };
  const step = nextStep({ stage, view, learning, sales, readiness, programId });
  const currentIdx = view.modules.findIndex((m) => m.unlocked && !m.complete);
  const current = view.modules[currentIdx]?.id;
  const r = readiness?.readiness;
  const tracks = groupBySection(learning.modules);
  const start = Math.max(0, Math.min(currentIdx < 0 ? 0 : currentIdx - 2, view.modules.length - 5));
  const shown = view.modules.slice(start, start + 5);
  const lastQuiz = [...view.modules].filter((m) => m.quiz?.last).sort((a, b) => new Date(b.quiz.last) - new Date(a.quiz.last))[0];
  const salesTitle = sales.data?.basics?.name || 'Sales basics';
  // G-07: RETIRED, the intro of four stages:
  // learning: `You are in stage 1 of ${total}: Product learning. Finish every module to open ${hasSales ? 'Sales training' : 'Practise'}.`,
  // sales: `You are in stage 2 of ${total}: Sales training. Finish ${salesTitle} to open Practise.`,
  const intro = {
    learning: `You are in stage 1 of ${total}: Learning. ${practiseFree && !hasSales ? 'Practise is open too.' : `Finish Product learning to open ${hasSales ? 'Sales learning' : 'Practise'}.`}`,
    sales: `You are in stage 1 of ${total}: Learning. ${practiseFree ? 'Practise is open too.' : 'Finish Sales learning to open Practise.'}`,
    practise: `You are in stage ${keys.indexOf('practise') + 1} of ${total}: Practise. Finish it to open Certification.`,
    certification: `You are in stage ${total} of ${total}: Certification. One scored conversation stands between you and your certificate.`,
    certified: 'You are certified. Keep practising to stay sharp.',
  }[stage];
  const prevTitle = (key) => STAGE_TITLES[keys[keys.indexOf(key) - 1]];
  // G-07: Learning's progress is its modules and its Sales topics together
  const salesDone = hasSales && sales.state ? sales.state.doneCount : 0;
  const salesTotal = hasSales && sales.state ? sales.state.total : 0;
  const learnFill = pct(learning.done + salesDone, learning.total + salesTotal);
  const inProduct = !learning.complete || !hasSales;
  const showSalesTable = stage === 'sales';

  return (
    <>
      <header className="mw-home-head">
        <div className="mw-eyebrow">{view.program.name}</div>
        <h1 className="mw-page-title">{greeting()}, <span className="mw-gradient-text">{firstName}</span></h1>
        <p className="mw-page-sub">{intro}</p>
      </header>

      {totals.modules === 0 ? (
        <Card><Empty title="Your course is being prepared">Modules appear here once they are published.</Empty></Card>
      ) : (
        <>
          <section className="mw-next">
            <div className="mw-next-text">
              <div className="mw-next-eyebrow">Your next step</div>
              <h2>{step.title}</h2>
              <p>{step.text}</p>
            </div>
            <div className="mw-next-side">
              <div className="mw-next-stages" aria-label={`Stage ${Math.min(stageNo, total)} of ${total}`}>
                {keys.map((k, i) => {
                  const n = i + 1;
                  // RETIRED (G-07): const fill = k === 'learning' ? pct(learning.done, learning.total) : k === 'sales' && sales.state ? pct(sales.state.doneCount, sales.state.total) : 0;
                  const fill = k === 'learn' ? learnFill : 0;
                  return (
                    <span key={k} className={stageNo > n ? 'done' : stageNo === n ? 'now' : ''}>
                      {stageNo === n && fill > 0 && <i style={{ width: `${fill}%` }} />}
                    </span>
                  );
                })}
                {stage !== 'certified' ? <LockOutlined /> : <SafetyCertificateOutlined />}
              </div>
              <Button arrow kind="white" size="lg" className="mw-next-btn" onClick={() => navigate(step.to)}>
                {step.cta}
              </Button>
            </div>
          </section>

          <h2 className="mw-section-title">Your path to the certificate</h2>
          <p className="mw-section-sub">{practiseFree ? 'Practise is open from the start.' : 'Each stage opens when the one before it is finished.'}</p>
          <div className={`mw-path${total === 4 ? ' four' : ''}`}>
            {/* G-07 (23 Dec 2026): one Learning card with its two parts. RETIRED: a Product learning card and a Sales training card */}
            <StageCard
              n={1}
              total={total}
              state={stateOf('learn')}
              icon={stateOf('learn') === 'done' ? <CheckOutlined /> : <BookOutlined />}
              title="Learning"
              text={hasSales
                ? 'Know the product, then learn how to sell: read, see an example, pass the quiz.'
                : `${tracks.map((t) => t.section.title).join(' and ') || 'Product knowledge'}: read each module, then pass its quiz.`}
              finishes={hasSales
                ? (passMark === sales.data.basics.passMark
                  ? `You pass every module quiz and all ${salesTotal} ${salesTitle} quizzes at ${passMark}% or more.`
                  : `You pass every module quiz at ${passMark}% and all ${salesTotal} ${salesTitle} quizzes at ${sales.data.basics.passMark}% or more.`)
                : `You pass every module quiz at ${passMark}% or more.`}
              link={inProduct
                ? { to: `/learn/programs/${programId}`, label: 'Open Product learning' }
                : { to: salesPath(programId), label: 'Open Sales learning' }}
            >
              <div className="mw-path-progress">
                <div><b>Product learning</b><span>{learning.done} of {learning.total} modules</span></div>
                <Progress percent={pct(learning.done, learning.total)} showInfo={false} size="small" strokeColor={learning.complete ? 'var(--mw-good)' : 'var(--mw-primary)'} />
              </div>
              {hasSales && (
                <div className="mw-path-progress">
                  <div><b>Sales learning</b><span>{sales.open ? `${salesDone} of ${salesTotal} topics` : 'Opens after Product learning'}</span></div>
                  <Progress percent={pct(salesDone, salesTotal)} showInfo={false} size="small" strokeColor={sales.complete ? 'var(--mw-good)' : 'var(--mw-primary)'} />
                </div>
              )}
            </StageCard>
            <StageCard
              n={keys.indexOf('practise') + 1}
              total={total}
              state={stateOf('practise', practiseFree)}
              prevTitle={prevTitle('practise')}
              icon={<MessageOutlined />}
              title="Practise"
              text="Practise with AI buyers until you are ready."
              finishes={`Your readiness reaches ${r?.passMark ?? 80}% in practice calls${certification?.minPracticeCalls ? `, after at least ${certification.minPracticeCalls} scored call${certification.minPracticeCalls === 1 ? '' : 's'}` : ''}.`}
              link={{ to: `/learn/programs/${programId}/roleplay`, label: 'Practise' }}
            >
              {stage === 'practise' && r?.overall !== null && r && (
                <div className="mw-path-progress">
                  <div><b>Readiness {Math.round(r.overall)}%</b><span>target {r.passMark}%</span></div>
                  <Progress percent={Math.min(100, Math.round((r.overall / r.passMark) * 100))} showInfo={false} size="small" strokeColor="var(--mw-primary)" />
                </div>
              )}
            </StageCard>
            <StageCard
              n={total}
              total={total}
              state={stateOf('certification', !!certification?.open)}
              prevTitle={prevTitle('certification')}
              icon={<SafetyCertificateOutlined />}
              title="Certification"
              text="Pass a scored call with a certification buyer."
              finishes="You pass 1 certification call."
              link={{ to: `/learn/programs/${programId}/readiness`, label: stage === 'certified' ? 'View certificate' : 'Certification' }}
            />
          </div>

          <div className="mw-home-grid">
            {showSalesTable ? (
              <Card className="mw-home-card">
                <div className="mw-home-card-head">
                  <div className="mw-home-card-title">
                    <IconTile small icon={<AimOutlined />} color="violet" />
                    <div>
                      <h3>Your sales learning</h3>
                      <span>{salesTitle} · {sales.state.doneCount} of {sales.state.total} topics done · pass mark {sales.data.basics.passMark}%</span>
                    </div>
                  </div>
                  <Link to={salesPath(programId)} className="mw-path-link">See all <ArrowRightOutlined /></Link>
                </div>
                <TopicTable programId={programId} data={sales.data} state={sales.state} />
              </Card>
            ) : (
              <Card className="mw-home-card">
                <div className="mw-home-card-head">
                  <div className="mw-home-card-title">
                    <IconTile small icon={<BookOutlined />} color="violet" />
                    <div>
                      <h3>Your course</h3>
                      <span>{totals.modulesComplete} of {totals.modules} modules done · pass mark {passMark}%</span>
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
                  <p className="mw-home-foot">{totals.modules - totals.modulesComplete > 0 ? 'Modules open one by one as you pass each quiz. Your best quiz score counts.' : 'Every module is done.'}</p>
                )}
              </Card>
            )}

            <Card className="mw-home-card">
              <div className="mw-home-card-title" style={{ marginBottom: 14 }}>
                <IconTile small icon={<ClockCircleOutlined />} color="blue" />
                <h3>This week</h3>
              </div>
              {showSalesTable ? (
                <div className="mw-week">
                  <div className="mw-week-stat">
                    <span className="mw-eyebrow">Topics finished</span>
                    <b>{sales.state.doneCount}</b>
                    <span>{sales.state.currentIdx >= 0
                      ? (sales.state.doneCount ? `Topic ${sales.state.currentIdx + 1} is open` : 'Your first topic is ready')
                      : 'Every topic is done'}</span>
                  </div>
                  <div className="mw-week-stat">
                    <span className="mw-eyebrow">Latest quiz</span>
                    <b>{sales.state.lastQuiz ? `${sales.state.lastQuiz.quiz.best}%` : '–'}</b>
                    <span>{sales.state.lastQuiz
                      ? `${sales.state.lastQuiz.topic.title}, ${sales.state.lastQuiz.quiz.passed ? 'passed' : 'not passed yet'}`
                      : 'No quiz yet'}</span>
                  </div>
                </div>
              ) : (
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
                    <b>{learning.done} of {learning.total}</b>
                    <span>{learning.complete
                      ? `Product learning finished: ${hasSales ? 'Sales learning' : 'Practise'} is open`
                      : `${learning.total - learning.done} to go${practiseFree && !hasSales ? '' : ` before ${hasSales ? 'Sales learning' : 'Practise'} opens`}`}</span>
                  </div>
                </div>
              )}
            </Card>
          </div>

          <section className="mw-home-end">
            <div className="mw-eyebrow">At the end</div>
            <h3>Your {view.program.product?.name || view.program.name} Sales Certification</h3>
            <p>Issued the moment you pass the certification call. Download it as a PDF and share a link that customers can check.</p>
          </section>
        </>
      )}
    </>
  );
}

/** Learner Home (new UI): the current course's next step, path, progress and this week. */
export default function LearnerDashboard() {
  const { user } = useAuth();
  const { programs, programId, loading, error, retry, retrying } = useCurrentProgram();
  const navigate = useNavigate();
  const pending = user.status === 'pending';
  const firstName = (user.name || '').split(' ')[0];

  if (pending) {
    return (
      <>
        <header className="mw-home-head">
          <h1 className="mw-page-title">{greeting()}, <span className="mw-gradient-text">{firstName}</span></h1>
        </header>
        <Band tone="warn">
          <p><strong>Your account is waiting for approval</strong></p>
          <p>An administrator will approve your account soon. Training opens after approval.</p>
        </Band>
      </>
    );
  }
  if (loading) return <Loading />;
  if (error) return <LoadFailed title="Your courses could not be loaded" error={error} onRetry={retry} retrying={retrying} />;
  if (!programId) {
    return (
      <>
        <header className="mw-home-head">
          <h1 className="mw-page-title">{greeting()}, <span className="mw-gradient-text">{firstName}</span></h1>
        </header>
        <Card><Empty title="You are not enrolled in a course yet">Your administrator can give you one. It then opens here.</Empty></Card>
      </>
    );
  }
  return (
    <>
      {programs.length > 1 && (
        <div className="mw-course-switch">
          <span>Your courses:</span>
          <Seg label="Your courses" value={programId} onChange={(id) => navigate(`/learn/programs/${id}`)} items={programs.map((p) => ({ key: p.id, label: p.name }))} />
        </div>
      )}
      <CourseHome programId={programId} firstName={firstName} />
    </>
  );
}
