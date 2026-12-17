import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import dayjs from 'dayjs';
import { useProto, companyName } from '../store.jsx';
import { AI_DAILY_EXAMPLE } from '../data.js';
import { Bar, Button, Field, IconTile, PageHead, Pill, Seg, TBox, Tile, cx } from '../ui.jsx';
import Icon from '../icons.jsx';
import { DID, entryResult, entryState, initials, logFor, roleText, when } from '../selectors.js';

const money = (n, digits = 2) => `$${n.toFixed(digits)}`;
const PAGE = 6;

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

const WHEN = [
  ['today', 'Today', 'today'],
  ['7', 'Last 7 days', 'in the last 7 days'],
  ['30', 'Last 30 days', 'in the last 30 days'],
  ['all', 'Any time', 'so far'],
];
const WHAT = [
  ['changes', 'All changes'],
  ['approved', 'Approved'],
  ['changed', 'Changed'],
  ['proposed', 'Proposed'],
  ['removed', 'Removed'],
  ['invited', 'Invited'],
  ['added', 'Added'],
  ['rejected', 'Rejected'],
  ['learner', 'Learner activity'],
  ['signin', 'Sign-ins'],
  ['failed', 'Failures only'],
  ['everything', 'Everything'],
];
const DEFAULTS = { q: '', when: '7', what: 'changes', who: 'anyone' };

function matchesWhat(entry, what) {
  const failed = entry.outcome === 'failed';
  if (what === 'everything') return true;
  if (what === 'failed') return failed;
  if (failed) return false;
  const group = DID[entry.did]?.group ?? 'change';
  if (what === 'changes') return group === 'change';
  if (what === 'learner' || what === 'signin') return group === what;
  return entry.did === what;
}

function since(when) {
  if (when === 'all') return null;
  return when === 'today' ? dayjs().startOf('day') : dayjs().subtract(Number(when), 'day');
}

/** A cell for the CSV: quoted, and never read as a formula by a spreadsheet. */
function csvCell(value) {
  const text = String(value ?? '');
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
}

function downloadCsv(state, rows) {
  const head = ['When', 'Who', 'Role', 'Company', 'Did', 'What', 'Where', 'Result', 'Reference'];
  const lines = rows.map((a) => [
    dayjs(a.at).format('YYYY-MM-DD HH:mm'),
    a.who,
    roleText(a),
    companyName(state, a.company),
    DID[a.did]?.label,
    a.item,
    a.place,
    entryResult(state, a),
    a.ref,
  ]);
  const csv = [head, ...lines].map((r) => r.map(csvCell).join(',')).join('\r\n');
  // The mark at the start makes Excel read the file as UTF-8
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `activity-log-${dayjs().format('YYYY-MM-DD')}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/** The filters live in the address, so "Back" from an entry's details keeps them. */
function useFilters() {
  const [params, setParams] = useSearchParams();
  const pick = (key, list) => (list.some(([k]) => k === params.get(key)) ? params.get(key) : DEFAULTS[key]);
  const filters = { q: params.get('q') ?? '', when: pick('when', WHEN), what: pick('what', WHAT), who: params.get('who') ?? 'anyone' };
  const set = (changes) => {
    const next = { ...filters, ...changes };
    setParams(Object.fromEntries(Object.entries(next).filter(([k, v]) => v !== DEFAULTS[k])), { replace: true });
  };
  return [filters, set];
}

function Actions({ filters, set, entries, rows }) {
  const { state, me } = useProto();
  const navigate = useNavigate();
  const [shown, setShown] = useState(PAGE);
  const people = useMemo(() => Array.from(new Set(entries.map((a) => a.who))).sort(), [entries]);
  const admin = me?.role === 'super_admin';
  const whenItem = WHEN.find(([k]) => k === filters.when);
  const failed = entries.filter((a) => a.outcome === 'failed' && inTime(a, filters.when)).length;
  const isDefault = Object.keys(DEFAULTS).every((k) => filters[k] === DEFAULTS[k]);
  const chips = [
    [rows.length, rows.length === 1 ? 'entry' : 'entries'],
    [rows.filter((a) => entryState(state, a) === 'waiting').length, admin ? 'waiting for your review' : 'waiting for review'],
    [rows.filter((a) => a.did === 'approved').length, 'approved'],
    [rows.filter((a) => a.did === 'removed' && a.person).length, 'people removed'],
  ];
  if (chips[3][0] === 1) chips[3][1] = 'person removed';
  if (filters.what === 'changes') chips[0][1] = rows.length === 1 ? 'change' : 'changes';
  const person = filters.who === 'anyone' ? '' : ` by ${filters.who}`;
  const text = filters.q.trim();
  const nothing = DID[filters.what]?.none ?? 'Nothing happened';

  return (
    <>
      <section className="tq-card tq-logfilters" aria-label="Filters">
        <div className="tq-logfield wide">
          <label htmlFor="a-q" className="tq-label-caps">
            Search
          </label>
          <span className="tq-iconfield">
            <Icon name="search" size={18} />
            <input
              id="a-q"
              className="tq-input"
              type="search"
              placeholder="A product, module, lesson or person"
              value={filters.q}
              onChange={(e) => {
                set({ q: e.target.value });
                setShown(PAGE);
              }}
            />
          </span>
        </div>
        <div className="tq-logfield">
          <label htmlFor="a-when" className="tq-label-caps">
            When
          </label>
          <span className="tq-iconfield">
            <Icon name="calendar" size={18} />
            <select id="a-when" className="tq-select" value={filters.when} onChange={(e) => set({ when: e.target.value })}>
              {WHEN.map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </span>
        </div>
        <div className="tq-logfield">
          <label htmlFor="a-what" className="tq-label-caps">
            What
          </label>
          <select id="a-what" className="tq-select" value={filters.what} onChange={(e) => set({ what: e.target.value })}>
            {WHAT.map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="tq-logfield">
          <label htmlFor="a-who" className="tq-label-caps">
            Who
          </label>
          <select id="a-who" className="tq-select" value={filters.who} onChange={(e) => set({ who: e.target.value })}>
            <option value="anyone">Anyone</option>
            {people.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </section>

      {rows.length === 0 ? (
        <>
          <div className="tq-chips">
            <span className="tq-small">Showing:</span>
            <Pill>{whenItem[1]}</Pill>
            <Pill>{WHAT.find(([k]) => k === filters.what)[1]}</Pill>
            {filters.who !== 'anyone' && <Pill>{filters.who}</Pill>}
            {text && <Pill>{text}</Pill>}
          </div>
          <section className="tq-card tq-logempty">
            <IconTile icon="clock" size={56} iconSize={24} />
            <h2 className="tq-h2 lg">No changes match these filters</h2>
            <p className="tq-lead">
              {nothing}
              {text && ` matching “${text}”`}
              {person} {whenItem[2]}. Try a longer time span, or clear the filters to see every change.
            </p>
            <div className="tq-logactions">
              <Button kind="primary" onClick={() => set(DEFAULTS)} disabled={isDefault}>
                Clear filters
              </Button>
              {filters.when !== '30' && filters.when !== 'all' && <Button onClick={() => set({ when: '30' })}>Show the last 30 days</Button>}
            </div>
          </section>
        </>
      ) : (
        <>
          <div className="tq-chips" aria-live="polite">
            {chips.map(([n, label]) => (
              <span key={label} className="tq-count">
                <b>{n}</b> {label}
              </span>
            ))}
            {failed > 0 && filters.what !== 'failed' && (
              <button type="button" className="tq-count bad" onClick={() => set({ what: 'failed' })}>
                <b>{failed}</b> failed
              </button>
            )}
          </div>
          <div className="tq-logtable">
            <TBox
              label="Activity log"
              minWidth={900}
              cols={[{ label: 'When', width: 150 }, { label: 'Who', width: 200 }, { label: 'Did', width: 110 }, { label: 'What' }, { label: 'Result', width: 210 }, { label: 'Open', width: 110, hidden: true }]}
            >
              {rows.slice(0, shown).map((a) => {
                const did = DID[a.did];
                return (
                  <tr key={a.id}>
                    <td className="nowrap tq-muted">{when(a.at)}</td>
                    <td>
                      <span className="tq-logwho">
                        <span className={cx('tq-avatar', 's32', a.role === 'system' && 'auto')} aria-hidden="true">
                          {initials(a.who)}
                        </span>
                        <span className="tq-li-text">
                          <span style={{ fontWeight: 600 }}>{a.who}</span>
                          <span className="tq-li-detail">{roleText(a, state)}</span>
                        </span>
                      </span>
                    </td>
                    <td>
                      <Pill tone={did.tone}>{did.label}</Pill>
                    </td>
                    <td>
                      <span className="tq-li-text">
                        <span style={{ fontWeight: 600 }}>{a.item}</span>
                        {a.place && <span className="tq-li-detail">{a.place}</span>}
                      </span>
                    </td>
                    <td className={a.outcome === 'failed' ? 'tq-failtext' : undefined}>{entryResult(state, a)}</td>
                    <td className="nowrap">
                      <button
                        type="button"
                        className="tq-arrow"
                        aria-label={`Details: ${a.item}, ${when(a.at)}`}
                        onClick={() => navigate(`/prototype/admin/activity/${a.id}`)}
                      >
                        Details
                        <Icon name="right" size={16} width={2} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </TBox>
            <div className="tq-logfoot">
              <span className="tq-small">
                {Math.min(shown, rows.length)} of {rows.length} {chips[0][1]} {whenItem[2]} · newest first
              </span>
              {rows.length > shown && (
                <button type="button" className="tq-arrow" onClick={() => setShown((n) => n + PAGE)}>
                  Show more
                  <Icon name="chevron" size={16} width={2} />
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}

function inTime(entry, when) {
  const from = since(when);
  return !from || dayjs(entry.at).isAfter(from);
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

/**
 * Activity log: the ActivityLog boards. The Super Admin sees every company and has a second
 * tab with the AI calls (not on the boards); a Company Admin sees their own company only.
 */
export default function ActivityLog() {
  const { state, me } = useProto();
  const [params, setParams] = useSearchParams();
  const [filters, set] = useFilters();
  const admin = me?.role === 'super_admin';
  const tab = admin && params.get('tab') === 'ai' ? 'ai' : 'actions';
  const entries = useMemo(() => logFor(state), [state]);
  const text = filters.q.trim().toLowerCase();
  const rows = entries.filter(
    (a) =>
      inTime(a, filters.when) &&
      matchesWhat(a, filters.what) &&
      (filters.who === 'anyone' || a.who === filters.who) &&
      (!text || [a.who, a.item, a.place, a.result, a.action, a.ref].join(' ').toLowerCase().includes(text)),
  );
  return (
    <>
      <PageHead
        kicker={`System · ${admin ? 'Super Admin' : 'Company Admin'}`}
        title="Activity log"
        lead={
          tab === 'ai'
            ? 'Every AI call and what it cost, newest first. Only the Super Admin sees this tab.'
            : admin
              ? 'Every change to products, tracks, people and rules: who made it, when, and what it changed. A Company Admin sees only their own company.'
              : `Every change in ${companyName(state, me?.company)}: who made it, when, and what it changed.`
        }
        extra={
          <div className="tq-logactions">
            {admin && (
              <Seg
                label="Show"
                value={tab}
                onChange={(key) => setParams(key === 'ai' ? { tab: 'ai' } : {})}
                items={[
                  { key: 'actions', label: 'Actions' },
                  { key: 'ai', label: 'AI calls' },
                ]}
              />
            )}
            {tab === 'actions' && (
              <Button icon="download" onClick={() => downloadCsv(state, rows)} disabled={!rows.length}>
                Download as CSV
              </Button>
            )}
          </div>
        }
      />
      {tab === 'ai' ? (
        <section className="tq-card" aria-label="AI calls">
          <AiCalls />
        </section>
      ) : (
        <Actions filters={filters} set={set} entries={entries} rows={rows} />
      )}
    </>
  );
}
