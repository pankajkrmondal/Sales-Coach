import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import api from '../../../../services/api.js';
import { Button } from '../../../../tq/ui.jsx';
// G-04 (19 Dec 2026): RETIRED, import { apiMessage } from '../course/shared.js';
import { apiMessage, BUYER_MOODS } from '../course/shared.js';
import { COST, money, plural } from './setup.js';

/**
 * G-03: a buyer is a snapshot of the objection library when it was built. GET .../personas gives each buyer
 * `newObjections` (approved after it was built) and each draft `replaces` (the approved buyer with the same
 * combination it would replace). "Build a fresh version" sends the buyer's own role, customers, size and use to
 * POST .../personas (the same as Add a buyer); the draft opens in the buyer editor. Learners can
 * practise with the old buyer and with the draft until the old one is retired; a certification draft waits for approval.
 */

/** The spec of a built buyer, as POST .../personas takes it. Only customers that are approved count (`options`). */
export function specOf(persona, options = {}) {
  const body = { role: persona.role, is_certification: !!persona.is_certification };
  // A buyer built without an industry got one from the AI: it is sent only when it is an approved customer
  if (persona.industry && (options.industry || []).includes(persona.industry)) body.industry = persona.industry;
  if (persona.company_size) body.size = persona.company_size;
  if (persona.team_type) body.team = persona.team_type;
  if (persona.need) body.need = persona.need;
  const employees = Number(persona.card?.company?.employees);
  if (Number.isInteger(employees) && employees >= 2 && employees <= 200000) body.employees = employees;
  // G-04 (19 Dec 2026): the fresh version plays the same way: the admin's mood (practice only) and short prompt
  if (!persona.is_certification && BUYER_MOODS.some(([k]) => k === persona.card?.mood)) body.mood = persona.card.mood;
  if (typeof persona.card?.prompt === 'string' && persona.card.prompt.trim()) body.prompt = persona.card.prompt.trim();
  // BUYER-MOODS (23 Dec 2026): and the buyer's mood from real calls
  if (!persona.is_certification && persona.card?.sentiment) body.sentiment = persona.card.sentiment;
  return body;
}

/** "Replaces Asha Rao" on a draft; nothing otherwise. */
export function replacesText(persona) {
  return persona.status === 'draft' && persona.replaces ? `Replaces ${persona.replaces.name}` : null;
}

export default function FreshVersion({ productId, persona, personas = [], options, canBuild, onBuilt }) {
  const [error, setError] = useState('');
  const build = useMutation({
    mutationFn: async () => (await api.post(`/admin/products/${productId}/personas`, specOf(persona, options), { timeout: 300_000 })).data,
    onMutate: () => setError(''),
    onSuccess: (data) => onBuilt?.(data.persona, data.costUsd),
    onError: (err) => setError(apiMessage(err, 'The fresh version was not built.')),
  });

  const n = persona.newObjections || 0;
  if (!n || !['draft', 'approved'].includes(persona.status) || persona.replaces) return null;
  const draft = personas.find((p) => p.status === 'draft' && p.replaces?.id === persona.id);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }} role="group" aria-label={`New objections for ${persona.name}`}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <span className="tq-small">{plural(n, 'new objection')} since this buyer was built.</span>
        {draft ? (
          <span className="tq-small">A fresh version, {draft.name}, is waiting for your approval.</span>
        ) : (
          canBuild && (
            <Button size="sm" onClick={() => build.mutate()} disabled={build.isPending} aria-label={`Build a fresh version of ${persona.name}`}>
              {build.isPending ? 'Building…' : 'Build a fresh version'}
            </Button>
          )
        )}
        {!draft && canBuild && !build.isPending && <span className="tq-help">About {money(COST.personas)} of AI credit.</span>}
      </div>
      {build.isPending && (
        <p className="tq-small" role="status">
          The AI is writing the fresh version. This takes about a minute.
        </p>
      )}
      {error && (
        <p className="tq-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
