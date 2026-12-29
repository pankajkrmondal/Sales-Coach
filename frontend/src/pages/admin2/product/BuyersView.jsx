import { useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import { useAuth } from '../../../context/AuthContext.jsx';
import { Band, Button, Card, LinkButton, Pill } from '../../../tq/ui.jsx';
import BuyerList from './course/BuyerList.jsx';
import AddBuyer from './course/AddBuyer.jsx';
import ObjectionList from './course/ObjectionList.jsx';
import useEditing from './course/useEditing.js';
import { apiMessage } from './course/shared.js';
import { buyersQuery, isOpen, roleCoverage } from './course/queries.js';
import BuyerSetup from './buyers/BuyerSetup.jsx';

/**
 * F-25: the AI buyers tab (?view=buyers). Everything in the product's AI buyers and objections, open and
 * editable, with the same rules as Edit course (read only while the AI works or for someone who cannot edit
 * the product; Add a buyer for the Super Admin). "Practise by role" shows the roles learners can practise
 * with: an approved role with a practice buyer, also a draft (as roleplay.service.js practiseRoles).
 * G-03: "What the AI builds buyers from" under the lists: the customers, objection groups and buyer presets
 * (BuyerSetup.jsx), from the product setup (`setup`, GET /admin/products/:id/setup).
 */
function PractiseByRole({ product, ctx }) {
  const q = useQuery(buyersQuery(product.id));
  const { covered, missing } = roleCoverage(q.data);
  const canAdd = ctx.isSuper && !ctx.readOnly;

  // ADD-BUYER-PAGE (23 Dec 2026): the form opens on its own page (AddBuyerPage below), not in the AI buyers card.
  // RETIRED:
  // const addFor = (role) => {
  //   ctx.open({ type: 'addBuyer', id: 'new', role });
  //   // The form opens in the AI buyers card below
  //   setTimeout(() => document.getElementById('buyers-h')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  // };
  const addFor = (role) => ctx.open({ type: 'addBuyer', id: 'new', role });

  return (
    <Card
      title="Practise by role"
      aria-labelledby="roles-h"
      extra={
        product.program_id && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <LinkButton to={`/admin/products/${product.id}?view=roleplays`} size="sm">
              See role plays
            </LinkButton>
            <LinkButton to={`/learn/programs/${product.program_id}/roleplay`} size="sm">
              Preview as a learner
            </LinkButton>
          </div>
        )
      }
    >
      {q.isLoading && <p className="tq-small" role="status">Loading…</p>}
      {q.isError && <p className="tq-error" role="alert">{apiMessage(q.error, 'The buyer roles could not be loaded.')}</p>}
      {q.data && !covered.length && !missing.length && (
        <p className="tq-small">No buyer roles are approved yet. Approve them in Review, part 2 (Customers and objections).</p>
      )}
      {covered.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 className="tq-label" id="roles-covered">
            Learners can practise with ({covered.length})
          </h3>
          <ul className="tq-list" aria-labelledby="roles-covered">
            {covered.map(({ role, buyers }) => (
              <li key={role} className="tq-li p12 soft">
                <span className="tq-li-text">
                  <span className="tq-li-title">{role}</span>
                  <span className="tq-li-detail">{buyers.map((b) => b.name).join(', ')}</span>
                </span>
                {isOpen(product) ? <Pill tone="good" sm>Learners see it</Pill> : <Pill tone="info" sm>Seen after go live</Pill>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {missing.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 className="tq-label" id="roles-missing">
            No practice buyer ({missing.length})
          </h3>
          <ul className="tq-list" aria-labelledby="roles-missing">
            {missing.map((role) => (
              // ROLE-NEEDS-BUYER (23 Dec 2026): highlighted, so the Super Admin sees the role needs a buyer. RETIRED: className="tq-li p12 soft"
              <li key={role} className="tq-li p12 mw-role-missing">
                <span className="mw-role-missing-icon" aria-hidden="true">!</span>
                <span className="tq-li-text">
                  <span className="tq-li-title">
                    {role} <span className="mw-role-missing-tag">Action needed</span>
                  </span>
                  <span className="tq-li-detail">No practice buyer, so learners do not see this role. Add a buyer to open it to learners.</span>
                </span>
                {/* ADD-BUYER-PAGE. RETIRED: <Button size="sm" onClick={() => addFor(role)}>Add a {role} buyer</Button> */}
                {canAdd && (
                  <Button size="sm" kind="primary" className="mw-pulse" onClick={() => addFor(role)} aria-label={`Add a new ${role} buyer`}>
                    Add a new buyer
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

/**
 * ADD-BUYER-PAGE (23 Dec 2026): Add a buyer on a page of its own, without the lists around it. The role chosen
 * ("Add a new buyer" on a role) is filled in. When built, the lists come back with the new draft open to check.
 */
function AddBuyerPage({ product, ctx }) {
  const q = useQuery(buyersQuery(product.id));
  const { editing, open, close, onSaved, setDirty } = ctx;
  // A block body: the effect must return nothing (scrollTo may return a value, which React would call as a clean-up)
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  const onBuilt = async (persona, costUsd) => {
    const cost = Number(costUsd);
    const used = Number.isFinite(cost) && cost > 0 ? ` It used $${cost.toFixed(2)} of AI credit.` : '';
    await onSaved(persona, `${persona.name} is built as a draft.${used} Check the buyer, then approve them.`, { keepOpen: true });
    open({ type: 'buyer', id: persona.id });
    setTimeout(() => document.getElementById('buyers-h')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <Button size="sm" onClick={close}>
          ← Back to AI buyers
        </Button>
      </div>
      {q.isLoading && <p className="tq-small" role="status">Loading…</p>}
      {q.isError && <p className="tq-error" role="alert">{apiMessage(q.error, 'The buyer choices could not be loaded.')}</p>}
      {q.data && (
        <AddBuyer key={editing.role || 'any'} productId={product.id} options={q.data.options} initialRole={editing.role} onBuilt={onBuilt} onCancel={close} onDirty={setDirty} />
      )}
    </div>
  );
}

// RETIRED (G-03, 19 Dec 2026): export default function BuyersView({ product }) {
export default function BuyersView({ product, setup }) {
  const { user } = useAuth();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const isSuper = user?.role === 'super_admin';
  const readOnly = !product.canEdit || product.busy;
  // { type: objection | buyer | addBuyer (with role), id }
  const { editing, setDirty, guard, open, close, stopEditing, saved } = useEditing();

  // RETIRED (G-03, 19 Dec 2026): the setup and the customers are refreshed too (BuyerSetup.jsx)
  // const refresh = () =>
  //   Promise.all(
  //     [['buyers', product.id], ['objections', product.id], ['review', product.id]].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  //   );
  const refresh = () =>
    Promise.all(
      [['buyers', product.id], ['objections', product.id], ['review', product.id], ['product-setup', product.id], ['segments', product.id]].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    );
  /** Every editor reports here, as in Edit course. */
  const onSaved = async (_saved, text, { keepOpen } = {}) => {
    saved(keepOpen);
    message.success(text);
    await refresh();
  };
  const ctx = { readOnly, isSuper, editing, open, close, onSaved, setDirty, guard, stopEditing };

  // G-03: when the AI has finished (Write the profiles or the objections), the product page stops polling;
  // fetch the lists and the last run once more, so they show what it wrote
  const wasBusy = useRef(product.busy);
  useEffect(() => {
    if (wasBusy.current && !product.busy) refresh();
    wasBusy.current = product.busy;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.busy]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {readOnly && (
        <Band>
          {product.busy
            ? 'The AI is working on this product. You can read the buyers and objections now and change them when it has finished.'
            : 'You can read the buyers and objections. Only the company that owns the product, or a Super Admin, can change them.'}
        </Band>
      )}
      {/* ADD-BUYER-PAGE: adding a buyer shows the form alone */}
      {editing?.type === 'addBuyer' ? (
        <AddBuyerPage product={product} ctx={ctx} />
      ) : (
        <>
          <PractiseByRole product={product} ctx={ctx} />
          <BuyerList product={product} ctx={ctx} defaultShown />
          <ObjectionList product={product} ctx={ctx} defaultShown />
          <BuyerSetup product={product} setup={setup} ctx={ctx} />
        </>
      )}
    </div>
  );
}
