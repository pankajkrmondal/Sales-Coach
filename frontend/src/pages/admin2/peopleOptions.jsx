import { useState } from 'react';
/**
 * G-01: what the Invite and Edit forms offer for one company (roles you may give, its
 * courses, teams and products), from GET /admin/access-options, and a tick-box list.
 * The same call as the old admin's user form (pages/admin/UserAdmin.jsx).
 */
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api.js';
import { ROLE_LABEL, BETA_ROLES } from '../../tq/data.js';

export function useAccessOptions(orgId) {
  return useQuery({
    queryKey: ['access-options', orgId || 'own'],
    queryFn: () => api.get('/admin/access-options', { params: orgId ? { orgId } : {} }).then((r) => r.data),
    enabled: orgId !== '',
    staleTime: 30_000,
  });
}

/** The options of a role select: the roles the server sends, in our words. */
export const roleName = (value, label) => `${ROLE_LABEL[value] || label}${BETA_ROLES.includes(value) ? ' (Beta)' : ''}`;

/** Roles that can be members of a team (managers are set on the team). */
export const TEAM_ROLES = ['learner', 'sales_manager'];

const SEARCH_FROM = 11; // shorter lists are read at a glance

/**
 * Tick boxes for a list of { id, name, note? }. `value` is the ticked ids. A long list gets a search box.
 * States: loading, error, empty, each with its own line.
 */
export function CheckList({ id, legend, optional, items, value, onChange, loading, error, empty, help, errorText }) {
  const toggle = (itemId) => onChange(value.includes(itemId) ? value.filter((x) => x !== itemId) : [...value, itemId]);
  const [search, setSearch] = useState('');
  const long = items.length >= SEARCH_FROM;
  const wanted = long ? search.trim().toLowerCase() : '';
  const shown = items.filter((it) => `${it.name} ${it.note || ''}`.toLowerCase().includes(wanted));
  const chosen = items.filter((it) => value.includes(it.id)).length;
  let body;
  if (loading) body = <p className="tq-small">Loading…</p>;
  else if (error) body = <p className="tq-error" role="alert">{error}</p>;
  else if (!items.length) body = <p className="tq-small">{empty}</p>;
  else {
    // A long list scrolls by itself, so the buttons of the dialog stay near
    body = (
      <>
      {long && (
        <>
          <input
            type="search"
            className="tq-input"
            placeholder="Search"
            aria-label={`Search ${String(legend).toLowerCase()}`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
          />
          <p className="tq-small" role="status">{chosen} chosen</p>
          {!shown.length && <p className="tq-small">No name fits.</p>}
        </>
      )}
      <div className="tq-checks">
        {shown.map((it) => (
          <label key={it.id}>
            <input type="checkbox" name={id} checked={value.includes(it.id)} onChange={() => toggle(it.id)} />
            <span>
              {it.name}
              {it.note && <span className="tq-muted"> · {it.note}</span>}
            </span>
          </label>
        ))}
      </div>
      </>
    );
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
