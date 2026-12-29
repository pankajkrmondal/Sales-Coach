import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import api, { errorMessage } from '../../services/api.js';
import ColChart from '../../tq/ColChart.jsx';
import { Bar, Card, Failed, Loading, PageHead, TBox } from '../../tq/ui.jsx';

const money = (n) => `$${Number(n || 0).toFixed(2)}`;

/** Spent against the limit. The bar turns amber from 80%; at the limit the AI has stopped (backend ai/budget.js). */
function Limit({ title, spent, cap, word, again }) {
  const reached = spent >= cap;
  const pct = cap > 0 ? Math.floor((spent / cap) * 100) : 100;
  const warn = pct >= 80;
  return (
    <section className="tq-tile" aria-label={title}>
      <span className="tq-tile-kicker">{title}</span>
      <span className="tq-tile-value">{money(spent)}</span>
      <Bar percent={pct} tone={warn ? 'warn' : undefined} label={`${title}: ${pct}% of the limit`} />
      <span className="tq-tile-label">
        <span className={warn ? 'tq-warn-text' : undefined}>
          {reached ? `The ${money(cap)} ${word} limit is reached. AI features are paused until ${again}.` : `${pct}% of the ${money(cap)} ${word} limit`}
        </span>
      </span>
    </section>
  );
}

function CostTable({ title, first, rows }) {
  return (
    <Card title={title}>
      {rows.length ? (
        <TBox
          label={title}
          minWidth={440}
          cols={[{ label: first }, { label: 'Learner use', num: true }, { label: 'Course building', num: true }, { label: 'Total', num: true }]}
        >
          {rows.map((r) => (
            <tr key={r.id ?? 'none'}>
              <th scope="row">{r.name ?? 'Not assigned'}</th>
              <td className="num">{money(r.learnerUsd)}</td>
              <td className="num">{money(r.buildUsd)}</td>
              <td className="num">
                <b>{money(r.costUsd)}</b>
              </td>
            </tr>
          ))}
        </TBox>
      ) : (
        <p className="tq-small">The AI was not used this month.</p>
      )}
    </Card>
  );
}

function Costs({ data }) {
  const { day, month, daily, range } = data;
  const limit = money(day.capUsd);
  const days = daily.map((d) => ({ label: dayjs(d.day).format('D MMM'), short: dayjs(d.day).format('D'), value: d.cost_usd }));
  return (
    <>
      <div className="tq-tiles">
        <Limit title="Today" spent={day.totalUsd} cap={day.capUsd} word="daily" again="tomorrow" />
        <Limit title="This month" spent={month.totalUsd} cap={month.capUsd} word="monthly" again="next month" />
      </div>
      <Card title="Last 14 days">
        <ColChart days={days} cap={day.capUsd} capLabel={`Daily limit ${limit}`} format={money} label={`AI cost per day, last 14 days. The daily limit is ${limit}.`} />
      </Card>
      <div className="tq-pair">
        <CostTable title="This month by product" first="Product" rows={range.byProduct} />
        <CostTable title="This month by company" first="Company" rows={range.byCompany} />
      </div>
      <p className="tq-small">
        Learner use is role play, scoring and the assistant. Course building is making and checking courses. Not assigned is work that belongs to no product or
        company. Days and months are in India time.
      </p>
    </>
  );
}

/** Package 6A: what the AI costs, for Super Admins. GET /admin/ai/usage, the same answer as the card on Home. */
export default function AiCost() {
  const q = useQuery({
    queryKey: ['admin-ai-usage'],
    queryFn: async () => (await api.get('/admin/ai/usage')).data,
    refetchInterval: 60_000,
  });
  return (
    <>
      <PageHead title="AI cost" sub="What the AI costs, and how close it is to the limits. When a limit is reached, AI features pause." />
      {q.data ? (
        <Costs data={q.data} />
      ) : q.isError ? (
        <Failed title="The AI cost could not be loaded" onRetry={() => q.refetch()} retrying={q.isFetching}>
          {errorMessage(q.error)}
        </Failed>
      ) : (
        <Loading>Loading the AI cost</Loading>
      )}
    </>
  );
}
