import { useState } from 'react';
import { Modal } from 'antd';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { PageHead, Card, Pill, Button, CompanySelect } from '../../tq/ui.jsx';
import Icon from '../../tq/icons.jsx';
import api, { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';

/** What changed, in plain words (the log stores codes such as PRODUCT and UPDATE). */
const RESOURCE_TYPES = [
  ['PRODUCT', 'Product'],
  ['MODULE', 'Module'],
  ['CONTENT_UPDATE', 'Content update'],
  ['SETTINGS', 'Settings'],
  ['PROGRAM', 'Course'],
  ['TEAM', 'Team'],
  ['ENROLLMENT', 'Enrolment'],
];
const ACTIONS = [
  ['CREATE', 'Added', 'good'],
  ['UPDATE', 'Changed', 'info'],
  ['APPROVE', 'Approved', 'good'],
  ['DELETE', 'Removed', 'bad'],
];
const typeLabel = (t) => RESOURCE_TYPES.find(([k]) => k === String(t).toUpperCase())?.[1] || String(t || '').replace(/_/g, ' ').toLowerCase();
const actionOf = (a) => ACTIONS.find(([k]) => k === String(a).toUpperCase()) || [a, String(a || '').toLowerCase(), 'mist'];

const PAGE = 50;
const weekAgo = () => dayjs().subtract(7, 'day').format('YYYY-MM-DD');
const today = () => dayjs().format('YYYY-MM-DD');

/** Activity log (F-10): who added, changed or approved what, newest first. */
export default function ActivityLog() {
  const { user } = useAuth();
  const isSuper = user?.role === 'super_admin';
  const [from, setFrom] = useState(weekAgo);
  const [to, setTo] = useState(today);
  const [resourceType, setResourceType] = useState('');
  const [action, setAction] = useState('');
  const [company, setCompany] = useState('all');
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState(null);

  const { data: companies = [] } = useQuery({
    queryKey: ['admin-companies'],
    queryFn: () => api.get('/admin/companies').then((r) => r.data.companies || []),
    enabled: isSuper,
  });

  const params = {
    from, to, limit: PAGE, offset,
    resourceType: resourceType || undefined,
    action: action || undefined,
    organizationId: isSuper && company !== 'all' ? company : undefined,
  };
  const { data, isLoading, error } = useQuery({
    queryKey: ['activity-log', params],
    queryFn: () => api.get('/admin/activity-log', { params }).then((r) => r.data),
    placeholderData: (prev) => prev,
  });
  const activities = data?.activities || [];
  const total = data?.total || 0;

  const set = (fn) => (e) => { fn(e.target.value); setOffset(0); };
  const reset = () => { setFrom(weekAgo()); setTo(today()); setResourceType(''); setAction(''); setCompany('all'); setOffset(0); };

  return (
    <>
      <PageHead
        title="Activity log"
        sub={isSuper ? 'Who added, changed or approved what, in every company. Newest first.' : 'Who added, changed or approved what in your company. Newest first.'}
      />

      <Card>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-end', marginBottom: 20 }}>
          {isSuper && (
            <CompanySelect
              id="log-company"
              value={company}
              onChange={(v) => { setCompany(v); setOffset(0); }}
              options={[{ value: 'all', label: 'All companies' }, ...companies.map((c) => ({ value: c.id, label: c.name }))]}
            />
          )}
          <div className="tq-field g6">
            <label htmlFor="log-from" className="tq-label sm">From</label>
            <input id="log-from" className="tq-input" type="date" value={from} max={to} onChange={set(setFrom)} />
          </div>
          <div className="tq-field g6">
            <label htmlFor="log-to" className="tq-label sm">To</label>
            <input id="log-to" className="tq-input" type="date" value={to} min={from} onChange={set(setTo)} />
          </div>
          <div className="tq-field g6">
            <label htmlFor="log-type" className="tq-label sm">What</label>
            <select id="log-type" className="tq-select" style={{ width: 180 }} value={resourceType} onChange={set(setResourceType)}>
              <option value="">Anything</option>
              {RESOURCE_TYPES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </div>
          <div className="tq-field g6">
            <label htmlFor="log-action" className="tq-label sm">Action</label>
            <select id="log-action" className="tq-select" style={{ width: 160 }} value={action} onChange={set(setAction)}>
              <option value="">Any action</option>
              {ACTIONS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </div>
          <Button onClick={reset}>Reset</Button>
        </div>

        {error && (
          <div className="tq-band" style={{ marginBottom: 20 }}>
            <Icon name="error" size={20} stroke="#C92A2A" />
            <div>
              <strong>Could not load the activity log</strong>
              <p>{errorMessage(error)}</p>
            </div>
          </div>
        )}

        <div className="tq-table-wrap">
          <table className="tq-table">
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Who</th>
                {isSuper && <th scope="col">Company</th>}
                <th scope="col">Action</th>
                <th scope="col">What</th>
                <th scope="col">Changed</th>
                <th scope="col"><span className="tq-sr">Details</span></th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr><td colSpan={isSuper ? 7 : 6} className="tq-empty">Loading…</td></tr>
              )}
              {!isLoading && !error && activities.length === 0 && (
                <tr><td colSpan={isSuper ? 7 : 6} className="tq-empty">Nothing was added, changed or approved in these dates.</td></tr>
              )}
              {activities.map((a) => {
                const [, label, tone] = actionOf(a.action);
                return (
                  <tr key={a.id}>
                    <td className="tq-muted" style={{ whiteSpace: 'nowrap' }}>{dayjs(a.created_at).format('D MMM YYYY, HH:mm')}</td>
                    <td>
                      <strong>{a.user?.name || 'Unknown'}</strong>
                      <div className="tq-muted" style={{ fontSize: 13 }}>{a.user?.email}</div>
                    </td>
                    {isSuper && <td>{a.organization?.name || '—'}</td>}
                    <td><Pill tone={tone} sm>{label}</Pill></td>
                    <td>
                      <span className="tq-muted" style={{ fontSize: 13 }}>{typeLabel(a.resource_type)}</span>
                      <div><strong>{a.resource_name}</strong></div>
                    </td>
                    <td className="tq-muted">{a.changes_summary ? a.changes_summary.replace(/_/g, ' ') : '—'}</td>
                    <td className="tq-table-action">
                      <button type="button" className="tq-table-action-btn" onClick={() => setSelected(a)} title="See details">
                        <Icon name="arrow" size={16} />
                        <span className="tq-sr">See details</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {total > PAGE && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
            <span className="tq-muted">{offset + 1} to {Math.min(offset + PAGE, total)} of {total}</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>Previous</Button>
              <Button disabled={offset + PAGE >= total} onClick={() => setOffset(offset + PAGE)}>Next</Button>
            </div>
          </div>
        )}
      </Card>

      <Modal
        open={!!selected}
        onCancel={() => setSelected(null)}
        footer={<Button onClick={() => setSelected(null)}>Close</Button>}
        title={selected ? `${actionOf(selected.action)[1]}: ${selected.resource_name}` : ''}
        width={720}
      >
        {selected && (
          <div style={{ display: 'grid', gap: 16 }}>
            <p style={{ margin: 0 }}>
              {selected.user?.name || 'Someone'} · {dayjs(selected.created_at).format('D MMM YYYY, HH:mm')} · {typeLabel(selected.resource_type)}
            </p>
            {selected.before_state && (
              <div>
                <strong>Before</strong>
                <pre style={{ margin: '6px 0 0', padding: 12, background: '#f6f5fb', borderRadius: 8, fontSize: 12, maxHeight: 260, overflow: 'auto' }}>
                  {JSON.stringify(selected.before_state, null, 2)}
                </pre>
              </div>
            )}
            <div>
              <strong>After</strong>
              <pre style={{ margin: '6px 0 0', padding: 12, background: '#f6f5fb', borderRadius: 8, fontSize: 12, maxHeight: 260, overflow: 'auto' }}>
                {JSON.stringify(selected.after_state, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
