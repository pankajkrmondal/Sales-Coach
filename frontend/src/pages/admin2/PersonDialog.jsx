/**
 * G-01: Edit a person: name, role, courses, teams (learners and sales managers) and, for a
 * Product Manager (Beta), their products. A port of the old admin's UserModal
 * (pages/admin/UserAdmin.jsx), on the same PATCH /admin/users/:id. On your own row only the
 * name can change; the server enforces every rule (policy.userChangeProblem).
 */
import { useEffect, useState } from 'react';
import { App, Modal } from 'antd';
import { Band, Button, Field } from '../../tq/ui.jsx';
import { ROLE_LABEL, BETA_ROLES } from '../../tq/data.js';
import api, { errorMessage } from '../../services/api.js';
import { CheckList, courseItem, TEAM_ROLES, useAccessOptions } from './peopleOptions.jsx';

/** The PATCH body: only what may change. Pure, so the spec and the dialog agree. */
export function personPatch(person, v) {
  if (person.isSelf) return { name: v.name.trim() };
  const body = { name: v.name.trim(), programIds: v.courses };
  if (v.role !== person.role) body.role = v.role;
  body.teamIds = TEAM_ROLES.includes(v.role) ? v.teams : [];
  if (v.role === 'product_manager') body.productIds = v.products;
  return body;
}

export default function PersonDialog({ person, onClose, onSaved }) {
  const { message } = App.useApp();
  const self = !!person.isSelf;
  const [v, setV] = useState({
    name: person.name,
    role: person.role,
    courses: (person.programs || []).map((p) => p.id),
    teams: (person.teams || []).filter((t) => t.role === 'member').map((t) => t.id),
    products: (person.products || []).map((p) => p.id),
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [refusal, setRefusal] = useState(null);

  const options = useAccessOptions(person.organization_id);
  const data = options.data;
  // The roles you may give, plus the person's current role (shown even if you may not give it)
  const roles = [...(data?.roles || [])];
  if (!roles.some((r) => r.value === person.role)) roles.push({ value: person.role, label: ROLE_LABEL[person.role] || person.role, current: true });

  useEffect(() => setRefusal(null), [v]);

  const save = async () => {
    const err = {};
    if (v.name.trim().length < 2) err.name = 'Enter their name.';
    if (!self && v.role === 'product_manager' && !v.products.length) err.products = 'Choose at least one product.';
    setErrors(err);
    if (Object.keys(err).length) return;
    setSaving(true);
    try {
      await api.patch(`/admin/users/${person.id}`, personPatch(person, v));
      message.success(`${v.name.trim()} is updated.`);
      onSaved();
    } catch (e) {
      setRefusal(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const loadError = options.isError ? 'Could not load the choices for this company. Close and try again.' : null;

  return (
    <Modal
      title={`Edit ${person.name}`}
      open
      onCancel={onClose}
      destroyOnHidden
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button kind="primary" onClick={save} disabled={saving || (!self && (options.isLoading || options.isError))} aria-busy={saving}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {refusal && <Band tone="warn" icon="warn"><p role="alert">{refusal} Nothing was changed.</p></Band>}
        <Field label="Name" htmlFor="ed-name" error={errors.name}>
          <input id="ed-name" className="tq-input" value={v.name} onChange={(e) => setV((x) => ({ ...x, name: e.target.value }))} aria-invalid={!!errors.name} autoFocus />
        </Field>
        <Field label="Email" htmlFor="ed-email" help="The email they sign in with cannot be changed here.">
          <input id="ed-email" className="tq-input" value={person.email} readOnly disabled />
        </Field>

        {self ? (
          <p className="tq-help">You can change your own name. Ask another admin to change your role or access.</p>
        ) : (
          <>
            <Field label="Role" htmlFor="ed-role" help="Roles marked Beta keep working as they do today.">
              <select id="ed-role" className="tq-select" value={v.role} onChange={(e) => setV((x) => ({ ...x, role: e.target.value }))} disabled={options.isLoading}>
                {roles.map((r) => (
                  <option key={r.value} value={r.value} disabled={r.current}>
                    {ROLE_LABEL[r.value] || r.label}
                    {BETA_ROLES.includes(r.value) ? ' (Beta)' : ''}
                  </option>
                ))}
              </select>
            </Field>
            <CheckList
              id="ed-courses"
              legend="Courses"
              optional
              items={(data?.programs || []).map(courseItem)}
              value={v.courses}
              onChange={(ids) => setV((x) => ({ ...x, courses: ids }))}
              loading={options.isLoading}
              error={loadError}
              empty="This company has no course yet."
              help="Untick a course to take it away. Their progress in it is kept."
            />
            {TEAM_ROLES.includes(v.role) && (
              <CheckList
                id="ed-teams"
                legend="Teams"
                optional
                items={data?.teams || []}
                value={v.teams}
                onChange={(ids) => setV((x) => ({ ...x, teams: ids }))}
                loading={options.isLoading}
                error={loadError}
                empty="This company has no team yet."
                help="Team managers are set on the team."
              />
            )}
            {v.role === 'product_manager' && (
              <CheckList
                id="ed-products"
                legend="Products this Product Manager works on"
                items={data?.products || []}
                value={v.products}
                onChange={(ids) => setV((x) => ({ ...x, products: ids }))}
                loading={options.isLoading}
                error={loadError}
                empty="This company owns no product yet."
                errorText={errors.products}
              />
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
