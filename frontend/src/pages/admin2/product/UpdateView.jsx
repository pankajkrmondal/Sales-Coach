import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import api from '../../../services/api.js';
import { FILE_TYPES, upload as uploadDocument } from '../../../services/addProduct.js';
import { Band, Button, Card, CardHead, Field, Note, Pill } from '../../../tq/ui.jsx';
import More from '../../../tq/More.jsx';
import Dialog, { Confirm } from '../../../tq/Dialog.jsx';
import Icon from '../../../tq/icons.jsx';
import Markdown from '../../../components/Markdown.jsx';
import CertificatesCard from './CertificatesCard.jsx';
import { quizTodo, readTime, recheckNote } from './course/shared.js';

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

/**
 * A text being edited that follows its source (G-06, item 29): a newer source is loaded, unless something was typed.
 * Then the typed text stays, `changed` is true, and `reload` takes the newer one.
 */
function useFollowingText(source) {
  const [state, setState] = useState({ source, text: source, changed: false });
  let now = state;
  if (state.source !== source) {
    const typed = state.text !== state.source && state.text.trim() !== source.trim();
    now = { source, text: typed ? state.text : source, changed: typed };
    setState(now); // while rendering, so an old text is never on the screen
  }
  return {
    text: now.text,
    changed: now.changed,
    setText: (text) => setState((s) => ({ ...s, text })),
    reload: () => setState({ source, text: source, changed: false }),
    keep: () => setState((s) => ({ ...s, changed: false })),
  };
}

function ChangedMeanwhile({ edit }) {
  if (!edit.changed) return null;
  return (
    <Band tone="warn" icon="warn">
      <p role="alert">This text changed while you were typing. If you save, yours replaces it.</p>
      <div>
        <Button size="sm" onClick={edit.reload}>Load the new text</Button>
      </div>
    </Band>
  );
}

function Revision({ r, canEdit, picked, onPick, onSaved }) {
  const { message } = App.useApp();
  const edit = useFollowingText(r.content_md);
  const { text, setText } = edit;
  const [open, setOpen] = useState(false);
  const dirty = text !== r.content_md;
  const save = useMutation({
    mutationFn: async () => (await api.patch(`/admin/lesson-revisions/${r.id}`, { content_md: text })).data,
    onSuccess: () => { message.success('Saved'); edit.keep(); onSaved(); },
    onError: (e) => message.error(apiMessage(e, 'Could not save.')),
  });
  return (
    <li className="tq-box" data-testid="revision" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ ...row, justifyContent: 'space-between' }}>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 'var(--tq-t-text)' }}>
          {canEdit && <input type="checkbox" checked={picked} disabled={running(r)} onChange={(e) => onPick(e.target.checked)} aria-label={`Approve the new text of ${r.lesson_title}`} />}
          <strong>{r.lesson_title}</strong>
          {running(r) && <Pill tone="info" sm>Writing…</Pill>}
          {r.ai_status === 'failed' && <Pill tone="warn" sm>AI failed: edit by hand</Pill>}
        </label>
        {!running(r) && <Button size="sm" onClick={() => setOpen((o) => !o)}>{open ? 'Hide the text' : canEdit ? 'Edit the text' : 'Show the text'}</Button>}
      </div>
      {r.error && <p className="tq-small">{r.error}</p>}
      {r.warnings?.map((w) => <p key={w} className="tq-small" role="note">{w}</p>)}
      {open && !running(r) && (
        <>
          <ChangedMeanwhile edit={edit} />
          <Field label="New lesson text" htmlFor={`rev-${r.id}`} sm>
            <textarea id={`rev-${r.id}`} className="tq-textarea" rows={10} value={text} readOnly={!canEdit} onChange={(e) => setText(e.target.value)} />
          </Field>
          {canEdit && <div>
            <Button size="sm" kind="primary" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>Save changes</Button>
          </div>}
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

/** G-06: the lesson the AI suggests for a new page, in full. Approving the page does not add it to the course. */
function Chapter({ chapter }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="tq-box" data-testid="chapter" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ ...row, justifyContent: 'space-between' }}>
        <strong className="tq-small">Suggested new chapter: {chapter.title}</strong>
        <Button size="sm" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{open ? 'Hide the chapter' : 'Show the chapter'}</Button>
      </div>
      {open && (
        <>
          <Markdown>{chapter.content_md}</Markdown>
          {chapter.key_points?.length > 0 && (
            <>
              <strong className="tq-small">Key points</strong>
              <ul>{chapter.key_points.map((k) => <li key={k}>{k}</li>)}</ul>
            </>
          )}
        </>
      )}
      <p className="tq-small">
        {chapter.suggested_module ? `It fits best in module ${chapter.suggested_module}. ` : ''}Approving does not add it to the course. To teach it, add a lesson in Edit course with this text.
      </p>
    </div>
  );
}

/** skip: the ids of all lesson texts without a tick, kept by the page, so "Approve all" leaves them out too. */
function Proposed({ u, canEdit, skip, onPick, refresh }) {
  const { message } = App.useApp();
  const [preset, setPreset] = useState('');
  const [note, setNote] = useState('');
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
      const text = `${chosen.length ? 'Approved. Learners see the new text now.' : 'Approved.'}${recheckNote(d.recheck)}`;
      message.success(text, readTime(text));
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
          <h3 style={{ margin: 0, fontSize: 'var(--tq-t-text)', fontWeight: 600 }}>
            {title} · {affects}
          </h3>
        </div>
        {canEdit && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {canRewrite && <More name={title} disabled={busy} items={[{ key: 'ai', label: rewriting ? 'Close the AI rewrite' : 'Rewrite with the AI', onClick: () => setRewriting((o) => !o) }]} />}
          <Button size="sm" disabled={busy} onClick={() => reject.mutate()}>Reject</Button>
          <Button kind="primary" size="sm" disabled={busy || drafts(u).some(running)} onClick={() => approve.mutate()}>
            {approve.isPending ? 'Approving…' : chosen.length ? `Approve with ${chosen.length} new lesson text${chosen.length === 1 ? '' : 's'}` : 'Approve'}
          </Button>
        </div>}
      </div>

      <p className="tq-li-detail" style={row}>
        <Pill sm>{KIND[u.change_type] || u.change_type}</Pill>
        <span>{u.kind === 'document' ? 'A document you replaced' : u.url} · {when(u.created_at)}</span>
      </p>
      {u.error && <p className="tq-small" role="note">{u.error}</p>}
      <SourceDiff u={u} />
      {u.chapter && <Chapter chapter={u.chapter} />}
      <p className="tq-small">Learners keep the current text until you approve.</p>
      {canEdit && drafts(u).some(running) && <p className="tq-small" role="status">You can approve when the AI has finished writing.</p>}

      {canRewrite && rewriting && (
        <fieldset className="tq-fieldset" style={{ borderTop: '1px solid var(--tq-track)', paddingTop: 12 }}>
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

      {chosen.length < ready.length && <p className="tq-small">A new text without a tick is rejected when you approve.</p>}
      {drafts(u).length > 0 && (
        <ul className="tq-list" aria-label="New lesson text" style={{ gap: 8 }}>
          {drafts(u).map((r) => (
            <Revision key={r.id} r={r} canEdit={canEdit} picked={!skip.includes(r.id)} onPick={(on) => onPick(r.id, on)} onSaved={refresh} />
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

// G-06: the same key as the product page, Review and Edit course, so a new lesson text shows on all of them at once
// (was its own copy, ['product-course', productId])
const courseKey = (productId) => ['course', productId];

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

/** The text to start from: the change that waits, when there is one. Otherwise what learners read now. */
const textToEdit = (lesson) => {
  const rev = lesson?.revisions?.[0];
  return (rev && rev.ai_status !== 'running' ? rev.content_md : lesson?.content_md) || '';
};

/** The editor for one lesson, as on the board; a saved change goes to Proposed updates. `load` gets the lesson as it is now. */
function LessonEditor({ lesson, n, load, refresh }) {
  const { message } = App.useApp();
  const rev = lesson.revisions?.[0] || null;
  const current = textToEdit(lesson);
  const edit = useFollowingText(current);
  const { text: draft, setText: setDraft } = edit;
  const [asking, setAsking] = useState(null); // the preset that would replace a waiting text
  const fail = (fallback) => (e) => message.error(apiMessage(e, fallback));

  const startRevision = async (body) => (await api.post(`/admin/lessons/${lesson.id}/revisions`, body)).data.revision;
  const save = useMutation({
    mutationFn: async () => {
      // Somebody may have saved or approved a text since this page loaded: then the editor shows it, and nothing is sent
      const latest = await load();
      if (textToEdit(latest) !== current || latest?.revisions?.[0]?.ai_status === 'running') return false;
      const r = latest.revisions?.[0] || (await startRevision({ origin: 'copy' }));
      await api.patch(`/admin/lesson-revisions/${r.id}`, { content_md: draft.trim() });
      return true;
    },
    onSuccess: (saved) => {
      if (!saved) {
        message.info('This lesson changed meanwhile, so nothing was saved yet.');
        return;
      }
      message.success('Saved as a proposed update. Approve it to show it to learners.');
      edit.keep();
      refresh();
    },
    onError: fail('Could not save.'),
  });
  const ask = useMutation({
    mutationFn: async (preset) => startRevision({ origin: 'ai', note: AI_NOTES[preset] }),
    onSuccess: () => { message.info('The AI is rewriting it. It comes back below as a proposed update.'); setAsking(null); edit.reload(); refresh(); },
    onError: fail('Could not start the rewrite.'),
  });
  const busy = rev?.ai_status === 'running' || save.isPending || ask.isPending;

  return (
    <>
      <div className="tq-field">
        <label htmlFor="ed1" className="tq-label sm">Module {n} · {lesson.title}</label>
        <textarea id="ed1" className="tq-textarea" rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} />
        {rev && rev.ai_status !== 'running' && <p className="tq-small">This is the text that waits for your approval, not the live one.</p>}
      </div>
      <ChangedMeanwhile edit={edit} />
      <div className="tq-field">
        <span className="tq-label sm">Ask the AI</span>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {PRESETS.map(([key, label]) => (
            <Button key={key} size="chip" disabled={busy} onClick={() => (rev || draft.trim() !== current.trim() ? setAsking(key) : ask.mutate(key))}>{label}</Button>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span className="tq-li-detail">Saved as a proposed update, above.</span>
        <Button kind="primary" disabled={busy || draft.trim().length < 20 || draft.trim() === current.trim()} onClick={() => save.mutate()}>Save change</Button>
      </div>
      <Confirm
        title={rev ? 'Replace the text that waits?' : 'Replace what you typed?'}
        open={!!asking}
        onClose={() => setAsking(null)}
        action="Let the AI rewrite it"
        onAction={() => ask.mutate(asking)}
        busy={ask.isPending}
        affected="The AI writes this lesson again from your sources. Its text replaces the one in this box, which cannot be brought back."
        kept="Learners keep the current text until you approve."
      />
    </>
  );
}

/** "Change text yourself" (the AdminUpdate board): pick a lesson, type or ask the AI, save. */
function ChangeText({ product }) {
  const qc = useQueryClient();
  const q = useCourse(product.id);
  const [moduleId, setModuleId] = useState(null);
  const [lessonId, setLessonId] = useState(null);
  const [open, setOpen] = useState(false); // D6: the editor opens on demand
  const live = liveModules(q.data);
  const mod = live.find((m) => m.id === moduleId) || live[0];
  const lessons = mod ? mod.lessons : [];
  const lesson = lessons.find((l) => l.id === lessonId) || lessons[0];
  const load = async () => {
    const { data } = await q.refetch({ throwOnError: true });
    return data.modules.flatMap((m) => m.lessons).find((l) => l.id === lesson.id);
  };
  // The text may belong to a proposed update, which shows it too
  const refresh = () => {
    qc.invalidateQueries({ queryKey: courseKey(product.id) });
    qc.invalidateQueries({ queryKey: ['product-updates', product.id] });
  };

  return (
    <section className="tq-card" aria-labelledby="ct-h">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h2 id="ct-h" className="tq-h2">Change text yourself</h2>
        <p className="tq-sub">Pick a lesson and type the new text, or ask the AI. It waits in the list above until you approve it.</p>
      </div>
      {!open && <div><Button aria-expanded={false} onClick={() => setOpen(true)}>Choose a lesson</Button></div>}
      {open && q.isLoading && <p className="tq-small">Loading the lessons…</p>}
      {open && q.isError && <p className="tq-error" role="alert">{apiMessage(q.error, 'Could not load the lessons.')}</p>}
      {open && q.data && !mod && <p className="tq-small">No live lessons yet.</p>}
      {open && mod && lesson && (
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
          <LessonEditor key={lesson.id} lesson={lesson} n={mod.n} load={load} refresh={refresh} />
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

/**
 * Lesson changes saved from "Change text yourself" (or the AI), waiting in Proposed updates. A draft of an update that
 * still waits shows in that update; one left over from an update that is decided or replaced shows here (item 28).
 */
function lessonChanges(program, proposed) {
  const waiting = new Set(proposed.map((u) => u.id));
  return liveModules(program).flatMap((m) => m.lessons.map((l, i) => ({ m, l, i, rev: l.revisions?.[0] })))
    .filter((x) => x.rev && !waiting.has(x.rev.content_update_id));
}

function LessonChange({ change, canEdit, onEdit, refresh }) {
  const { message } = App.useApp();
  const { m, l, i, rev } = change;
  const writing = rev.ai_status === 'running';
  const fail = (fallback) => (e) => message.error(apiMessage(e, fallback));
  const approve = useMutation({
    mutationFn: async () => (await api.post(`/admin/lesson-revisions/${rev.id}/approve`)).data,
    onSuccess: (d) => {
      const text = `Approved. Learners see the new text now.${recheckNote(d.recheck)}`;
      message.success(text, readTime(text));
      refresh();
    },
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
          <span style={{ fontSize: 'var(--tq-t-text)', fontWeight: 600 }}>Module {m.n}, lesson {i + 1} · {how}</span>
        </div>
        {writing ? <Pill tone="info" sm>AI writing…</Pill> : canEdit && (
          <div style={{ display: 'flex', gap: 8 }}>
            <More name={`module ${m.n}, lesson ${i + 1}`} disabled={busy} items={[{ key: 'edit', label: 'Edit the text', onClick: () => onEdit(rev) }]} />
            <Button size="sm" disabled={busy} onClick={() => reject.mutate()}>Reject</Button>
            <Button kind="primary" size="sm" disabled={busy} onClick={() => approve.mutate()}>{approve.isPending ? 'Approving…' : 'Approve'}</Button>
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
        extra={<Button onClick={() => goTo('inputs')}>Open Sales calls</Button>}
      />
      <p className="tq-li-detail">
        {q.isLoading ? 'Loading…' : list.length
          ? `${list.length} item${list.length === 1 ? '' : 's'} received · ${waiting} objection${waiting === 1 ? '' : 's'} to review · ${approved} approved for the AI buyers`
          : 'Nothing received yet. Add a call transcript, questions and answers, or a recording, or make an API key.'}
      </p>
    </Card>
  );
}

/** G-06: live quizzes that wait for the admin. After a lesson changed, its questions are approved again in Edit course. */
function QuizzesWaiting({ modules, goTo }) {
  if (!modules.length) return null;
  return (
    <Band tone="warn" icon="warn">
      <p style={{ fontWeight: 600 }}>Quiz questions wait for you</p>
      <ul className="tq-list" aria-label="Quizzes that wait for you" style={{ gap: 8 }}>
        {modules.map((m) => (
          <li key={m.id} style={{ display: 'flex', alignItems: 'center', gap: '8px 16px', flexWrap: 'wrap' }}>
            <p style={{ flex: '1 1 280px' }}>
              Module {m.n}, {m.title}: {quizTodo(m)}
            </p>
            <Button size="sm" onClick={() => goTo('course', { quiz: m.id })} aria-label={`Open the quiz of ${m.title}`}>
              Open the quiz
            </Button>
          </li>
        ))}
      </ul>
    </Band>
  );
}

export default function UpdateView({ product, goTo }) {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const fileInput = useRef(null);
  const replaceInput = useRef(null);
  const [replacing, setReplacing] = useState(null); // { id, title, file }: asks once a file is chosen
  const key = ['product-updates', product.id];
  const q = useQuery({
    queryKey: key,
    queryFn: async () => (await api.get(`/admin/products/${product.id}/updates`)).data,
    refetchInterval: (query) => (query.state.data?.updates.some((u) => u.revisions.some(running)) ? 4000 : false),
  });
  /** An approved text shows in the course, the quizzes and the track strip too. */
  const refreshCourse = () => {
    qc.invalidateQueries({ queryKey: courseKey(product.id) });
    qc.invalidateQueries({ queryKey: ['questions'] });
    qc.invalidateQueries({ queryKey: ['tracks', product.program_id] });
  };
  const refresh = () => {
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: ['product', product.id] });
    refreshCourse();
  };
  const [skip, setSkip] = useState([]);
  const pick = (id, on) => setSkip((s) => (on ? s.filter((x) => x !== id) : [...s, id]));
  const [askAll, setAskAll] = useState(false);
  const course = useCourse(product.id);
  const quizzes = product.canEdit ? liveModules(course.data).filter((m) => m.kind !== 'skills' && quizTodo(m)) : [];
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
    mutationFn: (file) => uploadDocument(product.id, file),
    onSuccess: (_d, file) => { message.success(`${file.name} added. The AI reads it now. Lessons do not change by themselves.`); refresh(); },
    onError: (e) => message.error(apiMessage(e, 'Could not add the document.')),
  });
  const replaceDocument = async () => {
    const { unchanged } = await uploadDocument(product.id, replacing.file, { replaceId: replacing.id });
    message.success(unchanged ? 'The new file has the same text, so nothing changes.' : `${replacing.title} is replaced. What changed comes back here as a proposed update.`, 6);
    setReplacing(null);
    refresh();
  };

  if (q.isLoading) return <div className="tq-spinner">Loading...</div>;
  if (q.isError) return <p className="tq-error" role="alert">{apiMessage(q.error, 'Could not load the updates.')}</p>;

  const { sources, updates } = q.data;
  const proposed = updates.filter((u) => u.state === 'proposed');
  const decided = updates.filter((u) => u.state === 'decided');
  const approvable = proposed.filter((u) => !drafts(u).some(running));
  const changes = lessonChanges(course.data, proposed);
  const texts = approvable.flatMap(drafts);
  const ticked = texts.filter((r) => !skip.includes(r.id));
  const waiting = proposed.length + changes.length;
  const site = product.website_url?.replace(/^https?:\/\//, '').replace(/\/$/, '');

  const approveAll = async () => {
    let ok = 0;
    let shown = 0;
    const recheck = { checked: 0, flagged: 0, waiting: 0, failed: false };
    for (const u of approvable) {
      try {
        const ids = drafts(u).filter((r) => !skip.includes(r.id)).map((r) => r.id);
        const { data } = await api.post(`/admin/content-updates/${u.id}/approve`, { revisionIds: ids });
        ok += 1;
        shown += ids.length;
        for (const k of ['checked', 'flagged', 'waiting']) recheck[k] += data.recheck?.[k] || 0;
        recheck.failed = recheck.failed || Boolean(data.recheck?.failed);
      } catch (e) {
        message.error(`${u.summary || 'An update'}: ${apiMessage(e, 'could not be approved.')}`);
      }
    }
    setAskAll(false);
    if (ok) {
      const text = `Approved ${ok} update${ok === 1 ? '' : 's'}.${shown ? ' Learners see the new text now.' : ''}${recheckNote(recheck)}`;
      message.success(text, readTime(text));
    }
    refresh();
  };

  return (
    <>
      {!product.canEdit && <Band>You can read the updates. Only the company that owns the product, or a Super Admin, can change or approve them.</Band>}
      <section className="tq-card" aria-labelledby="proposed-h">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h2 id="proposed-h" className="tq-h2">
              {waiting ? `Proposed updates: ${waiting} waiting${product.canEdit ? ' for you' : ''}` : 'Proposed updates'}
            </h2>
            <p className="tq-small">From the nightly check of your website, documents you replaced and text you changed.</p>
          </div>
          {product.canEdit && approvable.length > 1 && (
            <Button kind="primary" onClick={() => setAskAll(true)}>
              Approve all {approvable.length}
            </Button>
          )}
        </div>

        <QuizzesWaiting modules={quizzes} goTo={goTo} />
        {waiting === 0 && quizzes.length === 0 && <Band><p>Up to date. Nothing is waiting for you.</p></Band>}
        {changes.map((c) => <LessonChange key={c.rev.id} canEdit={product.canEdit} change={c} onEdit={(rev) => setEditing({ id: rev.id, text: rev.content_md, before: rev.content_md })} refresh={refreshCourse} />)}
        {proposed.map((u) => <Proposed key={u.id} u={u} canEdit={product.canEdit} skip={skip} onPick={pick} refresh={refresh} />)}

        <Note>
          When you approve, learners see the new text straight away and keep their progress. Quiz questions on a changed topic are checked
          again and wait for your approval. Certificates already given stay valid.
        </Note>
      </section>

      <div className="tq-grid2">
        <section className="tq-card" aria-labelledby="src-h">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h2 id="src-h" className="tq-h2">Your sources</h2>
            <p className="tq-sub">Checked every night. Only what changed turns into a proposed update.</p>
          </div>
          <div className="tq-box" style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <Icon name="globe" size={20} stroke="var(--tq-muted)" style={{ marginTop: 2 }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
              <span style={{ fontSize: 'var(--tq-t-text)', fontWeight: 600 }}>{site ? `Website: ${site}` : 'Website'}</span>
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
            <Icon name="document" size={20} stroke="var(--tq-muted)" style={{ marginTop: 2 }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
              <span style={{ fontSize: 'var(--tq-t-text)', fontWeight: 600 }}>Documents</span>
              {sources.documents.length === 0 && <span className="tq-li-detail">None yet. Add a brochure or a price list.</span>}
              {sources.documents.length > 0 && (
                <ul className="tq-list" aria-label="Documents" style={{ gap: 8 }}>
                  {sources.documents.map((d) => (
                    <li key={d.id} style={{ ...row, flexWrap: 'nowrap', justifyContent: 'space-between' }}>
                      <span className="tq-li-detail" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{d.title}</span>
                      {product.canEdit && <Button
                        size="sm"
                        aria-label={`Replace ${d.title}`}
                        onClick={() => {
                          setReplacing({ id: d.id, title: d.title, file: null });
                          replaceInput.current?.click();
                        }}
                      >
                        Replace
                      </Button>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {site && product.canEdit && <Button disabled={checkNow.isPending} onClick={() => checkNow.mutate()}>Check the website now</Button>}
            {product.canEdit && <Button disabled={upload.isPending} onClick={() => fileInput.current?.click()}>{upload.isPending ? 'Adding…' : 'Add a document'}</Button>}
            <input
              ref={fileInput}
              type="file"
              hidden
              accept={FILE_TYPES.join(',')}
              aria-label="Add a document"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) upload.mutate(file);
                e.target.value = '';
              }}
            />
            <input
              ref={replaceInput}
              type="file"
              hidden
              accept={FILE_TYPES.join(',')}
              aria-label="The new file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setReplacing((d) => d && { ...d, file });
                e.target.value = '';
              }}
            />
          </div>
        </section>

        {product.canEdit && <ChangeText product={product} />}
      </div>

      <SalesTrainingCard product={product} goTo={goTo} />

      {decided.length > 0 && (
        <section className="tq-card" aria-labelledby="decided-h">
          <h2 id="decided-h" className="tq-h2 md">Decided</h2>
          <ul className="tq-list" data-testid="decided">
            {decided.map((u) => (
              <li key={u.id} className="tq-li">
                <span className="tq-li-text">
                  <span style={{ fontSize: 'var(--tq-t-text)', fontWeight: 600 }}>{u.summary || u.url}</span>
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
      {replacing?.file && <Confirm
        title={`Replace “${replacing.title}”?`}
        onClose={() => setReplacing(null)}
        action="Replace the document"
        onAction={replaceDocument}
        affected={`${replacing.file.name} takes its place. The AI compares the two, and what changed comes back here as a proposed update.`}
        kept="Learners keep the current lessons until you approve. The old file cannot be brought back, so keep a copy if you still need it."
      />}
      {askAll && <Confirm
        title={`Approve all ${approvable.length} updates?`}
        onClose={() => setAskAll(false)}
        action={`Approve all ${approvable.length}`}
        onAction={approveAll}
        affected={
          ticked.length
            ? `Learners see ${plural(ticked.length, 'new lesson text')} straight away and keep their progress. Quiz questions on a changed topic are checked again.`
            : 'No lesson text changes for learners. The AI uses what your sources say now.'
        }
        kept={texts.length > ticked.length ? `${plural(texts.length - ticked.length, 'text')} without a tick ${texts.length - ticked.length === 1 ? 'is' : 'are'} rejected. Learners keep the current text there.` : null}
      />}
      <Dialog
        title="Edit the proposed text"
        open={!!editing}
        onClose={() => setEditing(null)}
        action="Save"
        onAction={() => saveEdit.mutate()}
        busy={saveEdit.isPending}
        disabled={(editing?.text || '').trim().length < 20}
        dirty={!!editing && editing.text !== editing.before}
      >
        <div>
          <label htmlFor="edit-after" className="tq-label sm">Proposed text</label>
          <textarea id="edit-after" className="tq-textarea" rows={10} value={editing?.text ?? ''} onChange={(e) => setEditing((x) => ({ ...x, text: e.target.value }))} />
        </div>
      </Dialog>
    </>
  );
}
