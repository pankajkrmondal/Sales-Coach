/**
 * G-01: what the Invite and Edit forms offer for one company (roles you may give, its
 * courses, teams and products), from GET /admin/access-options, and a tick-box list.
 * The same call as the old admin's user form (pages/admin/UserAdmin.jsx).
 */
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api.js';

export function useAccessOptions(orgId) {
  return useQuery({
    queryKey: ['access-options', orgId || 'own'],
    queryFn: () => api.get('/admin/access-options', { params: orgId ? { orgId } : {} }).then((r) => r.data),
    enabled: orgId !== '',
    staleTime: 30_000,
  });
}

/** Roles that can be members of a team (managers are set on the team). */
export const TEAM_ROLES = ['learner', 'sales_manager'];

/**
 * Tick boxes for a list of { id, name, note? }. `value` is the ticked ids.
 * States: loading, error, empty, each with its own line.
 */
export function CheckList({ id, legend, optional, items, value, onChange, loading, error, empty, help, errorText }) {
  const toggle = (itemId) => onChange(value.includes(itemId) ? value.filter((x) => x !== itemId) : [...value, itemId]);
  let body;
  if (loading) body = <p className="tq-small">Loading…</p>;
  else if (error) body = <p className="tq-error" role="alert">{error}</p>;
  else if (!items.length) body = <p className="tq-small">{empty}</p>;
  else {
    body = items.map((it) => (
      <label key={it.id} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
        <input
          type="checkbox"
          name={id}
          checked={value.includes(it.id)}
          onChange={() => toggle(it.id)}
          style={{ accentColor: '#4F2FB8' }}
        />
        <span>
          {it.name}
          {it.note && <span className="tq-muted"> · {it.note}</span>}
        </span>
      </label>
    ));
  }
  return (
    <fieldset id={id} style={{ border: 0, margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }} aria-invalid={!!errorText}>
      <legend className="tq-label" style={{ marginBottom: 8 }}>
        {legend} {optional && <span style={{ fontWeight: 400 }}>(optional)</span>}
      </legend>
      {body}
      {errorText && <p className="tq-error">{errorText}</p>}
      {help && <p className="tq-help">{help}</p>}
    </fieldset>
  );
}

/** A course as the tick boxes show it. */
export const courseItem = (c) => ({ id: c.id, name: c.name, note: c.live === false ? 'not live yet' : null });
