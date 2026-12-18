import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import api from '../../../../services/api.js';
import { Button, Card, Pill, TextLink } from '../../../../tq/ui.jsx';
import BuyerEditor from './BuyerEditor.jsx';
import { apiMessage, BUYER_STATUS } from './shared.js';

/**
 * F-19 step 3c: the product's AI buyers in the Course view. Loaded when opened.
 * Same query key as Review (['buyers', productId]). Buyers learners made for practice ("auto") are not listed.
 */

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const ORDER = ['draft', 'approved'];

export default function BuyerList({ product, ctx }) {
  const { readOnly, editing, open, close, onSaved, setDirty, guard, stopEditing } = ctx;
  const { message, modal } = App.useApp();
  const queryClient = useQueryClient();
  const [shown, setShown] = useState(false);
  const [showRetired, setShowRetired] = useState(false);
  const key = ['buyers', product.id];

  const q = useQuery({
    queryKey: key,
    queryFn: async () => (await api.get(`/admin/products/${product.id}/personas`)).data,
    enabled: shown,
    retry: false,
  });
  const setStatus = useMutation({
    mutationFn: async ({ ids, status }) => Promise.all(ids.map((id) => api.post(`/admin/personas/${id}/status`, { status }))),
    onSuccess: (_r, { ids, status }) => {
      const n = ids.length;
      message.success(
        status === 'approved'
          ? `${plural(n, 'buyer')} approved. Learners can meet them.`
          : 'Buyer retired. Learners no longer meet them.',
      );
      return queryClient.invalidateQueries({ queryKey: key });
    },
    onError: (err) => {
      message.error(apiMessage(err, 'The buyer was not changed.'));
      return queryClient.invalidateQueries({ queryKey: key });
    },
  });

  const all = (q.data?.personas || []).filter((p) => p.status !== 'auto');
  const waiting = all.filter((p) => p.status === 'draft');
  const approved = all.filter((p) => p.status === 'approved');
  const retired = all.filter((p) => p.status === 'retired');
  const editingHere = editing?.type === 'buyer';

  const hide = () =>
    guard(() => {
      if (editingHere) stopEditing();
      setShown(false);
    });
  const confirmRetire = (p) =>
    guard(() =>
      modal.confirm({
        title: `Retire ${p.name}?`,
        content: 'Learners no longer meet this buyer. Past calls and scores are kept. You can approve the buyer again later.',
        okText: 'Retire',
        okButtonProps: { danger: true },
        cancelText: 'Keep them',
        onOk: () => setStatus.mutateAsync({ ids: [p.id], status: 'retired' }).catch(() => {}),
      }),
    );
  const confirmApproveAll = () =>
    modal.confirm({
      title: `Approve ${plural(waiting.length, 'buyer')}?`,
      content: 'Learners can meet them in practice and certification calls.',
      okText: 'Approve',
      cancelText: 'Not yet',
      onOk: () => setStatus.mutateAsync({ ids: waiting.map((p) => p.id), status: 'approved' }).catch(() => {}),
    });

  const row = (p) => {
    const [tone, label] = BUYER_STATUS[p.status] || ['mist', p.status];
    const editingThis = editing?.type === 'buyer' && editing.id === p.id;
    const c = p.card || {};
    const who = [c.title, c.company?.name].filter(Boolean).join(' at ');
    const detail = [who, p.is_certification ? 'Certification buyer' : 'Practice buyer', p.sessions ? plural(p.sessions, 'call') : null].filter(Boolean).join(' · ');
    return (
      <li key={p.id} className="tq-li p12 soft" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
          <div className="tq-li-text" style={{ flex: '1 1 240px', minWidth: 0 }}>
            <span className="tq-li-title">{p.name}</span>
            <span className="tq-li-detail">{detail}</span>
          </div>
          <Pill tone={tone} sm>
            {label}
          </Pill>
          {!editingThis && (
            <span style={{ display: 'flex', gap: 16, flex: 'none' }}>
              <TextLink onClick={() => open({ type: 'buyer', id: p.id })} aria-label={`${readOnly ? 'Read' : 'Edit'} buyer ${p.name}`}>
                {readOnly ? 'Read' : 'Edit'}
              </TextLink>
              {!readOnly && p.status !== 'approved' && (
                <TextLink onClick={() => setStatus.mutate({ ids: [p.id], status: 'approved' })} disabled={setStatus.isPending} aria-label={`Approve buyer ${p.name}`}>
                  Approve
                </TextLink>
              )}
              {!readOnly && p.status !== 'retired' && (
                <TextLink onClick={() => confirmRetire(p)} disabled={setStatus.isPending} aria-label={`Retire buyer ${p.name}`}>
                  Retire
                </TextLink>
              )}
            </span>
          )}
        </div>
        {editingThis && <BuyerEditor persona={p} readOnly={readOnly} onSaved={onSaved} onCancel={readOnly ? () => stopEditing() : close} onDirty={setDirty} />}
      </li>
    );
  };

  const summary = [plural(waiting.length + approved.length, 'buyer'), waiting.length && `${waiting.length} need${waiting.length === 1 ? 's' : ''} approval`, approved.length && `${approved.length} approved`]
    .filter(Boolean)
    .join(' · ');

  return (
    <Card
      title="AI buyers"
      dim={shown && q.data ? summary : 'Who learners practise with'}
      aria-labelledby="buyers-h"
      extra={
        <Button size="sm" onClick={() => (shown ? hide() : setShown(true))} aria-expanded={shown} aria-label={`${shown ? 'Hide' : 'Show'} the AI buyers`}>
          {shown ? 'Hide' : 'Show the AI buyers'}
        </Button>
      }
    >
      {!shown && <p className="tq-small">Made-up buyers for practice and certification calls. Learners meet only approved ones.</p>}
      {shown && q.isLoading && (
        <p className="tq-small" role="status">
          Loading the AI buyers…
        </p>
      )}
      {shown && q.isError && (
        <p className="tq-error" role="alert">
          {apiMessage(q.error, 'The AI buyers could not be loaded.')}
        </p>
      )}
      {shown && q.data && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {!readOnly && waiting.length > 0 && (
            <div>
              <Button size="sm" kind="primary" onClick={confirmApproveAll} disabled={setStatus.isPending}>
                {setStatus.isPending ? 'Approving…' : `Approve all waiting (${waiting.length})`}
              </Button>
            </div>
          )}
          {all.length === 0 && <p className="tq-small">No AI buyers yet. The AI builds them once the objections are approved.</p>}
          {ORDER.map((status) => {
            const group = all.filter((p) => p.status === status);
            if (!group.length) return null;
            return (
              <div key={status} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <h3 className="tq-label" id={`buyers-${status}`}>
                  {BUYER_STATUS[status][1]} ({group.length})
                </h3>
                <ul className="tq-list" aria-labelledby={`buyers-${status}`}>
                  {group.map(row)}
                </ul>
              </div>
            );
          })}
          {retired.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div>
                <TextLink onClick={() => setShowRetired((s) => !s)} aria-expanded={showRetired}>
                  {showRetired ? 'Hide retired' : `Show retired (${retired.length})`}
                </TextLink>
              </div>
              {showRetired && (
                <ul className="tq-list" aria-label="Retired buyers">
                  {retired.map(row)}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
