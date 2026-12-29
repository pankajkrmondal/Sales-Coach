/**
 * Settings (TrainIQ UI, Phase 3; Super Admin): the limits that keep AI spend under
 * control, the rules new products start with, and the parts of the app marked Beta.
 * Read only: the values come from the server's configuration and program defaults.
 */
import { Alert, Card, Skeleton, Tag } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../../services/api.js';
import { useAdminPath } from './base.js';

const usd = (n) => `$${Number(n || 0).toFixed(2)}`;
const onOff = (v) => (v ? 'On' : 'Off');

function Row({ label, text, value }) {
  return (
    <div className="mw-set-row">
      <div>
        <b>{label}</b>
        {text && <span>{text}</span>}
      </div>
      <strong>{value}</strong>
    </div>
  );
}

function Panel({ title, tag = 'Read only here', intro, children }) {
  return (
    <Card className="mw-panel" style={{ height: '100%' }}>
      <div className="mw-set-head">
        <h3>{title}</h3>
        {tag && <Tag className={`mw-round-tag ${tag === 'Beta' ? 'mw-beta' : ''}`}>{tag}</Tag>}
      </div>
      {intro && <p className="mw-set-intro">{intro}</p>}
      {children}
    </Card>
  );
}

const BETA = [
  { for: 'Sales Manager', title: 'Team readiness', text: 'A sales manager sees their team\'s course progress and practice scores.' },
  { for: 'Product Manager', title: 'Product Manager role', text: 'Looks after the content of their own products.' },
  { for: 'Super Admin', title: 'Public sign-up and sign-up approvals', text: 'People can ask to join from the sign-up page; an admin approves them.', link: '/admin/signups' },
];

export default function SettingsPage() {
  const at = useAdminPath();
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-settings-overview'],
    queryFn: () => api.get('/admin/settings/overview').then((r) => r.data),
  });
  if (error) return <Alert type="error" showIcon message={errorMessage(error)} />;
  if (isLoading || !data) return <Card className="mw-panel"><Skeleton active /></Card>;
  const { ai, limits, rules } = data;

  return (
    <>
      <div className="mw-admin-grid two-even">
        <Panel title="AI limits">
          <Row label="Daily AI cap" text="All companies together. AI work pauses for the rest of the day once it is reached." value={usd(ai.dailyUsd)} />
          <Row label="Monthly AI budget" value={usd(ai.monthlyUsd)} />
          <div className="mw-set-group">Each learner, each day</div>
          <Row label="Practice conversations" value={limits.practiceRoleplaysPerDay} />
          <Row label="Certification conversations" value={limits.certificationRoleplaysPerDay} />
          <Row label="Questions about lessons" value={limits.assistantQuestionsPerDay} />
          <div className="mw-set-group">Each conversation</div>
          <Row label="Messages from the learner" text="The buyer's reply to the last one closes the conversation." value={limits.roleplayTurnCap} />
          <Row label="Time to finish" text="An unfinished conversation closes after this." value={`${limits.roleplaySessionHours} hours`} />
        </Panel>

        <Panel
          title="Rules for new products"
          intro="Each product starts with these. The three stages always open in turn: Practise when Learning is finished, Certification when Practise is finished."
        >
          <div className="mw-set-group">Stage 1 · Learning</div>
          <Row label="Quiz pass mark" text="A module is finished when its quiz is passed at this mark." value={`${rules.quizPassMark}%`} />
          <Row label="Modules open in order" text="Each module opens when the one before it is finished." value={onOff(rules.strictOrder)} />
          <div className="mw-set-group">Stage 2 · Practise</div>
          <Row label="Practise needs Learning finished" text="Practise opens once every module is finished." value={onOff(rules.practiceNeedsCourse)} />
          <Row label="Readiness needed" text="The overall score that opens the certification conversation." value={`${rules.overallPassMark}%`} />
          <div className="mw-set-group">Stage 3 · Certification</div>
          <Row label="Certification conversations to pass" value={rules.certRequired} />
          <Row label="Pilot certificates" text='Certificates are marked "Pilot" until scoring is confirmed by a sales lead.' value={onOff(rules.pilotCertificates)} />
        </Panel>
      </div>

      <Panel title="Beta areas" tag="Beta" intro="These parts keep working as they do today, with a Beta label.">
        {BETA.map((b) => (
          <div key={b.title} className="mw-set-beta">
            <div>
              <span className="for">For: {b.for}</span>
              <b>{b.title}</b>
              <span>{b.text}{b.link && <> <Link to={at(b.link)}>Open</Link></>}</span>
            </div>
            <Tag className="mw-round-tag mw-beta">Beta</Tag>
          </div>
        ))}
        <div className="mw-set-beta">
          <div>
            <span className="for">For: everyone</span>
            <b>Public sign-up</b>
            <span>The sign-up page is {data.signupEnabled ? 'open' : 'closed'} now. Change it on <Link to={at('/admin/signups')}>Sign-up approvals</Link>.</span>
          </div>
          <Tag className="mw-round-tag" color={data.signupEnabled ? 'green' : 'default'}>{data.signupEnabled ? 'Open' : 'Closed'}</Tag>
        </div>
      </Panel>
    </>
  );
}
