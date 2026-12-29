import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import { useAuth } from '../../context/AuthContext.jsx';
import api, { errorMessage } from '../../services/api.js';
import Dialog, { Confirm } from '../../tq/Dialog.jsx';
import { BRAND_NAME } from '../../tq/brand.js';
import { Button, Empty, Failed, Field, Loading, PageHead, Pill, Switch, TBox } from '../../tq/ui.jsx';
import PasswordPanel from './PasswordPanel.jsx';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isOn = (c) => c.status !== 'disabled';
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const nameProblem = (name) => (name.trim().length < 2 ? 'Enter the company name, at least 2 letters.' : null);
/** The companies to send for a course. The server always keeps the owner, so it is left out. */
const others = (product) => (product.companies || []).filter((x) => !x.owner).map((x) => x.id);

/** P5: what happened after a course was given. The emails go out in the background. */
const givenText = (company, product, { enrolled = 0, invited = 0 } = {}) =>
  [
    `${company.name} now has ${product.name}.`,
    enrolled > 0 && `${plural(enrolled, 'learner')} enrolled.`,
    invited > 0 && `${plural(invited, 'email')} on the way.`,
  ]
    .filter(Boolean)
    .join(' ');

function AddDialog({ onClose, onAdded }) {
  const [v, setV] = useState({ name: '', admin: '', email: '' });
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }));

  const add = () => {
    const err = {};
    if (nameProblem(v.name)) err.name = nameProblem(v.name);
    if (v.admin.trim().length < 2) err.admin = 'Enter the name of their Company Admin.';
    if (!EMAIL.test(v.email.trim())) err.email = 'Enter a work email, such as name@company.com.';
    setErrors(err);
    if (Object.keys(err).length) return undefined;
    return api.post('/admin/companies', { name: v.name.trim(), admin: { name: v.admin.trim(), email: v.email.trim() } }).then((res) => onAdded(res.data));
  };

  return (
    <Dialog title="Add a company" action="Add company" onAction={add} onClose={onClose} dirty={!!(v.name || v.admin || v.email)}>
      <Field label="Company name" htmlFor="co-name" error={errors.name}>
        <input id="co-name" className="tq-input" value={v.name} onChange={set('name')} maxLength={200} autoFocus />
      </Field>
      <p className="tq-small">Their first Company Admin. They invite everyone else at the company.</p>
      <Field label="Company Admin's name" htmlFor="co-admin" error={errors.admin}>
        <input id="co-admin" className="tq-input" value={v.admin} onChange={set('admin')} maxLength={200} />
      </Field>
      <Field label="Company Admin's work email" htmlFor="co-email" error={errors.email}>
        <input id="co-email" className="tq-input" type="email" value={v.email} onChange={set('email')} maxLength={255} />
      </Field>
    </Dialog>
  );
}

function RenameDialog({ company, onClose, onSaved }) {
  const [name, setName] = useState(company.name);
  const [error, setError] = useState(null);
  const changed = name.trim() !== company.name;

  const save = () => {
    const problem = nameProblem(name);
    setError(problem);
    if (problem) return undefined;
    return api.patch(`/admin/companies/${company.id}`, { name: name.trim() }).then(() => onSaved(name.trim()));
  };

  return (
    <Dialog title={`Rename ${company.name}`} action="Save" onAction={save} onClose={onClose} disabled={!changed} dirty={changed}>
      <Field label="Company name" htmlFor="co-rename" error={error}>
        <input id="co-rename" className="tq-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} autoFocus />
      </Field>
    </Dialog>
  );
}

/** The company's courses, each with "Take away", and "Give a course" below. */
function CoursesDialog({ company, courses, onClose, onGive, onTake }) {
  return (
    <Dialog title={`Courses of ${company.name}`} onClose={onClose} extra={<Button kind="primary" onClick={onGive}>Give a course</Button>}>
      {courses.length ? (
        <ul className="tq-list">
          {courses.map((p) => {
            const owns = p.owner?.id === company.id;
            return (
              <li key={p.id} className="tq-li">
                <span className="tq-li-text">
                  <span className="tq-li-title">{p.name}</span>
                  <span className="tq-li-detail">
                    {plural(company.learners?.[p.id] || 0, 'learner')}
                    {p.status === 'published' ? '' : ' · not live yet'}
                    {owns ? ' · belongs to this company, so it cannot be taken away' : ''}
                  </span>
                </span>
                {!owns && (
                  <Button size="sm" onClick={() => onTake(p)} aria-label={`Take ${p.name} away`}>
                    Take away
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="tq-p">This company has no course yet.</p>
      )}
    </Dialog>
  );
}

function GiveDialog({ company, products, onClose, onGiven }) {
  const [id, setId] = useState('');
  const [enrol, setEnrol] = useState(false);
  const available = products.filter((p) => !p.companies?.some((c) => c.id === company.id));
  const title = `Give ${company.name} a course`;

  if (!available.length) {
    return (
      <Dialog title={title} onClose={onClose}>
        <p className="tq-p">{products.length ? 'This company already has every course.' : 'There is no course yet. Add a product first.'}</p>
      </Dialog>
    );
  }
  const chosen = available.find((p) => p.id === id);
  const live = chosen?.status === 'published';
  // P5: a live course can start for the company's learners at once. A company that is off gets no emails.
  const canEnrol = live && isOn(company) && company.active_learners > 0;
  const give = () =>
    api
      .put(`/admin/products/${id}/companies`, { organizationIds: [...others(chosen), company.id], ...(canEnrol && enrol ? { enrolOrganizationIds: [company.id] } : {}) })
      .then((res) => onGiven(chosen, res.data));
  return (
    <Dialog title={title} action="Give access" onAction={give} onClose={onClose} disabled={!id}>
      <Field label="Course" htmlFor="give-course" help={chosen && !live ? 'Their learners are enrolled when the course goes live.' : 'Their Company Admin then invites their people to it.'}>
        <select id="give-course" className="tq-select" value={id} onChange={(e) => setId(e.target.value)}>
          <option value="">Choose a course</option>
          {available.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.status === 'published' ? '' : ' (not live yet)'}
            </option>
          ))}
        </select>
      </Field>
      {canEnrol && (
        <div className="tq-checks">
          <label>
            <input type="checkbox" checked={enrol} onChange={(e) => setEnrol(e.target.checked)} />
            Enrol their {plural(company.active_learners, 'learner')} now and tell them by email
          </label>
        </div>
      )}
    </Dialog>
  );
}

const COLS = [{ label: 'Company' }, { label: 'Courses' }, { label: 'People', num: true }, { label: 'Company Admins' }, { label: 'On or off' }, { label: 'Actions', hidden: true }];

/**
 * F-08, G-06 package 2A: the companies and their courses, for the Super Admin. Laid out as the approved sample.
 * The two lists share their query keys with Home, the Activity log and Products, so those pages follow a change here.
 */
export default function Companies() {
  const { user } = useAuth();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState(null); // { type: add | rename | courses | give | take | off, id, product }
  const [issued, setIssued] = useState(null);
  const [turningOn, setTurningOn] = useState(null);

  const companiesQuery = useQuery({ queryKey: ['admin-companies'], queryFn: () => api.get('/admin/companies').then((r) => r.data.companies || []) });
  const productsQuery = useQuery({ queryKey: ['admin-products'], queryFn: () => api.get('/admin/products').then((r) => r.data.products || []) });
  const companies = companiesQuery.data || [];
  const products = productsQuery.data || [];
  const failed = [companiesQuery, productsQuery].filter((q) => q.isError && !q.data);

  const coursesOf = (c) => products.filter((p) => p.companies?.some((x) => x.id === c.id));
  const company = companies.find((c) => c.id === dialog?.id);
  const close = () => setDialog(null);
  const reload = () => Promise.all(['admin-companies', 'admin-products'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
  /** After a change: the dialog closes, the lists load again, and one line says what happened. */
  const changed = (text) => {
    close();
    reload();
    message.success(text);
  };

  const added = ({ company: made, adminEmail, temporaryPassword }) => {
    close();
    reload();
    setIssued({
      title: `${made.name} is added`,
      text: `No email was sent. Give this one-time password to their Company Admin, who signs in as ${adminEmail}.`,
      password: temporaryPassword,
    });
  };

  const turn = async (c) => {
    if (isOn(c)) return setDialog({ type: 'off', id: c.id });
    setTurningOn(c.id);
    try {
      await api.patch(`/admin/companies/${c.id}`, { status: 'active' });
      await reload();
      return message.success(`${c.name} is on. Its people can sign in again.`);
    } catch (err) {
      return message.error(errorMessage(err));
    } finally {
      setTurningOn(null);
    }
  };

  let content;
  if (failed.length) {
    content = (
      <Failed title="The companies could not be loaded" onRetry={() => failed.forEach((q) => q.refetch())} retrying={failed.some((q) => q.isFetching)}>
        {errorMessage(failed[0].error)}
      </Failed>
    );
  } else if (companiesQuery.isPending || productsQuery.isPending) content = <Loading>Loading the companies</Loading>;
  else if (!companies.length) content = <Empty title="No companies yet">Add a company to give it people and courses.</Empty>;
  else {
    content = (
      <TBox label="Companies" minWidth={760} cols={COLS}>
        {companies.map((c) => {
          const courses = coursesOf(c);
          const own = c.id === user?.organization_id;
          return (
            <tr key={c.id}>
              <th scope="row">{c.name}</th>
              <td>
                {courses.length ? (
                  <span className="tq-chips">
                    {courses.map((p) => (
                      <Pill key={p.id} sm>
                        {p.name}
                      </Pill>
                    ))}
                  </span>
                ) : (
                  <span className="tq-muted">None yet</span>
                )}
              </td>
              <td className="num">{c.users}</td>
              <td>{c.admins?.length ? c.admins.map((a) => a.name).join(', ') : <span className="tq-muted">None yet</span>}</td>
              <td>
                <span className="tq-chips">
                  <Switch checked={isOn(c)} disabled={own || turningOn === c.id} label={`${c.name} is on`} onChange={() => turn(c)} />
                  {isOn(c) ? 'On' : 'Off'}
                </span>
                {own && <p className="tq-help">Your own company stays on</p>}
              </td>
              <td className="num">
                <span className="tq-row-actions">
                  <Button size="sm" onClick={() => setDialog({ type: 'rename', id: c.id })} aria-label={`Rename ${c.name}`}>
                    Rename
                  </Button>
                  <Button size="sm" onClick={() => setDialog({ type: 'courses', id: c.id })} aria-label={`Courses of ${c.name}`}>
                    Courses
                  </Button>
                </span>
              </td>
            </tr>
          );
        })}
      </TBox>
    );
  }

  return (
    <>
      <PageHead
        title="Companies"
        sub={`The companies that use ${BRAND_NAME}, and the courses each one has.`}
        extra={
          <Button kind="primary" onClick={() => setDialog({ type: 'add' })}>
            Add a company
          </Button>
        }
      />
      <section className="tq-card" aria-label="Companies">
        {content}
      </section>

      {dialog?.type === 'add' && <AddDialog onClose={close} onAdded={added} />}
      {company && dialog.type === 'rename' && <RenameDialog company={company} onClose={close} onSaved={(name) => changed(`The company is now called ${name}.`)} />}
      {company && dialog.type === 'courses' && (
        <CoursesDialog
          company={company}
          courses={coursesOf(company)}
          onClose={close}
          onGive={() => setDialog({ type: 'give', id: company.id })}
          onTake={(product) => setDialog({ type: 'take', id: company.id, product })}
        />
      )}
      {company && dialog.type === 'give' && <GiveDialog company={company} products={products} onClose={close} onGiven={(p, done) => changed(givenText(company, p, done))} />}
      {company && dialog.type === 'take' && (
        <Confirm
          title={`Take “${dialog.product.name}” away from ${company.name}?`}
          action="Take it away"
          danger
          onClose={close}
          onAction={async () => {
            await api.put(`/admin/products/${dialog.product.id}/companies`, { organizationIds: others(dialog.product).filter((id) => id !== company.id) });
            changed(`${company.name} no longer has ${dialog.product.name}.`);
          }}
          affected={`${plural(company.learners?.[dialog.product.id] || 0, 'learner')} will no longer see this course.`}
          kept="Their progress is kept. It comes back if you give the course again."
        />
      )}
      {company && dialog.type === 'off' && (
        <Confirm
          title={`Turn off ${company.name}?`}
          action="Turn off"
          onClose={close}
          onAction={async () => {
            await api.patch(`/admin/companies/${company.id}`, { status: 'disabled' });
            changed(`${company.name} is off. Nobody there can sign in.`);
          }}
          affected={`Its ${plural(company.users, 'person', 'people')} cannot sign in until you turn it on again.`}
          kept="Their progress is kept."
        />
      )}
      <PasswordPanel issued={issued} onDone={() => setIssued(null)} />
    </>
  );
}
