import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { App, Modal } from 'antd';
import { useProto, companyName, productOf } from '../store.jsx';
import { BETA_ROLES, ROLE_LABEL } from '../data.js';
import { Avatar, BetaTag, Button, Field, PageHead, Pill, Seg, StagePill } from '../ui.jsx';
import { personStage } from '../selectors.js';

const STATUS_TONE = { Active: 'good', Invited: 'warn', Disabled: 'new' };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function RoleLabel({ role }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      {ROLE_LABEL[role]}
      {BETA_ROLES.includes(role) && <BetaTag />}
    </span>
  );
}

export function oneTimePassword() {
  const part = () => Math.random().toString(36).slice(2, 6);
  return `${part()}-${part()}`;
}

/** The one-time password, shown once, with a copy button (as in the real app). */
export function PasswordPanel({ issued, onDone }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(issued.password);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <Modal
      title={issued?.title}
      open={!!issued}
      onCancel={onDone}
      footer={
        <Button kind="primary" onClick={onDone}>
          Done
        </Button>
      }
    >
      {issued && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p className="tq-p">{issued.text}</p>
          <div className="tq-box" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, background: '#F9F7FE' }}>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span className="tq-eyebrow">One-time password · shown only once</span>
              <span className="tq-mono" style={{ fontSize: 20, fontWeight: 600, letterSpacing: '0.04em' }}>
                {issued.password}
              </span>
            </span>
            <Button size="sm" icon="copy" onClick={copy}>
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
          <p className="tq-small">They choose their own password when they first sign in.</p>
        </div>
      )}
    </Modal>
  );
}

function InviteDialog({ open, onClose, onSent, isSuper, me }) {
  const { state, act } = useProto();
  const [v, setV] = useState({ name: '', email: '', company: isSuper ? '' : me.company, role: 'learner', team: '' });
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value, ...(k === 'company' ? { team: '' } : {}) }));
  const teams = state.teams.filter((t) => t.company === v.company);

  const submit = () => {
    const err = {};
    if (!v.name.trim()) err.name = 'Enter their name.';
    if (!EMAIL.test(v.email.trim())) err.email = 'Enter a work email, such as name@company.com.';
    if (!v.company) err.company = 'Choose a company.';
    setErrors(err);
    if (Object.keys(err).length) return;
    act('PERSON_INVITE', { name: v.name.trim(), email: v.email.trim(), company: v.company, role: v.role, team: v.team || null });
    onSent({ name: v.name.trim(), email: v.email.trim() });
  };

  return (
    <Modal
      title="Invite people"
      open={open}
      onCancel={onClose}
      destroyOnHidden
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button kind="primary" onClick={submit}>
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
              {state.companies.map((c) => (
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
        <Field label="Team" htmlFor="inv-team" optional>
          <select id="inv-team" className="tq-select" value={v.team} onChange={set('team')} disabled={!v.company}>
            <option value="">{v.company ? 'No team' : 'Choose the company first'}</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </Modal>
  );
}

function TeamDialog({ open, onClose, isSuper, me }) {
  const { state, act } = useProto();
  const { message } = App.useApp();
  const [v, setV] = useState({ name: '', company: isSuper ? '' : me.company, product: '', members: [] });
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value, ...(k === 'company' ? { product: '', members: [] } : {}) }));
  const products = state.products.filter((p) => v.company && p.companies.includes(v.company));
  const people = state.people.filter((p) => p.company === v.company && ['learner', 'sales_manager'].includes(p.role));
  const toggle = (id) => setV((x) => ({ ...x, members: x.members.includes(id) ? x.members.filter((m) => m !== id) : [...x.members, id] }));

  const submit = () => {
    const err = {};
    if (!v.name.trim()) err.name = 'Enter a team name.';
    if (!v.company) err.company = 'Choose a company.';
    if (!v.product) err.product = 'Choose a course.';
    setErrors(err);
    if (Object.keys(err).length) return;
    act('TEAM_CREATE', { name: v.name.trim(), company: v.company, product: v.product, members: v.members });
    message.success(`Team "${v.name.trim()}" made.`);
    onClose();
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
          <Button kind="primary" onClick={submit}>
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
              {state.companies.map((c) => (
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

/** People and teams. No board: built from the board blocks, with the real app's user and team admin content. */
export default function People() {
  const { state, act, me } = useProto();
  const { message, modal } = App.useApp();
  const [params, setParams] = useSearchParams();
  const isSuper = state.role === 'super_admin';
  const [tab, setTab] = useState(params.get('tab') === 'teams' ? 'teams' : 'people');
  const [company, setCompany] = useState(isSuper ? 'all' : me.company);
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');
  const search = params.get('q') ?? '';
  const [inviting, setInviting] = useState(false);
  const [making, setMaking] = useState(false);
  const [issued, setIssued] = useState(null);

  const setSearch = (q) => setParams(q ? { q } : {}, { replace: true });
  const inScope = (c) => (company === 'all' ? true : c === company);
  const q = search.trim().toLowerCase();
  const people = state.people.filter(
    (p) =>
      inScope(p.company) &&
      (role === 'all' || p.role === role) &&
      (status === 'all' || p.status === status) &&
      (!q || p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)),
  );
  const teams = state.teams.filter((t) => inScope(t.company));
  const teamOf = (id) => state.teams.find((t) => t.id === id);

  const resetPassword = (p) =>
    modal.confirm({
      title: `Reset the password of ${p.name}?`,
      content: 'Their current password stops working. You get a one-time password to give them.',
      okText: 'Reset password',
      cancelText: 'Cancel',
      onOk: () => {
        act('PASSWORD_RESET', { id: p.id });
        setIssued({ title: 'New one-time password', text: `Give this to ${p.name}. It works once.`, password: oneTimePassword() });
      },
    });

  const setOnOff = (p) => {
    const off = p.status !== 'Disabled';
    modal.confirm({
      title: off ? `Turn off ${p.name}'s sign-in?` : `Turn on ${p.name}'s sign-in?`,
      content: off ? 'They cannot sign in until you turn it on again. Their progress is kept.' : 'They can sign in again with their password.',
      okText: off ? 'Turn off' : 'Turn on',
      cancelText: 'Cancel',
      onOk: () => {
        act('PERSON_STATUS', { id: p.id, status: off ? 'Disabled' : 'Active' });
        message.success(off ? `${p.name} can no longer sign in.` : `${p.name} can sign in again.`);
      },
    });
  };

  const filters = (
    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
      {isSuper && (
        <Field label="Company" htmlFor="f-company" sm>
          <select id="f-company" className="tq-select" style={{ width: 200 }} value={company} onChange={(e) => setCompany(e.target.value)}>
            <option value="all">All companies</option>
            {state.companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      {tab === 'people' && (
        <>
          <Field label="Search" htmlFor="f-q" sm>
            <input id="f-q" className="tq-input" type="search" style={{ width: 240 }} placeholder="Name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
          </Field>
          <Field label="Role" htmlFor="f-role" sm>
            <select id="f-role" className="tq-select" style={{ width: 180 }} value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="all">Any role</option>
              {Object.entries(ROLE_LABEL).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                  {BETA_ROLES.includes(k) ? ' (Beta)' : ''}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Status" htmlFor="f-status" sm>
            <select id="f-status" className="tq-select" style={{ width: 150 }} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">Any status</option>
              <option value="Active">Active</option>
              <option value="Invited">Invited</option>
              <option value="Disabled">Turned off</option>
            </select>
          </Field>
        </>
      )}
    </div>
  );

  return (
    <>
      <PageHead
        title="People"
        sub={isSuper ? 'Everyone in every company, and their teams.' : `Everyone at ${companyName(state, me.company)}, and their teams.`}
        extra={
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignSelf: 'flex-end' }}>
            <Button onClick={() => setMaking(true)}>Make a team</Button>
            <Button kind="primary" onClick={() => setInviting(true)}>
              Invite people
            </Button>
          </div>
        }
      />

      <section className="tq-card" aria-label={tab === 'people' ? 'People' : 'Teams'}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
          {filters}
          <Seg
            label="Show"
            value={tab}
            onChange={setTab}
            items={[
              { key: 'people', label: `People (${people.length})` },
              { key: 'teams', label: `Teams (${teams.length})` },
            ]}
          />
        </div>

        {tab === 'people' ? (
          <div className="tq-table-wrap">
            <table className="tq-table">
              <thead>
                <tr>
                  <th scope="col">User</th>
                  {isSuper && <th scope="col">Company</th>}
                  <th scope="col">Role</th>
                  <th scope="col">Status</th>
                  <th scope="col">Course</th>
                  <th scope="col">Stage</th>
                  <th scope="col">Last sign-in</th>
                  <th scope="col">
                    <span className="tq-sr">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {people.length === 0 ? (
                  <tr>
                    <td colSpan={isSuper ? 8 : 7} className="tq-empty">
                      No users match.
                    </td>
                  </tr>
                ) : (
                  people.map((p) => {
                    const team = teamOf(p.team);
                    const course = team ? productOf(state, team.product)?.name : state.products.find((x) => x.step === 'live' && x.companies.includes(p.company) && p.role === 'learner')?.name;
                    const self = p.id === me.id;
                    const stage = personStage(state, p);
                    return (
                      <tr key={p.id}>
                        <td>
                          <span className="tq-who">
                            <Avatar name={p.name} />
                            <span className="tq-li-text">
                              <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                                {p.name}
                                {self && (
                                  <Pill tone="new" sm>
                                    you
                                  </Pill>
                                )}
                              </span>
                              <span className="tq-li-detail">{p.email}</span>
                            </span>
                          </span>
                        </td>
                        {isSuper && <td>{companyName(state, p.company)}</td>}
                        <td>
                          <RoleLabel role={p.role} />
                        </td>
                        <td>
                          <Pill tone={STATUS_TONE[p.status]} sm>
                            {p.status === 'Disabled' ? 'Turned off' : p.status}
                          </Pill>
                        </td>
                        <td>{course ?? <span className="tq-muted">None</span>}</td>
                        <td>{stage ? <StagePill stage={stage} /> : <span className="tq-muted">Not a learner</span>}</td>
                        <td>{p.status === 'Invited' ? <span className="tq-muted">Never</span> : p.lastActive}</td>
                        <td>
                          <span style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                            {p.status === 'Invited' && (
                              <Button
                                size="sm"
                                onClick={() => {
                                  act('INVITE_RESEND', { id: p.id });
                                  message.success(`Invitation sent to ${p.name} again.`);
                                }}
                              >
                                Send again
                              </Button>
                            )}
                            {p.status === 'Active' && !self && (
                              <Button size="sm" onClick={() => resetPassword(p)} aria-label={`Reset password of ${p.name}`}>
                                Reset password
                              </Button>
                            )}
                            {p.status !== 'Invited' && !self && (
                              <Button size="sm" onClick={() => setOnOff(p)} aria-label={`${p.status === 'Disabled' ? 'Turn on' : 'Turn off'} ${p.name}`}>
                                {p.status === 'Disabled' ? 'Turn on' : 'Turn off'}
                              </Button>
                            )}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="tq-table-wrap">
            <table className="tq-table">
              <thead>
                <tr>
                  <th scope="col">Team</th>
                  {isSuper && <th scope="col">Company</th>}
                  <th scope="col">Course</th>
                  <th scope="col">Managers</th>
                  <th scope="col" className="num">
                    Members
                  </th>
                </tr>
              </thead>
              <tbody>
                {teams.length === 0 ? (
                  <tr>
                    <td colSpan={isSuper ? 5 : 4} className="tq-empty">
                      No teams yet. Make one to give a group of people the same course.
                    </td>
                  </tr>
                ) : (
                  teams.map((t) => {
                    const inTeam = state.people.filter((p) => p.team === t.id);
                    const managers = inTeam.filter((p) => p.role === 'sales_manager');
                    return (
                      <tr key={t.id}>
                        <th scope="row">{t.name}</th>
                        {isSuper && <td>{companyName(state, t.company)}</td>}
                        <td>{productOf(state, t.product)?.name ?? ''}</td>
                        <td>
                          {managers.length ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              {managers.map((m) => m.name).join(', ')}
                              <BetaTag />
                            </span>
                          ) : (
                            <span className="tq-muted">None</span>
                          )}
                        </td>
                        <td className="num">{inTeam.length - managers.length}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {inviting && (
        <InviteDialog
          open
          isSuper={isSuper}
          me={me}
          onClose={() => setInviting(false)}
          onSent={({ name, email }) => {
            setInviting(false);
            setIssued({
              title: 'Invitation sent',
              text: `We emailed ${name} at ${email}. If the email does not arrive, give them this one-time password.`,
              password: oneTimePassword(),
            });
          }}
        />
      )}
      {making && <TeamDialog open isSuper={isSuper} me={me} onClose={() => setMaking(false)} />}
      <PasswordPanel issued={issued} onDone={() => setIssued(null)} />
    </>
  );
}
