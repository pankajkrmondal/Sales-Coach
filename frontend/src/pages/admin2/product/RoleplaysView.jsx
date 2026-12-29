import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import { useAuth } from '../../../context/AuthContext.jsx';
import api, { errorMessage } from '../../../services/api.js';
import { Card, Empty, Failed, Loading, Pill, TBox } from '../../../tq/ui.jsx';

const MAX = 100; // the server sends the newest 100 (persona.controller.js listSessions)
const ENDED = {
  next_step: 'Next step agreed',
  buyer_ended: 'The buyer ended it',
  turn_cap: 'Message limit reached',
  learner_ended: 'The learner ended it',
  expired: 'Timed out',
};

const ending = (s) => (s.status === 'active' ? 'Still open' : ENDED[s.end_reason] || 'Ended');
const scoreOf = (s) => {
  if (s.score !== null) return `${Math.round(s.score)}%`;
  return { pending: 'Being scored', failed: 'Scoring failed' }[s.scoring] || 'No score';
};

/**
 * Package 6A: the role plays of one product (?view=roleplays), opened from the AI buyers tab.
 * GET /admin/products/:id/roleplay-sessions; "Read" opens the call and its scorecard on the learner's page, read only.
 */
export default function RoleplaysView({ product }) {
  const { user } = useAuth();
  const isSuper = user?.role === 'super_admin';
  const q = useQuery({
    queryKey: ['roleplay-sessions', product.id],
    queryFn: async () => (await api.get(`/admin/products/${product.id}/roleplay-sessions`)).data.sessions,
  });

  if (q.isError && !q.data) {
    return (
      <Failed title="The role plays could not be loaded" onRetry={() => q.refetch()} retrying={q.isFetching}>
        {errorMessage(q.error)}
      </Failed>
    );
  }
  if (!q.data) return <Loading>Loading the role plays</Loading>;
  if (!q.data.length) return <Empty title="No role plays yet">They appear here as soon as a learner starts one.</Empty>;

  const back = { to: `/admin/products/${product.id}?view=roleplays`, label: `${product.name}: role plays` };
  return (
    <Card title="Role plays">
      {q.data.length >= MAX && <p className="tq-small">The newest {MAX} are shown.</p>}
      <TBox
        label="Role plays"
        minWidth={820}
        cols={[{ label: 'Learner' }, { label: 'Buyer' }, { label: 'Type' }, { label: 'Started' }, { label: 'Messages', num: true }, { label: 'How it ended' }, { label: 'Score', num: true }, { label: 'Transcript', hidden: true }]}
      >
        {q.data.map((s) => (
          <tr key={s.id}>
            <th scope="row">
              {s.user?.name}
              {isSuper && s.user?.organization?.name && <div className="tq-small">{s.user.organization.name}</div>}
            </th>
            <td>
              {s.persona.name}
              <div className="tq-small">{s.persona.role}</div>
            </td>
            <td>
              <Pill sm tone={s.mode === 'certification' ? 'info' : 'mist'}>{s.mode === 'certification' ? 'Certification' : 'Practice'}</Pill>
              {s.is_preview && <div className="tq-small">Admin preview</div>}
            </td>
            <td>{dayjs(s.started_at).format('D MMM YYYY, HH:mm')}</td>
            <td className="num">{s.turns}</td>
            <td>{ending(s)}</td>
            <td className="num">{scoreOf(s)}</td>
            <td>
              <Link to={`/learn/roleplay/${s.id}`} state={{ back }} className="tq-arrow" aria-label={`Read the role play of ${s.user?.name} with ${s.persona.name}`}>
                Read
              </Link>
            </td>
          </tr>
        ))}
      </TBox>
    </Card>
  );
}
