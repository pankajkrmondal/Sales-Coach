import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App, Modal } from 'antd';
import api from '../../../services/api.js';
import { Band, Button, Card, CardHead, Field, Note, Pill } from '../../../tq/ui.jsx';
import Icon from '../../../tq/icons.jsx';
import CertificatesCard from './CertificatesCard.jsx';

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

// What each "Ask the AI" button tells the AI when it rewrites a lesson
const AI_NOTES = {
  shorter: 'Make the lesson shorter. Keep every fact a salesperson needs; cut repetition.',
  simpler: 'Use simpler words and shorter sentences. Keep every fact.',
  sales_example: 'Add one short, realistic sales example a salesperson can use with a buyer.',
  match_website: "Match the wording of the product's website pages as they are now.",
};

const courseKey = (productId) => ['product-course', productId];

/** The course with each lesson's open change; polls while the AI rewrites one. Shared by the editor and the list. */
function useCourse(productId) {
  return useQuery({
    queryKey: courseKey(productId),
    queryFn: async () => (await api.get(`/admin/products/${productId}/course`)).data.program,
    refetchInterval: (query) => (query.state.data?.modules?.some((m) => m.lessons.some((l) => l.revisions?.[0]?.ai_status === 'running')) ? 4000 : false),
  });
}

/** Live modules (numbered as in the course) with their approved lessons. */
function liveModules(program) {
  return (program?.modules || [])
    .map((m, i) => ({ ...m, n: i + 1, lessons: m.lessons.filter((l) => l.status === 'approved') }))
    .filter((m) => m.status === 'published' && m.lessons.length);
}

/** The editor for one lesson, as on the board: its live text; a saved change goes to Proposed updates. */
function LessonEditor({ lesson, n, refresh }) {
  const { message } = App.useApp();
  const rev = lesson.revisions?.[0] || null;
  const current = lesson.content_md || '';
  const [draft, setDraft] = useState(current);
  const fail = (fallback) => (e) => message.error(apiMessage(e, fallback));

  const startRevision = async (body) => (await api.post(`/admin/lessons/${lesson.id}/revisions`, body)).data.revision;
  const save = useMutation({
    mutationFn: async () => {
      const r = rev || (await startRevision({ origin: 'copy' }));
      return (await api.patch(`/admin/lesson-revisions/${r.id}`, { content_md: draft.trim() })).data;
    },
    onSuccess: () => { message.success('Saved as a proposed update. Approve it to show it to learners.'); setDraft(current); refresh(); },
    onError: fail('Could not save.'),
  });
  const ask = useMutation({
    mutationFn: async (preset) => startRevision({ origin: 'ai', note: AI_NOTES[preset] }),
    onSuccess: () => { message.info('The AI is rewriting it. It comes back below as a proposed update.'); refresh(); },
    onError: fail('Could not start the rewrite.'),
  });
  const busy = rev?.ai_status === 'running' || save.isPending || ask.isPending;

  return (
    <>
      <div className="tq-field">
        <label htmlFor="ed1" className="tq-label sm">Module {n} · {lesson.title}</label>
        <textarea id="ed1" className="tq-textarea" rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} />
      </div>
      <div className="tq-field">
        <span className="tq-label sm">Ask the AI</span>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {PRESETS.map(([key, label]) => (
            <Button key={key} size="chip" disabled={busy} onClick={() => ask.mutate(key)}>{label}</Button>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span className="tq-li-detail">Saved as a proposed update, below.</span>
        <Button kind="primary" disabled={busy || draft.trim().length < 20 || draft.trim() === current.trim()} onClick={() => save.mutate()}>Save change</Button>
      </div>
    </>
  );
}

/** "Change text yourself" (the AdminUpdate board): pick a lesson, type or ask the AI, save. */
function ChangeText({ product }) {
  const qc = useQueryClient();
  const q = useCourse(product.id);
  const [moduleId, setModuleId] = useState(null);
  const [lessonId, setLessonId] = useState(null);
  const live = liveModules(q.data);
  const mod = live.find((m) => m.id === moduleId) || live[0];
  const lessons = mod ? mod.lessons : [];
  const lesson = lessons.find((l) => l.id === lessonId) || lessons[0];

  return (
    <section className="tq-card" aria-labelledby="ct-h">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h2 id="ct-h" className="tq-h2">Change text yourself</h2>
        <p className="tq-sub">Open any lesson, quiz question or AI buyer and edit it. Type it yourself, or ask the AI.</p>
      </div>
      {q.isLoading && <p className="tq-small">Loading the lessons…</p>}
      {q.isError && <p className="tq-error" role="alert">{apiMessage(q.error, 'Could not load the lessons.')}</p>}
      {q.data && !mod && <p className="tq-small">No live lessons yet.</p>}
      {mod && lesson && (
        <>
          <div style={{ display: 'flex', gap: 8 }}>
            <label htmlFor="ct-module" className="tq-sr">Module</label>
            <select id="ct-module" className="tq-select sm" style={{ flex: '1 1 0', minWidth: 0, maxWidth: 'none' }} value={mod.id} onChange={(e) => { setModuleId(e.target.value); setLessonId(null); }}>
              {live.map((m) => <option key={m.id} value={m.id}>Module {m.n}: {m.title}</option>)}
            </select>
            <label htmlFor="ct-lesson" className="tq-sr">Lesson</label>
            <select id="ct-lesson" className="tq-select sm" style={{ flex: '1 1 0', minWidth: 0, maxWidth: 'none' }} value={lesson.id} onChange={(e) => setLessonId(e.target.value)}>
              {lessons.map((l, idx) => <option key={l.id} value={l.id}>Lesson {idx + 1}: {l.title}</option>)}
            </select>
          </div>
          <LessonEditor key={lesson.id} lesson={lesson} n={mod.n} refresh={() => qc.invalidateQueries({ queryKey: courseKey(product.id) })} />
        </>
      )}
    </section>
  );
}

function Diff({ before, after }) {
  const box = { maxHeight: 220, overflowY: 'auto', whiteSpace: 'pre-wrap' };
  return (
    <div className="tq-diffs">
      <div className="tq-diff now"><span className="k">Learners see now</span><span className="v" style={box}>{before || 'Nothing yet.'}</span></div>
      <div className="tq-diff new"><span className="k">Proposed</span><span className="v" style={box}>{after}</span></div>
    </div>
  );
}

/** Lesson changes saved from "Change text yourself" (or the AI), waiting in Proposed updates. */
function lessonChanges(program) {
  return liveModules(program).flatMap((m) => m.lessons.map((l, i) => ({ m, l, i, rev: l.revisions?.[0] })))
    .filter((x) => x.rev && !x.rev.content_update_id);
}

function LessonChange({ change, onEdit, refresh }) {
  const { message } = App.useApp();
  const { m, l, i, rev } = change;
  const writing = rev.ai_status === 'running';
  const fail = (fallback) => (e) => message.error(apiMessage(e, fallback));
  const approve = useMutation({
    mutationFn: async () => (await api.post(`/admin/lesson-revisions/${rev.id}/approve`)).data,
    onSuccess: () => { message.success('Approved. Learners see the new text now.'); refresh(); },
    onError: fail('Could not approve.'),
  });
  const reject = useMutation({
    mutationFn: async () => (await api.post(`/admin/lesson-revisions/${rev.id}/reject`)).data,
    onSuccess: () => { message.success('Rejected. Learners keep the current text.'); refresh(); },
    onError: fail('Could not reject.'),
  });
  const busy = approve.isPending || reject.isPending;
  const how = rev.origin === 'ai' ? 'rewritten by the AI' : 'edited by you';
  return (
    <div className="tq-update" aria-label={`Module ${m.n}, lesson ${i + 1} · ${how}`}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Pill tone="mist">{rev.origin === 'ai' ? 'AI rewrite' : 'Your change'}</Pill>
          <span style={{ fontSize: 14, fontWeight: 600 }}>Module {m.n}, lesson {i + 1} · {how}</span>
        </div>
        {writing ? <Pill tone="info" sm>AI writing…</Pill> : (
          <div style={{ display: 'flex', gap: 8 }}>
            <Button size="sm" disabled={busy} onClick={() => onEdit(rev)}>Edit</Button>
            <Button size="sm" disabled={busy} onClick={() => reject.mutate()}>Reject</Button>
            <Button kind="primary" size="sm" disabled={busy} onClick={() => approve.mutate()}>Approve</Button>
          </div>
        )}
      </div>
      {rev.ai_status === 'failed' && <p className="tq-small" role="note">The AI could not rewrite it. Edit the text yourself, or reject it.</p>}
      {!writing && <Diff before={l.content_md} after={rev.content_md} />}
    </div>
  );
}

/** Keep it up to date: sources and "Change text yourself", then proposed and decided updates. */
/** Sales calls (F-21 step 6; was "Sales training"): what came in and what waits for review; opens the full screen. */
function SalesTrainingCard({ product, goTo }) {
  const q = useQuery({
    queryKey: ['sales-inputs', product.id],
    queryFn: async () => (await api.get(`/admin/products/${product.id}/sales-inputs`)).data.inputs,
  });
  const list = q.data || [];
  const waiting = list.reduce((n, i) => n + i.items.draft, 0);
  const approved = list.reduce((n, i) => n + i.items.approved, 0);
  return (
    <Card aria-labelledby="st-h">
      <CardHead
        id="st-h"
        icon="target"
        tone="cert"
        title="Sales calls"
        sub="Real calls, recordings and buyer questions train the AI buyers. Send them by API, upload a file, or type them in."
        extra={<Button kind="primary" onClick={() => goTo('inputs')}>Open Sales calls</Button>}
      />
      <p className="tq-li-detail">
        {q.isLoading ? 'Loading…' : list.length
          ? `${list.length} item${list.length === 1 ? '' : 's'} received · ${waiting} objection${waiting === 1 ? '' : 's'} to review · ${approved} approved for the AI buyers`
          : 'Nothing received yet. Add a call transcript, questions and answers, or a recording, or make an API key.'}
      </p>
    </Card>
  );
}

export default function UpdateView({ product, goTo }) {
  const { message, modal } = App.useApp();
  const qc = useQueryClient();
  const fileInput = useRef(null);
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
  const course = useCourse(product.id);
  const changes = lessonChanges(course.data);
  const refreshCourse = () => qc.invalidateQueries({ queryKey: courseKey(product.id) });
  const [editing, setEditing] = useState(null);
  const saveEdit = useMutation({
    mutationFn: async () => (await api.patch(`/admin/lesson-revisions/${editing.id}`, { content_md: editing.text.trim() })).data,
    onSuccess: () => { message.success('Saved. Approve it to show it to learners.'); setEditing(null); refreshCourse(); },
    onError: (e) => message.error(apiMessage(e, 'Could not save.')),
  });
  const checkNow = useMutation({
    mutationFn: async () => (await api.post(`/admin/products/${product.id}/sync`)).data,
    onSuccess: () => message.info('Checking the website now. Any change comes back here as a proposed update.'),
    onError: (e) => message.error(apiMessage(e, 'Could not start the check.')),
  });
  const upload = useMutation({
    mutationFn: async (file) => {
      const form = new FormData();
      form.append('file', file);
      return (await api.post(`/admin/products/${product.id}/documents`, form)).data;
    },
    onSuccess: (_d, file) => { message.success(`${file.name} added. Changes it brings come back as proposed updates.`); refresh(); },
    onError: (e) => message.error(apiMessage(e, 'Could not add the document.')),
  });

  if (q.isLoading) return <div className="tq-spinner">Loading...</div>;
  if (q.isError) return <p className="tq-error" role="alert">{apiMessage(q.error, 'Could not load the updates.')}</p>;

  const { sources, updates } = q.data;
  const proposed = updates.filter((u) => u.state === 'proposed');
  const decided = updates.filter((u) => u.state === 'decided');
  const approvable = proposed.filter((u) => !drafts(u).some(running));
  const waiting = proposed.length + changes.length;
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
                {sources.lastRun && sources.lastRun.status !== 'failed' ? ` · last check ${when(sources.lastRun.started_at)} · ${plural(sources.lastRun.pages_changed, 'change')} found` : ''}
              </span>
              {sources.lastRun?.status === 'failed' && (
                <span className="tq-error" role="alert" data-testid="last-check-failed">
                  The last check ({when(sources.lastRun.started_at)}) could not read the website, so no page or lesson was changed. {sources.lastRun.error || ''}
                </span>
              )}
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
            {site && <Button disabled={checkNow.isPending} onClick={() => checkNow.mutate()}>Check the website now</Button>}
            <Button disabled={upload.isPending} onClick={() => fileInput.current?.click()}>{upload.isPending ? 'Adding…' : 'Add or replace a document'}</Button>
            <input
              ref={fileInput}
              type="file"
              hidden
              aria-label="Add or replace a document"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) upload.mutate(file);
                e.target.value = '';
              }}
            />
          </div>
        </section>

        <ChangeText product={product} />
      </div>

      <SalesTrainingCard product={product} goTo={goTo} />

      <section className="tq-card" aria-labelledby="proposed-h">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h2 id="proposed-h" className="tq-h2">
              {waiting ? `Proposed updates: ${waiting} waiting for you` : 'Proposed updates'}
            </h2>
            <p className="tq-small">From the nightly check of your website, documents you replaced and text you changed.</p>
          </div>
          {approvable.length > 1 && (
            <Button kind="primary" disabled={approving} onClick={confirmAll}>
              Approve all {approvable.length}
            </Button>
          )}
        </div>

        {waiting === 0 && <Band><p>Up to date. Nothing is waiting for you.</p></Band>}
        {changes.map((c) => <LessonChange key={c.rev.id} change={c} onEdit={(rev) => setEditing({ id: rev.id, text: rev.content_md })} refresh={refreshCourse} />)}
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
      {/* F-21 step 5: certificates given, with Revoke */}
      <CertificatesCard product={product} />
      <Modal
        title="Edit the proposed text"
        open={!!editing}
        onCancel={() => setEditing(null)}
        destroyOnHidden
        footer={
          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
            <Button onClick={() => setEditing(null)}>Cancel</Button>
            <Button kind="primary" disabled={saveEdit.isPending || (editing?.text || '').trim().length < 20} onClick={() => saveEdit.mutate()}>Save</Button>
          </div>
        }
      >
        <div className="tq-panel">
          <label htmlFor="edit-after" className="tq-label sm">Proposed text</label>
          <textarea id="edit-after" className="tq-textarea" rows={10} value={editing?.text ?? ''} onChange={(e) => setEditing((x) => ({ ...x, text: e.target.value }))} />
        </div>
      </Modal>
    </>
  );
}
