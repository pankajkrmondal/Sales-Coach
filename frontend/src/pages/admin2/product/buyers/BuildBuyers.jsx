import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, Pill } from '../../../../tq/ui.jsx';
import { apiMessage } from '../course/shared.js';
import { COST, money, plural, startStep } from './setup.js';

/**
 * G-03: Build the AI buyers from the buyer presets (POST /admin/products/:id/onboarding/personas), in Review
 * part 4 and in the Buyer presets card. GET .../personas gives `presets` (built | waiting | todo), `readiness`
 * (why it cannot run) and `build` (the last run; busy while it runs, and the buyers query polls).
 * Only presets that are not built are built; waiting ones are skipped. The buyers arrive as drafts.
 * canBuild: the Super Admin, not read only. Everyone else sees the states only.
 */
export default function BuildBuyers({ productId, data, canBuild, showWaiting = true }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState('');
  const start = useMutation({
    mutationFn: () => startStep(productId, 'personas'),
    onMutate: () => setError(''),
    onError: (err) => setError(apiMessage(err, 'The AI buyers could not be started.')),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['buyers', productId] }),
  });

  if (!data) return null;
  const presets = data.presets || [];
  const readiness = data.readiness || { ready: false, reason: null, todo: 0 };
  const build = data.build;
  const buyers = (data.personas || []).filter((p) => p.status === 'draft' || p.status === 'approved');
  const todo = presets.filter((p) => p.state === 'todo').length;
  const waiting = presets.filter((p) => p.state === 'waiting');
  const running = !!build?.busy || start.isPending;
  const failed = !running && build?.state === 'done' ? build.result?.failed || [] : [];
  const stopped = !running && build?.state === 'failed' ? build.error : null;
  const none = buyers.length === 0;
  // Nothing to say: every preset built, nothing running or failed
  if (!none && !todo && !waiting.length && !running && !failed.length && !stopped && !error) return null;

  const label = failed.length || stopped ? 'Try again' : none ? 'Build the AI buyers' : `Build the missing buyers (${todo})`;
  const detail = `${plural(todo, 'buyer')} · about ${money(todo * COST.personas)} of AI credit · a few minutes`;

  return (
    <div className="tq-box" style={{ display: 'flex', flexDirection: 'column', gap: 10 }} role="group" aria-label="Build the AI buyers">
      {none && !running && <p className="tq-small">No AI buyers yet. They are built from the approved customers and objections.</p>}
      {running && (
        <p className="tq-small" role="status">
          Building the AI buyers… This page updates when they are ready.
        </p>
      )}
      {stopped && (
        <p className="tq-error" role="alert">
          The last build stopped: {stopped}
        </p>
      )}
      {failed.length > 0 && (
        <div role="alert" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <p className="tq-error">{plural(failed.length, 'buyer')} could not be built:</p>
          <ul className="tq-list" aria-label="Buyers not built" style={{ gap: 2 }}>
            {failed.map((f) => (
              <li key={f.name} className="tq-small">
                <strong>{f.name}</strong>: {f.error}
              </li>
            ))}
          </ul>
        </div>
      )}
      {showWaiting && waiting.length > 0 && (
        <ul className="tq-list" aria-label="Buyers waiting" style={{ gap: 4 }}>
          {waiting.map((p) => (
            <li key={p.key} className="tq-small" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <Pill tone="new" sm>
                Waiting
              </Pill>
              <span>
                {p.label || p.key}: {p.reason}
              </span>
            </li>
          ))}
        </ul>
      )}
      {canBuild && !running && (todo > 0 || none) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <Button kind="primary" onClick={() => start.mutate()} disabled={!readiness.ready || start.isPending}>
              {label}
            </Button>
            {readiness.ready && <span className="tq-small">{detail}</span>}
          </div>
          {!readiness.ready && readiness.reason && <p className="tq-help">{readiness.reason}</p>}
        </div>
      )}
      {error && (
        <p className="tq-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
