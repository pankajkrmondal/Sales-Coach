import { useEffect, useState } from 'react';
import { App, Drawer, Progress, Table, Tooltip, Typography } from 'antd';
import { Band, Button, Card, Empty, Explain, Failed, Field, Loading, PageHead, Pill, Stat } from '../../tq/ui.jsx';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import dayjs from 'dayjs';
import api, { errorMessage } from '../../services/api.js';
import { BAND, DimensionRow, scoreColor } from '../../components/Scorecard.jsx';
import { downloadCertificate } from '../learner/ReadinessPage.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROLES } from '../../constants/roles.js';

const SHORT = {
  product_knowledge: 'Product',
  customer_understanding: 'Customer',
  sales_pitching: 'Pitch',
  objection_handling: 'Objections',
  communication: 'Comms',
  closing: 'Closing',
};

function ScoreCell({ value, passMark }) {
  if (value === null || value === undefined) return <Typography.Text type="secondary">–</Typography.Text>;
  return <Typography.Text strong style={{ color: scoreColor(value, passMark) }}>{value}</Typography.Text>;
}

/** One learner: readiness on the six skills, certificate, and every call with its score and transcript. */
function LearnerDrawer({ programId, learnerId, onClose }) {
  const navigate = useNavigate();
  const { message } = App.useApp();
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['manager-learner', programId, learnerId],
    queryFn: () => api.get(`/manager/programs/${programId}/learners/${learnerId}`).then((r) => r.data),
    enabled: !!learnerId,
  });
  const r = data?.readiness;
  return (
    <Drawer open={!!learnerId} onClose={onClose} width={720} title={data?.learner?.name || 'Learner'}>
      <div className="tq tq-themed tq-in-app">
        {error && <Failed onRetry={refetch} retrying={isFetching}>{errorMessage(error)}</Failed>}
        {isLoading && <Loading />}
        {data && (
          <>
            <p className="tq-sub">{data.learner.email}</p>
            {data.certificate && (
              <Card
                title={`Certified ${dayjs(data.certificate.issued_at).format('DD MMM YYYY')}`}
                extra={<Button size="sm" icon="download" onClick={() => downloadCertificate(data.certificate, message)}>PDF</Button>}
              >
                <p className="tq-p">
                  {data.certificate.code} · {data.certificate.overall}%
                  {data.certificate.is_pilot && <> · Pilot certificate<Explain term="pilot" /></>}
                </p>
              </Card>
            )}
            <Card title={<>Readiness<Explain term="readiness" /></>}>
              {r.overall === null ? <Empty title="No scored role plays yet">The score appears after the first one.</Empty> : (
                <>
                  <div className="tq-titlerow">
                    <span className="tq-stat-value">{r.overall}%</span>
                    <Pill tone={r.band === 'ready' ? 'good' : 'warn'}>{BAND[r.band]?.text}</Pill>
                    <span className="tq-small">{r.source === 'certification' ? 'from the certification' : 'estimate from practice'}{r.quizAverage !== null ? ` · quiz average ${r.quizAverage}%` : ''}</span>
                  </div>
                  <div>{r.dimensions.map((d) => <DimensionRow key={d.key} d={d} passMark={r.passMark} />)}</div>
                  {r.recommendedModules?.length > 0 && (
                    <p className="tq-small">Recommended: {r.recommendedModules.map((m) => `M${m.sort_order} ${m.title}`).join(' · ')}</p>
                  )}
                </>
              )}
            </Card>
            <Card title="Role plays">
              <Table
                size="small"
                rowKey="id"
                dataSource={data.sessions}
                pagination={false}
                locale={{ emptyText: 'No role plays yet' }}
                onRow={(s) => ({ onClick: () => navigate(`/learn/roleplay/${s.id}`), style: { cursor: 'pointer' } })}
                columns={[
                  { title: 'Date', dataIndex: 'started_at', render: (v) => dayjs(v).format('DD MMM HH:mm') },
                  { title: 'Buyer', dataIndex: 'persona', render: (p) => `${p.name} (${p.role})` },
                  { title: 'Mode', dataIndex: 'mode', render: (m, s) => <span className="tq-chips"><Pill sm tone={m === 'certification' ? undefined : 'info'}>{m}</Pill>{s.is_preview && <Pill sm tone="new">preview</Pill>}</span> },
                  { title: 'Score', dataIndex: 'score', render: (v, s) => (v !== null ? `${v}%` : s.scoring || '–') },
                ]}
              />
              <p className="tq-small">Click a role play to read it and see its scorecard.</p>
            </Card>
          </>
        )}
      </div>
    </Drawer>
  );
}

/** Team readiness (doc 09 step 6.4, doc 02 module 8): progress, six-skill scores, skill gaps, certification. */
export default function TeamReadiness() {
  const { user } = useAuth();
  // ?program=…&learner=… (from the Admin Panel home) opens that learner's progress
  const [params] = useSearchParams();
  const [programId, setProgramId] = useState(() => params.get('program'));
  const [teamId, setTeamId] = useState(null);
  const [learnerId, setLearnerId] = useState(() => params.get('learner'));
  const { data: programs, error: programsError, refetch: refetchPrograms, isFetching: programsFetching } = useQuery({
    queryKey: ['manager-programs'],
    queryFn: () => api.get('/manager/programs').then((r) => r.data.programs),
  });
  // Teams to filter by: a sales manager's own teams, or every team of the company (G1)
  const { data: teams } = useQuery({
    queryKey: ['manager-teams'],
    queryFn: () => api.get('/manager/teams').then((r) => r.data.teams),
  });
  useEffect(() => {
    if (!programId && programs?.length) setProgramId(programs[0].id);
  }, [programs, programId]);
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['manager-team', programId, teamId],
    queryFn: () => api.get(`/manager/programs/${programId}/team`, { params: teamId ? { teamId } : {} }).then((r) => r.data),
    enabled: !!programId,
  });
  const isSalesManager = user.role === ROLES.SALES_MANAGER;

  const passMark = data?.passMark || 80;
  const columns = [
    { title: 'Learner', dataIndex: 'user', fixed: 'left', width: 200, render: (u) => <div style={{ maxWidth: 200 }}><b>{u.name}</b><br /><Typography.Text type="secondary" ellipsis={{ tooltip: u.email }} className="tq-eyebrow" style={{ maxWidth: 190 }}>{u.email}</Typography.Text></div>, sorter: (a, b) => a.user.name.localeCompare(b.user.name) },
    // G-06: a Super Admin sees the learners of every company
    ...(user.role === ROLES.SUPER_ADMIN ? [{ title: 'Company', width: 150, render: (_, r) => r.user.company || '–', sorter: (a, b) => (a.user.company || '').localeCompare(b.user.company || '') }] : []),
    { title: 'Modules', width: 150, render: (_, r) => <Tooltip title={`${r.modulesComplete} of ${r.modules}`}><Progress percent={r.modules ? Math.round((r.modulesComplete / r.modules) * 100) : 0} size="small" style={{ width: 90 }} /></Tooltip>, sorter: (a, b) => a.modulesComplete - b.modulesComplete },
    { title: 'Quiz avg', dataIndex: 'quizAverage', render: (v) => (v === null ? '–' : `${v}%`) },
    { title: 'Role plays', render: (_, r) => <Tooltip title="practice / certification">{r.practiceCalls} / {r.certificationCalls}</Tooltip> },
    ...(data?.dimensions || []).map((d) => ({
      title: <Tooltip title={d.name}>{SHORT[d.key] || d.name}</Tooltip>,
      key: d.key,
      align: 'center',
      render: (_, r) => <ScoreCell value={r.readiness.dimensions?.find((x) => x.key === d.key)?.score} passMark={passMark} />,
    })),
    {
      title: <>Readiness<Explain term="readiness" /></>,
      width: 130,
      render: (_, r) => (r.readiness.overall === null ? '–' : (
        <span className="tq-li-text">
          <Typography.Text strong>{r.readiness.overall}%</Typography.Text>
          <span className="tq-eyebrow">{r.readiness.source === 'certification' ? 'certification' : 'practice est.'}</span>
        </span>
      )),
      sorter: (a, b) => (a.readiness.overall ?? -1) - (b.readiness.overall ?? -1),
      defaultSortOrder: 'descend',
    },
    {
      title: 'Certificate',
      width: 130,
      render: (_, r) => (r.certificate
        ? <Tooltip title={r.certificate.code}><span><Pill sm tone="good">{dayjs(r.certificate.issued_at).format('DD MMM')}{r.certificate.is_pilot ? ' · pilot' : ''}</Pill></span></Tooltip>
        : <Pill sm tone="new">not yet</Pill>),
    },
  ];

  const failed = programsError || error;

  return (
    <div className="tq tq-themed tq-in-app">
      <PageHead
        title="Team readiness"
        sub="How far your learners are, how they score on the six skills, and who is certified."
        extra={(programs?.length > 1 || teams?.length > 0) && (
          <div className="tq-chips">
            {teams?.length > 0 && (
              <Field label="Team" sm htmlFor="team-filter">
                <select id="team-filter" className="tq-select" value={teamId ?? ''} onChange={(e) => setTeamId(e.target.value || null)}>
                  <option value="">{isSalesManager ? 'All my teams' : 'All learners'}</option>
                  {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </Field>
            )}
            {programs?.length > 1 && (
              <Field label="Course" sm htmlFor="course-filter">
                <select id="course-filter" className="tq-select" value={programId ?? ''} onChange={(e) => setProgramId(e.target.value)}>
                  {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </Field>
            )}
          </div>
        )}
      />
      {isSalesManager && teams && teams.length === 0 && (
        <Band><p>You do not manage a team yet. Ask your Company Admin to add you as a manager of a team.</p></Band>
      )}
      {failed && (
        <Failed title="Team readiness could not be loaded" onRetry={programsError ? refetchPrograms : refetch} retrying={isFetching || programsFetching}>{errorMessage(failed)}</Failed>
      )}
      {(isLoading || (!programs && !programsError)) && <Loading />}
      {programs?.length === 0 && <Empty title="No course yet">Your company has no course with learners to show.</Empty>}
      {data && (
        <>
          <div className="tq-stats">
            <Stat kicker="Learners" value={data.summary.learners} />
            <Stat kicker="Course complete" value={data.summary.courseComplete} />
            <Stat kicker="Ready to sell" value={data.summary.ready} note={`readiness of ${passMark}% or more`} />
            <Stat kicker="Certified" value={data.summary.certified} />
          </div>
          <Card title="Average by skill">
            <div className="tq-grid2">
              {data.averages.map((a) => (
                <div key={a.key} className="tq-skill">
                  <span className="tq-skill-row"><span>{a.name}</span><b>{a.average === null ? '–' : a.average}</b></span>
                  <Progress percent={a.average || 0} showInfo={false} size="small" strokeColor={a.average === null ? 'var(--mw-border-strong)' : scoreColor(a.average, passMark)} />
                </div>
              ))}
            </div>
            {!data.averages.some((a) => a.learners) && <p className="tq-small">Averages appear once learners have scored role plays.</p>}
          </Card>
          <Card title="Learners">
            <p className="tq-small">Click a learner to see their role plays.</p>
            <Table
              size="small"
              rowKey={(r) => r.user.id}
              dataSource={data.rows}
              columns={columns}
              scroll={{ x: 1300 }}
              pagination={{ pageSize: 25, hideOnSinglePage: true }}
              locale={{ emptyText: 'No learners are enrolled in this course yet.' }}
              onRow={(r) => ({ onClick: () => setLearnerId(r.user.id), style: { cursor: 'pointer' } })}
            />
          </Card>
          <LearnerDrawer programId={programId} learnerId={learnerId} onClose={() => setLearnerId(null)} />
        </>
      )}
    </div>
  );
}
