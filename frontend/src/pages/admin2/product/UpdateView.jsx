import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import api from '../../../services/api.js';
import { Band, Button, Field, Note, Pill } from '../../../tq/ui.jsx';
import Icon from '../../../tq/icons.jsx';

/**
 * Keep it up to date (F-16), laid out as the prototype's UpdateView (F-20): sources and "Change text yourself"
 * side by side, then one card of proposed updates, each a compact row with the change shown side by side.
 * The real data is a change to a source (website page or document); the AI rewrites the lessons it affects.
 */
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
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const row = { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' };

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
    <li className="tq-box" data-testid="revision" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ ...row, justifyContent: 'space-between' }}>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}>
          <input type="checkbox" checked={picked} disabled={running(r)} onChange={(e) => onPick(e.target.checked)} aria-label={`Approve the new text of ${r.lesson_title}`} />
          <strong>{r.lesson_title}</strong>
          {running(r) && <Pill tone="info" sm>Writing…</Pill>}
          {r.ai_status === 'failed' && <Pill tone="warn" sm>AI failed: edit by hand</Pill>}
        </label>
        {!running(r) && <Button size="sm" onClick={() => setOpen((o) => !o)}>{open ? 'Hide the text' : 'Edit the text'}</Button>}
      </div>
      {r.error && <p className="tq-small">{r.error}</p>}
      {r.warnings?.map((w) => <p key={w} className="tq-small" role="note">{w}</p>)}
      {open && !running(r) && (
        <>
          <Field label="New lesson text" htmlFor={`rev-${r.id}`} sm>
            <textarea id={`rev-${r.id}`} className="tq-textarea" rows={10} value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
          <div>
            <Button size="sm" kind="primary" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>Save changes</Button>
          </div>
        </>
      )}
    </li>
  );
}

/** What the source said before and says now, side by side (the prototype's Diff). */
function SourceDiff({ u }) {
  const { added, removed } = u.diff;
  if (!added.length && !removed.length) return null;
  const lines = (list, empty) => (list.length ? list.slice(0, 6).map((l) => <span key={l} className="v">{l}</span>) : <span className="v">{empty}</span>);
  return (
    <div className="tq-diffs">
      <div className="tq-diff now">
        <span className="k">{u.kind === 'document' ? 'The document said' : 'The page said'}</span>
        {lines(removed, 'Nothing: this is new.')}
      </div>
      <div className="tq-diff new">
        <span className="k">{u.kind === 'document' ? 'The document says now' : 'The page says now'}</span>
        {lines(added, 'Nothing: it was removed.')}
      </div>
    </div>
  );
}

function Proposed({ u, refresh }) {
  const { message } = App.useApp();
  const [preset, setPreset] = useState('');
  const [note, setNote] = useState('');
  const [skip, setSkip] = useState([]);
  const [rewriting, setRewriting] = useState(false);
  const ready = drafts(u).filter((r) => !running(r));
  const chosen = ready.filter((r) => !skip.includes(r.id));
  const fail = (fallback) => (e) => message.error(apiMessage(e, fallback));

  const draft = useMutation({
    mutationFn: async () => (await api.post(`/admin/content-updates/${u.id}/revisions`, { preset: preset || undefined, note: note.trim() || undefined })).data,
    onSuccess: (d) => {
      message.success(d.skipped?.length ? `Started ${d.revisions.length}. ${d.skipped.length} could not be revised.` : `Started ${d.revisions.length} rewrite${d.revisions.length === 1 ? '' : 's'}.`);
      setRewriting(false);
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
  const canRewrite = u.lessons.length > 0 && drafts(u).length === 0;
  const title = u.summary || 'A source changed';
  const affects = `affects ${plural(u.lessons.length, 'lesson')} and ${plural(u.questions, 'question')}`;

  return (
    <div className="tq-update" data-testid="proposed-update" aria-label={title}>
      <div style={{ ...row, justifyContent: 'space-between', gap: 12 }}>
        <div style={{ ...row, gap: 10 }}>
          <Pill tone={u.kind === 'document' ? 'mist' : 'info'}>{u.kind === 'document' ? 'Document changed' : 'Website changed'}</Pill>
          <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
            {title} · {affects}
          </h3>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {canRewrite && (
            <Button size="sm" aria-expanded={rewriting} onClick={() => setRewriting((o) => !o)}>
              Rewrite with the AI
            </Button>
          )}
          <Button size="sm" disabled={busy} onClick={() => reject.mutate()}>Reject</Button>
          <Button kind="primary" size="sm" disabled={busy || drafts(u).some(running)} onClick={() => approve.mutate()}>
            {chosen.length ? `Approve with ${chosen.length} new lesson text${chosen.length === 1 ? '' : 's'}` : 'Approve'}
          </Button>
        </div>
      </div>

      <p className="tq-li-detail" style={row}>
        <Pill sm>{KIND[u.change_type] || u.change_type}</Pill>
        <span>{u.kind === 'document' ? 'A document you replaced' : u.url} · {when(u.created_at)}</span>
      </p>
      {u.error && <p className="tq-small" role="note">{u.error}</p>}
      <SourceDiff u={u} />
      {u.chapter && <p className="tq-small">Suggested new chapter: {u.chapter.title}</p>}
      <p className="tq-small">Learners keep the current text until you approve.</p>

      {canRewrite && rewriting && (
        <fieldset className="tq-fieldset" style={{ borderTop: '1px solid #ECE8FA', paddingTop: 12 }}>
          <legend><span className="tq-label-caps">Change the text with the AI</span></legend>
          <div role="group" aria-label="Presets" style={row}>
            {PRESETS.map(([key, label]) => (
              <Button key={key} size="chip" kind={preset === key ? 'primary' : 'outline'} aria-pressed={preset === key} onClick={() => setPreset(preset === key ? '' : key)}>{label}</Button>
            ))}
          </div>
          <Field label="Anything else the AI should do (optional)" htmlFor={`note-${u.id}`} sm>
            <input id={`note-${u.id}`} className="tq-input" value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <div>
            <Button size="sm" kind="primary" disabled={busy} onClick={() => draft.mutate()}>Draft new text for {plural(u.lessons.length, 'lesson')}</Button>
          </div>
        </fieldset>
      )}

      {drafts(u).length > 0 && (
        <ul className="tq-list" aria-label="New lesson text" style={{ gap: 8 }}>
          {drafts(u).map((r) => (
            <Revision key={r.id} r={r} picked={!skip.includes(r.id)} onPick={(on) => setSkip((s) => (on ? s.filter((x) => x !== r.id) : [...s, r.id]))} onSaved={refresh} />
          ))}
        </ul>
      )}
    </div>
  );
}

export default function UpdateView({ product, goTo }) {
  const { message, modal } = App.useApp();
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
  const site = product.website_url?.replace(/^https?:\/\//, '').replace(/\/$/, '');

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
    if (ok) message.success(`Approved ${ok} update${ok === 1 ? '' : 's'}. Learners see the new text now.`);
    refresh();
  };

  const confirmAll = () =>
    modal.confirm({
      title: `Approve all ${approvable.length} updates?`,
      content: 'Learners see the new text straight away and keep their progress. Quiz questions on a changed topic are checked again.',
      okText: `Approve all ${approvable.length}`,
      cancelText: 'Cancel',
      onOk: approveAll,
    });

  return (
    <>
      <div className="tq-grid2">
        <section className="tq-card" aria-labelledby="src-h">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h2 id="src-h" className="tq-h2">Your sources</h2>
            <p className="tq-sub">Checked every night. Only what changed turns into a proposed update.</p>
          </div>
          <div className="tq-box" style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <Icon name="globe" size={20} stroke="#5B5773" style={{ marginTop: 2 }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>{site ? `Website: ${site}` : 'Website'}</span>
              <span className="tq-li-detail" data-testid="sources">
                {plural(sources.websitePages, 'website page')} checked every night
                {sources.lastRun ? ` · last check ${when(sources.lastRun.started_at)} · ${plural(sources.lastRun.pages_changed, 'change')} found` : ''}
              </span>
            </div>
          </div>
          <div className="tq-box" style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <Icon name="document" size={20} stroke="#5B5773" style={{ marginTop: 2 }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>Documents</span>
              <span className="tq-li-detail">
                {sources.documents.length
                  ? sources.documents.map((d) => d.title).join(', ')
                  : 'None yet. Add a brochure or price list, or replace an old one: it is read the same way as at the start.'}
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Button onClick={() => goTo('added')}>Add or replace a document</Button>
          </div>
        </section>

        <section className="tq-card" aria-labelledby="ct-h">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h2 id="ct-h" className="tq-h2">Change text yourself</h2>
            <p className="tq-sub">Open any lesson, quiz question or AI buyer and edit it. Type it yourself, or ask the AI.</p>
          </div>
          <p className="tq-p">
            A change to a live lesson waits as a draft. Learners keep the current text until you approve it.
          </p>
          <div>
            <Button kind="primary" icon="pencil" onClick={() => goTo('course')}>Edit course</Button>
          </div>
        </section>
      </div>

      <section className="tq-card" aria-labelledby="proposed-h">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h2 id="proposed-h" className="tq-h2">
              {proposed.length ? `Proposed updates: ${proposed.length} waiting for you` : 'Proposed updates'}
            </h2>
            <p className="tq-small">From the nightly check of your website and from documents you replaced.</p>
          </div>
          {approvable.length > 1 && (
            <Button kind="primary" disabled={approving} onClick={confirmAll}>
              Approve all {approvable.length}
            </Button>
          )}
        </div>

        {proposed.length === 0 && <Band><p>Up to date. Nothing is waiting for you.</p></Band>}
        {proposed.map((u) => <Proposed key={u.id} u={u} refresh={refresh} />)}

        <Note>
          When you approve, learners see the new text straight away and keep their progress. Quiz questions on a changed topic are checked
          again and wait for your approval. Certificates already given stay valid.
        </Note>
      </section>

      {decided.length > 0 && (
        <section className="tq-card" aria-labelledby="decided-h">
          <h2 id="decided-h" className="tq-h2 md">Decided</h2>
          <ul className="tq-list" data-testid="decided">
            {decided.map((u) => (
              <li key={u.id} className="tq-li">
                <span className="tq-li-text">
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{u.summary || u.url}</span>
                  <span className="tq-li-detail">{when(u.reviewed_at || u.created_at)}</span>
                </span>
                <Pill tone={u.status === 'approved' ? 'good' : 'new'}>{u.status === 'approved' ? 'Approved' : 'Rejected'}</Pill>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
