import { Button, Result, Spin } from 'antd';
import { CheckCircleFilled, ExperimentOutlined, MailOutlined, MessageOutlined } from '@ant-design/icons';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { IconTile } from '../../../components/ui.jsx';
import { useRememberProgram } from '../../../context/ProgramContext.jsx';
import { errorMessage } from '../../../services/api.js';
import { salesPath, useSales } from './useSales.js';
import { BETA_ICON } from './SalesHome.jsx';

function CallExample({ lines }) {
  return (
    <div className="tq-call">
      {lines.map(([who, text], i) => (
        <div key={i} className={`tq-bubble ${who === 'buyer' ? 'customer' : 'salesperson'}`}>
          <span>{who === 'buyer' ? 'Customer' : 'Salesperson'}</span>
          <p>{text}</p>
        </div>
      ))}
    </div>
  );
}

function EmailExample({ mail }) {
  return (
    <div className="tq-email">
      <div className="tq-email-head">
        {mail.to && <div>To: {mail.to}</div>}
        <div>Subject: <b>{mail.subject}</b></div>
      </div>
      <div className="tq-email-body">
        {mail.lines.map((p, i) => <p key={i}>{p.split('\n').map((line, j) => <span key={j}>{j > 0 && <br />}{line}</span>)}</p>)}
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
  const cat = data.beta.find((c) => c.id === categoryId);
  if (!cat) return <Result status="404" title="This page is not here" extra={<Button onClick={() => navigate(salesPath(programId))}>Back to Sales training</Button>} />;
  const ex = cat.example;
  const isMail = !!ex?.email;

  return (
    <>
      <div className="tq-crumb"><Link to={salesPath(programId)}>Sales training</Link> / {cat.name}</div>
      <h1 className="mw-page-title tq-more-title">{cat.name} <span className="tq-beta big">Beta</span></h1>
      <p className="mw-page-sub">{cat.text}</p>
      <div className="tq-preview-note">
        <ExperimentOutlined />
        <span><b>This is an early preview.</b> You do not need it to open Practise. Topics and examples will change with input from the MeraWork sales team.</span>
      </div>
      <div className="tq-more-page">
        <section className="card tq-more-topics">
          <div className="tq-card-head">
            <IconTile small icon={BETA_ICON[cat.icon]} color="violet" />
            <div><b>Topics</b><span>{cat.topics.length} topics · example list</span></div>
          </div>
          <ol>
            {cat.topics.map((t, i) => (
              <li key={t.title} className={t.title === ex?.title ? 'on' : ''}>
                <div className="tq-more-topic">
                  <span className="tq-topic-num">{i + 1}</span>
                  <div><b>{t.title}</b><span>{t.note}</span></div>
                </div>
              </li>
            ))}
          </ol>
        </section>
        {ex && (
          <section className="card tq-more-example">
            <div className="tq-card-head">
              <span className="tq-pink-tile">{isMail ? <MailOutlined /> : <MessageOutlined />}</span>
              <div><b>{ex.title}</b><span>{ex.sub}</span></div>
              <em className="tq-chip">Example</em>
            </div>
            {isMail ? <EmailExample mail={ex.email} /> : <CallExample lines={ex.call} />}
            {ex.why?.length > 0 && (
              <div className="tq-why">
                <b>Why it works</b>
                <ul>
                  {ex.why.map(([point, detail]) => (
                    <li key={point}><CheckCircleFilled /><div><b>{point}</b><span>{detail}</span></div></li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}
      </div>
    </>
  );
}
