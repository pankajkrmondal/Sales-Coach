import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROLES } from '../../constants/roles.js';
import api, { errorMessage } from '../../services/api.js';
import { Button, Crumbs, LinkButton, PageHead, Pill, StepTracker } from '../../tq/ui.jsx';
import AddedView from './product/AddedView.jsx';
import BuyersView from './product/BuyersView.jsx';
import BuildView from './product/BuildView.jsx';
import CourseView from './product/CourseView.jsx';
import GoLiveView from './product/GoLiveView.jsx';
import UpdateView from './product/UpdateView.jsx';
import ReviewView from './product/ReviewView.jsx';
import RoleplaysView from './product/RoleplaysView.jsx';
import SalesInputView from './product/SalesInputView.jsx';
import TracksView, { TrackStrip } from './product/TracksView.jsx';
import { STEP_PILL, stepsFor } from './product/steps.js';
import './ProductPage.css';

const DEFAULT_VIEW = { add: 'build', build: 'build', review: 'review', ready: 'golive', live: 'update' };
const VIEWS = ['added', 'build', 'review', 'golive', 'update', 'tracks', 'course', 'inputs', 'buyers', 'roleplays']; // buyers: F-25
const TRACK_NAMES = { product: 'Product knowledge', sales: 'Sales' };
const POLL_MS = 5000;

/** The one place where an item of GET /admin/products becomes what the views below read. */
function toView(p) {
  const { key, stage, busy, problem, detail, waiting } = p.step;
  return { ...p, step: key, stage, busy, problem, detail, waiting, program_id: p.program?.id ?? null };
}

function subFor(p, view, isSuper) {
  if (view === 'update') {
    return 'Keep the training in step with the product. Change any text yourself, or approve what the AI proposes when your website or documents change. Learners see a change only after you approve it.';
  }
  if (view === 'golive') {
    if (!isSuper) return 'The certification rules of this course. Only a Super Admin can change them.';
    return p.step === 'live'
      ? 'This course is live. Change the rules, or give more companies the course.'
      : p.step === 'ready'
        ? 'Everything is approved. Check the rules, choose who learns it, and go live.'
        : 'Set the rules and choose who learns it, once the review is done.';
  }
  if (view === 'review') return 'Approve a module at a time. No lesson or quiz reaches learners until you approve it.';
  if (view === 'added') return 'Where the product information comes from. Change it here; nothing reaches learners until you approve it.';
  if (view === 'inputs') {
    return 'Real calls, recordings and buyer questions train the AI buyers. The AI takes out the objections and good answers; you approve them.';
  }
  if (view === 'buyers') return 'Who learners practise with, and the objections they raise. Learners can practise with a practice buyer as soon as it is built; a certification buyer needs approval first.'; // F-25
  if (view === 'roleplays') return 'The role plays of your learners with the AI buyers. Open one to read what was said and how it was scored.';
  if (view === 'tracks') return 'Every product has its learning tracks. Open one to see its modules; a Super Admin can add and reorder them.';
  if (view === 'course') {
    return 'Change the modules and lessons of both tracks. Nothing new reaches learners until you approve it; a live lesson changes through a draft.';
  }
  return p.website_url || 'Documents only';
}

function Notice({ title, children }) {
  return (
    <section className="tq-card" style={{ alignItems: 'flex-start' }}>
      <h1 className="tq-h1">{title}</h1>
      {children}
    </section>
  );
}

export default function ProductPage() {
  const { user } = useAuth();
  const { id: productId } = useParams();
  const [params, setParams] = useSearchParams();

  const productQ = useQuery({
    queryKey: ['product', productId],
    // G-06 (28 Dec 2026): RETIRED, it loaded every product. queryFn: async () => (await api.get('/admin/products')).data.products.find((p) => p.id === productId) ?? null,
    queryFn: async () => {
      try {
        return (await api.get(`/admin/products/${productId}`)).data.product;
      } catch (e) {
        if (e.response?.status === 404) return null;
        throw e;
      }
    },
    // Follow a running build; a build that stopped or waits for you does not change by itself
    refetchInterval: (q) => (q.state.data?.step?.busy ? POLL_MS : false),
  });
  const product = productQ.data ? toView(productQ.data) : null;
  const follow = product?.busy ? POLL_MS : false;
  const setupQ = useQuery({
    queryKey: ['product-setup', productId],
    queryFn: async () => (await api.get(`/admin/products/${productId}/setup`)).data,
    enabled: !!product,
    refetchInterval: follow,
  });
  const courseQ = useQuery({
    queryKey: ['course', productId],
    queryFn: async () => (await api.get(`/admin/products/${productId}/course`)).data.program,
    enabled: !!product?.program_id,
    refetchInterval: follow,
  });

  const failed = [productQ, setupQ, courseQ].find((q) => q.isError && !q.data);
  if (failed) {
    return (
      <Notice title="This page could not be loaded">
        <p className="tq-lead">{errorMessage(failed.error)}</p>
        <Button onClick={() => failed.refetch()}>Try again</Button>
      </Notice>
    );
  }
  if (productQ.isSuccess && !product) {
    return (
      <Notice title="This product is not here">
        <p className="tq-lead">It may have been removed, or it belongs to another company.</p>
        <LinkButton to="/admin/products">Back to products</LinkButton>
      </Notice>
    );
  }
  if (!product || !setupQ.data || (product.program_id && !courseQ.data)) {
    return (
      <p className="tq-small" role="status">
        Loading…
      </p>
    );
  }

  const modules = courseQ.data?.modules || [];
  const view = params.get('view') || DEFAULT_VIEW[product.step];
  const trackId = params.get('track') || undefined;
  const goTo = (key, extra = {}) => setParams({ view: key, ...extra });
  const refetch = () => Promise.all([productQ.refetch(), setupQ.refetch(), courseQ.refetch()]);
  const [tone, label] = STEP_PILL[product.step];
  const inner = { tracks: `${TRACK_NAMES[trackId] ?? TRACK_NAMES.product} track`, course: 'Course', inputs: 'Sales calls', buyers: 'AI buyers', roleplays: 'Role plays' }[view]; // F-21 step 6: was 'Sales training'
  const crumbs = inner
    ? [{ label: 'Products', to: '/admin/products' }, { label: product.name, to: `/admin/products/${product.id}` }, { label: inner }]
    : [{ label: 'Products', to: '/admin/products' }, { label: product.name }];
  // F-19: once there is a plan, the course can be opened at every step (read only while the AI works)
  const canOpenCourse = modules.length > 0 && view !== 'course';
  const canEditProduct = view !== 'added' && product.canEdit;

  return (
    <>
      <PageHead
        crumbs={<Crumbs items={crumbs} />}
        title={product.name}
        pill={<Pill tone={tone}>{label}</Pill>}
        sub={subFor(product, view, user?.role === ROLES.SUPER_ADMIN)}
        extra={
          (canOpenCourse || canEditProduct) && (
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {canOpenCourse && (
                <Button icon="pencil" onClick={() => goTo('course')}>
                  {product.canEdit && !product.busy ? 'Edit course' : 'Open course'}
                </Button>
              )}
              {canEditProduct && <Button onClick={() => goTo('added')}>Edit product</Button>}
            </div>
          )
        }
      />
      <StepTracker oneLine={product.step === 'live'} steps={stepsFor(product, modules)} active={view === 'added' ? 'add' : view} onPick={(key) => goTo(key === 'add' ? 'added' : key)} />
      {product.program_id && (
        // RETIRED (F-25): <TrackStrip programId={product.program_id} current={view === 'tracks' ? trackId || 'product' : view === 'inputs' ? 'sales' : undefined} />
        <TrackStrip
          programId={product.program_id}
          productId={product.id}
          current={view === 'tracks' ? trackId || 'product' : view === 'inputs' ? 'sales' : view === 'buyers' || view === 'roleplays' ? 'buyers' : undefined}
        />
      )}

      {view === 'added' && <AddedView product={product} setup={setupQ.data} goTo={goTo} />}
      {view === 'build' && <BuildView product={product} setup={setupQ.data} modules={modules} goTo={goTo} />}
      {view === 'review' && <ReviewView product={product} refetch={refetch} goTo={goTo} openPart={params.get('part')} />}
      {view === 'golive' && <GoLiveView product={product} goTo={goTo} />}
      {view === 'update' && <UpdateView product={product} goTo={goTo} />}
      {view === 'tracks' && <TracksView programId={product.program_id} trackId={trackId} goTo={goTo} />}
      {view === 'inputs' && <SalesInputView product={product} />}
      {/* RETIRED (G-03, 19 Dec 2026): {view === 'buyers' && <BuyersView product={product} />} */}
      {view === 'buyers' && <BuyersView product={product} setup={setupQ.data} />}
      {view === 'roleplays' && <RoleplaysView product={product} />}
      {view === 'course' && <CourseView product={product} course={courseQ.data} refetch={refetch} openQuiz={params.get('quiz')} />}
      {!VIEWS.includes(view) && (
        <p className="tq-small">
          Nothing to show here. <Link to={`/admin/products/${product.id}`}>Open the current step</Link>
        </p>
      )}
    </>
  );
}
