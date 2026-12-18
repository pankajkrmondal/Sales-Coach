import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import api from '../../../services/api.js';
import { IconTile } from '../../../tq/ui.jsx';
import { useAuth } from '../../../context/AuthContext.jsx';

/**
 * F-17 tracks pilot. Every product has Product knowledge and Sales.
 * Only a Super Admin sees Add and Move. Since F-19 both tracks have them; the AI drafts
 * Sales modules only, so a Product knowledge module is written by hand.
 * "Add a track" and "From a template" are January.
 */
const STATUS = { draft: 'Draft', outline_approved: 'Plan approved', published: 'Live' };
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

/** Each track's icon and colour, as in the prototype (prototype/selectors.js TRACK_LOOK). */
const TRACK_LOOK = { product: { icon: 'products', tone: 'learn' }, sales: { icon: 'target', tone: 'cert' } };

/** The two tracks, one link each, under the step tracker. */
export function TrackStrip({ programId, current }) {
  const { data: tracks } = useTracks(programId);
  if (!tracks) return null;
  return (
    <nav aria-label="Tracks of this product" className="tq-tracks" style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
      {tracks.map((t) => (
        <Link key={t.id} to={{ search: `?view=tracks&track=${t.id}` }} className="tq-tracktab" aria-current={current === t.id ? 'page' : undefined}>
          <IconTile {...(TRACK_LOOK[t.id] ?? TRACK_LOOK.product)} size={36} />
          <span className="tq-tracktab-text">
            <span className="t">{t.name}</span>
            <span className="s">{trackSummary(t.modules)}</span>
          </span>
        </Link>
      ))}
      <span className="tq-tracktab soon" aria-disabled="true">
        Add a track <span className="tq-pill tq-pill-info">January</span>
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

/** One track: its modules in order, with Add and Move when the user is a Super Admin. */
export default function TracksView({ programId, trackId }) {
  const { user } = useAuth();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const { data: tracks, isLoading, isError } = useTracks(programId);
  const [adding, setAdding] = useState(false);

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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <TrackStrip programId={programId} current={track.id} />
      <section className="tq-card" aria-labelledby="tr-h">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <h2 id="tr-h" className="tq-h2">{track.name} track</h2>
          {canEdit && !adding && <button className="tq-btn tq-btn-primary" onClick={() => setAdding(true)}>Add a module</button>}
        </div>
        {adding && <AddModule programId={programId} kind={track.id === 'sales' ? 'skills' : 'product'} onDone={() => setAdding(false)} />}
        {mods.length === 0 ? (
          <p className="tq-small">{track.editable ? 'This track has no modules yet. Add the first one.' : 'This track has no modules.'}</p>
        ) : (
          <table className="tq-table" aria-label={`Modules of the ${track.name} track`}>
            <thead>
              <tr><th scope="col">Module</th><th scope="col">Lessons</th><th scope="col">Status</th></tr>
            </thead>
            <tbody>
              {mods.map((m, idx) => (
                <tr key={m.id}>
                  <th scope="row">
                    {canEdit && (
                      <span style={{ marginRight: 8 }}>
                        <button type="button" aria-label={`Move ${m.title} up`} disabled={idx === 0 || move.isPending} onClick={() => move.mutate({ id: m.id, direction: 'up' })}>↑</button>
                        <button type="button" aria-label={`Move ${m.title} down`} disabled={idx === mods.length - 1 || move.isPending} onClick={() => move.mutate({ id: m.id, direction: 'down' })}>↓</button>
                      </span>
                    )}
                    {idx + 1}. {m.title}
                  </th>
                  <td>{m.lessons}</td>
                  <td>{STATUS[m.status] || m.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="tq-small">
          Every new module goes through Review: learners see it only after you approve it. A live module cannot be moved. To change the text, use Edit course.
        </p>
        <p className="tq-small">Learners see one Learn course with a group for each track.</p>
      </section>
    </div>
  );
}
