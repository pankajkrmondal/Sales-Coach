import { Link, useParams, useSearchParams } from 'react-router-dom';
import dayjs from 'dayjs';
import { useProto, productOf, companyName } from '../store.jsx';
import { Card, Crumbs, LinkButton, PageHead, Pill, StepTracker } from '../ui.jsx';
import { reviewParts, trackOf, when } from '../selectors.js';
import BuildView from './product/BuildView.jsx';
import ReviewView from './product/ReviewView.jsx';
import GoLiveView from './product/GoLiveView.jsx';
import UpdateView from './product/UpdateView.jsx';
import TracksView, { TrackStrip } from './product/TracksView.jsx';
import BuyersView from './product/BuyersView.jsx';

const DEFAULT_VIEW = { build: 'build', review: 'review', ready: 'golive', live: 'update' };

const STEP_PILL = {
  build: ['info', 'Building'],
  review: ['warn', 'In review'],
  ready: ['info', 'Ready to go live'],
  live: ['good', 'Live'],
};

/** The step tracker as on the boards: 4 steps until the product is live, then "Keep up to date". */
function stepsFor(p) {
  const live = p.step === 'live';
  const pending = p.updates.filter((u) => u.status === 'pending').length;
  // Modules are written in order: the one in hand is the next after those finished. (Between two
  // build steps no module is marked "writing", so its index cannot be used.)
  const finished = p.modules.filter((m) => !['planned', 'writing'].includes(m.status)).length;
  const writing = Math.min(finished + 1, p.modules.length);
  const added = p.addedAt ? `Done, ${dayjs(p.addedAt).format('D MMM')}` : 'Done';

  const build =
    p.step === 'build'
      ? p.stage === 'plan_ready'
        ? { state: 'current', note: 'Waiting for you', noteTone: 'warn' }
        : p.stage === 'reading'
          ? { state: 'current', note: 'Reading your material', noteTone: 'now' }
          : { state: 'current', note: `Writing module ${writing} of ${p.modules.length}`, noteTone: 'now' }
      : { state: 'done', note: 'Done' };

  const review =
    p.step === 'build'
      ? { state: 'todo', note: 'Next' }
      : p.step === 'review'
        ? { state: 'current', note: `${reviewParts(p)} of 4 parts done`, noteTone: 'warn' }
        : { state: 'done', note: live ? 'Done' : 'All 4 parts approved' };

  const golive =
    p.step === 'ready'
      ? { state: 'current', note: 'Now', noteTone: 'now' }
      : live
        ? { state: 'done', note: 'Done' }
        : { state: 'todo', note: p.step === 'build' ? 'Later' : 'After the review' };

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

function subFor(p, view) {
  if (view === 'update') {
    return 'Keep the training in step with the product. Change any text yourself, or approve what the AI proposes when your website or documents change. Learners see a change only after you approve it.';
  }
  if (view === 'golive') {
    return p.step === 'live'
      ? `Live since ${p.liveSince}. Change the rules, or give more companies the course.`
      : 'Everything is approved. Check the rules, choose who learns it, and go live.';
  }
  if (view === 'review') return 'Approve a module at a time. Nothing reaches learners until you approve it.';
  // G-07 step 6: the AI buyers tab, the real subFor text (pages/admin2/ProductPage.jsx, F-25)
  if (view === 'buyers') return 'Who learners practise with, and the objections they raise. Learners meet only approved buyers.';
  if (view === 'tracks') return 'Every product has its learning tracks. Open one to see its modules; in the Sales track you can add and reorder them.';
  return p.website || 'Documents only';
}

function AddedView({ product }) {
  const { state } = useProto();
  const docs = product.sources.documents;
  const rows = [
    ['Website', product.website ? `${product.website} · ${product.sources.pages} pages read` : 'None'],
    ['Documents', docs.length ? docs.join(', ') : 'None'],
    ['Companies', product.companies.map((id) => companyName(state, id)).join(', ')],
    product.addedAt && ['Added', when(product.addedAt)],
  ].filter(Boolean);
  return (
    <Card title="What was added">
      <div>
        {rows.map(([k, v]) => (
          <div key={k} className="tq-rowline">
            <span className="tq-muted">{k}</span>
            <span>{v}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function ProductPage() {
  const { productId } = useParams();
  const [params, setParams] = useSearchParams();
  const { state } = useProto();
  const product = productOf(state, productId);

  if (!product) {
    return (
      <section className="tq-card" style={{ alignItems: 'flex-start' }}>
        <h1 className="tq-h1">This product is not here</h1>
        <p className="tq-lead">It may have been added before you started over.</p>
        <LinkButton to="/prototype/admin/products">Back to products</LinkButton>
      </section>
    );
  }

  const view = params.get('view') || DEFAULT_VIEW[product.step];
  const moduleN = Number(params.get('module')) || undefined;
  const trackId = params.get('track') || undefined;
  const goTo = (key, extra = {}) => setParams({ view: key, ...extra });
  const [tone, label] = STEP_PILL[product.step];
  const openTrack = view === 'tracks' ? trackOf(product, trackId) ?? product.tracks?.[0] : null;
  const crumbs = openTrack
    ? [
        { label: 'Products', to: '/prototype/admin/products' },
        { label: product.name, to: `/prototype/admin/products/${product.id}` },
        { label: `${openTrack.name} track` },
      ]
    : [{ label: 'Products', to: '/prototype/admin/products' }, { label: product.name }];

  return (
    <>
      <PageHead
        crumbs={<Crumbs items={crumbs} />}
        title={product.name}
        pill={<Pill tone={tone}>{label}</Pill>}
        sub={subFor(product, view)}
      />
      <StepTracker steps={stepsFor(product)} active={view === 'added' ? 'add' : view} onPick={(key) => goTo(key === 'add' ? 'added' : key)} />
      {/* Retired by G-07 step 6: <TrackStrip product={product} current={openTrack?.id} /> */}
      <TrackStrip product={product} current={view === 'buyers' ? 'buyers' : openTrack?.id} />
      {view === 'added' && <AddedView product={product} />}
      {view === 'build' && <BuildView product={product} goTo={goTo} />}
      {view === 'review' && (
        <ReviewView key={product.id} product={product} moduleN={moduleN} setModule={(n) => goTo('review', { module: String(n) })} goTo={goTo} />
      )}
      {view === 'golive' && <GoLiveView key={product.id} product={product} goTo={goTo} />}
      {view === 'update' && <UpdateView key={`${product.id}-${moduleN ?? ''}`} product={product} moduleN={moduleN} />}
      {view === 'tracks' && <TracksView key={`${product.id}-${trackId ?? ''}`} product={product} trackId={trackId} goTo={goTo} />}
      {view === 'buyers' && <BuyersView key={product.id} product={product} />}
      {/* Retired by G-07 step 6: {!['added', 'build', 'review', 'golive', 'update', 'tracks'].includes(view) && ( */}
      {!['added', 'build', 'review', 'golive', 'update', 'tracks', 'buyers'].includes(view) && (
        <p className="tq-small">
          Nothing to show here. <Link to={`/prototype/admin/products/${product.id}`}>Open the current step</Link>
        </p>
      )}
    </>
  );
}
