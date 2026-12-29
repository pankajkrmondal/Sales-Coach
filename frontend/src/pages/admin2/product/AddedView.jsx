import { useState } from 'react';
import { App } from 'antd';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage } from '../../../services/api.js';
import { defaultSitemap, saveProduct } from '../../../services/addProduct.js';
import { Band, Button } from '../../../tq/ui.jsx';
import DeleteProductDialog, { forgetProduct } from '../DeleteProductDialog.jsx';
import BuildSettings from './BuildSettings.jsx';
import FactsCard from './FactsCard.jsx';
import ProductForm from './ProductForm.jsx';
import { sourceCounts, total } from './sources.js';

/** The Add step of a product that exists: the Add a product form, filled in, with what was read beside it. */
export default function AddedView({ product, setup, goTo }) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [version, setVersion] = useState(0); // a new version starts the form again from what is saved
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const [deleting, setDeleting] = useState(false); // F-24
  const navigate = useNavigate();
  const docsQ = useQuery({
    queryKey: ['product-documents', product.id],
    queryFn: async () => (await api.get(`/admin/products/${product.id}/documents`)).data.documents || [],
  });

  const saved = setup.product;
  const hasCourse = total(setup.counts.modules) > 0;
  const save = useMutation({
    mutationFn: (values) => saveProduct(saved, values, { hasCourse, onProgress: setProgress }),
    onMutate: () => setError(''),
    onSuccess: async ({ problems, reading, checking, moved }) => {
      if (problems.length) message.warning({ content: `Saved, with a problem. ${problems.join(' ')}`, duration: 12 });
      else if (reading) message.success('Saved. The AI is reading the new material now.');
      else if (moved) message.success('Saved. The new address is being read; pages that only moved keep their lessons.');
      else if (checking) message.success('Saved. The website is being checked: what changed will wait for you in Keep up to date.');
      else message.success('Saved.');
    },
    onError: (err) => setError(`The changes were not saved. ${errorMessage(err)}`),
    // Also after an error: some of it may have been saved
    onSettled: async (result) => {
      await Promise.all(
        [['product', product.id], ['product-setup', product.id], ['product-documents', product.id], ['product-updates', product.id], ['admin-products']].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
      if (result) setVersion((v) => v + 1);
      if (result?.reading) goTo('build');
    },
  });

  if (docsQ.isError) {
    return (
      <p className="tq-error" role="alert">
        The documents could not be loaded. {errorMessage(docsQ.error)}
      </p>
    );
  }
  if (!docsQ.data) {
    return (
      <p className="tq-small" role="status">
        Loading…
      </p>
    );
  }

  const { pages } = sourceCounts(setup);
  const docs = docsQ.data.length;
  const website = saved.website_url || '';
  const locked = !product.canEdit || product.busy;
  const facts = [
    ['Added', dayjs(product.created_at).format('D MMM YYYY')],
    ['Added to', product.owner?.name],
    ['Web pages read', website ? pages : 'No website'],
    ['Documents', docs || 'None'],
    setup.last_read_at && ['Last read', dayjs(setup.last_read_at).format('D MMM YYYY, HH:mm')],
  ].filter(Boolean);

  return (
    <>
      {locked && !save.isPending && (
        <Band>
          <p>{product.canEdit ? 'The AI is working on this product. You can change these details when it has finished.' : 'Only the company that owns this product can change these details.'}</p>
        </Band>
      )}
      <div className="tq-wrap">
        <ProductForm
          key={version}
          product={{
            name: saved.name,
            website_url: website,
            // The address the server fills in by itself is not something anyone typed
            sitemap_url: saved.sitemap_url && saved.sitemap_url !== defaultSitemap(website) ? saved.sitemap_url : '',
            exclude_paths: saved.exclude_paths || [],
          }}
          // F-21: saved facts, or the product's data file until they are first saved (productData.js)
          facts={setup.settings?.facts}
          documents={docsQ.data}
          companies={product.companies.map((c) => c.name).join(', ')}
          busy={save.isPending}
          locked={locked && !save.isPending}
          hasCourse={hasCourse}
          submitLabel="Save changes"
          busyLabel="Saving…"
          cancel={() => setVersion((v) => v + 1)}
          error={error}
          help={
            save.isPending
              ? `${progress}… Keep this page open until it has finished.`
              : hasCourse
                ? 'Lessons do not change by themselves. Changes to the website or a replaced document wait for you in Keep up to date.'
                : 'If you change the website or the documents, the AI reads them again before it writes the course plan.'
          }
          onSubmit={save.mutate}
        />

        <FactsCard facts={facts} />
      </div>

      <BuildSettings product={product} setup={setup} hasCourse={hasCourse} goTo={goTo} />

      {/* F-24: only the Super Admin gets canDelete or a deleteNote; others see nothing here */}
      {(product.canDelete || product.deleteNote) && (
        <section className="tq-card p24" aria-labelledby="delete-h" style={{ alignItems: 'flex-start', gap: 12 }}>
          <h2 id="delete-h" className="tq-h2 md">
            Delete this product
          </h2>
          <p className="tq-small">
            {product.canDelete
              ? 'Removes the product with its course, what the AI read, customers, objections and sales calls. The AI cost log and the activity log are kept. This cannot be undone.'
              : product.deleteNote}
          </p>
          {product.canDelete && (
            <Button kind="danger-outline" onClick={() => setDeleting(true)} disabled={save.isPending}>
              Delete product
            </Button>
          )}
        </section>
      )}
      <DeleteProductDialog
        product={product}
        open={deleting}
        onClose={() => setDeleting(false)}
        onDeleted={(gone) => {
          setDeleting(false);
          navigate('/admin/products', { replace: true });
          message.success(`${gone.name} is deleted.`);
          forgetProduct(queryClient, gone.id);
          queryClient.setQueryData(['admin-products'], (list) => list?.filter((x) => x.id !== gone.id));
          queryClient.invalidateQueries({ queryKey: ['admin-products'] });
        }}
      />
    </>
  );
}
