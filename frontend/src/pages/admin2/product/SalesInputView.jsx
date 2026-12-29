import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import api from '../../../services/api.js';
import { Band, Button, Card, CardHead, Field, Note, Pill, Seg } from '../../../tq/ui.jsx';
import { APPROVE_OBJECTIONS } from './course/queries.js';

/**
 * Sales training input: real sales material that trains the AI buyers. Typed here,
 * uploaded as a file, or sent by another system with an API key. The AI takes out the
 * buyers' objections with good answers (personal details removed); approved ones are
 * what new AI buyers are built from.
 */
const KINDS = [
  { key: 'transcript', label: 'Call transcript' },
  { key: 'qa', label: 'Questions and answers' },
  { key: 'recording', label: 'Call recording' },
  { key: 'notes', label: 'Notes or playbook' },
];
const KIND_LABEL = Object.fromEntries(KINDS.map((k) => [k.key, k.label]));
const ORIGIN = { typed: 'Typed', file: 'File', api: 'API' };
const STATUS = {
  received: ['info', 'Waiting to be read'],
  extracting: ['info', 'AI reading…'],
  needs_transcript: ['warn', 'Needs a transcript'],
  ready: ['good', 'Read'],
  failed: ['warn', 'Could not read'],
};
const CATEGORY = {
  price: 'Price', privacy_trust: 'Privacy and trust', competitor: 'Competitor', adoption: 'Adoption', value_roi: 'Value',
  fit_scope: 'Fit', setup_support: 'Setup and support', other: 'Other',
};
const apiMessage = (e, fallback) => e?.response?.data?.details?.[0]?.message || e?.response?.data?.message || fallback;
const when = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
const busy = (s) => s === 'received' || s === 'extracting';

function AddMaterial({ productId, onAdded }) {
  const { message } = App.useApp();
  const fileInput = useRef(null);
  const [kind, setKind] = useState('transcript');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [qa, setQa] = useState([{ question: '', answer: '' }]);
  const [file, setFile] = useState(null);

  const reset = () => { setTitle(''); setText(''); setQa([{ question: '', answer: '' }]); setFile(null); };
  const send = useMutation({
    mutationFn: async () => {
      if (file) {
        const form = new FormData();
        form.append('kind', kind);
        if (title.trim()) form.append('title', title.trim());
        if (text.trim()) form.append('text', text);
        form.append('file', file);
        return (await api.post(`/admin/products/${productId}/sales-inputs`, form)).data.input;
      }
      const body = { kind, title: title.trim() || undefined };
      if (kind === 'qa') body.qa = qa.filter((p) => p.question.trim());
      else body.text = text;
      return (await api.post(`/admin/products/${productId}/sales-inputs`, body)).data.input;
    },
    onSuccess: (input) => {
      message.success(input.status === 'needs_transcript'
        ? 'Recording saved. Add its transcript below so the AI can read it.'
        : 'Saved. The AI reads it in a minute; its objections then wait for your approval below.');
      reset();
      onAdded();
    },
    onError: (e) => message.error(apiMessage(e, 'Could not save it.')),
  });

  const ready = file || (kind === 'qa' ? qa.some((p) => p.question.trim()) : text.trim().length >= 40);
  const setPair = (i, key, value) => setQa((list) => list.map((p, n) => (n === i ? { ...p, [key]: value } : p)));

  return (
    <Card aria-labelledby="add-h">
      <CardHead id="add-h" icon="plus" tone="learn" title="Add sales material" sub="Real calls and real questions make the AI buyers sound like your customers." />
      <Seg label="What is it?" items={KINDS} value={kind} onChange={(k) => { setKind(k); setFile(null); }} />
      <Field label="Title" htmlFor="si-title" optional sm>
        <input id="si-title" className="tq-input" value={title} maxLength={200} placeholder="For example: Call with a CFO, 12 Dec" onChange={(e) => setTitle(e.target.value)} />
      </Field>

      {kind === 'qa' && !file && (
        <div className="tq-field">
          <span className="tq-label sm">Questions buyers asked, and the answers given</span>
          {qa.map((p, i) => (
            <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <label className="tq-sr" htmlFor={`q-${i}`}>Question {i + 1}</label>
              <textarea id={`q-${i}`} className="tq-textarea" rows={2} placeholder="Question" value={p.question} onChange={(e) => setPair(i, 'question', e.target.value)} />
              <label className="tq-sr" htmlFor={`a-${i}`}>Answer {i + 1}</label>
              <textarea id={`a-${i}`} className="tq-textarea" rows={2} placeholder="Answer given (optional)" value={p.answer} onChange={(e) => setPair(i, 'answer', e.target.value)} />
            </div>
          ))}
          <div><Button size="sm" onClick={() => setQa((l) => [...l, { question: '', answer: '' }])}>Add a question</Button></div>
        </div>
      )}
      {kind !== 'qa' && kind !== 'recording' && !file && (
        <Field label={kind === 'transcript' ? 'Transcript' : 'Notes'} htmlFor="si-text" sm help="Names, phone numbers and emails are removed before the AI reads it.">
          <textarea id="si-text" className="tq-textarea" rows={8} value={text} placeholder={kind === 'transcript' ? 'Salesperson: …\nBuyer: …' : ''} onChange={(e) => setText(e.target.value)} />
        </Field>
      )}

      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <Button onClick={() => fileInput.current?.click()}>
          {kind === 'recording' ? 'Choose a recording' : 'Or upload a file'}
        </Button>
        <span className="tq-li-detail">
          {file ? file.name : kind === 'recording' ? 'MP3, WAV, M4A, OGG or WEBM, up to 50 MB.' : 'PDF, Word, PowerPoint, .txt, .md or .json.'}
        </span>
        {file && <Button size="sm" onClick={() => setFile(null)}>Remove</Button>}
        <input
          ref={fileInput}
          type="file"
          hidden
          aria-label="Upload a file"
          accept={kind === 'recording' ? 'audio/*,.mp3,.wav,.m4a,.ogg,.webm' : '.pdf,.docx,.pptx,.txt,.md,.json'}
          onChange={(e) => { setFile(e.target.files?.[0] || null); e.target.value = ''; }}
        />
      </div>
      {kind === 'recording' && (
        <p className="tq-small">Recordings are kept, but turning speech into text is not switched on yet. After you upload one, paste its transcript in the list below.</p>
      )}
      <div>
        <Button kind="primary" disabled={!ready || send.isPending} onClick={() => send.mutate()}>{send.isPending ? 'Saving…' : 'Save and let the AI read it'}</Button>
      </div>
    </Card>
  );
}

function ApiKeys({ productId }) {
  const { message, modal } = App.useApp();
  const qc = useQueryClient();
  const key = ['api-keys', productId];
  const keys = useQuery({ queryKey: key, queryFn: async () => (await api.get(`/admin/products/${productId}/api-keys`)).data.keys });
  const [name, setName] = useState('');
  const [made, setMade] = useState(null);
  const create = useMutation({
    mutationFn: async () => (await api.post(`/admin/products/${productId}/api-keys`, { name })).data.key,
    onSuccess: (k) => { setMade(k); setName(''); qc.invalidateQueries({ queryKey: key }); },
    onError: (e) => message.error(apiMessage(e, 'Could not make the key.')),
  });
  const revoke = (k) => modal.confirm({
    title: `Turn off "${k.name}"?`,
    content: 'The system using it can no longer send material. This cannot be undone.',
    okText: 'Turn off',
    onOk: async () => { await api.delete(`/admin/api-keys/${k.id}`); qc.invalidateQueries({ queryKey: key }); },
  });
  const endpoint = `${import.meta.env.VITE_API_URL || window.location.origin}/api/integrations/v1/sales-inputs`;

  return (
    <Card aria-labelledby="api-h">
      <CardHead id="api-h" icon="link" tone="practise" title="Send it by API" sub="Your call system or CRM can send transcripts, recordings and Q&A here by itself." />
      {made && (
        <Band icon="lock">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <strong>Copy this key now. It is not shown again.</strong>
            <code style={{ wordBreak: 'break-all' }}>{made.key}</code>
            <div><Button size="sm" onClick={() => { navigator.clipboard?.writeText(made.key); message.success('Copied.'); }}>Copy</Button></div>
          </div>
        </Band>
      )}
      {keys.data?.length > 0 && (
        <ul className="tq-list">
          {keys.data.map((k) => (
            <li key={k.id} className="tq-li">
              <span className="tq-li-text">
                <span style={{ fontWeight: 600 }}>{k.name}</span>
                <span className="tq-li-detail">{k.prefix}… · made {when(k.created_at)} · {k.last_used_at ? `last used ${when(k.last_used_at)}` : 'not used yet'}</span>
              </span>
              <Button size="sm" onClick={() => revoke(k)}>Turn off</Button>
            </li>
          ))}
        </ul>
      )}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <Field label="New key for" htmlFor="key-name" sm style={{ flex: '1 1 220px' }}>
          <input id="key-name" className="tq-input" value={name} maxLength={100} placeholder="For example: Call recorder" onChange={(e) => setName(e.target.value)} />
        </Field>
        <Button disabled={name.trim().length < 2 || create.isPending} onClick={() => create.mutate()}>Make a key</Button>
      </div>
      <details>
        <summary className="tq-small" style={{ cursor: 'pointer' }}>How to send material</summary>
        <pre className="tq-box" style={{ whiteSpace: 'pre-wrap', fontSize: 'var(--tq-t-label)', marginTop: 8 }}>{`POST ${endpoint}
Authorization: Bearer <your key>

JSON, a transcript or notes:
{ "kind": "transcript", "title": "Call 12 Dec", "text": "Salesperson: …\\nBuyer: …", "externalId": "call-123" }

JSON, questions and answers:
{ "kind": "qa", "title": "FAQ from demos", "qa": [{ "question": "…", "answer": "…" }] }

A file (multipart/form-data): fields kind, title, externalId and file
(a recording: mp3, wav, m4a, ogg, webm; or a PDF, Word or text file).

externalId is optional: the same id sent twice is stored once.`}</pre>
      </details>
    </Card>
  );
}

function InputDetail({ id, canEdit, onChanged }) {
  const { message, modal } = App.useApp();
  const qc = useQueryClient();
  const key = ['sales-input', id];
  const q = useQuery({
    queryKey: key,
    queryFn: async () => (await api.get(`/admin/sales-inputs/${id}`)).data.input,
    refetchInterval: (query) => (busy(query.state.data?.status) ? 4000 : false),
  });
  const [transcript, setTranscript] = useState('');
  const refresh = () => { qc.invalidateQueries({ queryKey: key }); onChanged(); };
  const fail = (fallback) => (e) => message.error(apiMessage(e, fallback));
  const review = useMutation({
    mutationFn: async ({ ids, decision }) => (await api.post('/admin/objections/review', { ids, decision })).data,
    onSuccess: (_d, v) => { message.success(v.decision === 'approved' ? 'Approved. New AI buyers will raise these.' : 'Rejected.'); refresh(); },
    onError: fail('Could not save the decision.'),
  });
  const addTranscript = useMutation({
    mutationFn: async () => (await api.put(`/admin/sales-inputs/${id}/transcript`, { text: transcript })).data,
    onSuccess: () => { message.success('Saved. The AI reads it now.'); setTranscript(''); refresh(); },
    onError: fail('Could not save the transcript.'),
  });
  const retry = useMutation({
    mutationFn: async () => (await api.post(`/admin/sales-inputs/${id}/retry`)).data,
    onSuccess: () => refresh(),
    onError: fail('Could not start it again.'),
  });

  // D7: approving all of them asks first
  const approveAll = (ids) =>
    modal.confirm({
      title: `Approve ${ids.length} objections?`,
      content: `${APPROVE_OBJECTIONS.affected} ${APPROVE_OBJECTIONS.kept}`,
      okText: 'Approve',
      cancelText: 'Not yet',
      onOk: () => review.mutateAsync({ ids, decision: 'approved' }).catch(() => {}),
    });

  if (q.isLoading) return <p className="tq-small">Loading…</p>;
  if (q.isError) return <p className="tq-error" role="alert">{apiMessage(q.error, 'Could not load it.')}</p>;
  const input = q.data;
  const drafts = input.items.filter((i) => i.status === 'draft');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 8 }}>
      {input.status === 'needs_transcript' && !canEdit && <p className="tq-small">This recording waits for its transcript.</p>}
      {input.status === 'needs_transcript' && canEdit && (
        <Field label="Transcript of this recording" htmlFor={`tr-${id}`} sm help="Paste what was said. Names, phone numbers and emails are removed.">
          <textarea id={`tr-${id}`} className="tq-textarea" rows={6} value={transcript} onChange={(e) => setTranscript(e.target.value)} />
          <div><Button size="sm" kind="primary" disabled={transcript.trim().length < 40 || addTranscript.isPending} onClick={() => addTranscript.mutate()}>Save and let the AI read it</Button></div>
        </Field>
      )}
      {input.status === 'failed' && (
        <Band icon="warn">
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <span>{input.error || 'The AI could not read it.'}</span>
            {canEdit && <Button size="sm" disabled={retry.isPending} onClick={() => retry.mutate()}>Try again</Button>}
          </div>
        </Band>
      )}
      {busy(input.status) && <p className="tq-small">The AI is reading it. This takes a minute.</p>}
      {input.status === 'ready' && input.items.length === 0 && <p className="tq-small">The AI found no buyer objections or questions in it.</p>}
      {canEdit && drafts.length > 1 && (
        <div style={{ display: 'flex', gap: 8 }}>
          <Button size="sm" kind="primary" disabled={review.isPending} onClick={() => approveAll(drafts.map((d) => d.id))}>Approve all {drafts.length}</Button>
        </div>
      )}
      {input.items.map((item) => (
        <div key={item.id} className="tq-update">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <Pill sm>{CATEGORY[item.category] || item.category}</Pill>
              {item.competitor && <Pill sm tone="info">{item.competitor}</Pill>}
              {item.status === 'draft' && !canEdit && <Pill sm tone="warn">Needs approval</Pill>}
              {item.status !== 'draft' && <Pill sm tone={item.status === 'approved' ? 'good' : 'new'}>{item.status === 'approved' ? 'Approved' : 'Rejected'}</Pill>}
            </div>
            {item.status === 'draft' && canEdit && (
              <div style={{ display: 'flex', gap: 8 }}>
                <Button size="sm" disabled={review.isPending} onClick={() => review.mutate({ ids: [item.id], decision: 'rejected' })}>Reject</Button>
                <Button size="sm" kind="primary" disabled={review.isPending} onClick={() => review.mutate({ ids: [item.id], decision: 'approved' })}>Approve</Button>
              </div>
            )}
          </div>
          <div className="tq-diffs">
            <div className="tq-diff now"><span className="k">The buyer says</span><span className="v">{item.objection}</span></div>
            <div className="tq-diff new"><span className="k">A good answer</span><span className="v">{item.response}</span></div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** The material received, newest first; open one to review what the AI took from it. */
function Received({ productId, canEdit }) {
  const { modal } = App.useApp();
  const qc = useQueryClient();
  const key = ['sales-inputs', productId];
  const q = useQuery({
    queryKey: key,
    queryFn: async () => (await api.get(`/admin/products/${productId}/sales-inputs`)).data.inputs,
    refetchInterval: (query) => (query.state.data?.some((i) => busy(i.status)) ? 5000 : false),
  });
  const [open, setOpen] = useState(null);
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const remove = (i) => modal.confirm({
    title: `Delete "${i.title}"?`,
    content: 'Its objections still waiting for review are deleted too. Approved ones stay with the AI buyers.',
    okText: 'Delete',
    onOk: async () => { await api.delete(`/admin/sales-inputs/${i.id}`); refresh(); },
  });
  const list = q.data || [];
  const waiting = list.reduce((n, i) => n + i.items.draft, 0);

  return (
    <Card aria-labelledby="rec-h">
      <CardHead
        id="rec-h"
        icon="checkbox"
        tone="cert"
        title={waiting ? `Received: ${waiting} objection${waiting === 1 ? '' : 's'} to review` : 'Received'}
        sub={`Open one to see what the AI took from it.${canEdit ? ' Approve what a real buyer would say.' : ''}`}
      />
      {q.isLoading && <p className="tq-small">Loading…</p>}
      {!q.isLoading && list.length === 0 && <p className="tq-small">{canEdit ? 'Nothing yet. Add a transcript or Q&A above, or send it by API.' : 'Nothing yet.'}</p>}
      <ul className="tq-list">
        {list.map((i) => {
          const [tone, label] = STATUS[i.status] || ['mist', i.status];
          return (
            <li key={i.id} style={{ display: 'block', padding: '14px 0' }} className="tq-li">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <span className="tq-li-text">
                  <span style={{ fontWeight: 600 }}>{i.title}</span>
                  <span className="tq-li-detail">
                    {KIND_LABEL[i.kind] || i.kind} · {ORIGIN[i.origin]} · {when(i.created_at)}
                    {i.status === 'ready' ? ` · ${i.items.draft} to review, ${i.items.approved} approved` : ''}
                  </span>
                </span>
                <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <Pill tone={tone}>{label}</Pill>
                  <Button size="sm" onClick={() => setOpen(open === i.id ? null : i.id)}>{open === i.id ? 'Close' : 'Open'}</Button>
                  {canEdit && <Button size="sm" onClick={() => remove(i)} aria-label={`Delete ${i.title}`}>Delete</Button>}
                </span>
              </div>
              {open === i.id && <InputDetail id={i.id} canEdit={canEdit} onChanged={refresh} />}
            </li>
          );
        })}
      </ul>
      <Note>Approved objections join the product&apos;s objection library. New AI buyers in Practise and Certification are built from it, so they raise what your real customers raise.</Note>
    </Card>
  );
}

export default function SalesInputView({ product }) {
  const qc = useQueryClient();
  return (
    <>
      {product.canEdit ? (
        <div className="tq-grid2">
          <AddMaterial productId={product.id} onAdded={() => qc.invalidateQueries({ queryKey: ['sales-inputs', product.id] })} />
          <ApiKeys productId={product.id} />
        </div>
      ) : (
        <Band>You can read what was received. Only the company that owns the product, or a Super Admin, can add or approve material.</Band>
      )}
      <Received productId={product.id} canEdit={!!product.canEdit} />
    </>
  );
}
