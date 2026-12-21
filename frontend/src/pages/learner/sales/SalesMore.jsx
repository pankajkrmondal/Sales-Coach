import { Button, Result, Spin } from 'antd';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useRememberProgram } from '../../../context/ProgramContext.jsx';
import { errorMessage } from '../../../services/api.js';
import { Band, BetaTag, CardHead, CheckItem, Crumbs, PageHead, Pill } from '../../../tq/ui.jsx';
import { salesPath, salesTeam, useSales } from './useSales.js';
import '../../../tq/fonts.js';
import '../../../tq/tq.css';

function ExampleCall({ lines }) {
  return (
    <div className="tq-chat" style={{ maxHeight: 'none', gap: 12 }}>
      {lines.map(([who, text], i) => (
        <div key={i} className={`tq-bubble ${who === 'you' ? 'you' : 'buyer'}`}>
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
        {email.to && (
          <span>
            <span className="tq-muted">To:</span> {email.to}
          </span>
        )}
        <span>
          <span className="tq-muted">Subject:</span> <b>{email.subject}</b>
        </span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '18px 20px', fontSize: 15, lineHeight: 1.6 }}>
        {email.lines.map((l, i) => (
          <span key={i} style={{ whiteSpace: 'pre-line' }}>
            {l}
          </span>
        ))}
      </div>
    </div>
  );
}

/** A Beta category (Calling, Emails): read-only topics and one example. Changes no progress. */
export default function SalesMore() {
  const { programId, categoryId } = useParams();
  const navigate = useNavigate();
  useRememberProgram(programId);
  const sales = useSales(programId);
  const { data } = sales;

  if (sales.error) return <Result status="warning" title={errorMessage(sales.error)} extra={<Button onClick={() => navigate('/learn')}>Back to Home</Button>} />;
  if (sales.isLoading || !data) return <Spin />;
  if (!data.available || !sales.open) return <Navigate to={salesPath(programId)} replace />;
  const c = data.beta.find((x) => x.id === categoryId);
  if (!c) return <Result status="404" title="This page is not here" extra={<Button onClick={() => navigate(salesPath(programId))}>Back to Sales training</Button>} />;
  const example = c.example;

  return (
    <div className="tq tq-in-app">
      <PageHead
        crumbs={<Crumbs items={[{ label: 'Sales training', to: salesPath(programId) }, { label: c.name }]} />}
        title={c.name}
        pill={<BetaTag sm={false} />}
        lead={c.text}
      />
      <Band icon="beta">
        <p>
          {/* G-02 (19 Dec 2026): names the product's own sales team. RETIRED: "…with input from the MeraWork sales team." */}
          <strong>This is an early preview.</strong> You do not need it to open Practise. Topics and examples will change with input from {salesTeam(sales.view?.program?.product?.name)}.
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
        {example && (
          <section className="tq-card" style={{ flex: '2 1 460px' }} aria-labelledby="ex-h">
            <CardHead icon={example.icon} tone="pink" id="ex-h" title={example.title} sub={example.sub} extra={<Pill tone="new">Example</Pill>} />
            {example.call ? <ExampleCall lines={example.call} /> : <ExampleEmail email={example.email} />}
            {example.why?.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, background: '#F3F0FF', borderRadius: 14, padding: '16px 18px' }}>
                <b style={{ fontSize: 14 }}>Why it works</b>
                <ul className="tq-checks" style={{ gap: 10 }}>
                  {example.why.map(([title, note]) => (
                    <CheckItem key={title} done title={title} note={note} />
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
