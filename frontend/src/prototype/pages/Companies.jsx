import { useState } from 'react';
import dayjs from 'dayjs';
import { App, Modal } from 'antd';
import { useProto, productOf } from '../store.jsx';
import { PRODUCT_NAME, newRef } from '../data.js';
import { Button, Field, PageHead, Pill, Switch } from '../ui.jsx';
import { PasswordPanel, oneTimePassword } from './People.jsx';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function NewCompany({ onClose, onDone }) {
  const { state, act } = useProto();
  const [v, setV] = useState({ name: '', admin: '', email: '' });
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }));

  const submit = () => {
    const err = {};
    const name = v.name.trim();
    if (!name) err.name = 'Enter the company name.';
    else if (state.companies.some((c) => c.name.toLowerCase() === name.toLowerCase())) err.name = 'A company with this name is already here.';
    if (!v.admin.trim()) err.admin = 'Enter the name of their Company Admin.';
    if (!EMAIL.test(v.email.trim())) err.email = 'Enter a work email, such as name@company.com.';
    setErrors(err);
    if (Object.keys(err).length) return;
    const id = newRef();
    act('COMPANY_ADD', { id, name });
    act('PERSON_INVITE', { name: v.admin.trim(), email: v.email.trim(), company: id, role: 'company_admin', team: null });
    onDone({ company: name, admin: v.admin.trim(), email: v.email.trim() });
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
          <Button kind="primary" onClick={submit}>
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

function GiveCourse({ company, onClose }) {
  const { state, act } = useProto();
  const { message } = App.useApp();
  const [product, setProduct] = useState('');
  const available = state.products.filter((p) => !p.companies.includes(company.id));
  return (
    <Modal
      title={`Give ${company.name} a course`}
      open
      onCancel={onClose}
      destroyOnHidden
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            kind="primary"
            disabled={!product}
            onClick={() => {
              act('PRODUCT_ASSIGN', { productId: product, companyId: company.id });
              message.success(`${company.name} now has ${productOf(state, product).name}.`);
              onClose();
            }}
          >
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
                {p.step === 'live' ? '' : ' (not live yet)'}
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

/** Companies (Super Admin). No board: board blocks, with the real app's companies content. */
export default function Companies() {
  const { state, act } = useProto();
  const { message, modal } = App.useApp();
  const [adding, setAdding] = useState(false);
  const [giving, setGiving] = useState(null);
  const [issued, setIssued] = useState(null);

  const productsOf = (id) => state.products.filter((p) => p.companies.includes(id));
  const adminsOf = (id) => state.people.filter((p) => p.company === id && p.role === 'company_admin');

  const setActive = (c, on) => {
    if (on) {
      act('COMPANY_ACTIVE', { id: c.id, active: true });
      message.success(`${c.name} is on. Its people can sign in again.`);
      return;
    }
    modal.confirm({
      title: `Turn off ${c.name}?`,
      content: `Nobody at ${c.name} can sign in until you turn it on again. Their progress is kept.`,
      okText: 'Turn off',
      cancelText: 'Cancel',
      onOk: () => {
        act('COMPANY_ACTIVE', { id: c.id, active: false });
        message.success(`${c.name} is off.`);
      },
    });
  };

  return (
    <>
      <PageHead
        title="Companies"
        sub={`The companies that use ${PRODUCT_NAME}, and the courses each one has.`}
        extra={
          <Button kind="primary" onClick={() => setAdding(true)} style={{ alignSelf: 'flex-end' }}>
            New company
          </Button>
        }
      />

      <section className="tq-card" aria-label="Companies">
        <p className="tq-small">A company gets its own people, teams and courses. Its Company Admin manages them and sees their own people only.</p>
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
              {state.companies.map((c) => {
                const courses = productsOf(c.id);
                const admins = adminsOf(c.id);
                const active = c.active !== false;
                return (
                  <tr key={c.id}>
                    <th scope="row">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        {c.name}
                        {c.owner && (
                          <Pill tone="new" sm>
                            yours
                          </Pill>
                        )}
                      </span>
                    </th>
                    <td>{admins.length ? admins.map((a) => a.name).join(', ') : <span className="tq-muted">None yet</span>}</td>
                    <td className="num">{state.people.filter((p) => p.company === c.id).length}</td>
                    <td>
                      {courses.length ? (
                        <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {courses.map((p) => (
                            <Pill key={p.id} tone={p.step === 'live' ? 'good' : 'new'} sm>
                              {p.name}
                            </Pill>
                          ))}
                        </span>
                      ) : (
                        <span className="tq-muted">None yet</span>
                      )}
                    </td>
                    <td>{c.createdAt ? dayjs(c.createdAt).format('D MMM YYYY') : ''}</td>
                    <td>
                      <span title={c.owner ? 'Your own company cannot be turned off' : 'Off: nobody at this company can sign in'}>
                        <Switch checked={active} disabled={c.owner} label={`${c.name} active`} onChange={(on) => setActive(c, on)} />
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {!c.owner && (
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
      </section>

      {adding && (
        <NewCompany
          onClose={() => setAdding(false)}
          onDone={({ company, admin, email }) => {
            setAdding(false);
            setIssued({
              title: `${company} added`,
              text: `We emailed ${admin} at ${email} an invitation as Company Admin. If the email does not arrive, give them this one-time password.`,
              password: oneTimePassword(),
            });
          }}
        />
      )}
      {giving && <GiveCourse company={giving} onClose={() => setGiving(null)} />}
      <PasswordPanel issued={issued} onDone={() => setIssued(null)} />
    </>
  );
}
