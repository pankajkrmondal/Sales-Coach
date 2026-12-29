import { useState } from 'react';
import { App, Modal } from 'antd';
import { Button, Field, PageHead, Pill, Switch, TBox } from '../../tq/ui.jsx';
import SampleDialog from './SampleDialog.jsx';

const COMPANIES = [
  { id: 1, name: 'Northwind', courses: [{ name: 'Acme Basics', learners: 12 }, { name: 'Acme Payroll', learners: 9 }], people: 24, admins: 'Ravi Menon', on: true },
  { id: 2, name: 'Contoso Retail', courses: [{ name: 'Acme Basics', learners: 31 }], people: 36, admins: 'Lena Fischer, Tom Reed', on: true },
  { id: 3, name: 'Fabrikam', courses: [], people: 1, admins: 'Priya Nair', on: true },
  { id: 4, name: 'Tailspin Travel', courses: [{ name: 'Acme Payroll', learners: 8 }], people: 11, admins: 'Omar Haddad', on: false },
];

function CoursesDialog({ company, onClose, onTake }) {
  return (
    <Modal
      title={`Courses of ${company.name}`}
      open
      onCancel={onClose}
      footer={
        <div className="smp-foot">
          <Button onClick={onClose}>Close</Button>
        </div>
      }
    >
      <div className="tq-panel">
        {company.courses.length ? (
          <ul className="tq-list">
            {company.courses.map((c) => (
              <li key={c.name} className="tq-li">
                <span className="tq-li-text">
                  <span className="tq-li-title">{c.name}</span>
                  <span className="tq-li-detail">{c.learners} learners</span>
                </span>
                <Button size="sm" onClick={() => onTake(c)} aria-label={`Take ${c.name} away`}>
                  Take away
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="tq-p">This company has no course yet.</p>
        )}
      </div>
    </Modal>
  );
}

function AddDialog({ onClose, onAdd }) {
  const [name, setName] = useState('');
  const [error, setError] = useState(null);
  const add = () => (name.trim() ? onAdd(name.trim()) : setError("Enter the company's name."));
  return (
    <SampleDialog title="Add a company" action="Add company" onClose={onClose} onConfirm={add}>
      <Field label="Company name" htmlFor="smp-name" error={error}>
        <input id="smp-name" className="tq-input" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!error} autoFocus />
      </Field>
    </SampleDialog>
  );
}

/** Samples 1 and 2: the Companies page, and its question before a course is taken away. */
export default function Companies({ openDialog }) {
  const { message } = App.useApp();
  const [companies, setCompanies] = useState(COMPANIES);
  // { type: add | courses | take | off, id, course }
  const [dialog, setDialog] = useState(openDialog ? { type: 'take', id: 1, course: COMPANIES[0].courses[0] } : null);
  const company = companies.find((c) => c.id === dialog?.id);
  const change = (id, patch) => setCompanies((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const close = () => setDialog(null);

  const turn = (c, on) => {
    if (!on) return setDialog({ type: 'off', id: c.id });
    change(c.id, { on: true });
    return message.success(`${c.name} is on. Its people can sign in again.`);
  };

  return (
    <>
      <PageHead
        title="Companies"
        sub="The companies that use TrainIQ, and the courses each one has."
        extra={
          <Button kind="primary" onClick={() => setDialog({ type: 'add' })}>
            Add a company
          </Button>
        }
      />
      <section className="tq-card" aria-label="Companies">
        <TBox
          label="Companies"
          minWidth={760}
          cols={[{ label: 'Company' }, { label: 'Courses' }, { label: 'People', num: true }, { label: 'Company Admins' }, { label: 'On or off' }, { label: 'Actions', hidden: true }]}
        >
          {companies.map((c) => (
            <tr key={c.id}>
              <th scope="row">{c.name}</th>
              <td>
                {c.courses.length ? (
                  <span className="smp-pills">
                    {c.courses.map((p) => (
                      <Pill key={p.name} sm>
                        {p.name}
                      </Pill>
                    ))}
                  </span>
                ) : (
                  <span className="tq-muted">None yet</span>
                )}
              </td>
              <td className="num">{c.people}</td>
              <td>{c.admins}</td>
              <td>
                <span className="tq-chips">
                  <Switch checked={c.on} label={`${c.name} is on`} onChange={(on) => turn(c, on)} />
                  {c.on ? 'On' : 'Off'}
                </span>
              </td>
              <td className="num">
                <Button size="sm" onClick={() => setDialog({ type: 'courses', id: c.id })} aria-label={`Courses of ${c.name}`}>
                  Courses
                </Button>
              </td>
            </tr>
          ))}
        </TBox>
      </section>

      {dialog?.type === 'add' && (
        <AddDialog
          onClose={close}
          onAdd={(name) => {
            setCompanies((cs) => [...cs, { id: Date.now(), name, courses: [], people: 0, admins: 'None yet', on: true }]);
            message.success(`${name} is added. Only you can see it until you give it a course.`);
            close();
          }}
        />
      )}
      {dialog?.type === 'courses' && <CoursesDialog company={company} onClose={close} onTake={(course) => setDialog({ type: 'take', id: company.id, course })} />}
      {dialog?.type === 'take' && (
        <SampleDialog
          title={`Take “${dialog.course.name}” away from ${company.name}?`}
          action="Take it away"
          danger
          onClose={close}
          onConfirm={() => {
            change(company.id, { courses: company.courses.filter((c) => c.name !== dialog.course.name) });
            message.success(`${company.name} no longer has ${dialog.course.name}.`);
            close();
          }}
        >
          <p className="tq-p">{dialog.course.learners} learners will no longer see this course.</p>
          <p className="tq-p">Their progress is kept. It comes back if you give the course again.</p>
        </SampleDialog>
      )}
      {dialog?.type === 'off' && (
        <SampleDialog
          title={`Turn off ${company.name}?`}
          action="Turn off"
          onClose={close}
          onConfirm={() => {
            change(company.id, { on: false });
            message.success(`${company.name} is off. Nobody there can sign in.`);
            close();
          }}
        >
          <p className="tq-p">Its {company.people} people cannot sign in until you turn it on again. Their progress is kept.</p>
        </SampleDialog>
      )}
    </>
  );
}
