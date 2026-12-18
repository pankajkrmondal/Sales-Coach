import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import api from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import AddedView from './product/AddedView.jsx';
import BuildView from './product/BuildView.jsx';
import GoLiveView from './product/GoLiveView.jsx';
import UpdateView from './product/UpdateView.jsx';
import ReviewView from './product/ReviewView.jsx';
import TracksView, { TrackStrip } from './product/TracksView.jsx';
import SalesInputView from './product/SalesInputView.jsx';
import { Crumbs, PageHead as Head, Pill, StepTracker } from '../../tq/ui.jsx';
import './ProductPage.css';

const DEFAULT_VIEW = { build: 'build', review: 'review', ready: 'golive', live: 'update' };

/** Derive the product step and stage from API data */
function deriveProductState(product, setup, academy) {
  if (!product) return { step: 'add', stage: 'unknown' };

  // step: add, build, review, ready, live (from product.step or derived from module states)
  // stage: reading, plan_ready, writing, done (from academy or setup)

  return {
    step: product.step || 'build',
    stage: academy?.stage || setup?.stage || 'unknown',
  };
}

/** Build step tracker steps */
function stepsFor(product, setup, academy) {
  const { step, stage } = deriveProductState(product, setup, academy);

  if (!product) return [];

  const modules = setup?.modules || [];
  const updates = product.updates || [];
  const live = step === 'live';
  const pending = updates.filter((u) => u.status === 'pending').length;
  const finished = modules.filter((m) => !['planned', 'writing'].includes(m.status)).length;
  const writing = Math.min(finished + 1, modules.length);
  const added = product.added_at ? `Done, ${dayjs(product.added_at).format('D MMM')}` : 'Done';

  const build =
    step === 'build'
      ? stage === 'plan_ready'
        ? { state: 'current', note: 'Waiting for you', noteTone: 'warn' }
        : stage === 'reading'
          ? { state: 'current', note: 'Reading your material', noteTone: 'now' }
          : { state: 'current', note: `Writing module ${writing} of ${modules.length}`, noteTone: 'now' }
      : { state: 'done', note: 'Done' };

  const reviewParts = setup?.reviewParts || 0;
  const review =
    step === 'build'
      ? { state: 'todo', note: 'Next' }
      : step === 'review'
        ? { state: 'current', note: `${reviewParts} of 4 parts done`, noteTone: 'warn' }
        : { state: 'done', note: live ? 'Done' : 'All 4 parts approved' };

  const golive =
    step === 'ready'
      ? { state: 'current', note: 'Now', noteTone: 'now' }
      : live
        ? { state: 'done', note: 'Done' }
        : { state: 'todo', note: step === 'build' ? 'Later' : 'After the review' };

  const steps = [
    { key: 'add', label: 'Add', state: 'done', note: added },
    { key: 'build', label: 'Build', ...build },
    { key: 'review', label: 'Review', ...review },
    { key: 'golive', label: 'Go live', ...golive },
  ];

  if (live) {
    steps.push({
      key: 'update',
      label: 'Keep up to date',
      state: 'current',
      icon: 'refresh',
      note: pending ? `${pending} update${pending === 1 ? '' : 's'} to review` : 'Up to date',
      noteTone: 'now',
    });
  }

  return steps;
}

function PageHead({ product, step, view, setupData }) {
  const STEP_PILL = {
    build: ['info', 'Building'],
    review: ['warn', 'In review'],
    ready: ['info', 'Ready to go live'],
    live: ['good', 'Live'],
  };

  const [tone, label] = STEP_PILL[step] || ['mist', 'Added'];

  const subtext =
    view === 'update'
      ? 'Keep the training in step with the product. Change any text yourself, or approve what the AI proposes when your website or documents change. Learners see a change only after you approve it.'
      : view === 'inputs'
        ? 'Real calls, recordings and buyer questions train the AI buyers. The AI takes out the objections and good answers; you approve them.'
      : view === 'tracks'
        ? 'Every product has its learning tracks. Open one to see its modules; in the Sales track you can add and reorder them.'
        : step === 'build'
      ? setupData?.product?.website_url?.replace(/^https?:\/\//, '') || 'Documents only'
      : step === 'review'
        ? 'Approve a module at a time. Nothing reaches learners until you approve it.'
        : step === 'ready'
          ? 'Everything is approved. Check the rules, choose who learns it, and go live.'
          : step === 'live'
            ? `${product?.live_since ? `Live since ${dayjs(product.live_since).format('D MMM YYYY')}. ` : ''}Change the rules, or give more companies the course.`
            : '';

  const crumbs = [{ label: 'Products', to: '/admin/products' }, view === 'tracks' ? { label: product?.name, to: `/admin/products/${product?.id}` } : { label: product?.name }];
  if (view === 'tracks') crumbs.push({ label: 'Tracks' });
  if (view === 'inputs') {
    crumbs[1] = { label: product?.name, to: `/admin/products/${product?.id}` };
    crumbs.push({ label: 'Sales training' });
  }
  return <Head crumbs={<Crumbs items={crumbs} />} title={product?.name} pill={<Pill tone={tone}>{label}</Pill>} sub={subtext} />;
}

export default function ProductPage() {
  const { id: productId } = useParams();
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const [pollingInterval, setPollingInterval] = useState(null);

  // Fetch product data
  const { data: productData, isLoading: productLoading, refetch: refetchProduct } = useQuery({
    queryKey: ['product', productId],
    queryFn: async () => {
      const res = await api.get(`/admin/products`);
      const p = res.data.products.find((x) => x.id === productId);
      // The list gives the step in words (`step`) and as a key (`stepKey`); the views read the key
      return p ? { ...p, stepInfo: p.step, step: p.stepKey, program_id: p.program?.id || null, added_at: p.added_at || p.created_at } : p;
    },
    enabled: !!productId,
  });

  // Fetch product setup
  const { data: setupData, isLoading: setupLoading, refetch: refetchSetup } = useQuery({
    queryKey: ['product-setup', productId],
    queryFn: async () => {
      const res = await api.get(`/admin/products/${productId}/setup`);
      return res.data;
    },
    enabled: !!productId,
  });

  // Fetch academy data
  const { data: academyData, isLoading: academyLoading, refetch: refetchAcademy } = useQuery({
    queryKey: ['academy', productData?.program_id],
    queryFn: async () => {
      if (!productData?.program_id) return null;
      const res = await api.get(`/admin/programs/${productData.program_id}/academy`);
      return res.data;
    },
    enabled: !!productData?.program_id,
  });

  // Setup polling for academy data while building
  useEffect(() => {
    const { step, stage } = deriveProductState(productData, setupData, academyData);

    if (step === 'build' && ['reading', 'plan_ready', 'writing'].includes(stage)) {
      const interval = setInterval(() => {
        refetchAcademy();
      }, 3000);
      setPollingInterval(interval);
      return () => clearInterval(interval);
    }

    if (pollingInterval) {
      clearInterval(pollingInterval);
      setPollingInterval(null);
    }

    return () => {
      if (pollingInterval) clearInterval(pollingInterval);
    };
  }, [productData, setupData, academyData, refetchAcademy, pollingInterval]);

  const goTo = (key, extra = {}) => {
    setParams({ view: key, ...extra });
  };

  if (productLoading || setupLoading) {
    return (
      <div className="tq-page">
        <div className="tq-spinner">Loading product...</div>
      </div>
    );
  }

  if (!productData) {
    return (
      <div className="tq-page">
        <section className="tq-card">
          <h1 className="tq-h1">This product is not here</h1>
          <p className="tq-lead">It may have been added before you started over.</p>
          <a href="/admin/products" className="tq-link">Back to products</a>
        </section>
      </div>
    );
  }

  const view = params.get('view') || DEFAULT_VIEW[productData.step] || 'build';
  const { step, stage } = deriveProductState(productData, setupData, academyData);
  const steps = stepsFor(productData, setupData, academyData);

  return (
    <>
      <PageHead product={productData} step={step} view={view} setupData={setupData} />
      <StepTracker steps={steps} active={view === 'added' ? 'add' : view} onPick={(key) => goTo(key === 'add' ? 'added' : key)} />

      {productData?.program_id && <TrackStrip programId={productData.program_id} current={view === 'tracks' ? params.get('track') || 'product' : view === 'inputs' ? 'sales' : undefined} />}
      {view === 'added' && <AddedView product={productData} />}
      {view === 'build' && (
        <BuildView
          product={productData}
          setup={setupData}
          academy={academyData}
          stage={stage}
          goTo={goTo}
          onApprove={() => refetchAcademy()}
        />
      )}
      {view === 'review' && (
        <ReviewView
          product={productData}
          programId={productData?.program_id}
          refetch={() => {
            refetchSetup();
            refetchProduct();
          }}
        />
      )}
      {view === 'golive' && (
        <GoLiveView
          product={productData}
          step={step}
          goTo={goTo}
          refetch={() => {
            refetchSetup();
            refetchProduct();
          }}
        />
      )}
      {view === 'update' && <UpdateView product={productData} setup={setupData} goTo={goTo} />}
      {view === 'inputs' && <SalesInputView product={productData} />}
      {view === 'tracks' && <TracksView programId={productData?.program_id} trackId={params.get('track') || undefined} goTo={goTo} />}
      {!['added', 'build', 'review', 'golive', 'update', 'tracks', 'inputs'].includes(view) && (
        <p className="tq-small">
          Nothing to show here. <a href={`/admin/products/${productId}`} className="tq-link">Open the current step</a>
        </p>
      )}
    </>
  );
}
