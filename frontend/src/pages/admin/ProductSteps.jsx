/**
 * Product page header strips (TrainIQ UI, Phase 3): the five steps of a product
 * (Add, Build, Review, Go live, Keep up to date) and its learning tracks.
 * Everything comes from the product setup and the pending website updates.
 */
import { CheckOutlined, ReadOutlined, AimOutlined, SyncOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api.js';
import { COURSE_SECTIONS, sectionCounts } from '../../constants/courseSections.js';

const sum = (o) => Object.values(o || {}).reduce((n, v) => n + v, 0);

export function usePendingUpdates(productId) {
  return useQuery({
    queryKey: ['content-updates-counts', productId],
    queryFn: () => api.get('/admin/content-updates', { params: { productId, status: 'pending' } }).then((r) => r.data.counts || {}),
    enabled: !!productId,
  });
}

/** done | current | todo, with a short line under each step. */
export function productSteps(setup, pendingUpdates = 0) {
  const m = setup.counts.modules || {};
  const total = sum(m);
  const draft = m.draft || 0;
  const written = m.outline_approved || 0;
  const published = m.published || 0;
  const plannedLessons = setup.counts.lessons?.planned || 0;
  const live = setup.product.status === 'published';

  const build = !total
    ? { state: 'current', text: 'Not started' }
    : draft ? { state: 'current', text: 'Plan ready · approve it' }
      : plannedLessons ? { state: 'current', text: 'Writing lessons' }
        : { state: 'done', text: 'Done' };
  const review = build.state !== 'done' && !published
    ? { state: 'todo', text: 'After the build' }
    : written ? { state: 'current', text: `${written} module${written === 1 ? '' : 's'} to review` }
      : { state: 'done', text: 'Done' };
  const goLive = live && published ? { state: 'done', text: 'Done' }
    : published ? { state: 'current', text: 'Not on the sign-up page yet' }
      : { state: 'todo', text: 'After review' };
  const keep = !live ? { state: 'todo', text: 'After going live' }
    : pendingUpdates ? { state: 'current', text: `${pendingUpdates} update${pendingUpdates === 1 ? '' : 's'} to review`, alert: true }
      : { state: 'done', text: 'Up to date' };

  return [
    { key: 'add', label: 'Add', state: 'done', text: 'Done' },
    { key: 'build', label: 'Build', ...build },
    { key: 'review', label: 'Review', ...review },
    { key: 'live', label: 'Go live', ...goLive },
    { key: 'keep', label: 'Keep up to date', ...keep },
  ];
}

export function StepTracker({ steps, onStep }) {
  return (
    <div className="mw-steps-strip">
      {steps.map((s) => (
        <button key={s.key} type="button" className={`mw-step ${s.state}`} onClick={() => onStep?.(s.key)}>
          <span className="mw-step-dot">{s.key === 'keep' && s.state !== 'done' ? <SyncOutlined /> : s.state === 'done' ? <CheckOutlined /> : null}</span>
          <span className="mw-step-text">
            <b>{s.label}</b>
            <span className={s.alert ? 'alert' : ''}>{s.text}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

const TRACK_ICON = { learning: <ReadOutlined />, skills: <AimOutlined /> };

/** One card per learning track (Product knowledge, Sales) with its module count and state. */
export function TrackStrip({ setup, active, onOpen }) {
  return (
    <div className="mw-track-strip">
      {COURSE_SECTIONS.map((section) => {
        const c = sectionCounts(setup.counts.byKind, section.key);
        const total = sum(c.modules);
        const live = c.modules.published || 0;
        const toReview = c.modules.outline_approved || 0;
        const text = !total ? 'No modules yet'
          : [`${total} module${total === 1 ? '' : 's'}`, toReview ? `${toReview} to review` : live === total ? 'live' : `${live} live`].join(' · ');
        return (
          <button key={section.key} type="button" className={`mw-track ${section.key} ${active === section.key ? 'active' : ''}`} onClick={() => onOpen(section.key)}>
            <span className="mw-track-icon">{TRACK_ICON[section.key]}</span>
            <span><b>{section.title}</b><span>{text}</span></span>
          </button>
        );
      })}
    </div>
  );
}
