import { useState } from 'react';
import { App, Card, Tag } from 'antd';
import {
  AimOutlined, ArrowRightOutlined, CheckCircleFilled, ClockCircleOutlined, LockOutlined,
  MessageOutlined, SafetyCertificateOutlined, TrophyOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import dayjs from 'dayjs';
import api, { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { BrandMark, IconTile } from '../../components/ui.jsx';
import { Band, Button, Empty, Loading } from '../../components/scoped.jsx';
import { DimensionRow } from '../../components/Scorecard.jsx';
import { BuyerAvatar } from '../../components/RoleArt.jsx';
import { RoleBrief } from './RoleplayHub.jsx';
import { openRow } from './openRow.js';
import LoadFailed from '../../components/LoadFailed.jsx';
import StageLocked from '../../components/StageLocked.jsx';
import { salesPath, stageLabel, useSales } from './sales/useSales.js';

/** Downloads a certificate PDF with the login token (a plain link would not send it). */
export async function downloadCertificate(cert, message) {
  try {
    const res = await api.get(`/learn/certificates/${cert.id}/pdf`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `certificate-${cert.code}.pdf`;
    a.click();
    message.success('Certificate downloaded. Look in the downloads of your browser.');
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  } catch (err) {
    message.error(errorMessage(err));
  }
}

/** The certificate itself, as the learner will download it. */
function CertificateCard({ title, name, text, issued, code, preview = false }) {
  return (
    <div className={`mw-cert${preview ? ' preview' : ''}`}>
      <div className="mw-cert-top">
        <span className="mw-cert-brand"><BrandMark size={preview ? 26 : 32} /><span><small>AAPNA AI</small>Train<b>IQ</b></span></span>
        {preview ? <Tag icon={<LockOutlined />} style={{ margin: 0, borderRadius: 999 }}>Not issued yet</Tag> : <span className="mw-cert-no">Certificate no. {code}</span>}
      </div>
      <div className="mw-eyebrow" style={{ color: 'var(--mw-primary)' }}>Certificate</div>
      <h3>{title}</h3>
      <span className="mw-cert-label">Awarded to</span>
      <div className="mw-cert-name">{name}</div>
      {text && <p>{text}</p>}
      <div className="mw-cert-foot">
        <div>
          <span className="mw-cert-label">Issued</span>
          <b>{issued}</b>
        </div>
        <span className="mw-cert-seal"><TrophyOutlined /></span>
      </div>
      {!preview && <span className="mw-cert-check">Anyone can check this certificate online with its number.</span>}
    </div>
  );
}

function Check({ done, title, sub }) {
  return (
    <div className={`mw-ready-check${done ? ' done' : ''}`}>
      {done ? <CheckCircleFilled /> : <span className="mw-ready-ring" />}
      <div><b>{title}</b><span>{sub}</span></div>
    </div>
  );
}

/** Certification (new UI): locked, ready to take the certification conversation, or certified. */
export default function ReadinessPage() {
  const { programId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { message } = App.useApp();
  const [downloading, setDownloading] = useState(false);
  const [brief, setBrief] = useState(null);
  const { data, error, refetch: loadReadiness, isFetching } = useQuery({
    queryKey: ['readiness', programId],
    queryFn: () => api.get(`/learn/programs/${programId}/readiness`).then((r) => r.data),
  });
  const { data: hub, error: hubError, refetch: loadHub, isFetching: hubFetching } = useQuery({
    queryKey: ['roleplay-hub', programId],
    queryFn: () => api.get(`/learn/programs/${programId}/roleplay`).then((r) => r.data),
  });
  // Sales training (when the course has it) must be finished first; its progress is in this browser
  const sales = useSales(programId);
  const start = useMutation({
    mutationFn: (personaId) => api.post('/learn/roleplay/sessions', { personaId, mode: 'certification' }).then((r) => r.data),
    onSuccess: (d) => navigate(`/learn/roleplay/${d.sessionId}`),
    onError: (err) => message.error(errorMessage(err)),
  });

  // 7A: either answer missing is an error with "Try again", not a spinner forever
  const failed = (data ? null : error) || (hub ? null : hubError);
  if (failed) {
    const retry = () => { if (!data) loadReadiness(); if (!hub) loadHub(); };
    return <LoadFailed title="Certification could not be loaded" error={failed} onRetry={retry} retrying={isFetching || hubFetching} home />;
  }
  if (!data || !hub) return <Loading />;
  const { readiness: r, certificate: cert, totals } = data;
  const programName = data.program.name;
  const certTitle = cert?.title || `${programName} certification`;
  const req = r.requirements;
  const courseDone = totals.modules > 0 && totals.modulesComplete === totals.modules;
  const practiceCount = r.scorecards?.practice ?? 0;
  const certChats = data.scorecards.filter((s) => s.mode === 'certification');

  if (!hub.certificationOpen && !hub.preview && !cert && hub.courseComplete && hub.salesComplete === false) {
    return (
      <StageLocked
        stage={`${stageLabel(sales, 'certification')} · Certification`}
        title="Certification opens when Learning is finished"
        text={`You have finished ${sales.state?.doneCount ?? 0} of ${sales.state?.total ?? 5} Sales learning topics. Finish Sales learning, practise with AI buyers, and certification opens by itself.`}
        cta="Continue Sales learning"
        to={salesPath(programId)}
      />
    );
  }
  if (!hub.certificationOpen && !cert && !hub.courseComplete) {
    return (
      <StageLocked
        stage={`${stageLabel(sales, 'certification')} · Certification`}
        title="Certification opens when Learning is finished"
        text={`You have finished ${totals.modulesComplete} of ${totals.modules} modules. Pass the rest of the module quizzes${sales.available ? ', then Sales learning' : ''}, practise with AI buyers, and certification opens by itself.`}
        cta="Continue Product learning"
        to={`/learn/programs/${programId}`}
      />
    );
  }

  // P11 (29 Dec 2026): Learning is finished, Practise is not
  if (!hub.certificationOpen && !cert) {
    return (
      <StageLocked
        stage={`${stageLabel(sales, 'certification')} · Certification`}
        title="Certification opens when Practise is finished"
        text="Keep practising with AI buyers. Certification opens by itself once you have what is missing."
        missing={hub.certificationMissing}
        cta="Go to Practise"
        to={`/learn/programs/${programId}/roleplay`}
      />
    );
  }

  // Certified
  if (cert) {
    const download = async () => { setDownloading(true); await downloadCertificate(cert, message); setDownloading(false); };
    const link = `${window.location.origin}/verify/${encodeURIComponent(cert.code)}`;
    const copyLink = async () => {
      try {
        await navigator.clipboard.writeText(link);
        message.success('Link copied. Anyone who opens it can check your certificate.');
      } catch {
        message.error(`The link could not be copied. It is ${link}`, 10);
      }
    };
    return (
      <>
        <header className="mw-home-head">
          <div className="mw-eyebrow">Certified · {dayjs(cert.issued_at).format('D MMM YYYY')}</div>
          <h1 className="mw-page-title">You are <span className="mw-gradient-text">certified</span></h1>
          <p className="mw-page-sub">You passed the certification conversation with {Math.round(cert.overall)}%. Your certificate is ready to download and share.</p>
        </header>
        {cert.is_pilot && <Band><p>Pilot certificate: issued during the pilot, before a sales lead confirmed the scoring.</p></Band>}
        <div className="mw-cert-grid">
          <div className="mw-cert-frame">
            <CertificateCard
              title={certTitle}
              name={user.name}
              code={cert.code}
              issued={dayjs(cert.issued_at).format('D MMM YYYY')}
              text={`For completing the ${programName} product training${r.overall !== null ? `, reaching ${Math.round(r.overall)}% sales readiness` : ''} and passing the certification conversation with ${Math.round(cert.overall)}%.`}
            />
          </div>
          <div className="mw-cert-side">
            <Card className="mw-home-card">
              <h3 className="mw-card-h">Share it</h3>
              <Button kind="primary" size="lg" block icon="download" loading={downloading} onClick={download}>Download PDF</Button>
              <Button size="lg" block icon="link" onClick={copyLink}>
                Copy check link
              </Button>
              <p className="mw-card-note">Anyone with the link can check that the certificate is real.</p>
            </Card>
            <Card className="mw-home-card">
              <h3 className="mw-card-h">Your record</h3>
              <table className="mw-home-table">
                <thead><tr><th>Stage</th><th>Result</th></tr></thead>
                <tbody>
                  <tr><td><b>Learning</b></td><td>{totals.modules} modules passed</td></tr>
                  <tr><td><b>Practise</b></td><td>{practiceCount} scored conversation{practiceCount === 1 ? '' : 's'}</td></tr>
                  <tr><td><b>Certification</b></td><td>{Math.round(cert.overall)}% · {dayjs(cert.issued_at).format('D MMM')}</td></tr>
                </tbody>
              </table>
              <Link to={`/learn/programs/${programId}/roleplay`} className="mw-path-link">Practise stays open <ArrowRightOutlined /></Link>
            </Card>
          </div>
        </div>
        {r.dimensions?.length > 0 && (
          <Card className="mw-home-card" style={{ marginTop: 16 }}>
            <h3 className="mw-card-h">Your six skills</h3>
            {r.dimensions.map((d) => <DimensionRow key={d.key} d={d} passMark={r.passMark} />)}
          </Card>
        )}
      </>
    );
  }

  // Ready to take the certification conversation
  const weakest = r.dimensions ? [...r.dimensions].sort((a, b) => a.score - b.score).slice(0, 2) : [];
  const certFull = hub.usage.certification.used >= hub.usage.certification.limit;
  const certFullText = `You have used all ${hub.usage.certification.limit} tries for today. More open at midnight (IST).`;
  // P11: readiness from practice calls, also after a certification call. RETIRED: r.overall, which follows the certification calls
  const practice = hub.practice;
  // Once reached it stays reached, also after a weaker call
  const below = practice.overall === null || practice.overall < r.passMark;
  const readyEnough = !below || practice.reached;
  const kept = hub.certificationStarted ? ' · you already started certification, so it stays open' : '';
  const openBrief = (p, i) => {
    const index = hub.roles.findIndex((x) => x.name === p.role);
    setBrief({ role: hub.roles[index] || { name: p.role || p.title, goals: [], pains: [], measures: [] }, index: Math.max(0, index >= 0 ? index : i), buyer: p });
  };
  return (
    <>
      <header className="mw-home-head">
        <div className="mw-eyebrow">{stageLabel(sales, 'certification')} · Certification</div>
        <h1 className="mw-page-title">Your certification conversation</h1>
        <p className="mw-page-sub">
          {req.required === 1 ? 'One scored conversation with a certification buyer.' : `Scored conversations with ${req.required} certification buyers.`} Pass it and your certificate is issued straight away.
        </p>
      </header>
      {hub.preview && <Band tone="warn"><p>Admin preview: your conversations never count towards a certificate.</p></Band>}
      {hub.noPracticeBuyer && (
        <Band><p>This course has no buyer to practise with yet, so certification is open without practice calls. Your admin can add one.</p></Band>
      )}
      <div className="mw-cert-grid">
        <div className="mw-ready">
          <div className="mw-home-card-title" style={{ marginBottom: 14 }}>
            <IconTile small icon={<SafetyCertificateOutlined />} color="amber" />
            <h3>Ready when you are</h3>
          </div>
          <Check done={courseDone} title="Every module quiz passed" sub={`${totals.modulesComplete} of ${totals.modules} modules`} />
          <Check
            done={readyEnough}
            title={`Readiness of ${r.passMark}% or more`}
            sub={practice.overall === null ? `No scored practice conversation yet${kept}` : `${practice.overall}% in practice calls${!below ? '' : practice.reached ? ' now · you reached the target before, so certification stays open' : kept}`}
          />
          {hub.minPracticeCalls > 0 && (
            <Check
              done={practice.calls >= hub.minPracticeCalls}
              title={`At least ${hub.minPracticeCalls} scored practice call${hub.minPracticeCalls === 1 ? '' : 's'}`}
              sub={`${practice.calls} so far${practice.calls >= hub.minPracticeCalls ? '' : kept}`}
            />
          )}
          <Check done={req.passedBuyers >= req.required} title={`Pass ${req.required} certification conversation${req.required === 1 ? '' : 's'}`} sub={`Score ${r.passMark}% or more with the certification buyer · ${req.passedBuyers} of ${req.required} passed`} />

          {hub.certificationPersonas.length === 0 ? (
            <Empty title="No certification buyer yet">You can start here once your admin has approved one.</Empty>
          ) : (
            <div className="mw-ready-buyers">
              <div className="mw-eyebrow">Your certification buyer{hub.certificationPersonas.length === 1 ? '' : 's'}</div>
              {hub.certificationPersonas.map((p, i) => (
                <div key={p.id} className="mw-ready-buyer">
                  <BuyerAvatar name={p.name} size={44} />
                  <div className="mw-ready-buyer-text">
                    <b>{p.name}, {p.title}</b>
                    <span>{p.company ? `${p.company.name}${p.company.industry ? ` · ${p.company.industry}` : ''}` : p.role}</span>
                  </div>
                  <Button kind={i === 0 ? 'primary' : 'outline'} disabled={certFull} onClick={() => openBrief(p, i)}>Start</Button>
                </div>
              ))}
              {certFull && <Band tone="warn"><p>{certFullText}</p></Band>}
            </div>
          )}
          <div className="mw-ready-facts">
            <span><AimOutlined /> {r.passMark}% to pass</span>
            <span><ClockCircleOutlined /> Up to {hub.usage.certification.limit} tries a day · {Math.max(0, hub.usage.certification.limit - hub.usage.certification.used)} left today</span>
            <span><MessageOutlined /> Up to {hub.turnCap} of your messages</span>
          </div>
          <Button size="lg" onClick={() => navigate(`/learn/programs/${programId}/roleplay`)}>Practise once more</Button>
        </div>
        <div className="mw-cert-what">
          <div className="mw-eyebrow" style={{ color: 'var(--mw-primary)' }}>What you get</div>
          <h3 className="mw-card-h">Your certificate</h3>
          <CertificateCard preview title={certTitle} name={user.name} issued="When you pass the conversation" />
          <p className="mw-card-note">Download it as a PDF and share a link that customers can check.</p>
        </div>
      </div>

      <div className="mw-home-grid" style={{ marginTop: 16 }}>
        <Card className="mw-home-card">
          <div className="mw-home-card-title" style={{ marginBottom: 12 }}>
            <IconTile small icon={<AimOutlined />} color="blue" />
            <div><h3>Before you start</h3><span>Your two lowest skills from practice</span></div>
          </div>
          {weakest.length === 0 ? (
            <p className="mw-card-note">Your skills appear after your first scored practice conversation.</p>
          ) : weakest.map((d) => <DimensionRow key={d.key} d={d} passMark={r.passMark} />)}
        </Card>
        <Card className="mw-home-card">
          <div className="mw-home-card-title" style={{ marginBottom: 12 }}>
            <IconTile small icon={<SafetyCertificateOutlined />} color="violet" />
            <h3>Certification conversations</h3>
          </div>
          {certChats.length === 0 ? (
            <div className="mw-empty-dashed"><MessageOutlined /> Your tries and scores will appear here.</div>
          ) : (
            <table className="mw-home-table">
              <thead><tr><th>When</th><th>Buyer</th><th>Score</th></tr></thead>
              <tbody>
                {certChats.map((s) => (
                  <tr key={s.sessionId} style={{ cursor: 'pointer' }} onClick={openRow(navigate, `/learn/roleplay/${s.sessionId}`)}>
                    <td>{s.ended_at ? dayjs(s.ended_at).format('D MMM') : '–'}</td>
                    <td><Link to={`/learn/roleplay/${s.sessionId}`}>{s.persona}</Link>{s.is_preview && <Tag style={{ marginLeft: 6 }}>preview</Tag>}</td>
                    <td><b>{s.overall === null ? '–' : `${Math.round(s.overall)}%`}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      <RoleBrief
        role={brief?.role}
        index={brief?.index ?? 0}
        buyer={brief?.buyer}
        mode="certification"
        open={!!brief}
        onClose={() => setBrief(null)}
        onStart={() => start.mutate(brief.buyer.id)}
        starting={start.isPending}
        disabled={!hub.certificationOpen || certFull}
        reason={certFull ? certFullText : 'Certification is not open yet. The Certification page says what is missing.'}
      />
    </>
  );
}
