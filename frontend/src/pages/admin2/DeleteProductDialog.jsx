import { useState } from 'react';
import Dialog from '../../tq/Dialog.jsx';
import { Field } from '../../tq/ui.jsx';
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
  const ok = nameMatches(typed, product?.name);

  const close = () => {
    setTyped('');
    onClose();
  };

  const remove = async () => {
    let res;
    try {
      res = await api.delete(`/admin/products/${product.id}`, { data: { name: typed.trim() } });
    } catch (err) {
      throw new Error(`The product was not deleted. ${errorMessage(err)}`);
    }
    setTyped('');
    onDeleted(res.data.deleted);
  };

  if (!product) return null;
  return (
    <Dialog title={`Delete ${product.name}?`} open={open} onClose={close} action="Delete product" onAction={remove} danger disabled={!ok}>
      <p className="tq-p">This cannot be undone. Deleted with the product:</p>
      <ul className="tq-bullets">
        <li>its course: modules, lessons, quiz questions, rubric and AI buyers, with admins&apos; preview calls</li>
        <li>what the AI read: web pages and documents</li>
        <li>customers, objections, sales calls and recordings, API keys and proposed updates</li>
        <li>the companies it is assigned to</li>
      </ul>
      <p className="tq-small">Kept: the AI cost log and the activity log. Teams stay, without this product.</p>
      <Field label={`Type ${product.name} to confirm`} htmlFor="delete-product-name">
        <input id="delete-product-name" className="tq-input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} autoFocus />
      </Field>
    </Dialog>
  );
}
