import { Fragment, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import api from '../../../services/api.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import Icon from '../../../tq/icons.jsx';
import { ArrowLink, BetaTag, Band, Card, CardHead, IconTile, Pill, TBox } from '../../../tq/ui.jsx';
import SalesTrainingSee, { useSalesTraining } from './SalesTrainingSee.jsx';
import { buyersQuery, objectionsQuery } from './course/queries.js';

/**
 * F-17 tracks pilot. Every product has Product knowledge and Sales.
 * Only a Super Admin sees Add and Move. Since F-19 both tracks have them; the AI drafts
 * Sales modules only, so a Product knowledge module is written by hand.
 * "Add a track" and "From a template" are January.
 */
// Real module status → the board's pill
const STATUS = { published: ['good', 'Live'], draft: ['warn', 'To review'], outline_approved: ['new', 'Not written yet'] };
const apiMessage = (err, fallback) => err?.response?.data?.message || err?.message || fallback;

export function trackSummary(mods) {
  const n = `${mods.length} module${mods.length === 1 ? '' : 's'}`;
  const live = mods.filter((m) => m.status === 'published').length;
  if (!mods.length) return n;
  return live === mods.length ? `${n} · live` : `${n} · ${live} live`;
}

export function useTracks(programId) {
  return useQuery({
    queryKey: ['tracks', programId],
    queryFn: async () => (await api.get(`/admin/programs/${programId}/tracks`)).data.tracks,
    enabled: !!programId,
  });
}

/** Icon and colour of each track, as on the prototype (prototype/selectors.js TRACK_LOOK). */
const TRACK_LOOK = { product: { icon: 'products', tone: 'learn' }, sales: { icon: 'target', tone: 'cert' } };

/** F-25: "5 buyers · 4 approved · 96 objections" for the AI buyers tab. Learner-built (auto) and retired buyers, and rejected objections, are not counted. */
export function buyersSummary(buyers, objections) {
  if (!buyers || !objections) return 'Loading…';
  const list = (buyers.personas || []).filter((p) => !['auto', 'retired'].includes(p.status));
  const approved = list.filter((p) => p.status === 'approved').length;
  const objs = (objections.objections || []).filter((o) => o.status !== 'rejected').length;
  if (!list.length && !objs) return 'None yet';
  const n = (k, one) => `${k} ${one}${k === 1 ? '' : 's'}`;
  return [n(list.length, 'buyer'), list.length && approved < list.length ? `${approved} approved` : null, n(objs, 'objection')].filter(Boolean).join(' · ');
}

/** The two tracks, one link each, under the step tracker; then the AI buyers tab (F-25). */
export function TrackStrip({ programId, productId, current }) {
  const { data: tracks } = useTracks(programId);
  const buyersQ = useQuery({ ...buyersQuery(productId), enabled: !!productId });
  const objectionsQ = useQuery({ ...objectionsQuery(productId), enabled: !!productId });
  if (!tracks) return null;
  return (
    <nav aria-label="Tracks of this product" className="tq-tracks">
      {tracks.map((t) => {
        const look = TRACK_LOOK[t.id] || { icon: 'learn', tone: 'plum' };
        return (
          <Link key={t.id} to={{ search: `?view=tracks&track=${t.id}` }} className="tq-tracktab" aria-current={current === t.id ? 'page' : undefined}>
            <IconTile icon={look.icon} tone={look.tone} size={36} />
            <span className="tq-tracktab-text">
              <span className="t">{t.name}</span>
              <span className="s">{trackSummary(t.modules)}</span>
            </span>
          </Link>
        );
      })}
      {/* F-25: AI buyers and objections, everything in them, editable */}
      {productId && (
        <Link to={{ search: '?view=buyers' }} className="tq-tracktab" aria-current={current === 'buyers' ? 'page' : undefined}>
          <IconTile icon="phone" tone="practise" size={36} />
          <span className="tq-tracktab-text">
            <span className="t">AI buyers</span>
            <span className="s">{buyersQ.isError || objectionsQ.isError ? 'Open to see them' : buyersSummary(buyersQ.data, objectionsQ.data)}</span>
          </span>
        </Link>
      )}
      <span className="tq-tracktab soon" aria-disabled="true" title="Adding tracks comes in a later release">
        <Icon name="plus" size={16} width={2} />
        Add a track
        <BetaTag />
      </span>
    </nav>
  );
}

const TRACK_OF_KIND = { skills: 'Sales', product: 'Product knowledge' };

/** Adds a draft module at the end of a track. kind: skills (Sales) or product (Product knowledge). */
export function AddModule({ programId, kind = 'skills', onDone, onAdded }) {
  const salesTrack = kind === 'skills';
  const trackName = TRACK_OF_KIND[kind];
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [how, setHow] = useState(salesTrack ? 'ai' : 'hand');
  const [brief, setBrief] = useState('');
  const [error, setError] = useState('');
  const [jobId, setJobId] = useState(null);

  // The AI draft runs as a job; poll it until it finishes
  const job = useQuery({
    queryKey: ['job', jobId],
    queryFn: async () => (await api.get(`/admin/jobs/${jobId}`)).data.job,
    enabled: !!jobId,
    refetchInterval: (q) => (['completed', 'failed'].includes(q.state.data?.state) ? false : 2000),
  });
  const state = job.data?.state;
  useEffect(() => {
    if (state === 'completed') {
      message.success('The AI drafted the module. It waits for your review.');
      queryClient.invalidateQueries({ queryKey: ['tracks', programId] });
      onAdded?.();
      onDone();
    }
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = useMutation({
    mutationFn: async () => (await api.post(`/admin/programs/${programId}/modules`, { title: title.trim(), kind, how, brief })).data,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['tracks', programId] });
      if (data.jobId) setJobId(data.jobId);
      else {
        message.success(`"${title.trim()}" is added to the ${trackName} track. It waits for your review.`);
        onAdded?.();
        onDone();
      }
    },
    onError: (err) => setError(apiMessage(err, 'The module could not be added.')),
  });

  const submit = (e) => {
    e.preventDefault();
    if (title.trim().length < 3) return setError('Give the module a title, such as "Handling price objections"');
    setError('');
    add.mutate();
  };

  const busy = add.isPending || (!!jobId && state !== 'failed');
  return (
    <form className="tq-card" onSubmit={submit} aria-labelledby="am-h" noValidate style={{ gap: 14 }}>
      <h3 id="am-h" className="tq-h3">Add a module to the {trackName} track</h3>
      <label htmlFor="am-title">Module title</label>
      <input id="am-title" className="tq-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="For example: Handling price objections" disabled={busy} aria-invalid={!!error && title.trim().length < 3} />
      <fieldset style={{ border: 0, padding: 0 }} disabled={busy}>
        <legend>How to write it</legend>
        {salesTrack ? (
          <label><input type="radio" name="am-how" checked={how === 'ai'} onChange={() => setHow('ai')} /> The AI drafts it from the sources</label>
        ) : (
          <label style={{ color: '#6b6880' }}><input type="radio" name="am-how" disabled /> The AI drafts it <span className="tq-small">(Sales modules only)</span></label>
        )}
        <br />
        <label><input type="radio" name="am-how" checked={how === 'hand'} onChange={() => setHow('hand')} /> I'll write it</label>
        <br />
        <label style={{ color: '#6b6880' }}><input type="radio" name="am-how" disabled /> From a template <span className="tq-pill tq-pill-info">January</span></label>
      </fieldset>
      <label htmlFor="am-brief">Brief (optional)</label>
      <textarea id="am-brief" className="tq-textarea" rows={3} value={brief} onChange={(e) => setBrief(e.target.value)} disabled={busy} placeholder="What should learners be able to do afterwards?" />
      {error && <p className="tq-error" role="alert">{error}</p>}
      {state === 'failed' && <p className="tq-error" role="alert">{job.data?.error || 'The AI draft failed.'} The module was added empty; you can write it yourself.</p>}
      {busy && jobId && <p role="status">The AI is drafting the module…</p>}
      <div style={{ display: 'flex', gap: 12 }}>
        <button type="submit" className="tq-btn tq-btn-primary" disabled={busy}>Add the module</button>
        <button type="button" className="tq-btn tq-btn-secondary" onClick={onDone} disabled={busy}>Cancel</button>
      </div>
    </form>
  );
}

const STAGE_CHIPS = [
  ['learning', 'Learning', ''],
  ['practise', 'Practise', 'st-practise'],
  ['cert', 'Certification', 'st-cert'],
];
// Which stages each track has on: Product knowledge is learning only; the Sales track leads to Practise and the certificate
const TRACK_STAGES = {
  product: { learning: true, practise: false, cert: false },
  sales: { learning: true, practise: true, cert: true },
};

function StageChips({ stages }) {
  return (
    <div className="tq-stagechips" aria-label="Stages of this track">
      {STAGE_CHIPS.map(([k, name, cls], idx) => (
        <Fragment key={k}>
          {idx > 0 && <Icon name="right" size={14} width={2} style={{ color: '#B5B3C7' }} />}
          {stages[k] ? (
            <span className={`tq-pill ${cls}`}>
              <span className="pdot" />
              {name}
            </span>
          ) : (
            <span className="tq-pill locked">{name} off</span>
          )}
        </Fragment>
      ))}
    </div>
  );
}

/** The learner's Product learning in small. The Sales track is not in it: Sales training is its own stage. */
function LearnersSee({ modules }) {
  const shown = modules.length > 4 ? modules.slice(0, 2) : modules;
  const rest = modules.length > 4 ? modules.length - 2 : 0;
  return (
    <Card as="aside" style={{ flex: '2 1 280px' }} aria-labelledby="ls-h">
      <CardHead id="ls-h" icon="learn" tone="mist" title="What learners see" sub="Product learning, before Sales training" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <p className="tq-cs-group" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Icon name="products" size={13} width={2} />
          Product knowledge
        </p>
        <ol className="tq-minirows">
          {shown.map((m, i) => (
            <li key={m.id}>
              <span style={{ flex: 1, minWidth: 0 }}>{i + 1}. {m.title}</span>
              {m.status !== 'published' && <Pill tone="new" sm>Coming soon</Pill>}
            </li>
          ))}
          {rest > 0 && <li><span style={{ flex: 1, minWidth: 0 }}>Modules 3 to {modules.length}</span></li>}
        </ol>
      </div>
      <div className="tq-infonote">
        <Icon name="info" size={18} />
        <p>
          Sales training opens when every quiz in Product knowledge is passed. A module that is not live yet shows as coming soon.
          Learners do not see the Sales track here: Sales training is a separate part now.
        </p>
      </div>
    </Card>
  );
}

/** One track: its modules in order, with Add and Move when the user is a Super Admin. */
export default function TracksView({ programId, trackId, goTo }) {
  const { user } = useAuth();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const { data: tracks, isLoading, isError } = useTracks(programId);
  const [adding, setAdding] = useState(false);
  // F-21 step 6: on the Sales track, what learners see in Sales training (read only)
  const salesQ = useSalesTraining(trackId === 'sales' ? programId : null);

  const move = useMutation({
    mutationFn: async ({ id, direction }) => api.post(`/admin/modules/${id}/move`, { direction }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tracks', programId] }),
    onError: (err) => message.error(apiMessage(err, 'The module could not be moved.')),
  });

  if (isLoading) return <div className="tq-spinner">Loading tracks...</div>;
  if (isError || !tracks) return <p className="tq-error" role="alert">Could not load the tracks.</p>;
  const track = tracks.find((t) => t.id === trackId) || tracks[0];
  const canEdit = track.editable && user?.role === 'super_admin';
  const mods = track.modules;
  const look = TRACK_LOOK[track.id] || { icon: 'learn', tone: 'plum' };
  const stages = TRACK_STAGES[track.id] || TRACK_STAGES.product;
  const sub = [
    'Required',
    track.id === 'sales' && 'opens after Product knowledge',
    stages.cert ? 'ends in the certificate' : 'no certificate of its own',
  ].filter(Boolean).join(' · ');
  const action = (m) => {
    if (m.status === 'published') return <ArrowLink onClick={() => goTo?.('course')}>Edit text</ArrowLink>;
    return <ArrowLink onClick={() => goTo?.('review')}>Review</ArrowLink>;
  };
  const product = tracks.find((t) => t.id === 'product');

  return (
    <div className="tq-wrap">
      <Card style={{ flex: '5 1 600px' }} aria-labelledby="tr-h">
        <CardHead id="tr-h" icon={look.icon} tone={look.tone} title={`${track.name} track`} sub={sub} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <StageChips stages={stages} />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {/* F-21 step 6: the ?view=inputs screen is "Sales calls" (it was labelled "Sales training") */}
            {track.id === 'sales' && <Link to={{ search: '?view=inputs' }} className="tq-btn outline">Sales calls</Link>}
            {canEdit && !adding && <button type="button" className="tq-btn primary" onClick={() => setAdding(true)}><Icon name="plus" size={16} />Add a module</button>}
          </div>
        </div>
        {track.id === 'sales' && salesQ.data?.available && (
          <Band>
            <p>Learners do not see these modules while the product has Sales training: they take Sales training instead. The modules stay here.</p>
          </Band>
        )}
        {adding && <AddModule programId={programId} kind={track.id === 'sales' ? 'skills' : 'product'} onDone={() => setAdding(false)} />}
        {mods.length === 0 ? (
          <p className="tq-small">{track.editable ? 'This track has no modules yet. Add the first one.' : 'This track has no modules.'}</p>
        ) : (
          <TBox
            label={`Modules of the ${track.name} track`}
            minWidth={620}
            cols={[{ label: 'Module' }, { label: 'Lessons', num: true }, { label: 'Quiz' }, { label: 'Status' }, { label: 'Action' }]}
          >
            {mods.map((m, idx) => {
              const [tone, label] = STATUS[m.status] || ['mist', m.status];
              return (
                <tr key={m.id}>
                  <th scope="row">
                    <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      {canEdit && (
                        <span className="tq-movebtns">
                          <button type="button" className="tq-iconbtn" aria-label={`Move module ${idx + 1}, ${m.title}, up`} disabled={idx === 0 || move.isPending} onClick={() => move.mutate({ id: m.id, direction: 'up' })}>
                            <Icon name="up" size={16} width={2} />
                          </button>
                          <button type="button" className="tq-iconbtn" aria-label={`Move module ${idx + 1}, ${m.title}, down`} disabled={idx === mods.length - 1 || move.isPending} onClick={() => move.mutate({ id: m.id, direction: 'down' })}>
                            <Icon name="down" size={16} width={2} />
                          </button>
                        </span>
                      )}
                      <span>{idx + 1}. {m.title}</span>
                    </span>
                  </th>
                  <td className="num">{m.lessons}</td>
                  <td className="nowrap">{m.questions ? `${m.questions} questions` : 'Not written yet'}</td>
                  <td><Pill tone={tone} sm>{label}</Pill></td>
                  <td className="nowrap">{action(m)}</td>
                </tr>
              );
            })}
          </TBox>
        )}
        <p className="tq-help">
          Every new module goes through Review: learners see it only after you approve it. A live module cannot be moved. To change the text, use Edit course.
        </p>
      </Card>
      {track.id === 'sales' && salesQ.data?.available ? (
        <SalesTrainingSee programId={programId} q={salesQ} />
      ) : (
        product && <LearnersSee modules={product.modules} />
      )}
    </div>
  );
}
