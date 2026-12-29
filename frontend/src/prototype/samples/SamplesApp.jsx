import { App as AntApp, ConfigProvider } from 'antd';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import TqScope from '../../tq/TqScope.jsx';
import { protoTheme } from '../../tq/theme.js';
import { PageHead } from '../../tq/ui.jsx';
import SampleFrame from './SampleFrame.jsx';
import Companies from './Companies.jsx';
import Review from './Review.jsx';
import AiCost from './AiCost.jsx';
import LearnerHome from './LearnerHome.jsx';
import Drill from './Drill.jsx';

/**
 * Package 5A (28 Dec 2026): six sample screens for the user's approval, at /prototype/samples.
 * Made-up data, no API calls, development and staging builds only. They are built with the real
 * parts of src/tq, not with the prototype's own copies, so what is approved is what gets built.
 */
const SAMPLES = [
  { path: 'companies', title: 'Companies', text: 'The list of companies, their courses and their admins.' },
  { path: 'dialog', title: 'A dialog', text: 'Taking a course away from a company.' },
  { path: 'review', title: 'Review', text: 'One part at a time, each with its approve button.' },
  { path: 'ai-cost', title: 'AI cost', text: 'What the AI costs, against the limits.' },
  { path: 'learner-home', title: 'Learner Home', text: 'The next step, the three stages, this week.' },
  { path: 'drill', title: 'A drill', text: 'The practice chat, then the feedback.' },
];

function Start() {
  return (
    <main className="tq-main">
      <div className="tq-col">
        <PageHead title="Sample screens" sub="Six screens to approve. The data is made up, and nothing you do here is saved." />
        <section className="tq-card" aria-label="Samples">
          <ul className="tq-list">
            {SAMPLES.map((s, i) => (
              <li key={s.path} className="tq-li">
                <span className="tq-li-text">
                  <Link to={`/prototype/samples/${s.path}`} className="tq-li-title">
                    {i + 1}. {s.title}
                  </Link>
                  <span className="tq-li-detail">{s.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}

export default function SamplesApp() {
  return (
    <TqScope>
      <ConfigProvider theme={protoTheme}>
        <AntApp className="tq-app">
          <Routes>
            <Route index element={<Start />} />
            <Route element={<SampleFrame side="admin" />}>
              <Route path="companies" element={<Companies key="list" />} />
              <Route path="dialog" element={<Companies key="dialog" openDialog />} />
              <Route path="review" element={<Review />} />
              <Route path="ai-cost" element={<AiCost />} />
            </Route>
            <Route element={<SampleFrame side="learner" />}>
              <Route path="learner-home" element={<LearnerHome />} />
              <Route path="drill" element={<Drill />} />
            </Route>
            <Route path="*" element={<Navigate to="/prototype/samples" replace />} />
          </Routes>
        </AntApp>
      </ConfigProvider>
    </TqScope>
  );
}
