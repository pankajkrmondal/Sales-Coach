import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { App, Modal } from 'antd';
import { useAuth } from '../../context/AuthContext.jsx';
import api from '../../services/api.js';
import { Avatar, BetaTag, Button, Field, PageHead, Pill, Seg, StagePill } from '../../tq/ui.jsx';
import { ROLE_LABEL, BETA_ROLES } from '../../tq/data.js';
import PasswordPanel from './PasswordPanel.jsx';
import InviteDialog from './InviteDialog.jsx';
import TeamDialog from './TeamDialog.jsx';
import PersonDialog from './PersonDialog.jsx';

const STATUS_TONE = { active: 'good', invited: 'warn', disabled: 'new' };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function RoleLabel({ role }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      {ROLE_LABEL[role]}
      {BETA_ROLES.includes(role) && <BetaTag />}
    </span>
  );
}

function getInvitedStatus(lastLoginAt) {
  return lastLoginAt ? 'active' : 'invited';
}

function getDisplayStatus(status) {
  if (status === 'disabled') return 'Turned off';
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export default function People() {
  const { user } = useAuth();
  const { message, modal } = App.useApp();
  const [params, setParams] = useSearchParams();
  const isSuper = user?.role === 'super_admin';

  const [tab, setTab] = useState(params.get('tab') === 'teams' ? 'teams' : 'people');
  const [company, setCompany] = useState(isSuper ? 'all' : user?.organization_id);
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');
  const search = params.get('q') ?? '';
  const [inviting, setInviting] = useState(false);
  const [making, setMaking] = useState(false);
  const [issued, setIssued] = useState(null);
  // G-01: the person being edited, and a counter that reloads the lists in place
  const [editing, setEditing] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);

  const [people, setPeople] = useState([]);
  const [teams, setTeams] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const setSearch = (q) => setParams(q ? { q } : {}, { replace: true });

  // Load people and teams
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const [peopleRes, teamsRes, companiesRes] = await Promise.all([
          api.get('/admin/users', {
            params: {
              orgId: company === 'all' ? 'all' : company,
              q: search || undefined,
              role: role === 'all' ? undefined : role,
              status: status === 'all' ? undefined : status,
            },
          }),
          api.get('/admin/teams', { params: { orgId: company === 'all' ? 'all' : company } }),
          isSuper ? api.get('/admin/companies') : Promise.resolve({ data: { companies: [] } }),
        ]);

        setPeople(peopleRes.data.users || []);
        setTeams(teamsRes.data.teams || []);
        if (isSuper) {
          setCompanies(companiesRes.data.companies || []);
        }
      } catch (err) {
        const apiError = err.response?.data?.error;
        setError(String(apiError?.message || (typeof apiError === 'string' ? apiError : '') || err.message));
        console.error('Error loading people/teams:', err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [company, role, status, search, isSuper, reloadKey]);

  const resetPassword = (p) =>
    modal.confirm({
      title: `Reset the password of ${p.name}?`,
      content: 'Their current password stops working. You get a one-time password to give them.',
      okText: 'Reset password',
      cancelText: 'Cancel',
      onOk: async () => {
        try {
          const res = await api.post(`/admin/users/${p.id}/reset-password`);
          setIssued({
            title: 'New one-time password',
            text: `Give this to ${p.name}. It works once.`,
            password: res.data.temporaryPassword,
          });
        } catch (err) {
          message.error('Failed to reset password');
        }
      },
    });

  const setOnOff = (p) => {
    const off = p.status !== 'disabled';
    modal.confirm({
      title: off ? `Turn off ${p.name}'s sign-in?` : `Turn on ${p.name}'s sign-in?`,
      content: off ? 'They cannot sign in until you turn it on again. Their progress is kept.' : 'They can sign in again with their password.',
      okText: off ? 'Turn off' : 'Turn on',
      cancelText: 'Cancel',
      onOk: async () => {
        try {
          await api.patch(`/admin/users/${p.id}`, { status: off ? 'disabled' : 'active' });
          message.success(off ? `${p.name} can no longer sign in.` : `${p.name} can sign in again.`);
          // Refresh people list
          const peopleRes = await api.get('/admin/users', {
            params: {
              orgId: company === 'all' ? 'all' : company,
              q: search || undefined,
              role: role === 'all' ? undefined : role,
              status: status === 'all' ? undefined : status,
            },
          });
          setPeople(peopleRes.data.users || []);
        } catch (err) {
          message.error('Failed to update user status');
        }
      },
    });
  };

  const resendInvite = (p) => {
    modal.confirm({
      title: `Send invitation to ${p.name} again?`,
      content: `We'll email ${p.name} at ${p.email}.`,
      okText: 'Send',
      cancelText: 'Cancel',
      onOk: async () => {
        try {
          const res = await api.post(`/admin/users/${p.id}/resend-invite`);
          if (res.data.inviteSent) {
            setIssued({
              title: 'Invitation sent',
              text: `We emailed ${p.name} at ${p.email}. If the email does not arrive, give them this one-time password.`,
              password: res.data.temporaryPassword,
            });
          } else {
            message.error('Could not send email, but here\'s the one-time password');
            setIssued({
              title: 'One-time password',
              text: `Give this to ${p.name}. It works once.`,
              password: res.data.temporaryPassword,
            });
          }
        } catch (err) {
          message.error('Failed to resend invitation');
        }
      },
    });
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
              <option value="active">Active</option>
              <option value="invited">Invited</option>
              <option value="disabled">Turned off</option>
            </select>
          </Field>
        </>
      )}
    </div>
  );

  const displayedPeople = people.map((p) => ({
    ...p,
    displayStatus: p.last_login_at ? p.status : 'invited',
  }));

  const userCompanyName = companies.find((c) => c.id === user?.organization_id)?.name || 'Your company';

  return (
    <>
      <PageHead
        title="People"
        sub={isSuper ? 'Everyone in every company, and their teams.' : `Everyone at ${userCompanyName}, and their teams.`}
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
              { key: 'people', label: `People (${displayedPeople.length})` },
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
                {displayedPeople.length === 0 ? (
                  <tr>
                    <td colSpan={isSuper ? 8 : 7} className="tq-empty">
                      {error ? `Could not load people: ${error}` : loading ? 'Loading…' : 'No users match.'}
                    </td>
                  </tr>
                ) : (
                  displayedPeople.map((p) => {
                    const self = p.id === user?.id;
                    const isInvited = p.displayStatus === 'invited';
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
                        {isSuper && <td>{companies.find((c) => c.id === p.organization_id)?.name}</td>}
                        <td>
                          <RoleLabel role={p.role} />
                        </td>
                        <td>
                          <Pill tone={STATUS_TONE[p.displayStatus]} sm>
                            {getDisplayStatus(p.displayStatus)}
                          </Pill>
                        </td>
                        {/* G-01: every course, not only the first. RETIRED:
                        <td>{p.programs?.length > 0 ? p.programs[0].name : <span className="tq-muted">None</span>}</td> */}
                        <td>{p.programs?.length > 0 ? p.programs.map((c) => c.name).join(', ') : <span className="tq-muted">None</span>}</td>
                        <td>{p.role === 'learner' ? <StagePill stage="learning" /> : <span className="tq-muted">Not a learner</span>}</td>
                        <td>{isInvited ? <span className="tq-muted">Never</span> : p.last_login_at ? new Date(p.last_login_at).toLocaleDateString() : <span className="tq-muted">Never</span>}</td>
                        <td>
                          <span style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                            {(p.canManage || self) && (
                              <Button size="sm" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`}>
                                Edit
                              </Button>
                            )}
                            {isInvited && (
                              <Button size="sm" onClick={() => resendInvite(p)}>
                                Send again
                              </Button>
                            )}
                            {p.displayStatus === 'active' && !self && (
                              <Button size="sm" onClick={() => resetPassword(p)} aria-label={`Reset password of ${p.name}`}>
                                Reset password
                              </Button>
                            )}
                            {p.displayStatus !== 'invited' && !self && (
                              <Button size="sm" onClick={() => setOnOff(p)} aria-label={`${p.displayStatus === 'disabled' ? 'Turn on' : 'Turn off'} ${p.name}`}>
                                {p.displayStatus === 'disabled' ? 'Turn on' : 'Turn off'}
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
                    const memberCount = t.teams?.length ?? 0;
                    return (
                      <tr key={t.id}>
                        <th scope="row">{t.name}</th>
                        {isSuper && <td>{companies.find((c) => c.id === t.organization_id)?.name}</td>}
                        <td>{t.course_name ?? ''}</td>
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
                        <td className="num">{memberCount}</td>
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
          companies={companies}
          userOrgId={user?.organization_id}
          onClose={() => setInviting(false)}
          onSent={({ name, email, password, inviteSent }) => {
            setInviting(false);
            setIssued({
              title: inviteSent ? 'Invitation sent' : 'One-time password',
              text: inviteSent
                ? `We emailed ${name} at ${email}. If the email does not arrive, give them this one-time password.`
                : `Could not send email. Give ${name} this one-time password.`,
              password,
            });
            // G-01: refresh the lists in place. RETIRED: the page reload closed the one-time password after 2 seconds.
            // setTimeout(() => {
            //   window.location.reload();
            // }, 2000);
            reload();
          }}
        />
      )}
      {/* G-01: the lists reload when the dialog closes, so a new team shows. RETIRED: onClose={() => setMaking(false)} */}
      {making && <TeamDialog open isSuper={isSuper} companies={companies} userOrgId={user?.organization_id} onClose={() => { setMaking(false); reload(); }} />}
      {editing && (
        <PersonDialog
          person={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
      <PasswordPanel issued={issued} onDone={() => setIssued(null)} />
    </>
  );
}
