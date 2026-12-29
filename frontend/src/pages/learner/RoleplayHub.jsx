import { useEffect, useState } from 'react';
import {
  App, Card, Col, Modal, Progress, Row, Space, Table, Tag, Typography,
} from 'antd';
import {
  AimOutlined, ArrowRightOutlined, LoadingOutlined, MessageOutlined, TrophyOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import dayjs from 'dayjs';
import api, { errorMessage } from '../../services/api.js';
import { IconTile, PageHeader } from '../../components/ui.jsx';
import { BuyerAvatar, BuyerBanner, RoleArt } from '../../components/RoleArt.jsx';
import { Band, Button, Empty, Loading } from '../../components/scoped.jsx';
import { PressCard } from '../../tq/ui.jsx';
import LoadFailed from '../../components/LoadFailed.jsx';
import BasicsBand from './BasicsBand.jsx';
import PractiseLocked from './PractiseLocked.jsx';
import { openRow } from './openRow.js';
import { useDrills } from './useDrills.js';
import { stageLabel, useSales } from './sales/useSales.js';

export const END_REASON = {
  next_step: { color: 'green', text: 'next step agreed' },
  buyer_ended: { color: 'orange', text: 'buyer ended the conversation' },
  turn_cap: { color: 'default', text: 'message limit reached' },
  learner_ended: { color: 'default', text: 'you ended the conversation' },
  expired: { color: 'default', text: 'timed out' },
};

/** One buyer: who they are and how the call came about (never their hidden concerns). */
export function BuyerCard({ persona, actions, compact = false }) {
  const c = persona.company;
  return (
    <Card size="small" style={{ height: '100%' }} actions={actions}>
      <Space direction="vertical" size={4} style={{ width: '100%' }}>
        <Space align="center" size={10}>
          <BuyerAvatar name={persona.name} size={compact ? 36 : 48} />
          <Space direction="vertical" size={0}>
            <Space wrap>
              <Typography.Text strong>{persona.name}</Typography.Text>
              {/* 7A (29 Dec 2026): RETIRED, learners are not told that a buyer is a draft. {persona.status === 'draft' && <Tag color="gold">draft</Tag>} */}
            </Space>
            <Typography.Text type="secondary">{persona.title}{c ? ` at ${c.name}` : ''}</Typography.Text>
          </Space>
        </Space>
        <Space size={[4, 4]} wrap>
          {c?.industry && <Tag>{c.industry}</Tag>}
          {c?.employees && <Tag>{c.employees.toLocaleString('en-IN')} employees</Tag>}
          {persona.team_type && <Tag>{persona.team_type}</Tag>}
          {persona.need && <Tag>{persona.need}</Tag>}
        </Space>
        {!compact && persona.scenario_brief && (
          <Typography.Paragraph type="secondary" ellipsis={{ rows: 3, expandable: true, symbol: 'more' }} style={{ marginBottom: 0 }}>
            {persona.scenario_brief}
          </Typography.Paragraph>
        )}
      </Space>
    </Card>
  );
}

function whenLabel(d) {
  const day = dayjs(d).startOf('day');
  const today = dayjs().startOf('day');
  if (day.isSame(today)) return 'Today';
  if (day.isSame(today.subtract(1, 'day'))) return 'Yesterday';
  return dayjs(d).format('D MMM');
}

/** Ring with the overall score and one bar per skill, each with a marker at the pass mark. */
function ReadinessCard({ readiness, practiceComplete, missing }) {
  const { overall, passMark, dimensions, source } = readiness;
  const weak = new Set([...dimensions].sort((a, b) => a.score - b.score).slice(0, 2).filter((d) => d.score < passMark).map((d) => d.key));
  // P11 (29 Dec 2026): Practise can also ask for a number of calls; the server says when it is finished.
  // After a certification call the number here comes from that call, so it is compared with the target.
  const ready = overall !== null && (source === 'certification' ? overall >= passMark : practiceComplete);
  return (
    <Card className="mw-rp-card" style={{ height: '100%' }}>
      <div className="mw-rp-card-head">
        <Space><IconTile small icon={<AimOutlined />} color="blue" /><Typography.Title level={5} style={{ margin: 0 }}>Your readiness</Typography.Title></Space>
        {overall !== null && <Tag color={ready ? 'green' : 'gold'} style={{ margin: 0 }}>{ready ? 'Ready for certification' : 'Training required'}</Tag>}
      </div>
      {overall === null ? (
        <Typography.Paragraph type="secondary" style={{ margin: '16px 0 0' }}>
          Your readiness appears after your first scored practice conversation. It is scored on six skills, and practice is done when it reaches {passMark}%.
        </Typography.Paragraph>
      ) : (
        <>
          <div className="mw-rp-ring-row">
            <Progress
              type="circle"
              size={120}
              strokeWidth={9}
              percent={overall}
              strokeColor="var(--mw-primary)"
              format={() => (
                <span className="mw-rp-ring-text"><b>{Math.round(overall)}%</b><span>target {passMark}%</span></span>
              )}
            />
            <div>
              <Typography.Paragraph style={{ marginBottom: 6 }}>
                Practise is finished when your readiness reaches <b>{passMark}%</b>.{' '}
                {ready ? (overall < passMark ? 'You reached it before, so certification stays open.' : 'You are there: take a certification conversation.') : <>Still needed: <b>{missing.length ? missing.map((m) => m.text).join(' · ') : `${Math.ceil(passMark - overall)} more points`}</b>.</>}
              </Typography.Paragraph>
              <p className="mw-card-note">Readiness comes from the six skills below, scored on each practice conversation.</p>
            </div>
          </div>
          <div className="mw-rp-skills">
            {dimensions.map((d) => (
              <div key={d.key} className={`mw-rp-skill${weak.has(d.key) ? ' weak' : ''}`}>
                <div className="mw-rp-skill-top"><span>{d.name}{weak.has(d.key) ? ' · improve' : ''}</span><b>{d.score}</b></div>
                <div className="mw-rp-bar">
                  <span className="fill" style={{ width: `${Math.min(100, d.score)}%` }} />
                  <span className="mark" style={{ left: `${passMark}%` }} title={`Pass mark ${passMark}`} />
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

/** The steps every practice conversation should follow, phrased for one role. */
/**
 * What this buyer wants from the product, in one sentence, from their own brief (for example
 * "Wants to know whether MeraWork can show why some shifts fall behind plan."). Falls back to the role's goals.
 */
export function wantsLine(role, buyer) {
  const sentences = String(buyer?.scenario_brief || '').split(/(?<=[.!?])\s+/).filter((t) => !/^you are meeting\b/i.test(t));
  const rules = [
    [/\bwants? to (.+)$/i, 'Wants to '],
    [/\bto (understand|know|see|find out) (.+)$/i, 'Wants to ', 1],
    [/\basking (how|whether|if|what|about) (.+)$/i, 'Wants to know ', 1],
  ];
  // The first sentence that names something specific (the product, a team, a site), not just "a closer look"
  for (const t of sentences) {
    for (const [re, lead, keep] of rules) {
      const m = t.match(re);
      if (!m) continue;
      const line = `${lead}${keep ? `${m[1]} ${m[2]}` : m[1]}`.replace(/,? and (she|he|they) .*$/i, '').replace(/\s+/g, ' ').replace(/[.!?]*$/, '.');
      if (/\s[A-Z]/.test(line)) return line;
    }
  }
  const goals = (role.goals || []).slice(0, 2).map((g) => String(g).trim().replace(/[.;]+$/, ''));
  return goals.map((g) => `${g[0].toUpperCase()}${g.slice(1)}.`).join(' ');
}

// The goal meter's little story: sceptical, then neutral, then interested (the target)
const GOAL_STEPS = [
  { n: 1, label: 'Sceptical', color: 'var(--mw-muted)' },
  { n: 2, label: 'Neutral', color: 'var(--mw-warn)' },
  { n: 3, label: 'Interested', color: 'var(--mw-good)' },
  { n: 4, label: 'Ready to commit', color: 'var(--mw-primary)' },
];

/**
 * Animated target in the brief: the pills fill grey, amber, then green (the target), hold, and start again.
 * Restarts every time the brief opens. Only colours change, so it also runs with reduced motion.
 */
function GoalMeter({ play }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    setStep(0);
    if (!play) return undefined;
    const CYCLE = [0, 1, 2, 2, 3, 3, 3]; // ticks of 900 ms: sceptical, neutral, interested (the goal), then ready to commit, held
    let i = 0;
    const id = setInterval(() => { i = (i + 1) % CYCLE.length; setStep(CYCLE[i]); }, 900);
    return () => clearInterval(id);
  }, [play]);
  const cur = GOAL_STEPS[step];
  const done = step >= 2;
  return (
    <div className={`mw-rp-brief-target${done ? ' done' : ''}`} aria-label="Target: Interested or better">
      <span className="mw-rp-meter-pills">
        {[1, 2, 3, 4].map((n) => (
          <i key={n} className={n === step + 1 && done ? 'goal' : undefined} style={n <= cur.n ? { background: cur.color } : undefined} />
        ))}
      </span>
      <b key={cur.label} className="mw-rp-goal-word" style={{ color: cur.color }}>{cur.label}</b>
      <span className="mw-rp-goal-note">{step === 3 ? '✓ even better' : done ? '✓ goal reached' : 'goal: Interested or better'}</span>
    </div>
  );
}

/** Full-screen brief shown before a conversation: who the buyer is, what they want, and what the salesperson must do. */
export function RoleBrief({ role, index, buyer, mode, open, onClose, onStart, starting, disabled, reason }) {
  if (!role) return null;
  const cert = mode === 'certification';
  const c = buyer?.company;
  const wants = wantsLine(role, buyer);
  return (
    <Modal
      open={open}
      onCancel={starting ? undefined : onClose}
      closable={false}
      maskClosable={!starting}
      width="100vw"
      className="mw-rp-brief mw-rp-brief-full"
      title={null}
      footer={(
        <Space>
          <Button size="lg" onClick={onClose} disabled={starting}>Cancel</Button>
          <Button kind="primary" size="lg" icon={cert ? 'award' : 'practise'} loading={starting} disabled={disabled} onClick={onStart}>
            {starting && !buyer ? 'Preparing your buyer…' : cert ? 'Start certification conversation' : 'Start conversation'}
          </Button>
        </Space>
      )}
    >
      <div className="mw-rp-brief-layout">
        <div className="mw-rp-brief-photo">
          <BuyerBanner key={buyer?.name || role.name} name={buyer?.name} role={role.name} index={index} />
        </div>
        <div className="mw-rp-brief-side">
          <div className="mw-rp-brief-id">
            <div className="mw-eyebrow">{cert ? 'Certification buyer' : 'Buyer role'} · {role.name}</div>
            {buyer ? (
              <>
                <Typography.Title level={2} style={{ margin: '4px 0 2px' }}>{buyer.name}</Typography.Title>
                <Typography.Text type="secondary">{buyer.title}{c ? ` at ${c.name}` : ''}</Typography.Text>
                <Space size={[6, 6]} wrap style={{ marginTop: 10, display: 'flex' }}>
                  {c?.industry && <Tag>{c.industry}</Tag>}
                  {c?.employees && <Tag>{c.employees.toLocaleString('en-IN')} employees</Tag>}
                </Space>
              </>
            ) : (
              <>
                <Typography.Title level={2} style={{ margin: '4px 0 2px' }}>{role.name}</Typography.Title>
                <Typography.Text type="secondary">A new buyer will be prepared for you. This can take up to a minute.</Typography.Text>
              </>
            )}
          </div>

          {wants && (
            <div className="mw-rp-brief-block">
              <div className="mw-eyebrow">What they want from this call</div>
              <p>{wants}</p>
            </div>
          )}

          <div className="mw-rp-brief-goal">
            <div className="mw-eyebrow">Your goal</div>
            {cert ? (
              <p>Run the whole conversation on your own: settle every concern the buyer raises and agree a clear next step. You are scored at the end.</p>
            ) : (
              <>
                <p>Win {buyer ? buyer.name.split(' ')[0] : 'the buyer'} over. Turn <b>Buyer sentiment</b> green, settle every concern, and agree a next step.</p>
                <GoalMeter play={open} />
              </>
            )}
          </div>

          {disabled && !starting && (
            <Band tone="warn"><p>{reason}</p></Band>
          )}
        </div>
      </div>
    </Modal>
  );
}


/** Learner roleplay home: readiness, the recommended buyer, buyers by role, certification, past calls (doc 09 phase 5). */
// 7A (29 Dec 2026): RETIRED, the admin's mood decides how a buyer behaves, so learners no longer pick a level.
// const DIFFICULTY_HELP = {
//   easy: 'Open and friendly; raises only the main concerns.',
//   realistic: 'Like a real busy buyer.',
//   tough: 'Rushed and sceptical; pushes back and asks for proof.',
// };

export default function RoleplayHub() {
  const { programId } = useParams();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [starting, setStarting] = useState(null);
  const [buildingRole, setBuildingRole] = useState(null);
  const [briefRole, setBriefRole] = useState(null);
  // 7A (29 Dec 2026): RETIRED, see DIFFICULTY_HELP.
  // // Practice buyer mood; kept for the browser session so a learner's choice sticks between chats
  // const [difficulty, setDifficulty] = useState(() => window.sessionStorage.getItem('rp-difficulty') || 'realistic');
  // const pickDifficulty = (v) => { setDifficulty(v); window.sessionStorage.setItem('rp-difficulty', v); };
  // Sales training (when the course has it) must be finished first; its progress is in this browser
  const sales = useSales(programId);
  const drills = useDrills(programId); // the list of BasicsBand
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['roleplay-hub', programId],
    queryFn: () => api.get(`/learn/programs/${programId}/roleplay`).then((r) => r.data),
  });
  const start = useMutation({
    mutationFn: ({ personaId, mode }) => api.post('/learn/roleplay/sessions', { personaId, mode }).then((r) => r.data),
    onMutate: ({ personaId }) => setStarting(personaId),
    onSuccess: (d) => navigate(`/learn/roleplay/${d.sessionId}`),
    onError: (err) => message.error(errorMessage(err)),
    onSettled: () => setStarting(null),
  });
  // Picking a role: practise with a buyer of that role, creating one the first time
  const byRole = useMutation({
    mutationFn: async (role) => {
      const all = [...data.practicePersonas, ...data.myPracticePersonas];
      const found = all.find((p) => p.role === role);
      if (found) return found;
      const r = await api.post(`/learn/programs/${programId}/roleplay/personas`, { role }, { timeout: 180_000 });
      return r.data.persona;
    },
    onMutate: (role) => setBuildingRole(role),
    onSuccess: (persona) => {
      queryClient.invalidateQueries({ queryKey: ['roleplay-hub', programId] });
      start.mutate({ personaId: persona.id, mode: 'practice' });
    },
    onError: (err) => message.error(errorMessage(err)),
    onSettled: () => setBuildingRole(null),
  });

  if (isLoading) return <Loading />;
  if (!data) return <LoadFailed title="Practise could not be loaded" error={error} onRetry={refetch} retrying={isFetching} home />;

  // 7A (29 Dec 2026): RETIRED, only "Other buyers" used it.
  // const practiceBuyers = [...data.practicePersonas, ...data.myPracticePersonas.filter((p) => !data.practicePersonas.some((x) => x.id === p.id))];
  const practiceLeft = Math.max(0, data.usage.practice.limit - data.usage.practice.used);
  const practiceBlocked = !data.practiceOpen || practiceLeft === 0;
  const certFull = data.usage.certification.used >= data.usage.certification.limit;
  const limitText = `You have used all ${data.usage.practice.limit} practice conversations for today. More open at midnight (IST).`;
  const rec = data.recommended;
  // One violet button: the first drill not done yet; after the warm-ups, the recommended call
  const drillFirst = drills.left > 0 && !!drills.data?.topics?.some((t) => !t.result);
  // 7A (29 Dec 2026): RETIRED, only "Other buyers" used it.
  // const others = practiceBuyers.filter((p) => p.id !== rec?.persona.id);
  // Every start goes through the brief: by role (buyer found or built), or a given buyer and mode
  const openBrief = ({ roleName, buyer = null, mode = 'practice' }) => {
    const index = data.roles.findIndex((r) => r.name === roleName);
    const role = data.roles[index] || { name: roleName || buyer?.title || 'Buyer', goals: [], pains: [], measures: [] };
    const found = buyer || [...data.practicePersonas, ...data.myPracticePersonas].find((p) => p.role === roleName && !p.is_certification) || null;
    setBriefRole({ role, index: Math.max(0, index), buyer: found, mode });
  };
  const practise = (p) => openBrief({ roleName: p.role, buyer: p });

  if (!data.practiceOpen && !data.preview) {
    return (
      <PractiseLocked
        programId={programId}
        sales={sales}
        modulesDone={data.totals.modulesComplete}
        modules={data.totals.modules}
        courseComplete={data.courseComplete && data.salesComplete === false}
      />
    );
  }

  return (
    <>
      <PageHeader
        eyebrow={`${stageLabel(sales, 'practise')} · Practise`}
        title="Practise"
        accent="selling"
        subtitle={`Practise with AI buyers as you would with real customers: understand their needs, answer their questions, address their concerns and agree a clear next step. Each conversation allows up to ${data.turnCap} messages.`}
        // 7A (29 Dec 2026): RETIRED, the difficulty picker; the admin's mood decides.
        // extra={(
        //   <div className="mw-rp-difficulty">
        //     <span>Buyer for practice</span>
        //     <Segmented
        //       value={difficulty}
        //       onChange={pickDifficulty}
        //       options={[
        //         { value: 'easy', label: 'Easy' },
        //         { value: 'realistic', label: 'Realistic' },
        //         { value: 'tough', label: 'Tough' },
        //       ]}
        //     />
        //     <small>{DIFFICULTY_HELP[difficulty]}</small>
        //   </div>
        // )}
      />
      {data.practiceOpen && practiceLeft === 0 && (
        <Band tone="warn"><p>{limitText}</p></Band>
      )}
      {data.preview && (
        <Band tone="warn"><p>Admin preview: locks and approvals do not apply to you (draft buyers are shown), and your conversations never count towards a certificate.</p></Band>
      )}

      {/* P9 (29 Dec 2026): the drills come first, as warm-ups before the calls */}
      <BasicsBand programId={programId} />

      {data.roles?.length > 0 && (
        <section style={{ marginBottom: 24 }}>
          <Typography.Title level={4} style={{ marginBottom: 4 }}>Practise by role</Typography.Title>
          <Typography.Paragraph type="secondary">Select the decision-maker you want to practise with. Each role raises the questions and concerns that matter most in that position.</Typography.Paragraph>
          <div className="mw-rp-roles">
            {data.roles.map((r, i) => {
              const busy = buildingRole === r.name;
              // P12 (29 Dec 2026): the mood of the practice buyer this card opens
              const mood = data.practicePersonas.find((p) => p.role === r.name)?.mood_label;
              return (
                <PressCard key={r.name} className="mw-rp-role" disabled={byRole.isPending || start.isPending} onClick={() => openBrief({ roleName: r.name })}>
                  <span className="mw-rp-role-art">
                    <RoleArt role={r.name} index={i} />
                    {busy && <span className="mw-rp-role-busy"><LoadingOutlined /></span>}
                  </span>
                  <span className="mw-rp-role-body">
                    <span className="mw-rp-role-text">
                      <b>{r.name}</b>
                      {mood && <small className="mw-rp-role-mood">{mood} buyer</small>}
                      <span>{busy ? 'Preparing your buyer. This can take up to a minute.' : r.summary || 'Practise a conversation with this role.'}</span>
                    </span>
                    <ArrowRightOutlined className="mw-rp-role-go" />
                  </span>
                </PressCard>
              );
            })}
          </div>
        </section>
      )}
      <RoleBrief
        role={briefRole?.role}
        index={briefRole?.index ?? 0}
        buyer={briefRole?.buyer}
        mode={briefRole?.mode}
        open={!!briefRole}
        onClose={() => setBriefRole(null)}
        onStart={() => (briefRole.buyer
          ? start.mutate({ personaId: briefRole.buyer.id, mode: briefRole.mode })
          : byRole.mutate(briefRole.role.name))}
        starting={byRole.isPending || start.isPending}
        disabled={briefRole?.mode === 'certification' ? !data.certificationOpen || certFull : practiceBlocked}
        reason={data.practiceOpen ? limitText : 'Practise is not open yet. Finish Learning first.'}
      />

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} lg={14}><ReadinessCard readiness={data.readiness} practiceComplete={data.practiceComplete} missing={data.certificationMissing || []} /></Col>
        <Col xs={24} lg={10}>
          {rec ? (
            <Card className="mw-rp-card mw-rp-recommended" style={{ height: '100%' }}>
              <div className="mw-eyebrow" style={{ color: 'var(--mw-primary)' }}>Recommended for you</div>
              <div className="mw-rp-person">
                <BuyerAvatar name={rec.persona.name} size={56} />
                <div><div className="mw-rp-name">{rec.persona.name}</div><Typography.Text type="secondary">{rec.persona.title}{rec.persona.company ? ` · ${rec.persona.company.name}` : ''}</Typography.Text></div>
              </div>
              <Typography.Paragraph style={{ margin: '12px 0 20px' }}><b>Why:</b> {rec.reason}</Typography.Paragraph>
              <Button kind={drillFirst ? 'outline' : 'primary'} size="lg" icon="practise" loading={starting === rec.persona.id} disabled={practiceBlocked} onClick={() => practise(rec.persona)}>
                Start practice conversation
              </Button>
              <p className="mw-card-note">
                Scored on the six skills when you finish · {practiceLeft} of {data.usage.practice.limit} practice conversations left today
              </p>
            </Card>
          ) : (
            <Card className="mw-rp-card" style={{ height: '100%' }}>
              <Empty title="No recommendation yet">Pick a buyer role above to start your first practice conversation.</Empty>
            </Card>
          )}
        </Col>
      </Row>

      {/* 7A (29 Dec 2026): RETIRED, "Other buyers": learners pick a role above, and the recommended buyer changes after every call.
      {others.length > 0 && (
        <section style={{ marginBottom: 24 }}>
          <Typography.Title level={4}>Other buyers</Typography.Title>
          <Row gutter={[16, 16]}>
            {others.map((p) => (
              <Col xs={24} md={12} xl={8} key={p.id}>
                <Card className="mw-rp-card" style={{ height: '100%' }}>
                  <div className="mw-rp-person">
                    <BuyerAvatar name={p.name} size={44} />
                    <div><div className="mw-rp-name sm">{p.name}{p.status === 'draft' && <Tag color="gold" style={{ marginLeft: 6 }}>draft</Tag>}</div><Typography.Text type="secondary" style={{ fontSize: 13 }}>{p.title}</Typography.Text></div>
                  </div>
                  <Space size={[6, 6]} wrap style={{ margin: '12px 0' }}>
                    {p.company?.name && <Tag>{p.company.name}</Tag>}
                    {p.company?.industry && <Tag>{p.company.industry}</Tag>}
                    {p.company?.employees && <Tag>{p.company.employees.toLocaleString('en-IN')} people{p.team_type ? ` · ${p.team_type}` : ''}</Tag>}
                  </Space>
                  <div><Button loading={starting === p.id} disabled={practiceBlocked} onClick={() => practise(p)}>Practise</Button></div>
                </Card>
              </Col>
            ))}
          </Row>
        </section>
      )}
      */}

      <div className="mw-rp-certlink">
        <TrophyOutlined />
        <div>
          <b>Certification</b>
          <span>
            {data.certificationOpen
              ? 'Certification is open. Take your certification conversation when you are ready.'
              : `Still needed to open it: ${(data.certificationMissing || []).map((m) => m.text).join(' · ')}.`}
          </span>
        </div>
        <Button arrow onClick={() => navigate(`/learn/programs/${programId}/readiness`)}>Go to Certification</Button>
      </div>

      <Card
        className="mw-rp-card"
        title={(
          <Space>
            <IconTile small icon={<MessageOutlined />} color="violet" />
            <span>Your conversations <Typography.Text type="secondary" style={{ fontWeight: 400 }}>{data.sessions.filter((x) => x.score !== null).length} scored · newest first</Typography.Text></span>
          </Space>
        )}
      >
        <Table
          size="middle"
          rowKey="id"
          dataSource={data.sessions}
          pagination={false}
          scroll={{ x: 'max-content' }} // phones: the table scrolls, not the page
          locale={{ emptyText: 'No conversations yet' }}
          onRow={(r) => ({ onClick: openRow(navigate, `/learn/roleplay/${r.id}`), style: { cursor: 'pointer' } })}
          columns={[
            { title: 'When', dataIndex: 'started_at', render: (v) => <b>{whenLabel(v)}</b> },
            { title: 'Buyer', dataIndex: 'persona', render: (p) => <span>{p.name} <Typography.Text type="secondary">· {p.title}</Typography.Text></span> },
            { title: 'Mode', dataIndex: 'mode', render: (m, r) => <Space size={4}><Tag color={m === 'certification' ? 'purple' : 'blue'}>{m}</Tag>{r.is_preview && <Tag>preview</Tag>}</Space> },
            {
              title: 'Score',
              align: 'right',
              render: (_, r) => (r.score !== null
                ? <Typography.Text strong style={{ color: r.score >= data.readiness.passMark ? 'var(--mw-good)' : undefined }}>{Math.round(r.score)}%</Typography.Text>
                : r.status === 'active' ? <Tag color="processing">in progress</Tag>
                  : r.scoring === 'pending' ? <Tag color="processing">scoring</Tag>
                    : r.scoring === 'failed' ? <Tag color="warning">open to retry</Tag>
                      : <Tag color={END_REASON[r.end_reason]?.color}>{END_REASON[r.end_reason]?.text || '–'}</Tag>),
            },
            {
              title: 'Change',
              align: 'right',
              render: (_, r) => (r.score === null ? '' : r.first ? <Typography.Text type="secondary">First conversation</Typography.Text>
                : r.change > 0 ? <Typography.Text style={{ color: 'var(--mw-good)' }}>+{r.change}</Typography.Text>
                  : r.change < 0 ? <Typography.Text type="danger">{r.change}</Typography.Text> : <Typography.Text type="secondary">0</Typography.Text>),
            },
            { title: 'Scorecard', align: 'right', render: (_, r) => <Link to={`/learn/roleplay/${r.id}`} aria-label={`Open the conversation with ${r.persona.name}, ${whenLabel(r.started_at)}`}>Open <ArrowRightOutlined /></Link> },
          ]}
        />
      </Card>
    </>
  );
}
