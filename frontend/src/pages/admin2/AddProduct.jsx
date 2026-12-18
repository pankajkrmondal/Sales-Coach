import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { App } from 'antd';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Crumbs, PageHead, Pill, StepTracker } from '../../tq/ui.jsx';
import { addProduct } from '../../services/addProduct.js';
import { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import FactsCard from './product/FactsCard.jsx';
import ProductForm from './product/ProductForm.jsx';
import { NEW_PRODUCT_STEPS, STEP_PILL } from './product/steps.js';

/** Add a product: the same page as a product that exists (ProductPage), at its first step. */
export default function AddProduct() {
  const { user } = useAuth();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const [draft, setDraft] = useState({ name: '', website_url: '', documents: 0, pasted: false });
  // Saved, but nothing the AI can read got in: the next try finishes the same product
  const [savedId, setSavedId] = useState(null);

  const save = useMutation({
    mutationFn: (values) => addProduct(values, { productId: savedId, onProgress: setProgress }),
    onMutate: () => setError(''),
    onSuccess: ({ product, problems, hasSources }) => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      if (!hasSources) {
        setSavedId(product.id);
        setError(`${product.name} is saved, but there is nothing to read yet. ${problems.join(' ')} Add the website or another document, then try again.`);
        return;
      }
      if (problems.length) message.warning({ content: `${product.name} added, with a problem. ${problems.join(' ')}`, duration: 12 });
      else message.success(`${product.name} added. The AI is reading it now.`);
      navigate(`/admin/products/${product.id}?view=build`);
    },
    onError: (err) => setError(`The product was not added. ${errorMessage(err)}`),
  });

  const [tone, label] = STEP_PILL.add;

  return (
    <>
      <PageHead
        crumbs={<Crumbs items={[{ label: 'Products', to: '/admin/products' }, { label: 'New product' }]} />}
        title={draft.name.trim() || 'New product'}
        pill={<Pill tone={tone}>{label}</Pill>}
        sub="Tell us where the product information is. We build the training from it, and nothing reaches learners until you approve it."
      />
      <StepTracker steps={NEW_PRODUCT_STEPS} active="add" />

      <div className="tq-wrap">
        <ProductForm
          companies={user?.organization?.name}
          busy={save.isPending}
          submitLabel="Build the training"
          busyLabel="Adding…"
          cancel={() => navigate('/admin/products')}
          error={error}
          help={
            save.isPending
              ? `${progress}… Keep this page open until it has finished.`
              : 'Once it is added you can close this page. We email you when the course plan is ready for you.'
          }
          onSubmit={save.mutate}
          onChange={setDraft}
        />

        <FactsCard
          facts={[
            ['Website', draft.website_url.trim() || 'None yet'],
            ['Documents', draft.documents || 'None yet'],
            ['Pasted text', draft.pasted ? 'Added' : 'None yet'],
            ['Tracks', 'Product knowledge, Sales'],
          ]}
        />
      </div>
    </>
  );
}
