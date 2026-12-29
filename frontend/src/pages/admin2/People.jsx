import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import { useAuth } from '../../context/AuthContext.jsx';
import api, { errorMessage } from '../../services/api.js';
import { Confirm } from '../../tq/Dialog.jsx';
import { Avatar, BetaTag, Button, Empty, Failed, Field, Loading, PageHead, Pill, Seg, StagePill } from '../../tq/ui.jsx';
import More from '../../tq/More.jsx';
import { ROLE_LABEL, BETA_ROLES, OVERVIEW_STAGE_PILL } from '../../tq/data.js';
import PasswordPanel from './PasswordPanel.jsx';
import InviteDialog from './InviteDialog.jsx';
import TeamDialog from './TeamDialog.jsx';
import PersonDialog from './PersonDialog.jsx';

const STATUS_TONE = { active: 'good', invited: 'warn', pending: 'warn', disabled: 'new' };
const STATUS_LABEL = { active: 'Active', invited: 'Invited', pending: 'Waiting for approval', disabled: 'Turned off' };
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** G-06: the stored status comes first. "Invited" is an active account that nobody has signed in to yet. */
const shownStatus = (p) => (p.status === 'active' && !p.last_login_at ? 'invited' : p.status);

function RoleLabel({ role }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      {ROLE_LABEL[role]}
      {BETA_ROLES.includes(role) && <BetaTag />}
    </span>
  );
}

/** A value that follows once it has not changed for a moment, so that typing does not send a request per key. */
function useSettled(value, ms = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

export default function People() {
  const { user } = useAuth();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const isSuper = user?.role === 'super_admin';

  const [tab, setTab] = useState(params.get('tab') === 'teams' ? 'teams' : 'people');
  const [company, setCompany] = useState(isSuper ? 'all' : user?.organization_id);
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState(params.get('status') === 'pending' ? 'pending' : 'all'); // ?status=pending: Home links to sign-ups that wait
  const search = params.get('q') ?? '';
  // The open dialog: { type: 'invite' | 'edit' | 'reset' | 'off' | 'resend' | 'team' | 'deleteTeam', person?, team? }
  const [dialog, setDialog] = useState(null);
  const [issued, setIssued] = useState(null);
  const close = () => setDialog(null);

  const q = useSettled(search.trim());
  // Each combination of filters has its own answer, so a late answer to an old search is never shown
  const peopleQ = useQuery({
    queryKey: ['people', 'list', company, q, role, status],
    queryFn: () =>
      api
        .get('/admin/users', {
          params: { orgId: company, q: q || undefined, role: role === 'all' ? undefined : role, status: status === 'all' ? undefined : status },
        })
        .then((r) => r.data.users || []),
    placeholderData: keepPreviousData,
  });
  const teamsQ = useQuery({
    queryKey: ['people', 'teams', company],
    queryFn: () => api.get('/admin/teams', { params: { orgId: company } }).then((r) => r.data.teams || []),
    placeholderData: keepPreviousData,
  });
  const companiesQ = useQuery({
    queryKey: ['admin-companies'],
    queryFn: () => api.get('/admin/companies').then((r) => r.data.companies || []),
    enabled: isSuper,
  });
  // The same request as Home, which works out the stage of every learner
  const orgId = isSuper && company !== 'all' ? company : undefined;
  const overviewQ = useQuery({
    queryKey: ['admin-overview', orgId || 'all'],
    queryFn: async () => (await api.get('/admin/overview', { params: orgId ? { orgId } : {} })).data,
    retry: false,
  });
  const people = peopleQ.data || [];
  const teams = teamsQ.data || [];
  const companies = companiesQ.data || [];
  const companyName = (id) => companies.find((c) => c.id === id)?.name;
  const stageOf = (p) => OVERVIEW_STAGE_PILL[overviewQ.data?.stageByUser?.[p.id]];

  const reload = () => ['people', 'admin-companies', 'admin-overview', 'access-options'].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
  const saved = () => {
    close();
    reload();
  };

  const setSearch = (q) => setParams(q ? { q } : {}, { replace: true });

  const setStatusOf = (p, next) =>
    api.patch(`/admin/users/${p.id}`, { status: next }).then(() => {
      message.success(next === 'disabled' ? `${p.name} can no longer sign in.` : `${p.name} can sign in again.`);
      saved();
    });

  // Turning on takes nothing away, so it asks nothing. A double click sends once.
  const turningOn = useRef(false);
  const turnOn = async (p) => {
    if (turningOn.current) return;
    turningOn.current = true;
    try {
      await setStatusOf(p, 'active');
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      turningOn.current = false;
    }
  };

  // 6B: a sign-up from before sign-up was turned off. It opens the app to one person, so it asks nothing.
  const approving = useRef(false);
  const approve = async (p) => {
    if (approving.current) return;
    approving.current = true;
    try {
      await api.post(`/admin/users/${p.id}/approve`);
      message.success(`${p.name} can sign in now.${p.programs?.length ? '' : ' They have no course yet: give them one with Edit.'}`, 5);
      saved();
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      approving.current = false;
    }
  };

  const resetPassword = async (p) => {
    const res = await api.post(`/admin/users/${p.id}/reset-password`);
    saved();
    setIssued({ title: 'New one-time password', text: `Give this to ${p.name}. It works once.`, password: res.data.temporaryPassword });
  };

  const showInvite = ({ name, email, password, inviteSent }) => {
    saved();
    setIssued({
      title: inviteSent ? 'Invitation sent' : 'One-time password',
      text: inviteSent
        ? `We emailed ${name} at ${email}. If the email does not arrive, give them this one-time password.`
        : `The email could not be sent. Give ${name} this one-time password.`,
      password,
    });
  };

  const resendInvite = async (p) => {
    const res = await api.post(`/admin/users/${p.id}/resend-invite`);
    showInvite({ name: p.name, email: p.email, password: res.data.temporaryPassword, inviteSent: res.data.inviteSent });
  };

  const filters = (
    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
      {isSuper && (
        <Field label="Company" htmlFor="f-company" sm>
          <select id="f-company" className="tq-select" style={{ width: 200 }} value={company} onChange={(e) => setCompany(e.target.value)}>
            <option value="all">All companies</option>
            {companies.map((c) => (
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
            <input id="f-q" className="tq-input" type="search" style={{ width: 200 }} placeholder="Name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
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
            <select id="f-status" className="tq-select" style={{ width: 190 }} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">Any status</option>
              <option value="signed_in">Active</option>
              <option value="invited">Invited</option>
              <option value="pending">Waiting for approval</option>
              <option value="disabled">Turned off</option>
            </select>
          </Field>
        </>
      )}
    </div>
  );

  const list = tab === 'people' ? peopleQ : teamsQ;
  const filtered = !!q || role !== 'all' || status !== 'all';
  const count = (query) => (query.data ? ` (${query.data.length})` : '');

  return (
    <>
      <PageHead
        title="People"
        sub={isSuper ? 'Everyone in every company, and their teams.' : `Everyone at ${user?.organization?.name || 'your company'}, and their teams.`}
        extra={
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignSelf: 'flex-end' }}>
            <Button onClick={() => setDialog({ type: 'team' })}>Make a team</Button>
            <Button kind="primary" onClick={() => setDialog({ type: 'invite' })}>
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
              { key: 'people', label: `People${count(peopleQ)}` },
              { key: 'teams', label: `Teams${count(teamsQ)}` },
            ]}
          />
        </div>

        {list.isError ? (
          <Failed title={tab === 'people' ? 'The people could not be loaded' : 'The teams could not be loaded'} onRetry={() => list.refetch()} retrying={list.isFetching}>
            {errorMessage(list.error)}
          </Failed>
        ) : list.isPending ? (
          <Loading />
        ) : tab === 'people' && !people.length ? (
          <Empty title={filtered ? 'Nobody matches' : 'Nobody here yet'}>
            {filtered ? 'Change the search or the filters to see more people.' : 'Invite people to give them a course.'}
          </Empty>
        ) : tab === 'teams' && !teams.length ? (
          <Empty title="No teams yet">Make a team to group people on one course and give them a manager.</Empty>
        ) : tab === 'people' ? (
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
                {people.map((p) => {
                  const self = p.id === user?.id;
                  const shown = shownStatus(p);
                  const stage = stageOf(p);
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
                      {isSuper && <td>{companyName(p.organization_id)}</td>}
                      <td>
                        <RoleLabel role={p.role} />
                      </td>
                      <td>
                        <Pill tone={STATUS_TONE[shown]} sm>
                          {STATUS_LABEL[shown]}
                        </Pill>
                        {shown === 'pending' && p.email_unverified && <span className="tq-li-detail" style={{ display: 'block' }}>Email not confirmed yet</span>}
                      </td>
                      {/* G-01: every course, not only the first. RETIRED:
                      <td>{p.programs?.length > 0 ? p.programs[0].name : <span className="tq-muted">None</span>}</td> */}
                      <td>{p.programs?.length > 0 ? p.programs.map((c) => c.name).join(', ') : <span className="tq-muted">None</span>}</td>
                      <td>{stage && p.role === 'learner' ? <StagePill stage={stage} /> : <span className="tq-muted">{p.role === 'learner' ? '–' : 'Not a learner'}</span>}</td>
                      <td>{p.last_login_at ? new Date(p.last_login_at).toLocaleDateString() : <span className="tq-muted">Never</span>}</td>
                      <td>
                        <span style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                          {p.canManage && shown === 'pending' && !p.email_unverified && (
                            <Button size="sm" onClick={() => approve(p)} aria-label={`Approve ${p.name}`}>
                              Approve
                            </Button>
                          )}
                          {(p.canManage || self) && (
                            <Button size="sm" onClick={() => setDialog({ type: 'edit', person: p })} aria-label={`Edit ${p.name}`}>
                              Edit
                            </Button>
                          )}
                          {p.canManage && shown === 'disabled' && (
                            <Button size="sm" onClick={() => turnOn(p)} aria-label={`Turn on ${p.name}`}>
                              Turn on
                            </Button>
                          )}
                          {/* D6 (29 Dec 2026): what is rare is under More */}
                          {p.canManage && shown !== 'disabled' && (
                            <More
                              name={p.name}
                              items={[
                                shown === 'invited' && { key: 'resend', label: 'Send the invitation again', onClick: () => setDialog({ type: 'resend', person: p }) },
                                shown === 'active' && { key: 'reset', label: 'Reset password', onClick: () => setDialog({ type: 'reset', person: p }) },
                                { key: 'off', label: 'Turn off', onClick: () => setDialog({ type: 'off', person: p }) },
                              ]}
                            />
                          )}
                        </span>
                      </td>
                    </tr>
                  );
                })}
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
                  <th scope="col">
                    <span className="tq-sr">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {teams.map((t) => (
                  <tr key={t.id}>
                    <th scope="row">{t.name}</th>
                    {isSuper && <td>{companyName(t.organization_id)}</td>}
                    <td>{t.course_name || <span className="tq-muted">None</span>}</td>
                    <td>
                      {t.managers?.length ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          {t.managers.map((m) => m.name).join(', ')}
                          <BetaTag />
                        </span>
                      ) : (
                        <span className="tq-muted">None</span>
                      )}
                    </td>
                    <td className="num">{t.members?.length ?? 0}</td>
                    <td>
                      <span style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        <Button size="sm" onClick={() => setDialog({ type: 'team', team: t })} aria-label={`Edit ${t.name}`}>
                          Edit
                        </Button>
                        <Button size="sm" onClick={() => setDialog({ type: 'deleteTeam', team: t })} aria-label={`Delete ${t.name}`}>
                          Delete
                        </Button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {dialog?.type === 'invite' && <InviteDialog open isSuper={isSuper} companies={companies} userOrgId={user?.organization_id} onClose={close} onSent={showInvite} />}
      {dialog?.type === 'team' && (
        <TeamDialog team={dialog.team} isSuper={isSuper} companies={companies} userOrgId={user?.organization_id} onClose={close} onSaved={saved} />
      )}
      {dialog?.type === 'edit' && <PersonDialog person={dialog.person} onClose={close} onSaved={saved} />}
      {dialog?.type === 'reset' && (
        <Confirm
          title={`Reset the password of ${dialog.person.name}?`}
          action="Reset password"
          onClose={close}
          onAction={() => resetPassword(dialog.person)}
          affected="Their current password stops working and they are signed out. You get a one-time password to give them."
          kept="Their progress is kept."
        />
      )}
      {dialog?.type === 'resend' && (
        <Confirm
          title={`Send the invitation to ${dialog.person.name} again?`}
          action="Send again"
          onClose={close}
          onAction={() => resendInvite(dialog.person)}
          affected={`We email ${dialog.person.email} a new one-time password. The earlier one stops working.`}
        />
      )}
      {dialog?.type === 'off' && (
        <Confirm
          title={`Turn off ${dialog.person.name}?`}
          action="Turn off"
          onClose={close}
          onAction={() => setStatusOf(dialog.person, 'disabled')}
          affected={`${dialog.person.name} cannot sign in until you turn them on again.`}
          kept="Their progress is kept."
        />
      )}
      {dialog?.type === 'deleteTeam' && (
        <Confirm
          title={`Delete the team ${dialog.team.name}?`}
          action="Delete team"
          danger
          onClose={close}
          onAction={() =>
            api.delete(`/admin/teams/${dialog.team.id}`).then(() => {
              message.success(`Team "${dialog.team.name}" is deleted.`);
              saved();
            })
          }
          affected={`${plural(dialog.team.members?.length ?? 0, 'member')} and ${plural(dialog.team.managers?.length ?? 0, 'manager')} will no longer be in this team. This cannot be undone.`}
          kept="The people stay, with their courses and progress."
        />
      )}
      <PasswordPanel issued={issued} onDone={() => setIssued(null)} />
    </>
  );
}
