import { useEffect, useState } from 'react';
import { App, Modal } from 'antd';
import { Button, Field } from '../../tq/ui.jsx';
import { ROLE_LABEL, BETA_ROLES } from '../../tq/data.js';
import api, { errorMessage } from '../../services/api.js';
import { CheckList, courseItem, useAccessOptions } from './peopleOptions.jsx';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function InviteDialog({ open, isSuper, companies, userOrgId, onClose, onSent }) {
  const { message } = App.useApp();
  // G-01 (19 Dec): the company starts as your own (Internal for the Super Admin), and courses are given here.
  // RETIRED: const [v, setV] = useState({ name: '', email: '', company: isSuper ? '' : userOrgId, role: 'learner', team: '' });
  const [v, setV] = useState({ name: '', email: '', company: userOrgId || '', role: 'learner', team: '', courses: [] });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const options = useAccessOptions(v.company);
  const courses = options.data?.programs || [];

  // One course: ticked for you, as in the old admin's user form. A company change clears the ticks (set below).
  useEffect(() => {
    if (options.data && courses.length === 1) setV((x) => (x.courses.length ? x : { ...x, courses: [courses[0].id] }));
  }, [options.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => {
    setV((x) => ({ ...x, [k]: e.target.value, ...(k === 'company' ? { team: '', courses: [] } : {}) }));
  };

  const submit = async () => {
    const err = {};
    if (!v.name.trim()) err.name = 'Enter their name.';
    if (!EMAIL.test(v.email.trim())) err.email = 'Enter a work email, such as name@company.com.';
    if (!v.company) err.company = 'Choose a company.';
    setErrors(err);
    if (Object.keys(err).length) return;

    setLoading(true);
    try {
      const res = await api.post('/admin/users', {
        name: v.name.trim(),
        email: v.email.trim(),
        organizationId: v.company,
        role: v.role,
        teamIds: v.team ? [v.team] : [],
        programIds: v.courses,
        sendInvite: true,
      });
      onSent({
        name: v.name.trim(),
        email: v.email.trim(),
        password: res.data.temporaryPassword,
        inviteSent: res.data.inviteSent,
      });
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const selectedCompany = companies.find((c) => c.id === v.company);

  return (
    <Modal
      title="Invite people"
      open={open}
      onCancel={onClose}
      destroyOnHidden
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <Button onClick={onClose}>Cancel</Button>
          {/* G-01: the tq Button has no loading prop (it reached the DOM and logged a React warning). RETIRED:
          <Button kind="primary" onClick={submit} loading={loading}>Send invitation</Button> */}
          <Button kind="primary" onClick={submit} disabled={loading} aria-busy={loading}>
            {loading ? 'Sending…' : 'Send invitation'}
          </Button>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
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
          <select id="inv-role" className="tq-select" value={v.role} onChange={set('role')}>
            <option value="learner">User (learner)</option>
            <option value="company_admin">Company Admin</option>
            <option value="sales_manager">Sales Manager (Beta)</option>
            {isSuper && <option value="product_manager">Product Manager (Beta)</option>}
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
      </div>
    </Modal>
  );
}
