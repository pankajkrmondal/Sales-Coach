import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import api from '../../../services/api.js';
import { Band, Button, Card, Field, Pill } from '../../../tq/ui.jsx';

const PRESETS = [
  ['shorter', 'Shorter'],
  ['simpler', 'Simpler words'],
  ['sales_example', 'Add a sales example'],
  ['match_website', 'Match the website'],
];
const KIND = { changed_fact: 'A fact changed', new_feature: 'New feature', new_page: 'New page', wording: 'Wording only', removed: 'Page removed' };
const apiMessage = (e, fallback) => e?.response?.data?.details?.[0]?.message || e?.response?.data?.message || e?.response?.data?.error || fallback;
const when = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '');
const running = (r) => r.status === 'draft' && r.ai_status === 'running';
const drafts = (u) => u.revisions.filter((r) => r.status === 'draft');

function Revision({ r, picked, onPick, onSaved }) {
  const { message } = App.useApp();
  const [text, setText] = useState(r.content_md);
  const [open, setOpen] = useState(false);
  const dirty = text !== r.content_md;
  const save = useMutation({
    mutationFn: async () => (await api.patch(`/admin/lesson-revisions/${r.id}`, { content_md: text })).data,
    onSuccess: () => { message.success('Saved'); onSaved(); },
    onError: (e) => message.error(apiMessage(e, 'Could not save.')),
  });
  return (
    <li className="tq-card-row" data-testid="revision">
      <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input type="checkbox" checked={picked} disabled={running(r)} onChange={(e) => onPick(e.target.checked)} aria-label={`Approve the new text of ${r.lesson_title}`} />
        <strong>{r.lesson_title}</strong>
        {running(r) && <Pill tone="info" sm>Writing…</Pill>}
        {r.ai_status === 'failed' && <Pill tone="warn" sm>AI failed: edit by hand</Pill>}
      </label>
      {r.error && <p className="tq-small">{r.error}</p>}
      {r.warnings?.map((w) => <p key={w} className="tq-small" role="note">{w}</p>)}
      {!running(r) && (
        <>
          <Button size="sm" onClick={() => setOpen((o) => !o)}>{open ? 'Hide the text' : 'Edit the text'}</Button>
          {open && (
            <div>
              <Field label="New lesson text" htmlFor={`rev-${r.id}`}>
                <textarea id={`rev-${r.id}`} className="tq-input" rows={10} value={text} onChange={(e) => setText(e.target.value)} />
              </Field>
              <Button size="sm" kind="primary" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>Save changes</Button>
            </div>
          )}
        </>
      )}
    </li>
  );
}

function Proposed({ u, refresh }) {
  const { message } = App.useApp();
  const [preset, setPreset] = useState('');
  const [note, setNote] = useState('');
  const [skip, setSkip] = useState([]);
  const ready = drafts(u).filter((r) => !running(r));
  const chosen = ready.filter((r) => !skip.includes(r.id));
  const fail = (fallback) => (e) => message.error(apiMessage(e, fallback));

  const draft = useMutation({
    mutationFn: async () => (await api.post(`/admin/content-updates/${u.id}/revisions`, { preset: preset || undefined, note: note.trim() || undefined })).data,
    onSuccess: (d) => {
      message.success(d.skipped?.length ? `Started ${d.revisions.length}. ${d.skipped.length} could not be revised.` : `Started ${d.revisions.length} rewrite${d.revisions.length === 1 ? '' : 's'}.`);
      refresh();
    },
    onError: fail('Could not start the rewrite.'),
  });
  const approve = useMutation({
    mutationFn: async () => (await api.post(`/admin/content-updates/${u.id}/approve`, { revisionIds: chosen.map((r) => r.id) })).data,
    onSuccess: (d) => {
      message.success(d.recheckFailed?.length ? 'Approved. Some questions could not be rechecked: do it from Review.' : 'Approved.');
      refresh();
    },
    onError: fail('Could not approve.'),
  });
  const reject = useMutation({
    mutationFn: async () => (await api.post(`/admin/content-updates/${u.id}/reject`)).data,
    onSuccess: () => { message.success('Rejected. Nothing changes for learners.'); refresh(); },
    onError: fail('Could not reject.'),
  });
  const busy = draft.isPending || approve.isPending || reject.isPending;

  return (
    <Card title={u.summary || 'A source changed'} data-testid="proposed-update">
      <p className="tq-small">
        <Pill sm>{KIND[u.change_type] || u.change_type}</Pill> {u.kind === 'document' ? 'A document you replaced' : u.url} · {when(u.created_at)}
      </p>
      {u.error && <p className="tq-small" role="note">{u.error}</p>}
      {(u.diff.added.length > 0 || u.diff.removed.length > 0) && (
        <div className="tq-diff">
          {u.diff.removed.slice(0, 6).map((l) => <p key={`r${l}`} className="tq-small"><s>{l}</s></p>)}
          {u.diff.added.slice(0, 6).map((l) => <p key={`a${l}`} className="tq-small"><strong>{l}</strong></p>)}
        </div>
      )}
      {u.chapter && <p className="tq-small">Suggested new chapter: {u.chapter.title}</p>}
      <p className="tq-p">
        {u.lessons.length} lesson{u.lessons.length === 1 ? '' : 's'} and {u.questions} question{u.questions === 1 ? '' : 's'} may need to change.
        Learners keep the current text until you approve.
      </p>

      {u.lessons.length > 0 && drafts(u).length === 0 && (
        <fieldset className="tq-fieldset">
          <legend><span className="tq-label-caps">Change the text with the AI</span></legend>
          <div role="group" aria-label="Presets" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {PRESETS.map(([key, label]) => (
              <Button key={key} size="sm" kind={preset === key ? 'primary' : 'outline'} aria-pressed={preset === key} onClick={() => setPreset(preset === key ? '' : key)}>{label}</Button>
            ))}
          </div>
          <Field label="Anything else the AI should do (optional)" htmlFor={`note-${u.id}`}>
            <input id={`note-${u.id}`} className="tq-input" value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <Button size="sm" disabled={busy} onClick={() => draft.mutate()}>Draft new text for {u.lessons.length} lesson{u.lessons.length === 1 ? '' : 's'}</Button>
        </fieldset>
      )}

      {drafts(u).length > 0 && (
        <ul className="tq-list" aria-label="New lesson text">
          {drafts(u).map((r) => (
            <Revision key={r.id} r={r} picked={!skip.includes(r.id)} onPick={(on) => setSkip((s) => (on ? s.filter((x) => x !== r.id) : [...s, r.id]))} onSaved={refresh} />
          ))}
        </ul>
      )}

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 12 }}>
        <Button kind="primary" disabled={busy || drafts(u).some(running)} onClick={() => approve.mutate()}>
          {chosen.length ? `Approve with ${chosen.length} new lesson text${chosen.length === 1 ? '' : 's'}` : 'Approve'}
        </Button>
        <Button disabled={busy} onClick={() => reject.mutate()}>Reject</Button>
      </div>
    </Card>
  );
}

export default function UpdateView({ product, goTo }) {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const key = ['product-updates', product.id];
  const q = useQuery({
    queryKey: key,
    queryFn: async () => (await api.get(`/admin/products/${product.id}/updates`)).data,
    refetchInterval: (query) => (query.state.data?.updates.some((u) => u.revisions.some(running)) ? 4000 : false),
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: ['product', product.id] });
  };
  const [approving, setApproving] = useState(false);

  if (q.isLoading) return <div className="tq-spinner">Loading...</div>;
  if (q.isError) return <p className="tq-error" role="alert">{apiMessage(q.error, 'Could not load the updates.')}</p>;

  const { sources, updates } = q.data;
  const proposed = updates.filter((u) => u.state === 'proposed');
  const decided = updates.filter((u) => u.state === 'decided');
  const approvable = proposed.filter((u) => !drafts(u).some(running));

  const approveAll = async () => {
    setApproving(true);
    let ok = 0;
    for (const u of approvable) {
      try {
        const ids = drafts(u).map((r) => r.id);
        await api.post(`/admin/content-updates/${u.id}/approve`, { revisionIds: ids });
        ok += 1;
      } catch (e) {
        message.error(`${u.summary || 'An update'}: ${apiMessage(e, 'could not be approved.')}`);
      }
    }
    setApproving(false);
    if (ok) message.success(`Approved ${ok} update${ok === 1 ? '' : 's'}.`);
    refresh();
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Card title="Your sources">
        <p className="tq-p" data-testid="sources">
          {sources.websitePages} website page{sources.websitePages === 1 ? '' : 's'} checked every night
          {sources.lastRun ? ` (last check ${when(sources.lastRun.started_at)}: ${sources.lastRun.pages_changed} changed)` : ''}
          {' · '}{sources.documents.length} document{sources.documents.length === 1 ? '' : 's'}.
        </p>
        {sources.documents.length > 0 && (
          <ul className="tq-list">{sources.documents.map((d) => <li key={d.id}>{d.title}</li>)}</ul>
        )}
        <p className="tq-small">To change a document, replace it from the Add step. Its lessons stay linked and the change comes here for review.</p>
        <Button size="sm" onClick={() => goTo('added')}>Go to Add</Button>
      </Card>

      <section aria-labelledby="proposed-h">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <h2 id="proposed-h" className="tq-h2">Proposed updates ({proposed.length})</h2>
          {approvable.length > 1 && <Button disabled={approving} onClick={approveAll}>Approve all {approvable.length}</Button>}
        </div>
        {proposed.length === 0 && <Band><p>Up to date. Nothing is waiting for you.</p></Band>}
        <div style={{ display: 'grid', gap: 12 }}>{proposed.map((u) => <Proposed key={u.id} u={u} refresh={refresh} />)}</div>
      </section>

      <section aria-labelledby="decided-h">
        <h2 id="decided-h" className="tq-h2">Decided</h2>
        {decided.length === 0 ? <p className="tq-small">Nothing decided yet.</p> : (
          <ul className="tq-list" data-testid="decided">
            {decided.map((u) => (
              <li key={u.id}>
                <Pill tone={u.status === 'approved' ? 'ok' : 'mist'} sm>{u.status === 'approved' ? 'Approved' : 'Rejected'}</Pill>{' '}
                {u.summary || u.url} · {when(u.reviewed_at || u.created_at)}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
