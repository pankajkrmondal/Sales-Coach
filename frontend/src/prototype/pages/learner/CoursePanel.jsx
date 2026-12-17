import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../icons.jsx';
import { lessonMinutes } from '../../data.js';
import { trackLook } from '../../selectors.js';

const P = '/prototype/learn';
const lessonPath = (m, idx) => `${P}/lesson/${m.n}/${idx}`;
const firstUnread = (m) => {
  const idx = m.lessons.findIndex((_, i) => !m.read.includes(i));
  return idx === -1 ? 0 : idx;
};

function Lock({ soon, color = 'currentColor' }) {
  return soon ? (
    <Icon name="clock" size={14} stroke={color} width={2} label="Coming soon" style={{ flex: 'none' }} />
  ) : (
    <Icon name="lock" size={14} stroke={color} width={2} label="Locked" style={{ flex: 'none' }} />
  );
}

/** The open module: a card with its lessons on a rail, then the quiz. */
function CurrentModule({ m, i, onQuiz, preview }) {
  const quizOpen = m.lessonsComplete || preview;
  return (
    <li className="tq-cs-current">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 4px', minHeight: 36 }}>
        <span className="tq-cs-badge on">{m.complete ? <Icon name="check" size={14} stroke="#FFFFFF" width={2.5} label="Done" /> : m.n}</span>
        <span style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
          <Link to={lessonPath(m, firstUnread(m))} style={{ fontSize: 14, fontWeight: 700, color: '#120E35', textDecoration: 'none' }}>
            {m.title}
          </Link>
          <span style={{ fontSize: 12, color: '#5B5773' }}>
            {m.lessons.length} lessons and a quiz · {m.read.length} done
          </span>
        </span>
      </div>
      <ol className="tq-rail">
        {m.lessons.map((title, idx) => {
          const here = !onQuiz && idx === i;
          const read = m.read.includes(idx);
          return (
            <li key={title}>
              <Link to={lessonPath(m, idx)} className="tq-rail-item" aria-current={here ? 'page' : undefined}>
                <span className={`tq-rail-dot${here ? ' on' : read ? ' read' : ''}`}>
                  {read && !here && <Icon name="check" size={8} stroke="#FFFFFF" width={3.5} />}
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  {title}
                  {read && !here && <span className="tq-sr"> (read)</span>}
                </span>
                {here && <span style={{ fontSize: 12, fontWeight: 500, color: '#4F2FB8', flex: 'none' }}>{lessonMinutes(m.n, idx)} min</span>}
              </Link>
            </li>
          );
        })}
        {quizOpen ? (
          <li>
            <Link to={`${P}/quiz/${m.n}`} className="tq-rail-item" aria-current={onQuiz ? 'page' : undefined} style={{ minHeight: 40 }}>
              <span className={`tq-rail-dot square${onQuiz ? ' on' : m.quizPassed ? ' read' : ''}`}>
                {m.quizPassed && !onQuiz && <Icon name="check" size={8} stroke="#FFFFFF" width={3.5} />}
              </span>
              <span style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
                <span style={{ fontWeight: 600 }}>Module quiz</span>
                <span style={{ fontSize: 12, fontWeight: 400, color: '#5B5773' }}>{m.quizPassed ? `Passed · best ${m.quiz.best}%` : 'Open now · 5 questions'}</span>
              </span>
            </Link>
          </li>
        ) : (
          <li style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 40, marginLeft: -6, color: '#5B5773' }}>
            <span className="tq-rail-dot square" />
            <span style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
              <span style={{ fontWeight: 600 }}>Module quiz</span>
              <span style={{ fontSize: 12 }}>Opens after these {m.lessons.length} lessons</span>
            </span>
            <span style={{ marginRight: 10, display: 'flex' }}>
              <Lock />
            </span>
          </li>
        )}
      </ol>
    </li>
  );
}

/** A module that is not the one on screen: done, open, or the next one to open. */
function ModuleRow({ m, prev, preview }) {
  const can = preview || m.status === 'done' || m.status === 'open';
  let detail = `${m.read.length} of ${m.lessons.length} lessons read`;
  if (m.status === 'done') detail = `Done${m.quiz?.best ? ` · quiz ${m.quiz.best}%` : ''}${m.quiz?.tries ? ` · ${m.quiz.tries === 1 ? '1 try' : `${m.quiz.tries} tries`}` : ''}`;
  else if (m.status === 'soon') detail = 'Coming soon · still in review';
  else if (m.status === 'locked') detail = `Next · opens after module ${prev}`;
  const body = (
    <>
      <span className={`tq-cs-badge ${m.status === 'done' ? 'on' : 'ring'}`}>
        {m.status === 'done' ? <Icon name="check" size={14} stroke="#FFFFFF" width={2.5} label="Done" /> : m.n}
      </span>
      <span style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
        <span style={{ fontWeight: 600 }}>{m.title}</span>
        <span style={{ fontSize: 12, color: '#5B5773' }}>{detail}</span>
      </span>
      {(m.status === 'locked' || m.status === 'soon') && <Lock soon={m.status === 'soon'} color="#5B5773" />}
    </>
  );
  return <li>{can ? <Link to={lessonPath(m, firstUnread(m))} className="tq-cs-row">{body}</Link> : <span className="tq-cs-row">{body}</span>}</li>;
}

/** Locked or coming-soon modules further on: one small line each. */
function SmallRow({ m, preview }) {
  const body = (
    <>
      <span style={{ minWidth: 0 }}>
        {m.n}. {m.title}
      </span>
      <Lock soon={m.status === 'soon'} />
    </>
  );
  return (
    <li>
      {preview ? (
        <Link to={lessonPath(m, 0)} className="tq-small-row">
          {body}
        </Link>
      ) : (
        <span className="tq-small-row">{body}</span>
      )}
    </li>
  );
}

/**
 * The course summary beside a lesson or quiz, as on the LearnerLesson board. The module on
 * screen opens as a card; its quiz opens once every lesson is read (decided 11 Dec). Done and
 * open modules are rows, the next locked one is a row, and the rest fold into one line.
 * In a preview every module opens.
 */
export default function CoursePanel({ view, n, i, onQuiz = false, preview = false }) {
  const total = view.modules.length;
  const lessons = view.modules.reduce((sum, m) => sum + m.lessons.length, 0);
  // One group per learning track (option A on the Learning tracks page, agreed 14 Dec)
  const groups = view.tracks.filter((t) => t.modules.length);
  const isClosed = (m) => m.status === 'locked' || m.status === 'soon';
  // The first closed module after the one on screen gets its own row, as "Next"
  const nextClosed = view.modules.find((m) => m.n > n && isClosed(m))?.n;

  const renderSection = (track) => {
    const mods = track.modules;
    const out = [];
    let run = [];
    const flush = () => {
      if (run.length >= 3) {
        const a = run[0].n;
        const b = run[run.length - 1].n;
        out.push(
          <li key={`more-${a}`}>
            <details>
              <summary className="tq-cs-row" style={{ cursor: 'pointer', color: '#4F2FB8', fontWeight: 600 }}>
                <span className="tq-cs-badge more">+{run.length}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  Modules {a} to {b}
                </span>
                <span className="tq-chev" style={{ display: 'flex', transition: 'transform .2s' }}>
                  <Icon name="chevron" size={16} width={2} />
                </span>
              </summary>
              <ol className="tq-cs-list" style={{ paddingLeft: 12 }}>
                {run.map((m) => (
                  <SmallRow key={m.n} m={m} preview={preview} />
                ))}
              </ol>
            </details>
          </li>,
        );
      } else {
        run.forEach((m) => out.push(<SmallRow key={m.n} m={m} preview={preview} />));
      }
      run = [];
    };
    mods.forEach((m) => {
      if (m.n === n) {
        flush();
        out.push(<CurrentModule key={m.n} m={m} i={i} onQuiz={onQuiz} preview={preview} />);
      } else if (!isClosed(m) || m.n === nextClosed) {
        flush();
        out.push(<ModuleRow key={m.n} m={m} prev={m.n - 1} preview={preview} />);
      } else {
        run.push(m);
      }
    });
    flush();
    return out;
  };

  return (
    <aside className="tq-card tq-cs" aria-label="Course summary">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ width: 40, height: 40, borderRadius: 12, background: '#F3F0FF', color: '#4F2FB8', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
            <Icon name="learn" size={20} />
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
            <h2 className="tq-title-font" style={{ margin: 0, fontSize: 16, lineHeight: 1.3, fontWeight: 600 }}>
              {view.product.name} product learning
            </h2>
            <span style={{ fontSize: 13, color: '#5B5773' }}>
              {view.doneCount} of {total} modules done · {lessons} lessons
            </span>
          </div>
        </div>
        <div className="tq-segbar" role="img" aria-label={`${view.doneCount} of ${total} modules done; module ${n} on screen`} style={{ gridTemplateColumns: `repeat(${total}, 1fr)` }}>
          {view.modules.map((m) => (
            <span key={m.n} className={m.complete || m.n === n ? 'on' : undefined} />
          ))}
        </div>
      </div>
      {groups.map((track, idx) => (
        <Fragment key={track.id}>
          {groups.length > 1 && (
            <p className={`tq-cs-group${idx > 0 ? ' split' : ''}`} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Icon name={trackLook(track).icon} size={13} width={2} />
              {track.name}
            </p>
          )}
          <ol className="tq-cs-list">{renderSection(track)}</ol>
        </Fragment>
      ))}
    </aside>
  );
}
