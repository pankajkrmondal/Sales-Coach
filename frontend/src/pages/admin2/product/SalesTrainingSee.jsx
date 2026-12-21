import { useQuery } from '@tanstack/react-query';
import api, { errorMessage } from '../../../services/api.js';
import Icon from '../../../tq/icons.jsx';
import { BetaTag, Card, CardHead, LinkButton, Pill } from '../../../tq/ui.jsx';

/**
 * G-02: where the product's Sales training comes from (`origin` of GET /learn/programs/:id/sales):
 * its own content (a data file), or the default every product gets, with its name.
 */
const ORIGIN = {
  file: { tone: 'mist', label: 'Own content', note: 'Set in a data file for now; editing comes with Tracks.' },
  default: { tone: 'info', label: 'Default', note: 'Every product gets this Sales training, with its name. Editing comes with Tracks.' },
};

/**
 * F-21 step 6: the product's Sales training, read only (GET /learn/programs/:id/sales, which admins read
 * without locks). Returns { available, basics, beta } or { available: false }. Shared by the Sales track view.
 */
export function useSalesTraining(programId) {
  return useQuery({
    queryKey: ['sales-training', programId],
    queryFn: async () => (await api.get(`/learn/programs/${programId}/sales`)).data,
    enabled: !!programId,
    staleTime: 5 * 60_000,
  });
}

/** "What learners see in Sales training": each category with its topics, and Preview as a learner. */
export default function SalesTrainingSee({ programId, q }) {
  const categories = q.data?.available ? [{ ...q.data.basics, required: true }, ...(q.data.beta || [])] : [];
  // An API without `origin` (before G-02) only served a product's own file
  const origin = q.data?.available ? ORIGIN[q.data.origin] || ORIGIN.file : null;
  return (
    <Card as="aside" style={{ flex: '2 1 280px' }} aria-labelledby="sts-h">
      <CardHead
        id="sts-h"
        icon="target"
        tone="cert"
        title="What learners see in Sales training"
        sub="Stage 2, after Product learning"
        extra={origin && <Pill tone={origin.tone} sm>{origin.label}</Pill>}
      />
      {q.isLoading && <p className="tq-small" role="status">Loading…</p>}
      {q.isError && <p className="tq-error" role="alert">Sales training could not be loaded. {errorMessage(q.error)}</p>}
      {categories.map((c) => (
        <div key={c.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <p className="tq-cs-group" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {c.name}
            {c.beta && <BetaTag />}
            {c.required && <span className="tq-li-detail" style={{ fontWeight: 400 }}>Required · pass at {c.passMark ?? 80}%</span>}
          </p>
          <ol className="tq-minirows" aria-label={`Topics of ${c.name}`}>
            {(c.topics || []).map((t, i) => (
              <li key={t.id || t.title}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  {i + 1}. {t.title}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ))}
      {q.isSuccess && (
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <LinkButton to={`/learn/programs/${programId}/sales`}>Preview as a learner</LinkButton>
        </div>
      )}
      <div className="tq-infonote">
        <Icon name="info" size={18} />
        {/* G-02 (19 Dec 2026): the note depends on the origin. RETIRED: one note for every product. */}
        {/* <p>Set in a data file for now; editing comes with Tracks.</p> */}
        <p>{(origin || ORIGIN.file).note}</p>
      </div>
    </Card>
  );
}
