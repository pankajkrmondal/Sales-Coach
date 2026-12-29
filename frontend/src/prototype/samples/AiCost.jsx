import ColChart from '../../tq/ColChart.jsx';
import { Bar, Card, PageHead, TBox } from '../../tq/ui.jsx';

// The shape of GET /admin/ai/usage: `day`, `month`, `daily`, and `range` by product and company
const USAGE = {
  day: { totalUsd: 1.84, capUsd: 5 },
  month: { totalUsd: 24.6, capUsd: 30 },
  daily: [0.62, 0.41, 1.1, 2.35, 3.9, 1.2, 0.3, 0.55, 1.42, 0.98, 0.2, 0.15, 1.05, 1.84],
  byProduct: [
    { name: 'Acme Basics', learnerUsd: 7.9, buildUsd: 4.35 },
    { name: 'Acme Payroll', learnerUsd: 2.6, buildUsd: 8.25 },
    { name: null, learnerUsd: 0, buildUsd: 1.5 },
  ],
  byCompany: [
    { name: 'AAPNA', learnerUsd: 0.4, buildUsd: 12.6 },
    { name: 'Contoso Retail', learnerUsd: 5.7, buildUsd: 0 },
    { name: 'Northwind', learnerUsd: 4.4, buildUsd: 0 },
    { name: null, learnerUsd: 0, buildUsd: 1.5 },
  ],
};
const money = (n) => `$${n.toFixed(2)}`;
const DAYS = USAGE.daily.map((value, i) => ({ label: `${15 + i} Dec`, short: `${15 + i}`, value }));

/** Spent against the limit. The bar turns amber from 80%. */
function Limit({ title, spent, cap, word }) {
  const pct = Math.round((spent / cap) * 100);
  return (
    <section className="tq-tile" aria-label={title}>
      <span className="tq-tile-kicker">{title}</span>
      <span className="tq-tile-value">{money(spent)}</span>
      <Bar percent={pct} tone={pct >= 80 ? 'warn' : undefined} label={`${title}: ${pct}% of the limit`} />
      <span className="tq-tile-label">
        <span className={pct >= 80 ? 'tq-warn-text' : undefined}>
          {pct}% of the {money(cap)} {word} limit
        </span>
      </span>
    </section>
  );
}

function CostTable({ title, first, rows }) {
  return (
    <Card title={title}>
      <TBox
        label={title}
        minWidth={440}
        cols={[{ label: first }, { label: 'Learner use', num: true }, { label: 'Course building', num: true }, { label: 'Total', num: true }]}
      >
        {rows.map((r) => (
          <tr key={r.name ?? 'none'}>
            <th scope="row">{r.name ?? 'Not assigned'}</th>
            <td className="num">{money(r.learnerUsd)}</td>
            <td className="num">{money(r.buildUsd)}</td>
            <td className="num">
              <b>{money(r.learnerUsd + r.buildUsd)}</b>
            </td>
          </tr>
        ))}
      </TBox>
    </Card>
  );
}

/** Sample 4: AI cost, a new page for Super Admins (package 6A). */
export default function AiCost() {
  return (
    <>
      <PageHead title="AI cost" sub="What the AI costs, and how close it is to the limits. When a limit is reached, AI features pause." />
      <div className="tq-tiles">
        <Limit title="Today" spent={USAGE.day.totalUsd} cap={USAGE.day.capUsd} word="daily" />
        <Limit title="This month" spent={USAGE.month.totalUsd} cap={USAGE.month.capUsd} word="monthly" />
      </div>
      <Card title="Last 14 days">
        <ColChart
          days={DAYS}
          cap={USAGE.day.capUsd}
          capLabel={`Daily limit ${money(USAGE.day.capUsd)}`}
          format={money}
          label={`AI cost per day, last 14 days. The daily limit is ${money(USAGE.day.capUsd)}.`}
        />
      </Card>
      <div className="smp-two">
        <CostTable title="This month by product" first="Product" rows={USAGE.byProduct} />
        <CostTable title="This month by company" first="Company" rows={USAGE.byCompany} />
      </div>
      <p className="tq-small">Learner use is role play, scoring and the assistant. Course building is making and checking courses. Not assigned is work that belongs to no product or company.</p>
    </>
  );
}
