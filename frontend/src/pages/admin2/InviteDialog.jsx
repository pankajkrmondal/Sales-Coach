import { useState } from 'react';
import { App, Modal } from 'antd';
import { Button, Field } from '../../tq/ui.jsx';
import { ROLE_LABEL, BETA_ROLES } from '../../tq/data.js';
import api from '../../services/api.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function InviteDialog({ open, isSuper, companies, userOrgId, onClose, onSent }) {
  const { message } = App.useApp();
  const [v, setV] = useState({ name: '', email: '', company: isSuper ? '' : userOrgId, role: 'learner', team: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => {
    setV((x) => ({ ...x, [k]: e.target.value, ...(k === 'company' ? { team: '' } : {}) }));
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
        sendInvite: true,
      });
      onSent({
        name: v.name.trim(),
        email: v.email.trim(),
        password: res.data.temporaryPassword,
        inviteSent: res.data.inviteSent,
      });
    } catch (err) {
      message.error(err.response?.data?.message || 'Failed to invite user');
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
          <Button kind="primary" onClick={submit} loading={loading}>
            Send invitation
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
      </div>
    </Modal>
  );
}
