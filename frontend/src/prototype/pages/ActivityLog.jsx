import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import dayjs from 'dayjs';
import { useProto, companyName } from '../store.jsx';
import { AI_DAILY_EXAMPLE, BETA_ROLES, ROLE_LABEL } from '../data.js';
import { Bar, BetaTag, Button, Field, PageHead, Pill, Seg, Tile } from '../ui.jsx';
import { when } from '../selectors.js';

const money = (n, digits = 2) => `$${n.toFixed(digits)}`;
const PAGE = 25;

function Result({ outcome }) {
  return outcome === 'failed' ? (
    <Pill tone="bad" sm>
      Failed
    </Pill>
  ) : (
    <Pill tone="good" sm>
      Done
    </Pill>
  );
}

function FailuresToggle({ on, onChange }) {
  return (
    <button type="button" className="tq-btn outline tq-toggle" aria-pressed={on} onClick={() => onChange(!on)} style={{ alignSelf: 'flex-end' }}>
      Failures only
    </button>
  );
}

function Actions() {
  const { state } = useProto();
  const [company, setCompany] = useState('all');
  const [role, setRole] = useState('all');
  const [person, setPerson] = useState('all');
  const [text, setText] = useState('');
  const [failedOnly, setFailedOnly] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const people = useMemo(() => Array.from(new Set(state.activity.map((a) => a.who))).sort(), [state.activity]);

  const rows = state.activity.filter(
    (a) =>
      (company === 'all' || a.company === company) &&
      (role === 'all' || a.role === role) &&
      (person === 'all' || a.who === person) &&
      (!failedOnly || a.outcome === 'failed') &&
      a.action.toLowerCase().includes(text.trim().toLowerCase()),
  );

  return (
    <>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <Field label="Company" htmlFor="a-company" sm>
          <select id="a-company" className="tq-select" style={{ width: 170 }} value={company} onChange={(e) => setCompany(e.target.value)}>
            <option value="all">All companies</option>
            {state.companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Role" htmlFor="a-role" sm>
          <select id="a-role" className="tq-select" style={{ width: 180 }} value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="all">All roles</option>
            {Object.entries(ROLE_LABEL).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
                {BETA_ROLES.includes(k) ? ' (Beta)' : ''}
              </option>
            ))}
            <option value="system">Automatic</option>
          </select>
        </Field>
        <Field label="Person" htmlFor="a-person" sm>
          <select id="a-person" className="tq-select" style={{ width: 180 }} value={person} onChange={(e) => setPerson(e.target.value)}>
            <option value="all">Everyone</option>
            {people.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Search" htmlFor="a-q" sm>
          <input id="a-q" className="tq-input" type="search" style={{ width: 220 }} placeholder="What happened" value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <FailuresToggle on={failedOnly} onChange={setFailedOnly} />
      </div>

      <div className="tq-table-wrap">
        <table className="tq-table">
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">Who</th>
              <th scope="col">What happened</th>
              <th scope="col">Result</th>
              <th scope="col">Reference</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="tq-empty">
                  Nothing matches these filters.
                </td>
              </tr>
            ) : (
              rows.slice(0, shown).map((a) => (
                <tr key={a.id} className={a.outcome === 'failed' ? 'failed' : undefined}>
                  <td style={{ whiteSpace: 'nowrap' }}>{when(a.at)}</td>
                  <td>
                    <span className="tq-li-text">
                      <span style={{ fontWeight: 600 }}>{a.who}</span>
                      <span className="tq-li-detail" style={{ display: 'inline-flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        {a.role === 'system' ? 'Automatic' : ROLE_LABEL[a.role]}
                        {BETA_ROLES.includes(a.role) && <BetaTag />}
                        {a.company && ` · ${companyName(state, a.company)}`}
                      </span>
                    </span>
                  </td>
                  <td>{a.action}</td>
                  <td>
                    <Result outcome={a.outcome} />
                  </td>
                  <td>
                    <code className="tq-mono" style={{ fontSize: 12, color: '#5B5773' }}>
                      {a.ref}
                    </code>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {rows.length > shown && (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <Button size="sm" onClick={() => setShown((n) => n + PAGE)}>
            Show {Math.min(PAGE, rows.length - shown)} more
          </Button>
        </div>
      )}
    </>
  );
}

/** A meter: today's or this month's spend against its cap. Amber from 80% of the cap. */
function SpendTile({ kicker, value, cap, capWord }) {
  const pct = cap ? (value / cap) * 100 : 0;
  return (
    <div className="tq-tile" style={{ gap: 8 }}>
      <span className="tq-tile-kicker">{kicker}</span>
      <span className="tq-tile-value">{money(value)}</span>
      <Bar percent={pct} tone={pct >= 80 ? 'warn' : undefined} label={`${kicker}: ${Math.round(pct)}% of the ${capWord}`} />
      <span className="tq-tile-label">
        {Math.round(pct)}% of the {money(cap)} {capWord}
      </span>
    </div>
  );
}

/** AI spend per day, last 14 days: one series, so one colour and no legend; the cap is a reference line. */
function DailyChart({ days, cap }) {
  const [hover, setHover] = useState(null);
  const top = Math.max(cap, ...days.map((d) => d.value));
  const max = Math.ceil(top);
  const ticks = Array.from({ length: max + 1 }, (_, k) => k);
  const cols = { gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` };
  const last = days.length - 1;

  return (
    <div className="tq-colchart" role="group" aria-label={`AI spend per day, last ${days.length} days. The daily cap is ${money(cap)}.`}>
      <div className="tq-colchart-y" aria-hidden="true">
        {ticks.map((t) => (
          <span key={t} style={{ bottom: `${(t / max) * 100}%` }}>
            ${t}
          </span>
        ))}
      </div>
      <div className="tq-colchart-plot" onPointerLeave={() => setHover(null)}>
        {ticks.slice(1).map((t) => (
          <span key={t} className="tq-colchart-grid" style={{ bottom: `${(t / max) * 100}%` }} aria-hidden="true" />
        ))}
        <span className="tq-colchart-cap" style={{ bottom: `${(cap / max) * 100}%` }} aria-hidden="true">
          <span>Daily cap {money(cap)}</span>
        </span>
        <div className="tq-colchart-cols" style={cols}>
          {days.map((d, k) => (
            <button
              key={d.label}
              type="button"
              className="tq-colchart-col"
              aria-label={`${d.label}: ${money(d.value)}`}
              onPointerEnter={() => setHover(k)}
              onFocus={() => setHover(k)}
              onBlur={() => setHover(null)}
            >
              {k === last && (
                <span className="tip-label" style={{ bottom: `${(d.value / max) * 100}%` }} aria-hidden="true">
                  {money(d.value)}
                </span>
              )}
              <span className="bar" style={{ height: `${(d.value / max) * 100}%` }} />
            </button>
          ))}
        </div>
        {hover !== null && (
          <div className="tq-tooltip" role="presentation" style={{ left: `${((hover + 0.5) / days.length) * 100}%`, top: `${100 - (days[hover].value / max) * 100}%` }}>
            <strong>{money(days[hover].value)}</strong>
            <span>{days[hover].label}</span>
          </div>
        )}
      </div>
      <div className="tq-colchart-x" style={cols} aria-hidden="true">
        {days.map((d, k) => (
          <span key={d.label}>{k % 2 === last % 2 ? d.short : ''}</span>
        ))}
      </div>
    </div>
  );
}

function AiCalls() {
  const { state } = useProto();
  const [period, setPeriod] = useState('all');
  const [product, setProduct] = useState('all');
  const [failedOnly, setFailedOnly] = useState(false);
  const [group, setGroup] = useState('company');
  const { ai } = state;

  const days = useMemo(() => {
    const values = [...AI_DAILY_EXAMPLE, ai.today];
    return values.map((value, k) => {
      const d = dayjs().subtract(values.length - 1 - k, 'day');
      return { value, label: k === values.length - 1 ? `Today, ${d.format('D MMM')}` : d.format('D MMM'), short: d.format('D MMM') };
    });
  }, [ai.today]);

  const since = period === 'today' ? dayjs().startOf('day') : period === 'week' ? dayjs().subtract(7, 'day') : null;
  const products = Array.from(new Set(state.aiCalls.map((c) => c.product)));
  const calls = state.aiCalls.filter(
    (c) => (!since || dayjs(c.at).isAfter(since)) && (product === 'all' || c.product === product) && (!failedOnly || c.outcome === 'failed'),
  );

  // Learner use is charged to the learner's company; course building to the company that owns the product
  const companyOf = (c) => {
    if (c.who === 'System') return state.companies.find((x) => x.owner)?.name ?? 'Internal';
    const person = state.people.find((p) => p.name === c.who);
    return person ? companyName(state, person.company) : 'Unassigned';
  };
  const groups = {};
  calls.forEach((c) => {
    const key = group === 'company' ? companyOf(c) : c.product;
    const g = (groups[key] ??= { learner: 0, building: 0, calls: 0 });
    if (c.who === 'System') g.building += c.cost;
    else g.learner += c.cost;
    g.calls += 1;
  });
  const grouped = Object.entries(groups).sort((a, b) => b[1].learner + b[1].building - (a[1].learner + a[1].building));

  return (
    <>
      <div className="tq-tiles">
        <SpendTile kicker="AI spend today" value={ai.today} cap={ai.dailyCap} capWord="daily cap" />
        <SpendTile kicker="AI spend this month" value={ai.month} cap={ai.monthBudget} capWord="monthly budget" />
        <Tile kicker="Per active learner" value={money(ai.month / ai.activeLearners)} label={`This month, ${ai.activeLearners} active learners`} />
      </div>

      <div className="tq-box" style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '18px 20px' }}>
        <div className="tq-cardhead center">
          <h3 className="tq-h3">Daily spend · last 14 days</h3>
          <Pill tone="new" sm>
            Example figures
          </Pill>
        </div>
        <DailyChart days={days} cap={ai.dailyCap} />
        <details className="tq-small">
          <summary style={{ cursor: 'pointer', color: '#4F2FB8', fontWeight: 600 }}>Show the daily figures as a table</summary>
          <table className="tq-table" style={{ marginTop: 8, maxWidth: 360 }}>
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col" className="num">
                  Spend
                </th>
              </tr>
            </thead>
            <tbody>
              {[...days].reverse().map((d) => (
                <tr key={d.label}>
                  <td>{d.label}</td>
                  <td className="num" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {money(d.value)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </div>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <Field label="When" htmlFor="ai-period" sm>
          <select id="ai-period" className="tq-select" style={{ width: 160 }} value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="today">Today</option>
            <option value="week">Last 7 days</option>
            <option value="all">Every call listed</option>
          </select>
        </Field>
        <Field label="Product" htmlFor="ai-product" sm>
          <select id="ai-product" className="tq-select" style={{ width: 180 }} value={product} onChange={(e) => setProduct(e.target.value)}>
            <option value="all">All products</option>
            {products.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </Field>
        <FailuresToggle on={failedOnly} onChange={setFailedOnly} />
      </div>

      <div className="tq-table-wrap">
        <table className="tq-table">
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">What the AI did</th>
              <th scope="col">Product</th>
              <th scope="col">For</th>
              <th scope="col" className="num">
                Cost
              </th>
              <th scope="col">Result</th>
            </tr>
          </thead>
          <tbody>
            {calls.length === 0 ? (
              <tr>
                <td colSpan={6} className="tq-empty">
                  No AI calls match these filters.
                </td>
              </tr>
            ) : (
              calls.map((c) => (
                <tr key={c.id} className={c.outcome === 'failed' ? 'failed' : undefined}>
                  <td style={{ whiteSpace: 'nowrap' }}>{when(c.at)}</td>
                  <td>{c.what}</td>
                  <td>{c.product}</td>
                  <td>{c.who}</td>
                  <td className="num" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {money(c.cost, 3)}
                  </td>
                  <td>
                    <Result outcome={c.outcome} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="tq-box" style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '18px 20px' }}>
        <div className="tq-cardhead center">
          <h3 className="tq-h3">Spend of the calls above</h3>
          <Seg
            label="Group by"
            value={group}
            onChange={setGroup}
            items={[
              { key: 'company', label: 'By company' },
              { key: 'product', label: 'By product' },
            ]}
          />
        </div>
        <p className="tq-small">Learner use (questions, practice calls, scoring) is charged to the learner&apos;s company. Course building is charged to the company that owns the product.</p>
        <div className="tq-table-wrap">
          <table className="tq-table">
            <thead>
              <tr>
                <th scope="col">{group === 'company' ? 'Company' : 'Product'}</th>
                <th scope="col" className="num">
                  Learner use
                </th>
                <th scope="col" className="num">
                  Course building
                </th>
                <th scope="col" className="num">
                  Calls
                </th>
                <th scope="col" className="num">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {grouped.length === 0 ? (
                <tr>
                  <td colSpan={5} className="tq-empty">
                    No AI calls match these filters.
                  </td>
                </tr>
              ) : (
                grouped.map(([name, g]) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    <td className="num">{money(g.learner, 3)}</td>
                    <td className="num">{money(g.building, 3)}</td>
                    <td className="num">{g.calls}</td>
                    <td className="num">
                      <strong>{money(g.learner + g.building, 3)}</strong>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

/** Activity log (Super Admin): every action and AI call. No board; built from the board blocks. */
export default function ActivityLog() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'ai' ? 'ai' : 'actions';
  return (
    <>
      <PageHead
        title="Activity log"
        sub="Every action, error and AI call, newest first. A failure carries a reference you can quote. Only the Super Admin sees this page."
        extra={
          <Seg
            label="Show"
            value={tab}
            onChange={(key) => setParams(key === 'ai' ? { tab: 'ai' } : {})}
            items={[
              { key: 'actions', label: 'Actions' },
              { key: 'ai', label: 'AI calls' },
            ]}
          />
        }
      />
      <section className="tq-card" aria-label={tab === 'ai' ? 'AI calls' : 'Actions'}>
        {tab === 'ai' ? <AiCalls /> : <Actions />}
      </section>
    </>
  );
}
