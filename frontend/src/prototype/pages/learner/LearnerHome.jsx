import dayjs from 'dayjs';
import { useProto } from '../../store.jsx';
import { PERSONAS, lessonMinutes } from '../../data.js';
import Icon from '../../icons.jsx';
import { ArrowLink, CardHead, Hl, LinkButton, PageHead, Stat, StatusPill, TBox } from '../../ui.jsx';
import { SALES_PATH, afterThis, callsLeft, certBuyer, courseView, greeting, learnPath, nextStepPath, recommendedBuyer, rolePath, stageOf, stagesFor, weekTiles } from '../../selectors.js';
import { roleOfBuyer } from '../../roleplayData.js';
import StageBoxes from './StageBoxes.jsx';
import { TopicTable, salesBand } from './SalesParts.jsx';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The one line under the greeting: which stage the learner is in and what opens the next. */
function stageLine(view, stages) {
  const s = view.settings;
  const at = (key) => stageOf(stages, key).toLowerCase();
  // G-07: Product learning and Sales learning are the two parts of stage 1, Learning
  // Retired: `You are in ${at('learning')}: Product learning. Finish every module to open Sales training.`
  // Retired: `You already know ${view.product.name}, so you start with ${at('sales')}: Sales training.`
  // Retired: `You are in ${at('sales')}: Sales training. Finish Sales basics to open Practise.`
  if (stages.current === 'learning') return `You are in ${at('learning')}: Learning. Finish Product learning to open Sales learning.`;
  if (stages.current === 'sales') {
    if (stages.learnOff && !stages.sales.view.doneCount) return `You already know ${view.product.name}, so you are in ${at('sales')}: Learning, starting with Sales learning.`;
    return `You are in ${at('sales')}: Learning. Finish Sales learning to open Practise.`;
  }
  if (stages.current === 'practise') {
    const min = stages.practise.minCalls;
    return `You are in ${at('practise')}: Practise. Reach ${s.readiness}% readiness${min ? ` and make ${min} scored calls` : ''} to open Certification.`;
  }
  if (stages.current === 'cert') return `You are in ${at('cert')}: Certification. Pass the certification call to earn your certificate.`;
  return `You are certified. Learning and Practise stay open whenever you want to brush up.`;
}

/** The dark band: the one thing to do next. */
function nextBand(state, view, stages) {
  const s = view.settings;
  const { next } = view;
  if (stages.current === 'learning') {
    if (next.kind === 'lesson') {
      const m = next.module;
      const first = m.read.length === 0 && next.i === 0;
      return {
        title: `Module ${m.n}: ${m.title}`,
        line: `Lesson ${next.i + 1} of ${m.lessons.length}, ${m.lessons[next.i]} · about ${lessonMinutes(m.n, next.i)} minutes. ${afterThis(view)}`,
        cta: first ? 'Start the module' : 'Continue lesson',
        to: nextStepPath(view, 'learning'),
        steps: { module: m, i: next.i, quiz: false },
      };
    }
    if (next.kind === 'quiz') {
      return {
        title: `Module ${next.module.n} quiz`,
        line: `5 questions · pass mark ${s.passMark}%. ${afterThis(view)}`,
        cta: 'Take the quiz',
        to: nextStepPath(view, 'learning'),
        steps: { module: next.module, i: next.module.lessons.length, quiz: true },
      };
    }
    return {
      title: "You're up to date",
      line: next.module ? `Module ${next.module.n}, ${next.module.title}, is still being reviewed. It opens here when it is approved.` : 'Every open module is done.',
      cta: 'Open the course',
      to: learnPath(view),
    };
  }
  if (stages.current === 'sales') {
    const band = salesBand(stages.sales.view);
    return { ...band, title: `${stages.sales.view.category.name}: ${band.title}` };
  }
  if (stages.current === 'practise') {
    const buyer = recommendedBuyer(state);
    const left = callsLeft(state);
    const gap = s.readiness - view.readiness;
    return {
      title: `Practise with ${buyer.name}, ${buyer.title}`,
      line: `${view.scored ? `Your readiness is ${view.readiness}%. ${gap > 0 ? `${gap} more points to ${s.readiness}%.` : `You have reached ${s.readiness}%.`}` : 'Your first call sets your readiness on six skills.'} ${plural(left, 'practice call')} left today.`,
      cta: 'Start practice call',
      icon: 'phone',
      // G-07: the call is the role play page of the buyer's role. Retired: to: `/prototype/learn/practise?buyer=${buyer.id}`,
      to: rolePath(roleOfBuyer(buyer.id)),
    };
  }
  if (stages.current === 'cert') {
    const buyer = certBuyer(state);
    return {
      title: 'Your certification call',
      line: `One scored call with ${buyer.name}, ${buyer.title}. Score ${s.readiness}% or more and your certificate is issued straight away.`,
      cta: 'Go to the certification call',
      to: '/prototype/learn/certification',
    };
  }
  const cert = state.learner.certificate;
  return {
    title: 'You are certified',
    line: `${s.certTitle}, issued ${cert ? dayjs(cert.at).format('D MMM YYYY') : 'today'}. Download it as a PDF or share a link that customers can check.`,
    cta: 'See your certificate',
    to: '/prototype/learn/certification',
  };
}

/** The lesson dots on the band: lessons done, the one on now (half), the rest, then the locked quiz. */
function BandSteps({ module, i, quiz }) {
  return (
    <div
      className="tq-dark-steps"
      role="img"
      aria-label={quiz ? `Module ${module.n}: every lesson done, the quiz now` : `Module ${module.n}: lesson ${i + 1} of ${module.lessons.length} now, then the quiz`}
    >
      {module.lessons.map((_, k) => (
        <span key={k} className={`s${module.read.includes(k) && k !== i ? ' on' : k === i && !quiz ? ' half' : quiz ? ' on' : ''}`} />
      ))}
      {!quiz && (
        <span className="lk">
          <Icon name="lock" size={14} width={2} />
        </span>
      )}
    </div>
  );
}

/** The "Your course" rows: the modules around the one the learner is on. */
function courseRows(view) {
  const mods = view.modules;
  const on = mods.findIndex((m) => m.unlocked && !m.complete);
  const focus = on === -1 ? mods.length - 1 : on;
  const start = Math.max(0, Math.min(focus - 2, mods.length - 4));
  return mods.slice(start, start + 4);
}

function quizCell(m) {
  if (m.status === 'done' && m.quiz) return `${m.quiz.best}% · ${m.quiz.tries === 1 ? '1 try' : `${m.quiz.tries} tries`}`;
  if (m.status === 'open') return <span className="tq-muted">{m.lessonsComplete ? 'Open now' : `After lesson ${m.lessons.length}`}</span>;
  if (m.status === 'soon') return <span className="tq-muted">In review</span>;
  return <span className="tq-muted">Not yet</span>;
}

function statusCell(m) {
  if (m.status === 'done') return <StatusPill status="done" />;
  if (m.status === 'open') return <StatusPill status="here">In progress</StatusPill>;
  if (m.status === 'soon') return <StatusPill status="locked">Coming soon</StatusPill>;
  return <StatusPill status="locked" />;
}

/** Learner home: the V2Home board. The stage boxes appear here only. */
export default function LearnerHome() {
  const { state, me } = useProto();
  const view = courseView(state);
  const stages = stagesFor(state, view);
  const name = state.role === 'learner' ? me.name : PERSONAS.learner.name;
  const band = nextBand(state, view, stages);
  const rows = courseRows(view);
  const total = view.modules.length;
  const after = total - view.modules.indexOf(rows[rows.length - 1]) - 1;
  const certified = stages.current === 'certified';
  const sales = stages.sales.view;
  // The table follows the learner: their topics in Sales learning, else their modules
  const showTopics = stages.current === 'sales' || stages.learnOff;

  return (
    <>
      <PageHead kicker={`${view.product.name} sales training`} title={<>{greeting()}, <Hl>{name.split(' ')[0]}</Hl></>} lead={stageLine(view, stages)} />

      <section className="tq-dark" aria-labelledby="next-h">
        <div className="tq-dark-text">
          <p className="tq-label-caps light">Your next step</p>
          <h2 id="next-h">{band.title}</h2>
          <p className="line">{band.line}</p>
        </div>
        <div className="tq-dark-side">
          {band.steps && <BandSteps {...band.steps} />}
          {band.dots}
          <LinkButton to={band.to} kind="white" size="lg" arrow={!band.icon}>
            {band.cta}
            {band.icon && <Icon name={band.icon} size={16} width={2} />}
          </LinkButton>
        </div>
      </section>

      <section aria-labelledby="path-h" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <h2 id="path-h" className="tq-sec">
            Your path to the certificate
          </h2>
          <p className="tq-sub">Each stage opens when the one before it is finished.</p>
        </div>
        <StageBoxes state={state} view={view} stages={stages} preview={state.role !== 'learner'} />
      </section>

      <div className="tq-wrap stretch">
        {showTopics ? (
          <section className="tq-card" style={{ flex: '3 1 520px' }} aria-labelledby="course-h">
            <CardHead
              icon="target"
              id="course-h"
              title="Your sales learning"
              sub={`${sales.category.name} · ${sales.doneCount} of ${sales.total} topics done · pass mark ${sales.category.passMark}%`}
              extra={<ArrowLink to={SALES_PATH}>See all</ArrowLink>}
            />
            <TopicTable view={sales} short />
          </section>
        ) : (
          <section className="tq-card" style={{ flex: '3 1 520px' }} aria-labelledby="course-h">
            <CardHead
              icon="learn"
              id="course-h"
              title="Your product learning"
              sub={`${view.doneCount} of ${total} modules done · pass mark ${view.settings.passMark}%`}
              extra={<ArrowLink to={learnPath(view)}>All {total} modules</ArrowLink>}
            />
            <TBox
              label="Your product learning"
              minWidth={520}
              cols={[
                { label: 'Module', width: '50%' },
                { label: 'Quiz', width: '26%' },
                { label: 'Status', width: '24%' },
              ]}
            >
              {rows.map((m) => (
                <tr key={m.n}>
                  <th scope="row">
                    {m.n}. {m.title}
                  </th>
                  <td>{quizCell(m)}</td>
                  <td>{statusCell(m)}</td>
                </tr>
              ))}
            </TBox>
            <p className="tq-small" style={{ marginTop: 'auto' }}>
              {stages.learning.done
                ? 'Product learning stays open: read any module again. Your best quiz score counts.'
                : after > 0
                  ? `${after} more module${after === 1 ? '' : 's'} open one by one. Your best quiz score counts.`
                  : 'Your best quiz score counts.'}
            </p>
          </section>
        )}

        <section className="tq-card" style={{ flex: '2 1 300px' }} aria-labelledby="week-h">
          <CardHead icon="clock" id="week-h" title="This week" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {weekTiles(state, view, stages).map((t) => (
              <Stat key={t.kicker} kicker={t.kicker} value={t.value} note={t.label} />
            ))}
          </div>
        </section>
      </div>

      {!certified && (
        <section className="tq-mistband" aria-labelledby="cert-h">
          <div style={{ flex: '1 1 380px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <p className="tq-label-caps violet">At the end</p>
            <h2 id="cert-h" className="tq-sec">
              Your {view.settings.certTitle}
            </h2>
            <p className="tq-p" style={{ fontSize: 15, lineHeight: 1.6, color: '#4A465E' }}>
              Issued the moment you pass the certification call. Download it as a PDF and share a link that customers can check.
            </p>
          </div>
        </section>
      )}
    </>
  );
}
