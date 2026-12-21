import { useState } from 'react';
import { Modal } from 'antd';
import { Button, Field } from '../../tq/ui.jsx';
import api, { errorMessage } from '../../services/api.js';

/** As the server checks it: spaces at either end are ignored, capitals count. */
export function nameMatches(typed, name) {
  const t = String(typed ?? '').trim();
  return t !== '' && t === String(name ?? '').trim();
}

/** After a delete: drop what was loaded for the product (its page, setup, course, documents, updates). */
export function forgetProduct(queryClient, productId) {
  queryClient.removeQueries({ predicate: (q) => q.queryKey[1] === productId });
}

/**
 * F-24: "Delete <name>?" on the Products list and on Edit product. The product's name is typed to confirm;
 * a refusal from the server is shown here and nothing changes. onDeleted({ id, name, removed }).
 */
export default function DeleteProductDialog({ product, open, onClose, onDeleted }) {
  const [typed, setTyped] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const ok = nameMatches(typed, product?.name);

  const close = () => {
    if (busy) return;
    setTyped('');
    setError('');
    onClose();
  };

  const submit = async (e) => {
    e?.preventDefault();
    if (!ok || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.delete(`/admin/products/${product.id}`, { data: { name: typed.trim() } });
      setTyped('');
      onDeleted(res.data.deleted);
    } catch (err) {
      setError(`The product was not deleted. ${errorMessage(err)}`);
    } finally {
      setBusy(false);
    }
  };

  if (!product) return null;
  return (
    <Modal
      title={`Delete ${product.name}?`}
      open={open}
      onCancel={close}
      maskClosable={!busy}
      closable={!busy}
      destroyOnHidden
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <Button onClick={close} disabled={busy}>
            Cancel
          </Button>
          <Button kind="danger" type="submit" form="delete-product-form" disabled={!ok || busy}>
            {busy ? 'Deleting…' : 'Delete product'}
          </Button>
        </div>
      }
    >
      <form id="delete-product-form" onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <p className="tq-small" style={{ color: 'inherit', fontSize: 14 }}>
          This cannot be undone. Deleted with the product:
        </p>
        <ul style={{ margin: 0, paddingLeft: 22, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 14 }}>
          <li>its course: modules, lessons, quiz questions, rubric and AI buyers, with admins&apos; preview calls</li>
          <li>what the AI read: web pages and documents</li>
          <li>customers, objections, sales calls and recordings, API keys and proposed updates</li>
          <li>the companies it is assigned to</li>
        </ul>
        <p className="tq-small">Kept: the AI cost log and the activity log. Teams stay, without this product.</p>
        <Field label={`Type ${product.name} to confirm`} htmlFor="delete-product-name" error={error || undefined}>
          <input
            id="delete-product-name"
            className="tq-input"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            disabled={busy}
            aria-invalid={!!error}
            autoFocus
          />
        </Field>
      </form>
    </Modal>
  );
}
