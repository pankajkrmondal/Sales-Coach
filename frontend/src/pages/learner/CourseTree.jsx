import { useState } from 'react';
import { Card } from 'antd';
import {
  BookOutlined, CheckOutlined, ClockCircleOutlined, CodeSandboxOutlined, DownOutlined, LockOutlined, AimOutlined, UpOutlined,
} from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { PressCard } from '../../tq/ui.jsx';
import { groupBySection } from '../../constants/courseSections.js';
import { quizPassMark, quizUpdating } from './courseNav.js';

const TRACK_ICON = { learning: <CodeSandboxOutlined />, skills: <AimOutlined /> };

/** Where a module opens: its first unread lesson (or the first lesson). */
const firstLesson = (m) => `/learn/lessons/${(m.lessons.find((l) => !l.completed) || m.lessons[0])?.id}`;

function quizLine(m) {
  if (m.quiz && m.quiz.best !== null) return `quiz ${Math.round(m.quiz.best)}% · ${m.quiz.tries} ${m.quiz.tries === 1 ? 'try' : 'tries'}`;
  return m.hasQuiz ? 'quiz passed' : '';
}

/** The module being worked on: its lessons on a timeline, then the module quiz. */
function OpenModule({ m, n, lessonId, quizActive, passMark }) {
  const allRead = m.lessonsTotal > 0 && m.lessonsDone === m.lessonsTotal;
  const quizOpen = m.quizPassed || (allRead && !quizUpdating(m));
  return (
    <div className="mw-tree-open">
      <div className="mw-tree-mod head">
        <span className={`mw-tree-num${m.complete ? ' done' : ''}`}>{m.complete ? <CheckOutlined /> : n}</span>
        <span className="mw-tree-text">
          <b>{m.title}</b>
          <span>{m.lessonsTotal} lesson{m.lessonsTotal === 1 ? '' : 's'}{m.hasQuiz ? ' and a quiz' : ''} · {m.lessonsDone} done</span>
        </span>
      </div>
      <ol className="mw-tree-lessons">
        {m.lessons.map((l) => (
          <li key={l.id} className={`${l.completed ? 'done' : ''}${l.id === lessonId ? ' active' : ''}`}>
            <Link to={`/learn/lessons/${l.id}`} aria-current={l.id === lessonId ? 'page' : undefined}>
              <i aria-hidden="true" />
              <span>{l.title}</span>
            </Link>
          </li>
        ))}
        {m.hasQuiz && (
          <li className={`quiz${m.quizPassed ? ' done' : ''}${quizActive ? ' active' : ''}${!quizOpen ? ' locked' : ''}`}>
            {quizOpen ? (
              <Link to={`/learn/modules/${m.id}/quiz`} aria-current={quizActive ? 'page' : undefined}>
                <i aria-hidden="true" />
                <span>
                  Module quiz
                  <small>{m.quizPassed ? `Passed · best ${Math.round(m.quiz?.best ?? 0)}%` : m.quiz ? `Best so far ${Math.round(m.quiz.best)}% · pass at ${passMark}%` : 'Ready to take'}</small>
                </span>
              </Link>
            ) : (
              <span className="mw-tree-locked">
                <i aria-hidden="true" />
                <span>Module quiz<small>{quizUpdating(m) ? 'Being updated' : m.lessonsTotal === 1 ? 'Opens after this lesson' : `Opens after these ${m.lessonsTotal} lessons`}</small></span>
                <LockOutlined />
              </span>
            )}
          </li>
        )}
      </ol>
    </div>
  );
}

/** D11: what the locks in a list of modules wait for. */
function LockNote({ modules }) {
  return modules.some((m) => !m.unlocked) ? <p className="mw-card-note">Modules open one by one, as you pass each quiz.</p> : null;
}

/** One track (Product knowledge or Sales): done modules, the open one, the next one, the rest folded. */
function Track({ section, modules, all, focusId, lessonId, quizActive, passMark, showTitle }) {
  const hasFocus = modules.some((m) => m.id === focusId);
  const [open, setOpen] = useState(false);
  const numOf = (m) => all.indexOf(m) + 1;

  if (!hasFocus) {
    // A track the learner is not in: a folded list of its modules
    const done = modules.every((m) => m.complete);
    const first = numOf(modules[0]);
    const last = numOf(modules[modules.length - 1]);
    return (
      <div className="mw-tree-track">
        {showTitle && <div className="mw-tree-track-title">{TRACK_ICON[section.key]} {section.title}</div>}
        {modules.length > 3 && (
          <PressCard className={`mw-tree-more${open ? ' open' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open}>
            <span className="mw-tree-count">+{modules.length}</span>
            Modules {first} to {last}{done ? ' · done' : ''}
            {open ? <UpOutlined /> : <DownOutlined />}
          </PressCard>
        )}
        {(open || modules.length <= 3) && (
          <ul className="mw-tree-plain">
            {modules.map((m) => (
              <li key={m.id}>
                {m.unlocked && m.lessons.length ? <Link to={firstLesson(m)}>{numOf(m)}. {m.title}</Link> : <span>{numOf(m)}. {m.title}</span>}
                {m.complete ? <CheckOutlined className="ok" /> : m.unlocked ? <ClockCircleOutlined /> : <LockOutlined />}
              </li>
            ))}
          </ul>
        )}
        {(open || modules.length <= 3) && <LockNote modules={modules} />}
      </div>
    );
  }

  const fi = modules.findIndex((m) => m.id === focusId);
  const before = modules.slice(0, fi);
  const focus = modules[fi];
  const next = modules[fi + 1];
  const rest = modules.slice(fi + 2);
  return (
    <div className="mw-tree-track">
      {showTitle && <div className="mw-tree-track-title">{TRACK_ICON[section.key]} {section.title}</div>}
      {before.map((m) => (
        <Link key={m.id} to={firstLesson(m)} className="mw-tree-mod">
          <span className={`mw-tree-num${m.complete ? ' done' : ''}`}>{m.complete ? <CheckOutlined /> : numOf(m)}</span>
          <span className="mw-tree-text">
            <b>{m.title}</b>
            <span>{m.complete ? `Done${quizLine(m) ? ` · ${quizLine(m)}` : ''}` : `${m.lessonsDone} of ${m.lessonsTotal} lessons read`}</span>
          </span>
        </Link>
      ))}
      <OpenModule m={focus} n={numOf(focus)} lessonId={lessonId} quizActive={quizActive} passMark={passMark} />
      {next && (
        next.unlocked ? (
          <Link to={firstLesson(next)} className="mw-tree-mod">
            <span className="mw-tree-num">{numOf(next)}</span>
            <span className="mw-tree-text"><b>{next.title}</b><span>{next.lessonsDone} of {next.lessonsTotal} lessons read</span></span>
          </Link>
        ) : (
          <div className="mw-tree-mod locked">
            <span className="mw-tree-num">{numOf(next)}</span>
            <span className="mw-tree-text"><b>{next.title}</b><span>Next · opens after module {numOf(focus)}</span></span>
            <LockOutlined />
          </div>
        )
      )}
      {rest.length > 0 && (
        <>
          <PressCard className={`mw-tree-more${open ? ' open' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open}>
            <span className="mw-tree-count">+{rest.length}</span>
            Modules {numOf(rest[0])} to {numOf(rest[rest.length - 1])}
            {open ? <UpOutlined /> : <DownOutlined />}
          </PressCard>
          {open && (
            <ul className="mw-tree-plain">
              {rest.map((m) => (
                <li key={m.id}>
                  {m.unlocked && m.lessons.length ? <Link to={firstLesson(m)}>{numOf(m)}. {m.title}</Link> : <span>{numOf(m)}. {m.title}</span>}
                  {m.complete ? <CheckOutlined className="ok" /> : m.unlocked ? <ClockCircleOutlined /> : <LockOutlined />}
                </li>
              ))}
            </ul>
          )}
          {open && <LockNote modules={rest} />}
        </>
      )}
    </div>
  );
}

/**
 * The course panel on the left of Learn, lesson and quiz pages (new UI): the course
 * with progress, then each track with the module being worked on opened up.
 *   focusId     the module to open (default: the first unlocked, unfinished one)
 *   lessonId    the lesson on screen, highlighted
 *   quizActive  true on the module quiz page
 */
export default function CourseTree({ view, focusId, lessonId, quizActive = false }) {
  const { totals } = view;
  const focus = focusId || view.modules.find((m) => m.unlocked && !m.complete)?.id || view.modules[view.modules.length - 1]?.id;
  const groups = groupBySection(view.modules);
  return (
    <Card className="mw-tree" styles={{ body: { padding: 18 } }}>
      <div className="mw-tree-head">
        <span className="mw-tree-icon"><BookOutlined /></span>
        <div>
          <b>{view.program.name}</b>
          <span>{totals.modulesComplete} of {totals.modules} modules done · {totals.lessons} lessons</span>
        </div>
      </div>
      <div className="mw-tree-bar" aria-label={`${totals.modulesComplete} of ${totals.modules} modules done`}>
        {view.modules.map((m) => <i key={m.id} className={m.complete ? 'done' : m.id === focus ? 'now' : ''} />)}
      </div>
      {groups.map(({ section, modules }) => (
        <Track
          key={section.key}
          section={section}
          modules={modules}
          all={view.modules}
          focusId={focus}
          lessonId={lessonId}
          quizActive={quizActive}
          passMark={quizPassMark(view)}
          showTitle
        />
      ))}
    </Card>
  );
}
