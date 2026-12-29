import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App, Modal } from 'antd';
import api from '../../../../services/api.js';
// G-04 (19 Dec 2026): RETIRED, Add a buyer is no longer Beta: import { BetaTag, Button, Card, Pill, TextLink } from '../../../../tq/ui.jsx';
import { Button, Card, Pill, TextLink } from '../../../../tq/ui.jsx';
import AddBuyer from './AddBuyer.jsx';
import BuyerEditor from './BuyerEditor.jsx';
// G-04 (19 Dec 2026): RETIRED, import { apiMessage, BUYER_STATUS } from './shared.js';
import { apiMessage, BUYER_STATUS, moodText } from './shared.js';
import { approveBuyersText, buyersPoll, isOpen } from './queries.js';
import FreshVersion, { replacesText } from '../buyers/FreshVersion.jsx';

/**
 * F-19 step 3c: the product's AI buyers in the Course view. Loaded when opened.
 * Same query key as Review (['buyers', productId]). Buyers learners made for practice ("auto") are not listed.
 * F-21 step 3: the Super Admin adds a buyer (Beta); buyer settings are the Super Admin's only (Harish, 18 Dec).
 * G-03: a draft says which approved buyer it replaces; a buyer built before newer objections were approved says
 * how many, with Build a fresh version (FreshVersion.jsx). The list follows Build the AI buyers while it runs.
 * G-04 (19 Dec 2026): Add a buyer is out of Beta; a practice buyer with a mood says so ("Tough mood").
 */

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const ORDER = ['draft', 'approved'];

/** defaultShown (F-25): open from the start, as on the AI buyers tab; Edit course keeps it folded. */
export default function BuyerList({ product, ctx, defaultShown = false }) {
  const { readOnly, isSuper, editing, open, close, onSaved, setDirty, guard, stopEditing } = ctx;
  const { message, modal } = App.useApp();
  const live = isOpen(product);
  const queryClient = useQueryClient();
  const [shown, setShown] = useState(defaultShown);
  const [showRetired, setShowRetired] = useState(false);
  const key = ['buyers', product.id];

  const q = useQuery({
    queryKey: key,
    queryFn: async () => (await api.get(`/admin/products/${product.id}/personas`)).data,
    enabled: shown,
    retry: false,
    refetchInterval: buyersPoll, // G-03
  });
  const setStatus = useMutation({
    mutationFn: async ({ ids, status }) => Promise.all(ids.map((id) => api.post(`/admin/personas/${id}/status`, { status }))),
    onSuccess: (_r, { ids, status }) => {
      const n = ids.length;
      message.success(
        status === 'approved'
          ? `${plural(n, 'buyer')} approved. Learners can meet them${live ? '' : ' when the course is live'}.`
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
  const adding = editing?.type === 'addBuyer';
  const editingHere = editing?.type === 'buyer' || adding;
  const canAdd = !readOnly && isSuper;

  /** The new buyer is a draft: it opens in the editor, to check and approve. */
  const onBuilt = async (persona, costUsd) => {
    const cost = Number(costUsd);
    const used = Number.isFinite(cost) && cost > 0 ? ` It used $${cost.toFixed(2)} of AI credit.` : '';
    await onSaved(persona, `${persona.name} is built as a draft.${used} Check the buyer, then approve them.`, { keepOpen: true });
    open({ type: 'buyer', id: persona.id });
  };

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
      content: approveBuyersText(waiting, live), // D7: who will see it
      okText: 'Approve',
      cancelText: 'Not yet',
      onOk: () => setStatus.mutateAsync({ ids: waiting.map((p) => p.id), status: 'approved' }).catch(() => {}),
    });

  // NEW-BUYERS-FIRST (23 Dec 2026): newest first in each group; a buyer added in the last day is marked New
  const NEW_MS = 24 * 60 * 60 * 1000;
  const newestFirst = (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0);
  // Only the one buyer added last is marked New (if within the last day); the others look as usual.
  // RETIRED: const isNew = (p) => p.created_at && Date.now() - new Date(p.created_at).getTime() < NEW_MS;
  const latest = [...waiting, ...approved].sort(newestFirst)[0];
  const latestId = latest?.created_at && Date.now() - new Date(latest.created_at).getTime() < NEW_MS ? latest.id : null;
  const isNew = (p) => p.id === latestId;

  const row = (p) => {
    const [tone, label] = BUYER_STATUS[p.status] || ['mist', p.status];
    const editingThis = editing?.type === 'buyer' && editing.id === p.id;
    const c = p.card || {};
    const who = [c.title, c.company?.name].filter(Boolean).join(' at ');
    // RETIRED (G-03, 19 Dec 2026): const detail = [who, p.is_certification ? 'Certification buyer' : 'Practice buyer', p.sessions ? plural(p.sessions, 'call') : null].filter(Boolean).join(' · ');
    // G-04 (19 Dec 2026): RETIRED, replaced below (adds the mood after the use)
    // const detail = [who, p.is_certification ? 'Certification buyer' : 'Practice buyer', p.sessions ? plural(p.sessions, 'call') : null, replacesText(p)]
    //   .filter(Boolean)
    //   .join(' · ');
    const detail = [who, p.is_certification ? 'Certification buyer' : 'Practice buyer', moodText(p), p.sessions ? plural(p.sessions, 'call') : null, replacesText(p)]
      .filter(Boolean)
      .join(' · ');
    return (
      // NEW-BUYERS-FIRST. RETIRED: className="tq-li p12 soft"
      <li key={p.id} className={`tq-li p12 soft${p.status !== 'retired' && isNew(p) ? ' mw-buyer-new' : ''}`} style={{ flexDirection: 'column', alignItems: 'stretch' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
          <div className="tq-li-text" style={{ flex: '1 1 240px', minWidth: 0 }}>
            <span className="tq-li-title">
              {p.name}
              {p.status !== 'retired' && isNew(p) && <span className="mw-new-tag">New</span>}
            </span>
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
        {!editingThis && <FreshVersion productId={product.id} persona={p} personas={all} options={q.data?.options} canBuild={canAdd} onBuilt={onBuilt} />}
        {/* SIMPLE-BUYER (23 Dec 2026): the buyer opens in a modal. RETIRED: {editingThis && <BuyerEditor ... />} under the row */}
        <Modal
          open={editingThis}
          onCancel={readOnly ? () => stopEditing() : close}
          footer={null}
          maskClosable={false}
          // SIMPLE-BUYER: full screen. RETIRED: centered, width={720}, body maxHeight calc(100vh - 160px)
          width="100vw"
          className="mw-modal-full"
          title={readOnly ? p.name : `Check ${p.name}`}
          styles={{ body: { height: 'calc(100vh - 72px)', overflowY: 'auto', paddingRight: 4, paddingBottom: 16 } }}
        >
          {editingThis && <BuyerEditor live={live} persona={p} readOnly={readOnly} onSaved={onSaved} onCancel={readOnly ? () => stopEditing() : close} onDirty={setDirty} />}
        </Modal>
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
      {!shown && <p className="tq-small">Made-up buyers for practice and certification calls. Learners can practise with a practice buyer as soon as it is built. A certification buyer needs your approval first.</p>}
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
          {!readOnly && (waiting.length > 0 || (canAdd && !adding)) && (
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              {waiting.length > 0 && (
                <Button size="sm" kind="primary" onClick={confirmApproveAll} disabled={setStatus.isPending}>
                  {setStatus.isPending ? 'Approving…' : `Approve all waiting (${waiting.length})`}
                </Button>
              )}
              {canAdd && !adding && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  {/* ADD-BUYER-COLOUR (24 Dec 2026): a filled button of its own colour. RETIRED: <Button size="sm" onClick=...>Add a buyer */}
                  <Button size="sm" className="mw-btn-add" onClick={() => open({ type: 'addBuyer', id: 'new' })}>
                    + Add a buyer
                  </Button>
                  {/* G-04 (19 Dec 2026): RETIRED, <BetaTag /> */}
                </span>
              )}
            </div>
          )}
          {/* F-25: editing.role is set when opened from "Add a <role> buyer" on the AI buyers tab */}
          {adding && (
            <AddBuyer key={editing.role || 'any'} productId={product.id} options={q.data.options} initialRole={editing.role} onBuilt={onBuilt} onCancel={close} onDirty={setDirty} />
          )}
          {all.length === 0 && <p className="tq-small">No AI buyers yet. The AI builds them once the objections are approved.</p>}
          {ORDER.map((status) => {
            // NEW-BUYERS-FIRST. RETIRED: const group = all.filter((p) => p.status === status);
            const group = all.filter((p) => p.status === status).sort(newestFirst);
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
