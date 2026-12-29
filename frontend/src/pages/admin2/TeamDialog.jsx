/**
 * Make or edit a team: name, course, managers and members. With `team` it edits that team, and the company is fixed.
 * G-06 (item 18): every course open to the company can be chosen, not only a product it owns, and managers are set here.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { App } from 'antd';
import Dialog from '../../tq/Dialog.jsx';
import { Field } from '../../tq/ui.jsx';
import api from '../../services/api.js';
import { CheckList, TEAM_ROLES, useAccessOptions } from './peopleOptions.jsx';

const ids = (list) => (list || []).map((x) => x.id);
const NOTE = { disabled: 'turned off', pending: 'waiting for approval' };
const personItem = (p) => ({ id: p.id, name: p.name, note: [p.email, NOTE[p.status]].filter(Boolean).join(' · ') });

/** One choice per product, plus the team's own course when the company has lost it. */
function courseChoices(programs = [], team) {
  const choices = new Map();
  programs.forEach((c) => {
    if (!choices.has(c.product_id)) choices.set(c.product_id, `${c.product_name || c.name}${c.live === false ? ' (not live yet)' : ''}`);
  });
  if (team?.product_id && !choices.has(team.product_id)) choices.set(team.product_id, `${team.course_name} (no longer open to this company)`);
  return [...choices];
}

export default function TeamDialog({ team, isSuper, companies, userOrgId, onClose, onSaved }) {
  const { message } = App.useApp();
  const [first] = useState({
    name: team?.name || '',
    company: team?.organization_id || userOrgId || '',
    product: team?.product_id || '',
    managers: ids(team?.managers),
    members: ids(team?.members),
  });
  const [v, setV] = useState(first);
  const [errors, setErrors] = useState({});

  const options = useAccessOptions(v.company);
  const peopleQ = useQuery({
    queryKey: ['people', 'team', v.company],
    queryFn: () => api.get('/admin/users', { params: { orgId: v.company } }).then((r) => r.data.users || []),
    enabled: !!v.company,
  });
  const courses = v.company ? courseChoices(options.data?.programs, team) : [];

  // The people in the team are always in the list, so nobody is taken out unseen
  const found = peopleQ.data || [];
  const people = [...found, ...[...(team?.managers || []), ...(team?.members || [])].filter((p) => !found.some((f) => f.id === p.id))];
  const managers = people.filter((p) => p.role === 'sales_manager');
  const members = people.filter((p) => TEAM_ROLES.includes(p.role) && !v.managers.includes(p.id));

  const set = (k) => (e) => {
    const { value } = e.target;
    setV((x) => ({ ...x, [k]: value, ...(k === 'company' ? { product: '', managers: [], members: [] } : {}) }));
  };

  const submit = () => {
    const err = {};
    const name = v.name.trim();
    if (name.length < 2) err.name = 'Enter a team name, at least 2 letters.';
    if (!v.company) err.company = 'Choose a company.';
    // A team made in the old admin may have no course; it can still be edited
    if (!v.product && (!team || team.product_id)) err.product = 'Choose a course.';
    setErrors(err);
    if (Object.keys(err).length) return undefined;

    const body = { name, ...(v.product ? { productId: v.product } : {}), managerIds: v.managers, memberIds: v.members };
    const request = team ? api.patch(`/admin/teams/${team.id}`, body) : api.post('/admin/teams', { ...body, organizationId: v.company });
    return request.then(() => {
      message.success(team ? `Team "${name}" is updated.` : `Team "${name}" is made.`);
      onSaved();
    });
  };

  const peopleState = {
    loading: !!v.company && peopleQ.isLoading,
    error: peopleQ.isError ? 'Could not load the people. Close and try again.' : null,
  };

  return (
    <Dialog
      title={team ? `Edit ${team.name}` : 'Make a team'}
      onClose={onClose}
      action={team ? 'Save' : 'Make team'}
      onAction={submit}
      disabled={options.isError || peopleQ.isError || (!!v.company && (options.isLoading || peopleQ.isLoading))}
      dirty={JSON.stringify(v) !== JSON.stringify(first)}
    >
      <Field label="Team name" htmlFor="tm-name" error={errors.name}>
        <input id="tm-name" className="tq-input" value={v.name} onChange={set('name')} maxLength={100} autoFocus />
      </Field>
      {isSuper && !team && (
        <Field label="Company" htmlFor="tm-company" error={errors.company}>
          <select id="tm-company" className="tq-select" value={v.company} onChange={set('company')}>
            <option value="">Choose a company</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field
        label="Course"
        htmlFor="tm-course"
        error={errors.product || (options.isError ? 'Could not load the courses. Close and try again.' : undefined)}
        help={options.data && !courses.length ? 'This company has no course yet.' : undefined}
      >
        <select id="tm-course" className="tq-select" value={v.product} onChange={set('product')} disabled={!v.company || options.isLoading}>
          <option value="">{v.company ? 'Choose a course' : 'Choose the company first'}</option>
          {courses.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </Field>
      <CheckList
        id="tm-managers"
        legend="Managers"
        optional
        items={managers.map(personItem)}
        value={v.managers}
        onChange={(list) => setV((x) => ({ ...x, managers: list, members: x.members.filter((id) => !list.includes(id)) }))}
        {...peopleState}
        empty={v.company ? 'This company has no Sales Manager yet.' : 'Choose the company first.'}
        help="Managers see how ready this team is. Only a Sales Manager can be one."
      />
      <CheckList
        id="tm-members"
        legend="Members"
        optional
        items={members.map(personItem)}
        value={v.members}
        onChange={(list) => setV((x) => ({ ...x, members: list }))}
        {...peopleState}
        empty={v.company ? 'This company has no one to add yet.' : 'Choose the company first.'}
        help="A manager of this team cannot also be a member of it."
      />
    </Dialog>
  );
}
