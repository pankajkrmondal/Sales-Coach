import { useState, useEffect } from 'react';
import { App, Modal } from 'antd';
import dayjs from 'dayjs';
import { useAuth } from '../../context/AuthContext.jsx';
import api from '../../services/api.js';
import { Button, Field, PageHead, Pill, Switch } from '../../tq/ui.jsx';
import PasswordPanel from './PasswordPanel.jsx';

const APP_NAME = import.meta.env.VITE_APP_NAME || 'Sales Coach';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function NewCompanyModal({ onClose, onDone }) {
  const { message } = App.useApp();
  const [v, setV] = useState({ name: '', admin: '', email: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }));

  const submit = async () => {
    const err = {};
    const name = v.name.trim();
    if (!name) err.name = 'Enter the company name.';
    if (!v.admin.trim()) err.admin = 'Enter the name of their Company Admin.';
    if (!EMAIL.test(v.email.trim())) err.email = 'Enter a work email, such as name@company.com.';
    setErrors(err);
    if (Object.keys(err).length) return;

    setLoading(true);
    try {
      const res = await api.post('/admin/companies', {
        name,
        admin: { name: v.admin.trim(), email: v.email.trim() },
      });
      onDone(res.data);
      message.success(`${name} added`);
    } catch (e) {
      message.error(e.response?.data?.error || 'Failed to create company');
      console.error('Error creating company:', e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title="New company"
      open
      onCancel={onClose}
      destroyOnHidden
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button kind="primary" loading={loading} onClick={submit}>
            Add company
          </Button>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Field label="Company name" htmlFor="co-name" error={errors.name}>
          <input id="co-name" className="tq-input" value={v.name} onChange={set('name')} aria-invalid={!!errors.name} autoFocus />
        </Field>
        <p className="tq-small">Their first Company Admin. They invite everyone else at the company.</p>
        <Field label="Company Admin's name" htmlFor="co-admin" error={errors.admin}>
          <input id="co-admin" className="tq-input" value={v.admin} onChange={set('admin')} aria-invalid={!!errors.admin} />
        </Field>
        <Field label="Company Admin's work email" htmlFor="co-email" error={errors.email}>
          <input id="co-email" className="tq-input" type="email" value={v.email} onChange={set('email')} aria-invalid={!!errors.email} />
        </Field>
      </div>
    </Modal>
  );
}

function GiveCourseModal({ company, products, onClose, onDone }) {
  const { message } = App.useApp();
  const [product, setProduct] = useState('');
  const [loading, setLoading] = useState(false);

  const available = products.filter((p) => !p.companies?.some((c) => c.id === company.id));

  const submit = async () => {
    if (!product) return;
    setLoading(true);
    try {
      const prod = products.find((p) => p.id === product);
      const existingCompanies = prod?.companies?.map((c) => c.id) || [];
      const organizationIds = [...new Set([company.id, ...existingCompanies])]; // Add company and dedupe

      await api.put(`/admin/products/${product}/companies`, {
        organizationIds,
      });
      message.success(`${company.name} now has the course.`);
      onDone();
      onClose();
    } catch (e) {
      message.error(e.response?.data?.error || 'Failed to give course');
      console.error('Error giving course:', e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title={`Give ${company.name} a course`}
      open
      onCancel={onClose}
      destroyOnHidden
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button kind="primary" disabled={!product} loading={loading} onClick={submit}>
            Give access
          </Button>
        </div>
      }
    >
      {available.length ? (
        <Field label="Course" htmlFor="give-course" help="Their Company Admin then invites their people to it.">
          <select id="give-course" className="tq-select" value={product} onChange={(e) => setProduct(e.target.value)}>
            <option value="">Choose a course</option>
            {available.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.course?.state === 'live' ? '' : ' (not live yet)'}
              </option>
            ))}
          </select>
        </Field>
      ) : (
        <p className="tq-p">This company already has every course.</p>
      )}
    </Modal>
  );
}

export default function Companies() {
  const { user } = useAuth();
  const { message, modal } = App.useApp();
  const [companies, setCompanies] = useState([]);
  const [products, setProducts] = useState([]);
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [adding, setAdding] = useState(false);
  const [giving, setGiving] = useState(null);
  const [issued, setIssued] = useState(null);

  // Load data
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const [companiesRes, productsRes, peopleRes] = await Promise.all([
          api.get('/admin/companies'),
          api.get('/admin/products'),
          api.get('/admin/users', { params: { orgId: 'all' } }),
        ]);
        setCompanies(companiesRes.data.companies || []);
        setProducts(productsRes.data.products || []);
        setPeople(peopleRes.data.users || []);
      } catch (err) {
        setError(err.message);
        console.error('Error loading companies:', err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  const getAdminsFor = (companyId) =>
    people.filter((p) => p.organization_id === companyId && p.role === 'company_admin');

  const getCoursesFor = (companyId) => products.filter((p) => p.companies?.includes(companyId));

  const getPeopleCountFor = (companyId) => people.filter((p) => p.organization_id === companyId).length;

  const toggleActive = (c) => {
    if (c.active !== false) {
      modal.confirm({
        title: `Turn off ${c.name}?`,
        content: `Nobody at ${c.name} can sign in until you turn it on again. Their progress is kept.`,
        okText: 'Turn off',
        cancelText: 'Cancel',
        onOk: async () => {
          try {
            await api.patch(`/admin/companies/${c.id}`, { status: 'disabled' });
            setCompanies((cs) => cs.map((co) => (co.id === c.id ? { ...co, active: false } : co)));
            message.success(`${c.name} is off.`);
          } catch (err) {
            message.error('Failed to turn off company');
          }
        },
      });
    } else {
      (async () => {
        try {
          await api.patch(`/admin/companies/${c.id}`, { status: 'active' });
          setCompanies((cs) => cs.map((co) => (co.id === c.id ? { ...co, active: true } : co)));
          message.success(`${c.name} is on.`);
        } catch (err) {
          message.error('Failed to turn on company');
        }
      })();
    }
  };

  const handleNewCompanyDone = (data) => {
    // Add new company to list and show password
    setCompanies((cs) => [
      ...cs,
      {
        id: data.organization?.id,
        name: data.organization?.name,
        active: true,
        created_at: new Date().toISOString(),
      },
    ]);
    setIssued({
      title: `${data.organization?.name} added`,
      text: `We emailed ${data.user?.name} at ${data.user?.email} an invitation as Company Admin. If the email does not arrive, give them this one-time password.`,
      password: data.otp_code || '(generated)',
    });
  };

  if (error) {
    return (
      <div style={{ padding: '20px' }}>
        <div style={{ color: 'red' }}>Error loading companies: {error}</div>
      </div>
    );
  }

  const ownCompany = companies.find((c) => c.id === user?.organization_id);

  return (
    <>
      <PageHead
        title="Companies"
        sub={`The companies that use ${APP_NAME}, and the courses each one has.`}
        extra={
          <Button kind="primary" onClick={() => setAdding(true)} style={{ alignSelf: 'flex-end' }}>
            New company
          </Button>
        }
      />

      <section className="tq-card" aria-label="Companies">
        <p className="tq-small">A company gets its own people, teams and courses. Its Company Admin manages them and sees their own people only.</p>
        {loading ? (
          <div style={{ padding: '20px', textAlign: 'center' }}>Loading companies...</div>
        ) : (
          <div className="tq-table-wrap">
            <table className="tq-table">
              <thead>
                <tr>
                  <th scope="col">Company</th>
                  <th scope="col">Company Admins</th>
                  <th scope="col" className="num">
                    People
                  </th>
                  <th scope="col">Courses</th>
                  <th scope="col">Added</th>
                  <th scope="col">Active</th>
                  <th scope="col">
                    <span className="tq-sr">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {companies.map((c) => {
                  const courses = getCoursesFor(c.id);
                  const admins = getAdminsFor(c.id);
                  const peopleCount = getPeopleCountFor(c.id);
                  const active = c.active !== false;
                  const isOwn = c.id === ownCompany?.id;

                  return (
                    <tr key={c.id}>
                      <th scope="row">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          {c.name}
                          {isOwn && (
                            <Pill tone="new" sm>
                              yours
                            </Pill>
                          )}
                        </span>
                      </th>
                      <td>{admins.length ? admins.map((a) => a.name).join(', ') : <span className="tq-muted">None yet</span>}</td>
                      <td className="num">{peopleCount}</td>
                      <td>
                        {courses.length ? (
                          <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {courses.map((p) => (
                              <Pill key={p.id} tone={p.course?.state === 'live' ? 'good' : 'new'} sm>
                                {p.name}
                              </Pill>
                            ))}
                          </span>
                        ) : (
                          <span className="tq-muted">None yet</span>
                        )}
                      </td>
                      <td>{c.created_at ? dayjs(c.created_at).format('D MMM YYYY') : ''}</td>
                      <td>
                        <span title={isOwn ? 'Your own company cannot be turned off' : 'Off: nobody at this company can sign in'}>
                          <Switch checked={active} disabled={isOwn} label={`${c.name} active`} onChange={() => toggleActive(c)} />
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {!isOwn && (
                          <Button size="sm" onClick={() => setGiving(c)}>
                            Give a course
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {adding && (
        <NewCompanyModal
          onClose={() => setAdding(false)}
          onDone={handleNewCompanyDone}
        />
      )}
      {giving && <GiveCourseModal company={giving} products={products} onClose={() => setGiving(null)} onDone={() => {}} />}
      <PasswordPanel issued={issued} onDone={() => setIssued(null)} />
    </>
  );
}
