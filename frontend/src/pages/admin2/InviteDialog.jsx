import { useEffect, useState } from 'react';
import Dialog from '../../tq/Dialog.jsx';
import { Field } from '../../tq/ui.jsx';
import api from '../../services/api.js';
import { CheckList, courseItem, roleName, useAccessOptions } from './peopleOptions.jsx';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function InviteDialog({ open, isSuper, companies, userOrgId, onClose, onSent }) {
  // G-01 (19 Dec): the company starts as your own (Internal for the Super Admin), and courses are given here.
  // RETIRED: const [v, setV] = useState({ name: '', email: '', company: isSuper ? '' : userOrgId, role: 'learner', team: '' });
  const [v, setV] = useState({ name: '', email: '', company: userOrgId || '', role: 'learner', team: '', courses: [], products: [] });
  const [errors, setErrors] = useState({});

  const options = useAccessOptions(v.company);
  const courses = options.data?.programs || [];
  // G-06: the roles the server lets you give at this company. A role it does not have there falls back to User.
  const roles = options.data?.roles || [{ value: 'learner' }];
  const role = roles.some((r) => r.value === v.role) ? v.role : 'learner';

  // One course: ticked for you, as in the old admin's user form. A company change clears the ticks (set below).
  useEffect(() => {
    if (options.data && courses.length === 1) setV((x) => (x.courses.length ? x : { ...x, courses: [courses[0].id] }));
  }, [options.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => {
    setV((x) => ({ ...x, [k]: e.target.value, ...(k === 'company' ? { team: '', courses: [], products: [] } : {}) }));
  };

  const submit = () => {
    const err = {};
    if (!v.name.trim()) err.name = 'Enter their name.';
    if (!EMAIL.test(v.email.trim())) err.email = 'Enter a work email, such as name@company.com.';
    if (!v.company) err.company = 'Choose a company.';
    if (role === 'product_manager' && !v.products.length) err.products = 'Choose at least one product.';
    setErrors(err);
    if (Object.keys(err).length) return undefined;

    const name = v.name.trim();
    const email = v.email.trim();
    return api
      .post('/admin/users', { name, email, organizationId: v.company, role, teamIds: v.team ? [v.team] : [], programIds: v.courses, ...(role === 'product_manager' ? { productIds: v.products } : {}), sendInvite: true })
      .then((res) => onSent({ name, email, password: res.data.temporaryPassword, inviteSent: res.data.inviteSent }));
  };

  return (
    <Dialog title="Invite people" open={open} onClose={onClose} action="Send invitation" onAction={submit} dirty={!!(v.name || v.email)}>
      <Field label="Name" htmlFor="inv-name" error={errors.name}>
        <input id="inv-name" className="tq-input" value={v.name} onChange={set('name')} aria-invalid={!!errors.name} autoFocus />
      </Field>
      <Field label="Work email" htmlFor="inv-email" error={errors.email}>
        <input id="inv-email" className="tq-input" type="email" value={v.email} onChange={set('email')} aria-invalid={!!errors.email} />
      </Field>
      {isSuper && (
        <Field label="Company" htmlFor="inv-company" error={errors.company}>
          <select id="inv-company" className="tq-select" value={v.company} onChange={set('company')} aria-invalid={!!errors.company}>
            <option value="">Choose a company</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field label="Role" htmlFor="inv-role" help="Roles marked Beta keep working as they do today.">
        <select id="inv-role" className="tq-select" value={role} onChange={set('role')}>
          {roles.map((r) => (
            <option key={r.value} value={r.value}>
              {roleName(r.value, r.label)}
            </option>
          ))}
        </select>
      </Field>
      <CheckList
        id="inv-courses"
        legend="Courses"
        optional
        items={courses.map(courseItem)}
        value={v.courses}
        onChange={(ids) => setV((x) => ({ ...x, courses: ids }))}
        loading={!!v.company && options.isLoading}
        error={options.isError ? 'Could not load the courses. You can still send the invitation and give a course later with Edit.' : null}
        empty={v.company ? 'This company has no course yet.' : 'Choose the company first.'}
        help="They can start once the course is live. You can change this later with Edit."
      />
      {role === 'product_manager' && (
        <CheckList
          id="inv-products"
          legend="Products this Product Manager works on"
          items={options.data?.products || []}
          value={v.products}
          onChange={(ids) => setV((x) => ({ ...x, products: ids }))}
          empty="This company owns no product yet."
          errorText={errors.products}
        />
      )}
    </Dialog>
  );
}
