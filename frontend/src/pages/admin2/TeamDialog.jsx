import { useState, useEffect } from 'react';
import { App, Modal } from 'antd';
import { Button, Field } from '../../tq/ui.jsx';
import api from '../../services/api.js';

export default function TeamDialog({ open, isSuper, companies, userOrgId, onClose }) {
  const { message } = App.useApp();
  const [v, setV] = useState({ name: '', company: isSuper ? '' : userOrgId, product: '', members: [] });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [products, setProducts] = useState([]);
  const [people, setPeople] = useState([]);

  const set = (k) => (e) => {
    setV((x) => ({ ...x, [k]: e.target.value, ...(k === 'company' ? { product: '', members: [] } : {}) }));
  };

  const toggle = (id) =>
    setV((x) => ({ ...x, members: x.members.includes(id) ? x.members.filter((m) => m !== id) : [...x.members, id] }));

  // Load products and people when company changes
  useEffect(() => {
    const load = async () => {
      if (!v.company) {
        setProducts([]);
        setPeople([]);
        return;
      }
      try {
        const [productsRes, peopleRes] = await Promise.all([
          api.get('/admin/access-options', { params: { orgId: v.company } }),
          api.get('/admin/users', { params: { orgId: v.company } }),
        ]);
        setProducts(productsRes.data.products || []);
        // Filter for learners and sales managers
        const filtered = (peopleRes.data.users || []).filter((p) => ['learner', 'sales_manager'].includes(p.role));
        setPeople(filtered);
      } catch (err) {
        console.error('Error loading products/people:', err);
      }
    };
    load();
  }, [v.company]);

  const submit = async () => {
    const err = {};
    if (!v.name.trim()) err.name = 'Enter a team name.';
    if (!v.company) err.company = 'Choose a company.';
    if (!v.product) err.product = 'Choose a course.';
    setErrors(err);
    if (Object.keys(err).length) return;

    setLoading(true);
    try {
      await api.post('/admin/teams', {
        name: v.name.trim(),
        organizationId: v.company,
        productId: v.product || undefined,
        managerIds: [],
        memberIds: v.members,
      });
      message.success(`Team "${v.name.trim()}" made.`);
      onClose();
    } catch (err) {
      message.error(err.response?.data?.message || 'Failed to create team');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title="Make a team"
      open={open}
      onCancel={onClose}
      destroyOnHidden
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button kind="primary" onClick={submit} loading={loading}>
            Make team
          </Button>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Field label="Team name" htmlFor="tm-name" error={errors.name}>
          <input id="tm-name" className="tq-input" value={v.name} onChange={set('name')} aria-invalid={!!errors.name} autoFocus />
        </Field>
        {isSuper && (
          <Field label="Company" htmlFor="tm-company" error={errors.company}>
            <select id="tm-company" className="tq-select" value={v.company} onChange={set('company')} aria-invalid={!!errors.company}>
              <option value="">Choose a company</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Course" htmlFor="tm-course" error={errors.product} help={v.company && !products.length ? 'This company has no course yet.' : undefined}>
          <select id="tm-course" className="tq-select" value={v.product} onChange={set('product')} disabled={!v.company} aria-invalid={!!errors.product}>
            <option value="">{v.company ? 'Choose a course' : 'Choose the company first'}</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <fieldset style={{ border: 0, margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <legend className="tq-label" style={{ marginBottom: 8 }}>
            People <span style={{ fontWeight: 400 }}>(optional)</span>
          </legend>
          {people.length === 0 ? (
            <p className="tq-small">{v.company ? 'No learners at this company yet.' : 'Choose the company first.'}</p>
          ) : (
            people.map((p) => (
              <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
                <input type="checkbox" checked={v.members.includes(p.id)} onChange={() => toggle(p.id)} style={{ accentColor: '#4F2FB8' }} />
                {p.name}
              </label>
            ))
          )}
          <p className="tq-help">A manager cannot also be a member of the same team.</p>
        </fieldset>
      </div>
    </Modal>
  );
}
