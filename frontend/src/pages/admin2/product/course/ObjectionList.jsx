import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import api from '../../../../services/api.js';
import { Button, Card, Pill, TextLink } from '../../../../tq/ui.jsx';
import ObjectionEditor from './ObjectionEditor.jsx';
import { apiMessage, categoryName, OBJECTION_STATUS } from './shared.js';

/**
 * F-19 step 3c: the product's objection library in the Course view. Loaded when opened.
 * Same query key as Review (['objections', productId]), so both stay in step.
 */

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const ORDER = ['draft', 'approved'];

export default function ObjectionList({ product, ctx }) {
  const { readOnly, editing, open, close, onSaved, setDirty, guard, stopEditing } = ctx;
  const { message, modal } = App.useApp();
  const queryClient = useQueryClient();
  const [shown, setShown] = useState(false);
  const [showRejected, setShowRejected] = useState(false);
  const key = ['objections', product.id];

  const q = useQuery({
    queryKey: key,
    queryFn: async () => (await api.get(`/admin/products/${product.id}/objections`)).data,
    enabled: shown,
  });
  const review = useMutation({
    mutationFn: async ({ ids, decision }) => (await api.post('/admin/objections/review', { ids, decision })).data,
    onSuccess: (data, { decision }) => {
      const n = data.updated;
      message.success(
        decision === 'approved'
          ? `${plural(n, 'objection')} approved. ${n === 1 ? 'It is' : 'They are'} used in training.`
          : `${plural(n, 'objection')} rejected. ${n === 1 ? 'It is' : 'They are'} not used in training.`,
      );
      return queryClient.invalidateQueries({ queryKey: key });
    },
    onError: (err) => message.error(apiMessage(err, 'The objections were not changed.')),
  });

  const items = q.data?.objections || [];
  const waiting = items.filter((o) => o.status === 'draft');
  const rejected = items.filter((o) => o.status === 'rejected');
  const approved = items.filter((o) => o.status === 'approved');
  const editingHere = editing?.type === 'objection';

  const hide = () =>
    guard(() => {
      if (editingHere) stopEditing();
      setShown(false);
    });
  const confirmReject = (item) =>
    guard(() =>
      modal.confirm({
        title: 'Reject this objection?',
        content: `"${item.objection}" is no longer used in training. You can approve it again later.`,
        okText: 'Reject',
        okButtonProps: { danger: true },
        cancelText: 'Keep it',
        onOk: () => review.mutateAsync({ ids: [item.id], decision: 'rejected' }).catch(() => {}),
      }),
    );
  const confirmApproveAll = () =>
    modal.confirm({
      title: `Approve ${plural(waiting.length, 'objection')}?`,
      content: 'They are used in training. New AI buyers are built from approved objections.',
      okText: 'Approve',
      cancelText: 'Not yet',
      onOk: () => review.mutateAsync({ ids: waiting.map((o) => o.id), decision: 'approved' }).catch(() => {}),
    });

  const row = (item) => {
    const [tone, label] = OBJECTION_STATUS[item.status] || ['mist', item.status];
    const editingThis = editing?.type === 'objection' && editing.id === item.id;
    const detail = [categoryName(item.category), item.competitor].filter(Boolean).join(' · ');
    return (
      <li key={item.id} className="tq-li p12 soft" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
          <div className="tq-li-text" style={{ flex: '1 1 260px', minWidth: 0 }}>
            <span className="tq-li-title">“{item.objection}”</span>
            <span className="tq-li-detail">{item.response}</span>
            <span className="tq-li-detail">{detail}</span>
          </div>
          <Pill tone={tone} sm>
            {label}
          </Pill>
          {!readOnly && !editingThis && (
            <span style={{ display: 'flex', gap: 16, flex: 'none' }}>
              <TextLink onClick={() => open({ type: 'objection', id: item.id })} aria-label={`Edit objection: ${item.objection}`}>
                Edit
              </TextLink>
              {item.status !== 'approved' && (
                <TextLink onClick={() => review.mutate({ ids: [item.id], decision: 'approved' })} disabled={review.isPending} aria-label={`Approve objection: ${item.objection}`}>
                  Approve
                </TextLink>
              )}
              {item.status !== 'rejected' && (
                <TextLink onClick={() => confirmReject(item)} disabled={review.isPending} aria-label={`Reject objection: ${item.objection}`}>
                  Reject
                </TextLink>
              )}
            </span>
          )}
        </div>
        {editingThis && <ObjectionEditor item={item} onSaved={onSaved} onCancel={close} onDirty={setDirty} />}
      </li>
    );
  };

  const summary = [plural(items.length - rejected.length, 'objection'), waiting.length && `${waiting.length} need${waiting.length === 1 ? 's' : ''} approval`, approved.length && `${approved.length} approved`]
    .filter(Boolean)
    .join(' · ');

  return (
    <Card
      title="Objections"
      dim={shown && q.data ? summary : 'What buyers push back with, and the answers'}
      aria-labelledby="objections-h"
      extra={
        <Button size="sm" onClick={() => (shown ? hide() : setShown(true))} aria-expanded={shown} aria-label={`${shown ? 'Hide' : 'Show'} the objections`}>
          {shown ? 'Hide' : 'Show the objections'}
        </Button>
      }
    >
      {!shown && <p className="tq-small">Common objections with suggested answers. AI buyers are built from the approved ones; an edit to one here does not change buyers already built.</p>}
      {shown && q.isLoading && (
        <p className="tq-small" role="status">
          Loading the objections…
        </p>
      )}
      {shown && q.isError && (
        <p className="tq-error" role="alert">
          {apiMessage(q.error, 'The objections could not be loaded.')}
        </p>
      )}
      {shown && q.data && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {!readOnly && waiting.length > 0 && (
            <div>
              <Button size="sm" kind="primary" onClick={confirmApproveAll} disabled={review.isPending}>
                {review.isPending ? 'Approving…' : `Approve all waiting (${waiting.length})`}
              </Button>
            </div>
          )}
          {items.length === 0 && <p className="tq-small">No objections yet. The AI writes them while it builds the course.</p>}
          {ORDER.map((status) => {
            const group = items.filter((o) => o.status === status);
            if (!group.length) return null;
            return (
              <div key={status} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <h3 className="tq-label" id={`objections-${status}`}>
                  {OBJECTION_STATUS[status][1]} ({group.length})
                </h3>
                <ul className="tq-list" aria-labelledby={`objections-${status}`}>
                  {group.map(row)}
                </ul>
              </div>
            );
          })}
          {rejected.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div>
                <TextLink onClick={() => setShowRejected((s) => !s)} aria-expanded={showRejected}>
                  {showRejected ? 'Hide rejected' : `Show rejected (${rejected.length})`}
                </TextLink>
              </div>
              {showRejected && (
                <ul className="tq-list" aria-label="Rejected objections">
                  {rejected.map(row)}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
