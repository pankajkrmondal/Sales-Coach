import { useProto } from '../../store.jsx';
import { TOPIC_STEPS } from '../../salesData.js';
import Icon from '../../icons.jsx';
import { ArrowLink, Bar2, CardHead, CheckItem, Hl, LinkButton, PageHead, StatusPill } from '../../ui.jsx';
import { courseView, stageOf, stagesFor } from '../../selectors.js';
import LockedStage from './LockedStage.jsx';
import { BetaCards, TopicTable, salesBand } from './SalesParts.jsx';

/** The dark band: the next topic, or the first practice call once every topic is done. */
function NextBand({ band }) {
  return (
    <section className="tq-dark" aria-labelledby="next-h">
      <div className="tq-dark-text">
        <p className="tq-label-caps light">Your next step</p>
        <h2 id="next-h">{band.title}</h2>
        <p className="line">{band.line}</p>
      </div>
      <div className="tq-dark-side">
        {band.dots}
        <LinkButton to={band.to} kind="white" size="lg" arrow={!band.icon}>
          {band.cta}
          {band.icon && <Icon name={band.icon} size={16} width={2} />}
        </LinkButton>
      </div>
    </section>
  );
}

const CALL_BAND = {
  title: 'Make your first practice call',
  line: 'Talk to an AI buyer and use what you learned. Your first call sets your readiness on six skills.',
  cta: 'Go to Practise',
  icon: 'phone',
  to: '/prototype/learn/practise',
};

/** Every Sales basics quiz passed: approved image 07. The band goes after the first call. */
function Finished({ state, stages, preview }) {
  const { view } = stages.sales;
  return (
    <>
      <PageHead
        kicker={`${stageOf(stages, 'sales')} · Learning · Sales learning`}
        title={
          <>
            Sales learning is <Hl>finished</Hl>
          </>
        }
        pill={<StatusPill status="done" />}
        lead={`You passed all ${view.total} ${view.category.name} quizzes. Practise is open.`}
      />
      {state.learner.calls.length === 0 && <NextBand band={CALL_BAND} />}
      <div className="tq-wrap stretch">
        <section className="tq-card" style={{ flex: '1 1 520px' }} aria-labelledby="basics-h">
          <CardHead icon="check" tone="done" id="basics-h" title={view.category.name} sub={`${view.doneCount} of ${view.total} topics done · pass mark ${view.category.passMark}%`} />
          <TopicTable view={view} short preview={preview} />
          <p className="tq-small">Every topic stays open. Read or try any of them again. Your best quiz score counts.</p>
        </section>
        <section className="tq-card tq-sidecard" aria-labelledby="learned-h">
          <CardHead icon="flag" id="learned-h" title="What you learned" />
          <ul className="tq-checks" style={{ gap: 18 }}>
            {view.topics.map((t) => (
              <CheckItem key={t.id} done title={t.learned} />
            ))}
          </ul>
        </section>
      </div>
      <BetaCards />
    </>
  );
}

/** Sales learning (Sales training before G-07): the next topic, Sales basics and the Beta categories (approved image 02). */
export default function SalesTraining() {
  const { state } = useProto();
  const view = courseView(state);
  const stages = stagesFor(state, view);
  const preview = state.role !== 'learner';

  if (!stages.sales.open && !preview) return <LockedStage stage="sales" view={view} stages={stages} />;
  if (stages.sales.done) return <Finished state={state} stages={stages} preview={preview} />;

  const sales = stages.sales.view;
  const pct = Math.round((sales.doneCount / sales.total) * 100);
  return (
    <>
      <PageHead
        kicker={`${stageOf(stages, 'sales')} · Learning · Sales learning`}
        title={
          <>
            Learn how to <Hl>sell</Hl>
          </>
        }
        lead="You know the product. Now learn how to talk about it with a customer. Finish Sales basics and Practise opens."
      />
      {sales.next && <NextBand band={salesBand(sales)} />}
      <div className="tq-wrap stretch">
        <section className="tq-card here" style={{ flex: '1 1 520px', gap: 18 }} aria-labelledby="basics-h">
          <CardHead
            icon="target"
            tone="pink"
            id="basics-h"
            title={sales.category.name}
            sub={`${sales.total} topics · for everyone`}
            extra={<span className="tq-pill">Needed for Practise</span>}
          />
          <div className="tq-stage-prog">
            <div className="row">
              <b>
                {sales.doneCount} of {sales.total} topics done
              </b>
              <span>{pct}%</span>
            </div>
            <Bar2 percent={pct} label={`${sales.doneCount} of ${sales.total} topics done`} />
          </div>
          <TopicTable view={sales} preview={preview} />
        </section>
        <section className="tq-card tq-sidecard" aria-labelledby="how-h">
          <CardHead icon="list" id="how-h" title="How a topic works" />
          <ol className="tq-vsteps">
            {TOPIC_STEPS.map((s, i) => (
              <li key={s.key}>
                <span className="tq-dot todo">{i + 1}</span>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <b style={{ fontSize: 15 }}>{s.name}</b>
                  <span className="tq-small">{s.note}</span>
                </span>
              </li>
            ))}
          </ol>
          {/* G-07: Try it left the topic; its hands-on practice is the topic's drill in Practise (approved image 04) */}
          <div style={{ background: '#F3F0FF', borderRadius: 16, padding: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <b style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 16, color: '#3D22A3' }}>
              <Icon name="practise" size={20} width={2} />
              Hands-on practice is in Practise
            </b>
            <p className="tq-p" style={{ margin: 0 }}>
              After {sales.category.name}, Practise has a short AI chat for each topic, with a {view.product.name} buyer. It gives you feedback on the same steps.
            </p>
            <ArrowLink to="/prototype/learn/practise">See Practise</ArrowLink>
          </div>
        </section>
      </div>
      <BetaCards />
    </>
  );
}
