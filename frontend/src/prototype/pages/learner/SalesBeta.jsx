import { useProto } from '../../store.jsx';
import { SALES_CATEGORIES } from '../../salesData.js';
import { SALES_PATH, courseView, stagesFor } from '../../selectors.js';
import { Band, BetaTag, CardHead, CheckItem, Crumbs, PageHead, Pill } from '../../ui.jsx';
import LockedStage from './LockedStage.jsx';

function ExampleCall({ lines }) {
  return (
    <div className="tq-chat" style={{ maxHeight: 'none', gap: 12 }}>
      {lines.map(([who, text]) => (
        <div key={text} className={`tq-bubble ${who}`}>
          <span className="who">{who === 'you' ? 'Salesperson' : 'Customer'}</span>
          {text}
        </div>
      ))}
    </div>
  );
}

function ExampleEmail({ email }) {
  return (
    <div className="tq-box" style={{ padding: 0, overflow: 'hidden' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '14px 20px', background: '#FBFAFF', borderBottom: '1px solid #E5E1F3', fontSize: 14 }}>
        <span>
          <span className="tq-muted">To:</span> {email.to}
        </span>
        <span>
          <span className="tq-muted">Subject:</span> <b>{email.subject}</b>
        </span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '18px 20px', fontSize: 15, lineHeight: 1.6 }}>
        {email.lines.map((l) => (
          <span key={l} style={{ whiteSpace: 'pre-line' }}>
            {l}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Calling and Emails, Beta: a topic list and one example to read (approved images 10, 11). */
export default function SalesBeta({ id }) {
  const { state } = useProto();
  const view = courseView(state);
  const stages = stagesFor(state, view);
  if (!stages.sales.open && state.role === 'learner') return <LockedStage stage="sales" view={view} stages={stages} />;

  const c = SALES_CATEGORIES.find((x) => x.id === id);
  const { example } = c;
  return (
    <>
      <PageHead crumbs={<Crumbs items={[{ label: 'Sales learning', to: SALES_PATH }, { label: c.name }]} />} title={c.name} pill={<BetaTag sm={false} />} lead={c.text} />
      <Band icon="beta">
        <p>
          <strong>This is an early preview.</strong> You do not need it to open Practise. Topics and examples will change with input from the MeraWork sales team.
        </p>
      </Band>
      <div className="tq-wrap stretch">
        <section className="tq-card" style={{ flex: '1 1 300px' }} aria-labelledby="topics-h">
          <CardHead icon={c.icon} id="topics-h" title="Topics" sub={`${c.topics.length} topics · example list`} />
          <ol className="tq-list">
            {c.topics.map((t, i) => (
              <li key={t.title} className="tq-li" style={{ justifyContent: 'flex-start', alignItems: 'flex-start' }}>
                <span className="tq-cs-badge ring">{i + 1}</span>
                <span className="tq-li-text">
                  <span className="tq-li-title">{t.title}</span>
                  <span className="tq-li-detail" style={{ lineHeight: 1.45 }}>
                    {t.note}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </section>
        <section className="tq-card" style={{ flex: '2 1 460px' }} aria-labelledby="ex-h">
          <CardHead icon={example.icon} tone="pink" id="ex-h" title={example.title} sub={example.sub} extra={<Pill tone="new">Example</Pill>} />
          {example.call ? <ExampleCall lines={example.call} /> : <ExampleEmail email={example.email} />}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, background: '#F3F0FF', borderRadius: 14, padding: '16px 18px' }}>
            <b style={{ fontSize: 14 }}>Why it works</b>
            <ul className="tq-checks" style={{ gap: 10 }}>
              {example.why.map(([title, note]) => (
                <CheckItem key={title} done title={title} note={note} />
              ))}
            </ul>
          </div>
        </section>
      </div>
    </>
  );
}
