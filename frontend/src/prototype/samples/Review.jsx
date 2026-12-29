import { useState } from 'react';
import { App } from 'antd';
import { Button, Crumbs, PageHead, Pill, StatusPill, TextLink } from '../../tq/ui.jsx';
import SampleDialog from './SampleDialog.jsx';

const MODULES = [
  { n: 1, title: 'What Acme does' },
  { n: 2, title: 'Who buys Acme' },
  { n: 3, title: 'Time sheets' },
  {
    n: 4,
    title: 'Billing and invoices',
    lessons: ['From hours to an invoice', 'Fix a wrong invoice', 'What the customer sees'],
    question: { q: 'What happens to an invoice when a time sheet changes?', a: 'It is made again, and the old one is kept.' },
    questions: 5,
  },
  {
    n: 5,
    title: 'Answering price questions',
    lessons: ['The three plans', 'What is included', 'When to talk about price'],
    question: { q: 'When do you first name a price?', a: 'After you know what the customer needs.' },
    questions: 6,
  },
];
const BUYERS = [
  { name: 'Anil Kapoor', role: 'Finance head', text: 'Wants invoices out on time. Asks about price early.' },
  { name: 'Sara Thomas', role: 'HR head', text: 'Wants less manual work. Worries about the move.' },
  { name: 'Vikram Iyer', role: 'Operations head', text: 'Wants to see who works on what.' },
];

// What a finished part shows when it is opened again
const PLAN = MODULES.map((m) => `Module ${m.n}: ${m.title}`);
const OBJECTIONS = ['“It costs too much.”', '“We already use a spreadsheet.”', '“My team will not use it.”', 'And 5 more objections with answers'];

/** A part that is finished, waits, or is locked: one line. `items` show when it is opened. */
function Fold({ title, note, status, onOpen, open, items }) {
  return (
    <section className="tq-card smp-line" aria-label={title}>
      <div className="smp-fold">
        <span className="smp-fold-text">
          <h2 className="tq-li-title">{title}</h2>
          <span className="tq-li-detail">{note}</span>
        </span>
        {status}
        {onOpen && (
          <TextLink onClick={onOpen} aria-expanded={!!open} aria-label={`${open ? 'Close' : 'Open'} ${title}`}>
            {open ? 'Close' : 'Open'}
          </TextLink>
        )}
      </div>
      {open && items && (
        <ul className="tq-list">
          {items.map((t) => (
            <li key={t} className="tq-li p12">
              {t}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ModulePart({ module, onApprove }) {
  return (
    <section className="tq-card here" aria-labelledby="part-h">
      <p className="tq-crumb">
        3. Lessons and quizzes · Module {module.n} of {MODULES.length}
      </p>
      <div className="tq-titlerow">
        <h2 id="part-h" className="tq-h2 lg">
          {module.title}
        </h2>
        <Pill tone="warn">Waits for you</Pill>
      </div>
      <h3 className="tq-h3 w6">Lessons</h3>
      <ul className="tq-list">
        {module.lessons.map((l) => (
          <li key={l} className="tq-li p12">
            <span>{l}</span>
            <TextLink aria-label={`Read ${l}`}>Read</TextLink>
          </li>
        ))}
      </ul>
      <h3 className="tq-h3 w6">Quiz: {module.questions} questions</h3>
      <div className="tq-box smp-stack">
        <span>
          {module.question.q} <span className="tq-muted">Answer: {module.question.a}</span>
        </span>
        <span>
          <TextLink>See all {module.questions} questions</TextLink>
        </span>
      </div>
      <div>
        <Button kind="primary" onClick={onApprove}>
          Approve module {module.n}
        </Button>
      </div>
    </section>
  );
}

/** Sample 3: Review. One part is open, finished parts are one line, a locked part says what opens it. */
export default function Review() {
  const { message } = App.useApp();
  const [approved, setApproved] = useState(3);
  const [buyersDone, setBuyersDone] = useState(false);
  const [picked, setPicked] = useState(null);
  const [asking, setAsking] = useState(null);
  const left = MODULES.length - approved;
  const current = MODULES[approved];
  const part = picked ?? (left ? 'modules' : buyersDone ? null : 'buyers');
  const pick = (key) => setPicked((p) => (p === key ? null : key));
  const done = <StatusPill status="done">Approved</StatusPill>;

  const approve = () => {
    if (asking === 'module') {
      message.success(`Module ${current.n} is approved. Learners see it when the course is live.`);
      setApproved((n) => n + 1);
    } else {
      message.success('The 3 buyers are approved. Learners meet them when the course is live.');
      setBuyersDone(true);
    }
    setPicked(null);
    setAsking(null);
  };

  return (
    <>
      <PageHead
        crumbs={<Crumbs items={[{ label: 'Products' }, { label: 'Acme Basics' }, { label: 'Review' }]} />}
        title="Review Acme Basics"
        sub="Read each part and approve it. Learners see nothing before the course is live."
      />
      <div className="smp-stack">
        <Fold title="1. Course plan" note="5 modules, 15 lessons" status={done} onOpen={() => pick('plan')} open={part === 'plan'} items={PLAN} />
        <Fold
          title="2. Customers and objections"
          note="3 customers, 8 objections with answers"
          status={done}
          onOpen={() => pick('objections')}
          open={part === 'objections'}
          items={OBJECTIONS}
        />
        {part === 'modules' && current ? (
          <ModulePart module={current} onApprove={() => setAsking('module')} />
        ) : (
          <Fold
            title="3. Lessons and quizzes"
            note={`${approved} of ${MODULES.length} modules approved`}
            status={left ? <Pill tone="warn">{left} wait for you</Pill> : done}
            onOpen={() => pick('modules')}
            open={part === 'modules'}
            items={PLAN}
          />
        )}

        {part === 'buyers' && !buyersDone ? (
          <section className="tq-card here" aria-labelledby="part-h">
            <div className="tq-titlerow">
              <h2 id="part-h" className="tq-h2 lg">
                4. Buyers
              </h2>
              <Pill tone="warn">Waits for you</Pill>
            </div>
            <p className="tq-sub">Learners practise with them. Sara Thomas also gives the certification call.</p>
            <ul className="tq-list">
              {BUYERS.map((b) => (
                <li key={b.name} className="tq-li">
                  <span className="tq-li-text">
                    <span className="tq-li-title">
                      {b.name}, {b.role}
                    </span>
                    <span className="tq-li-detail">{b.text}</span>
                  </span>
                </li>
              ))}
            </ul>
            <div>
              <Button kind="primary" onClick={() => setAsking('buyers')}>
                Approve 3 buyers
              </Button>
            </div>
          </section>
        ) : (
          <Fold
            title="4. Buyers"
            note="3 buyers for role play"
            open={part === 'buyers'}
            items={BUYERS.map((b) => `${b.name}, ${b.role}`)}
            status={buyersDone ? done : <Pill tone="warn">Waits for you</Pill>}
            onOpen={() => pick('buyers')}
          />
        )}

        {left ? (
          <Fold title="Go live" note={`Opens when ${left} more ${left === 1 ? 'module is' : 'modules are'} approved.`} status={<StatusPill status="locked" />} />
        ) : (
          <section className="tq-card smp-line" aria-label="Go live">
            <div className="smp-fold">
              <span className="smp-fold-text">
                <h2 className="tq-li-title">Go live</h2>
                <span className="tq-li-detail">Every module is approved. Choose who gets the course.</span>
              </span>
              <Button kind={buyersDone ? 'primary' : 'outline'} arrow>
                Go live
              </Button>
            </div>
          </section>
        )}
      </div>

      {asking && (
        <SampleDialog
          title={asking === 'module' ? `Approve module ${current.n}, “${current.title}”?` : 'Approve 3 buyers?'}
          action={asking === 'module' ? 'Approve module' : 'Approve buyers'}
          onClose={() => setAsking(null)}
          onConfirm={approve}
        >
          <p className="tq-p">
            {asking === 'module'
              ? `Its ${current.lessons.length} lessons and ${current.questions} quiz questions are approved together.`
              : 'Learners can then practise with all three.'}
          </p>
          <p className="tq-p">Nobody sees it yet. Learners see it when the course is live.</p>
        </SampleDialog>
      )}
    </>
  );
}
