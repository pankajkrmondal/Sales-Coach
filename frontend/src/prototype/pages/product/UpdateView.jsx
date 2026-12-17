import { useEffect, useRef, useState } from 'react';
import { App, Modal } from 'antd';
import { useProto } from '../../store.jsx';
import { Band, Button, Note, Pill } from '../../ui.jsx';
import Icon from '../../icons.jsx';
import { editableParagraph, lessonKey, when } from '../../selectors.js';

const PRESETS = ['Shorter', 'Simpler words', 'Add a sales example', 'Match the website'];

// What the AI rewrite gives back in the prototype (the app calls the AI)
function rewrite(preset, text) {
  if (preset === 'Shorter') return text.split(/(?<=[.!?])\s+/)[0];
  if (preset === 'Add a sales example') return `${text} For example: ask the buyer how their team records hours today.`;
  if (preset === 'Match the website') {
    return text
      .replace(/The agent records/g, 'The MeraWork agent records')
      .replace(/Timesheets fill/g, 'Automatic timesheets fill')
      .replace(/connects with/g, 'integrates with')
      .replace(/daily report/g, 'daily productivity report');
  }
  return text
    .replace(/organisation-wide/g, 'company-wide')
    .replace(/accurate/g, 'correct')
    .replace(/The agent records/g, 'A small app notes')
    .replace(/connects with/g, 'works with')
    .replace(/approved in the review/g, 'checked and approved');
}

const DECIDED = { approved: 'Approved', rejected: 'Rejected', withdrawn: 'Withdrawn' };

const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);

function headline(u) {
  if (u.source !== 'Website changed') return u.title;
  if (!u.after) return `${u.title} · ${u.affects}`;
  return `${u.title} · affects ${lowerFirst(u.affects)}`;
}

function Diff({ before, after }) {
  return (
    <div className="tq-diffs">
      <div className="tq-diff now">
        <span className="k">Learners see now</span>
        <span className="v">{before || 'Nothing: the sentence was removed.'}</span>
      </div>
      <div className="tq-diff new">
        <span className="k">Proposed</span>
        <span className="v">{after || 'The sentence is removed.'}</span>
      </div>
    </div>
  );
}

function ChangeText({ product, moduleN }) {
  const { act } = useProto();
  const { message } = App.useApp();
  const live = product.modules.filter((m) => m.status === 'live');
  // "Edit text" on a track's page opens this form on that module
  const [n, setN] = useState(live.find((m) => m.n === moduleN)?.n ?? live[0]?.n ?? 1);
  const card = useRef(null);
  useEffect(() => {
    if (moduleN) card.current?.scrollIntoView({ block: 'start' });
  }, [moduleN]);
  const [i, setI] = useState(0);
  const mod = product.modules.find((m) => m.n === n);
  const current = editableParagraph(product, n, i);
  const [draft, setDraft] = useState(current);
  const [draftFor, setDraftFor] = useState(`${n}:${i}`);
  const [preset, setPreset] = useState(null);

  // A new lesson picked: start from its current text
  if (draftFor !== `${n}:${i}`) {
    setDraftFor(`${n}:${i}`);
    setDraft(current);
    setPreset(null);
  }

  const aiRewrite = (p) => {
    const next = rewrite(p, draft || current);
    act('AI_REWRITE', { productId: product.id, preset: p });
    if (next === (draft || current)) message.info('The AI found nothing to change here.');
    else setPreset(p);
    setDraft(next);
  };

  const save = () => {
    act('UPDATE_PROPOSE', {
      productId: product.id,
      title: `Module ${n}, lesson ${i + 1} · ${preset ? `rewritten with "${preset}"` : 'edited by you'}`,
      affects: `Module ${n}, lesson ${i + 1}`,
      lessonKey: lessonKey(product.id, n, i),
      before: current,
      after: draft.trim(),
    });
    setDraft(current);
    setPreset(null);
    message.success('Saved as a proposed update. Approve it to show it to learners.');
  };

  return (
    <section ref={card} className="tq-card" aria-labelledby="ct-h">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h2 id="ct-h" className="tq-h2">
          Change text yourself
        </h2>
        <p className="tq-sub">Open any lesson, quiz question or AI buyer and edit it. Type it yourself, or ask the AI.</p>
      </div>
      {/* The one addition to the board: pick the lesson to edit (one row, the names shorten to fit) */}
      <div style={{ display: 'flex', gap: 8 }}>
        <label htmlFor="ct-module" className="tq-sr">
          Module
        </label>
        <select
          id="ct-module"
          className="tq-select sm"
          style={{ flex: '1 1 0', minWidth: 0, maxWidth: 'none' }}
          value={n}
          onChange={(e) => {
            setN(Number(e.target.value));
            setI(0);
          }}
        >
          {live.map((m) => (
            <option key={m.n} value={m.n}>
              Module {m.n}: {m.title}
            </option>
          ))}
        </select>
        <label htmlFor="ct-lesson" className="tq-sr">
          Lesson
        </label>
        <select
          id="ct-lesson"
          className="tq-select sm"
          style={{ flex: '1 1 0', minWidth: 0, maxWidth: 'none' }}
          value={i}
          onChange={(e) => setI(Number(e.target.value))}
        >
          {mod.lessons.map((t, idx) => (
            <option key={t} value={idx}>
              Lesson {idx + 1}: {t}
            </option>
          ))}
        </select>
      </div>
      <div className="tq-field">
        <label htmlFor="ed1" className="tq-label sm">
          Module {n} · {mod.lessons[i]}
        </label>
        <textarea id="ed1" className="tq-textarea" rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} />
      </div>
      <div className="tq-field">
        <span className="tq-label sm">Ask the AI</span>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {PRESETS.map((p) => (
            <Button key={p} size="chip" onClick={() => aiRewrite(p)}>
              {p}
            </Button>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span className="tq-li-detail">Saved as a proposed update, below.</span>
        <Button kind="primary" disabled={!draft.trim() || draft.trim() === current} onClick={save}>
          Save change
        </Button>
      </div>
    </section>
  );
}

/** Keep it up to date: the AdminUpdate board. */
export default function UpdateView({ product, moduleN }) {
  const { act } = useProto();
  const { message, modal } = App.useApp();
  const fileInput = useRef(null);
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState({});

  if (product.step !== 'live') {
    return (
      <Band>
        <p>Keeping the course up to date starts once the product is live.</p>
      </Band>
    );
  }

  const pending = product.updates.filter((u) => u.status === 'pending');
  const decided = product.updates.filter((u) => u.status !== 'pending');
  const siteChanges = product.sources.found ?? 0;
  const docs = product.sources.documents;

  const decide = (ids, status) => {
    act('UPDATE_SET', { productId: product.id, ids, status });
    message.success(
      status === 'approved'
        ? `${ids.length === 1 ? 'Approved' : `${ids.length} updates approved`}. Learners see the new text now.`
        : 'Rejected. Learners keep the current text.',
    );
  };

  const approveAll = () =>
    modal.confirm({
      title: `Approve all ${pending.length} updates?`,
      content: 'Learners see the new text straight away and keep their progress. Quiz questions on a changed topic are checked again.',
      okText: `Approve all ${pending.length}`,
      cancelText: 'Cancel',
      onOk: () => decide(pending.map((u) => u.id), 'approved'),
    });

  const checkNow = () => {
    const willFind = product.id === 'merawork' && !product.updates.some((u) => u.id === 'u4');
    act('WEBSITE_CHECK', { productId: product.id });
    message.info(willFind ? 'Website checked: 1 change found. It is in the proposed updates.' : 'Website checked: no changes.');
  };

  return (
    <>
      <div className="tq-grid2">
        <section className="tq-card" aria-labelledby="src-h">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h2 id="src-h" className="tq-h2">
              Your sources
            </h2>
            <p className="tq-sub">Checked every night. Only what changed turns into a proposed update.</p>
          </div>
          <div className="tq-box" style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <Icon name="globe" size={20} stroke="#5B5773" style={{ marginTop: 2 }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>{product.website ? `Website: ${product.website.replace(/^https?:\/\//, '')}` : 'No website'}</span>
              <span className="tq-li-detail">
                {product.sources.pages} pages read · last checked {product.sources.lastCheck} · {siteChanges} change{siteChanges === 1 ? '' : 's'} found
              </span>
            </div>
          </div>
          <div className="tq-box" style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <Icon name="document" size={20} stroke="#5B5773" style={{ marginTop: 2 }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>Documents</span>
              <span className="tq-li-detail">
                {docs.length
                  ? docs.join(', ')
                  : 'None yet. Add a new brochure or price list, or replace an old one: it is read the same way as at the start.'}
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {product.website && <Button onClick={checkNow}>Check the website now</Button>}
            <Button onClick={() => fileInput.current?.click()}>Add or replace a document</Button>
            <input
              ref={fileInput}
              type="file"
              hidden
              aria-label="Add or replace a document"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  act('DOC_ADD', { productId: product.id, name: file.name });
                  message.success(`${file.name} added. Changes it brings come back as proposed updates.`);
                }
                e.target.value = '';
              }}
            />
          </div>
        </section>

        <ChangeText product={product} moduleN={moduleN} />
      </div>

      <section className="tq-card" aria-labelledby="pu">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h2 id="pu" className="tq-h2">
              {pending.length ? `Proposed updates: ${pending.length} waiting for you` : 'Proposed updates'}
            </h2>
            <p className="tq-small">Examples to show the idea, not real {product.name} changes.</p>
          </div>
          {pending.length > 1 && (
            <Button kind="primary" onClick={approveAll}>
              Approve all {pending.length}
            </Button>
          )}
        </div>

        {pending.length === 0 && <p className="tq-small">Nothing waiting. The website is checked every night.</p>}

        {pending.map((u) => {
          const removed = !u.after;
          const expanded = !removed || open[u.id];
          const buttons = (
            <div style={{ display: 'flex', gap: 8 }}>
              <Button size="sm" onClick={() => setEditing({ id: u.id, after: u.after })}>
                Edit
              </Button>
              <Button size="sm" onClick={() => decide([u.id], 'rejected')}>
                Reject
              </Button>
              <Button kind="primary" size="sm" onClick={() => decide([u.id], 'approved')}>
                Approve
              </Button>
            </div>
          );
          return (
            <div key={u.id} className="tq-update" aria-label={headline(u)}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <Pill tone={u.source === 'Website changed' ? 'info' : 'mist'}>{u.source}</Pill>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{headline(u)}</span>
                </div>
                {expanded ? (
                  buttons
                ) : (
                  <Button size="sm" onClick={() => setOpen((o) => ({ ...o, [u.id]: true }))}>
                    Open
                  </Button>
                )}
              </div>
              {expanded && <Diff before={u.before} after={u.after} />}
            </div>
          );
        })}

        <Note>
          When you approve, learners see the new text straight away and keep their progress. Quiz questions on a changed topic are checked
          again and wait for your approval. Certificates already given stay valid. Every change is kept, so you can go back to the earlier
          version.
        </Note>
      </section>

      {decided.length > 0 && (
        <section className="tq-card" aria-labelledby="dec-h">
          <h2 id="dec-h" className="tq-h2 md">
            Decided
          </h2>
          <ul className="tq-list">
            {decided.map((u) => (
              <li key={u.id} className="tq-li">
                <span className="tq-li-text">
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{headline(u)}</span>
                  <span className="tq-li-detail">{u.decidedAt && when(u.decidedAt)}</span>
                </span>
                <Pill tone={u.status === 'approved' && !u.undone ? 'good' : 'new'}>{u.undone ? 'Undone' : DECIDED[u.status]}</Pill>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Modal
        title="Edit the proposed text"
        open={!!editing}
        onCancel={() => setEditing(null)}
        destroyOnHidden
        footer={
          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
            <Button onClick={() => setEditing(null)}>Cancel</Button>
            <Button
              kind="primary"
              onClick={() => {
                act('UPDATE_EDIT', { productId: product.id, id: editing.id, after: editing.after.trim() });
                message.success('Saved. Approve it to show it to learners.');
                setEditing(null);
              }}
            >
              Save
            </Button>
          </div>
        }
      >
        <div className="tq-panel">
          <label htmlFor="edit-after" className="tq-label sm">
            Proposed text
          </label>
          <textarea id="edit-after" className="tq-textarea" rows={4} value={editing?.after ?? ''} onChange={(e) => setEditing((x) => ({ ...x, after: e.target.value }))} />
        </div>
      </Modal>
    </>
  );
}
