import { useState } from 'react';
import { App } from 'antd';
import { Band, Button, Card, Field, LinkButton, Pill, Switch, TextLink } from '../../ui.jsx';
import {
  BUYER_MOODS,
  BUYER_OBJECTIONS,
  BUYER_PROMPT_HELP,
  BUYER_PROMPT_MAX,
  BUYER_STATUS,
  CERT_MOOD_NOTE,
  COST,
  DEFAULT_CUSTOMERS,
  DEFAULT_OBJECTION_GROUPS,
  LIST_FIELDS,
  OBJECTION_CATEGORIES,
  OBJECTION_STATUS,
  ORIGIN,
  PRESET_STATE,
  categoryName,
  kindName,
  money,
  moodHelp,
  moodText,
  plural,
  presetStates,
  roleCoverage,
  tabBuyers,
  tabObjections,
} from '../../buyersData.js';

/**
 * G-07 step 6 (21 Dec 2026, Harish: "there is no AI roleplay in prototype"): the AI buyers tab (?view=buyers),
 * a LOOK-ONLY copy of the real Super Admin tab: pages/admin2/product/BuyersView.jsx (F-25) with its parts
 * course/BuyerList.jsx, course/BuyerEditor.jsx, course/AddBuyer.jsx (G-04: mood and short prompt),
 * course/ObjectionList.jsx and buyers/BuyerSetup.jsx + BuildBuyers.jsx (G-03). Same sections, order and wording,
 * with the example data of buyersData.js.
 * Look only (Harish, 21 Dec): Show/Hide, Edit, the search and the forms work, but Save, Add, Approve, Retire,
 * Reject and the AI runs only say what the real app would do. Nothing is saved or logged, and learners see no
 * change.
 */

const rowBox = { display: 'flex', flexDirection: 'column', gap: 12 };
const half = { flex: '1 1 200px', minWidth: 0 };
const pair = { display: 'flex', gap: 16, flexWrap: 'wrap' };

/** One message for every button that would change something. */
function useLookOnly() {
  const { message } = App.useApp();
  return (what) => message.info(`${what} Look only: nothing changed.`);
}

// ── Practise by role (BuyersView.jsx PractiseByRole) ─────────────────────

function PractiseByRole({ buyers, ctx }) {
  const { covered, missing } = roleCoverage(buyers);
  const addFor = (role) => {
    ctx.open({ type: 'addBuyer', id: 'new', role });
    // The form opens in the AI buyers card below
    setTimeout(() => document.getElementById('buyers-h')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };
  return (
    <Card
      title="Practise by role"
      aria-labelledby="roles-h"
      extra={
        <LinkButton to="/prototype/learn/practise#roles" size="sm">
          Preview as a learner
        </LinkButton>
      }
    >
      {!covered.length && !missing.length && (
        <p className="tq-small">No buyer roles are approved yet. Approve them in Review, part 2 (Customers and objections).</p>
      )}
      {covered.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 className="tq-label" id="roles-covered">
            Learners can practise with ({covered.length})
          </h3>
          <ul className="tq-list" aria-labelledby="roles-covered">
            {covered.map(({ role, buyers: list }) => (
              <li key={role} className="tq-li p12 soft">
                <span className="tq-li-text">
                  <span className="tq-li-title">{role}</span>
                  <span className="tq-li-detail">{list.map((b) => b.name).join(', ')}</span>
                </span>
                <Pill tone="good" sm>
                  Learners see it
                </Pill>
              </li>
            ))}
          </ul>
        </div>
      )}
      {missing.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 className="tq-label" id="roles-missing">
            No practice buyer ({missing.length})
          </h3>
          <ul className="tq-list" aria-labelledby="roles-missing">
            {missing.map((role) => (
              <li key={role} className="tq-li p12 soft">
                <span className="tq-li-text">
                  <span className="tq-li-title">{role}</span>
                  <span className="tq-li-detail">No approved practice buyer, so learners do not see this role.</span>
                </span>
                <Button size="sm" onClick={() => addFor(role)}>
                  Add a {role} buyer
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

// ── Edit buyer (course/BuyerEditor.jsx) ─────────────────────────────────

const toText = (list) => (list || []).join('\n');

function BuyerEditor({ buyer, onClose }) {
  const lookOnly = useLookOnly();
  const [v, setV] = useState(() => ({
    ...buyer,
    company: { ...buyer.company },
    hidden: buyer.hidden.map((h) => ({ ...h })),
    ...Object.fromEntries(LIST_FIELDS.map(([key]) => [key, toText(buyer[key])])),
  }));
  const set = (patch) => setV((cur) => ({ ...cur, ...patch }));
  const setCompany = (patch) => setV((cur) => ({ ...cur, company: { ...cur.company, ...patch } }));
  const setHidden = (i, patch) => setV((cur) => ({ ...cur, hidden: cur.hidden.map((h, j) => (j === i ? { ...h, ...patch } : h)) }));
  const id = (key) => `buyer-${buyer.id}-${key}`;
  const text = (key, label, { rows = 2, help, optional } = {}) => (
    <Field key={key} label={label} htmlFor={id(key)} help={help} optional={optional}>
      <textarea id={id(key)} className="tq-textarea" rows={rows} value={v[key]} onChange={(e) => set({ [key]: e.target.value })} />
    </Field>
  );
  const submit = (e) => {
    e.preventDefault();
    lookOnly(`In the app this saves ${buyer.name}${buyer.status === 'approved' ? ' and takes them out of practice until you approve them again' : ''}.`);
  };

  return (
    <form className="tq-box" onSubmit={submit} noValidate aria-label={`Edit AI buyer ${buyer.name}`} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {buyer.status === 'approved' && <Band>Learners meet this buyer now. A change takes the buyer out of practice until you approve them again.</Band>}

      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Switch checked={v.is_certification} onChange={(c) => set({ is_certification: c })} labelledBy={id('cert-l')} />
        <span id={id('cert-l')}>Certification buyer</span>
      </div>
      <p className="tq-help" style={{ marginTop: -8 }}>
        Off: a practice buyer. On: learners must pass a call with this buyer to earn the certificate.
      </p>

      <fieldset className="tq-fieldset">
        <legend className="tq-label">The buyer</legend>
        <div style={pair}>
          <Field label="Name" htmlFor={id('name')} style={half}>
            <input id={id('name')} className="tq-input" value={v.name} onChange={(e) => set({ name: e.target.value })} maxLength={200} />
          </Field>
          <Field label="Job title" htmlFor={id('title')} style={half}>
            <input id={id('title')} className="tq-input" value={v.title} onChange={(e) => set({ title: e.target.value })} maxLength={200} />
          </Field>
        </div>
        {text('personality', 'Personality', { help: 'How they talk: pace, tone, what they like and dislike.' })}
      </fieldset>

      {/* G-04: the mood and the short prompt, set by the Super Admin */}
      <fieldset className="tq-fieldset">
        <legend className="tq-label">How the buyer plays</legend>
        {v.is_certification ? (
          <p className="tq-small">{CERT_MOOD_NOTE}</p>
        ) : (
          <Field
            label="Mood"
            htmlFor={id('mood')}
            help={v.mood ? `${moodHelp(v.mood)} Used in every practice call with this buyer, whatever the learner picks.` : 'Learners pick Easy, Realistic or Tough before each practice call.'}
            style={{ maxWidth: 420 }}
          >
            <select id={id('mood')} className="tq-select" value={v.mood} onChange={(e) => set({ mood: e.target.value })}>
              {!buyer.mood && <option value="">Not set: learners choose</option>}
              {BUYER_MOODS.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field
          label="Short prompt"
          htmlFor={id('prompt')}
          optional
          help="The buyer follows it in every call, practice and certification. Changing it does not rewrite the rest of the card."
        >
          <textarea id={id('prompt')} className="tq-textarea" rows={2} value={v.prompt} onChange={(e) => set({ prompt: e.target.value })} maxLength={BUYER_PROMPT_MAX} />
        </Field>
      </fieldset>

      <fieldset className="tq-fieldset">
        <legend className="tq-label">
          Their company <span style={{ fontWeight: 400 }}>· Made up. Never a real company.</span>
        </legend>
        <div style={pair}>
          <Field label="Company name" htmlFor={id('co')} style={half}>
            <input id={id('co')} className="tq-input" value={v.company.name} onChange={(e) => setCompany({ name: e.target.value })} />
          </Field>
          <Field label="Industry" htmlFor={id('ind')} style={half}>
            <input id={id('ind')} className="tq-input" value={v.company.industry} onChange={(e) => setCompany({ industry: e.target.value })} />
          </Field>
        </div>
        <div style={pair}>
          <Field label="Employees" htmlFor={id('emp')} style={{ flex: '0 1 160px' }}>
            <input id={id('emp')} className="tq-input" inputMode="numeric" value={v.company.employees} onChange={(e) => setCompany({ employees: e.target.value })} />
          </Field>
          <Field label="Team setup" htmlFor={id('team')} help="Office, remote or hybrid; locations and shifts." style={{ flex: '2 1 240px', minWidth: 0 }}>
            <input id={id('team')} className="tq-input" value={v.company.team_setup} onChange={(e) => setCompany({ team_setup: e.target.value })} />
          </Field>
        </div>
        <Field label="What the company does" htmlFor={id('about')}>
          <textarea id={id('about')} className="tq-textarea" rows={2} value={v.company.about} onChange={(e) => setCompany({ about: e.target.value })} />
        </Field>
      </fieldset>

      <fieldset className="tq-fieldset">
        <legend className="tq-label">The call</legend>
        {text('scenario_brief', 'What the learner reads before the call', { rows: 3, help: 'Who the buyer is and how the call came about. It must not give away a hidden objection.' })}
        {text('situation', 'Their situation', { rows: 3, help: 'What is going on at the company, and why they are looking now.' })}
        {text('current_tools', 'How they work today')}
        {text('budget_and_process', 'Budget and how they decide', { help: 'Budget attitude, who else decides, timeline.' })}
        {text('next_step_conditions', 'They agree to a next step only when', { help: 'A trial, a team demo or a proposal.' })}
      </fieldset>

      <fieldset className="tq-fieldset">
        <legend className="tq-label">What they care about</legend>
        {LIST_FIELDS.map(([key, label, help]) => text(key, label, { rows: 3, help: `${help ? `${help} ` : ''}One per line.` }))}
      </fieldset>

      <fieldset className="tq-fieldset">
        <legend className="tq-label">Hidden objections</legend>
        <p className="tq-help">
          Never shown to the learner. Each comes from the objection library; you can change how the buyer raises it. Keep {BUYER_OBJECTIONS.min} to{' '}
          {BUYER_OBJECTIONS.max}.
        </p>
        {v.hidden.map((o, i) => (
          <div key={i} className="tq-box" style={{ display: 'flex', flexDirection: 'column', gap: 12 }} role="group" aria-label={`Hidden objection ${i + 1}`}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
              <p className="tq-small" style={{ flex: 1, minWidth: 0 }}>
                <b>{categoryName(o.library.category)}</b> · From the library: “{o.library.objection}”
              </p>
              <TextLink
                onClick={() => set({ hidden: v.hidden.filter((_, j) => j !== i) })}
                disabled={v.hidden.length <= BUYER_OBJECTIONS.min}
                title={v.hidden.length <= BUYER_OBJECTIONS.min ? `A buyer keeps at least ${BUYER_OBJECTIONS.min}` : undefined}
                aria-label={`Remove hidden objection ${i + 1}`}
              >
                Remove
              </TextLink>
            </div>
            <Field label="The buyer says" htmlFor={id(`h${i}-say`)} sm>
              <textarea id={id(`h${i}-say`)} className="tq-textarea" rows={2} value={o.raise_as} onChange={(e) => setHidden(i, { raise_as: e.target.value })} />
            </Field>
            <Field label="When it comes up" htmlFor={id(`h${i}-when`)} sm optional>
              <input id={id(`h${i}-when`)} className="tq-input" value={o.when} onChange={(e) => setHidden(i, { when: e.target.value })} />
            </Field>
            <Field label="Satisfied when the salesperson" htmlFor={id(`h${i}-ok`)} sm>
              <textarea
                id={id(`h${i}-ok`)}
                className="tq-textarea"
                rows={2}
                value={o.satisfied_when}
                onChange={(e) => setHidden(i, { satisfied_when: e.target.value })}
              />
            </Field>
          </div>
        ))}
      </fieldset>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <Button type="submit" kind="primary">
          Save buyer
        </Button>
        {buyer.status !== 'approved' && (
          <Button onClick={() => lookOnly(`In the app this approves ${buyer.name}, and learners can meet them.`)}>Approve buyer</Button>
        )}
        <Button onClick={onClose}>Close</Button>
      </div>
    </form>
  );
}

// ── Add a buyer (course/AddBuyer.jsx, G-04) ─────────────────────────────

function AddBuyer({ initialRole, onCancel }) {
  const lookOnly = useLookOnly();
  const [v, setV] = useState({ role: initialRole || '', employees: '', is_certification: false, mood: 'realistic', prompt: '' });
  const [error, setError] = useState('');
  const set = (patch) => setV((cur) => ({ ...cur, ...patch }));
  const id = (key) => `add-buyer-${key}`;
  // The prototype's customers are roles only (the default list), so only Role has choices
  const roles = DEFAULT_CUSTOMERS.map((c) => c.name);
  const submit = (e) => {
    e.preventDefault();
    if (!v.role) {
      setError('Choose a role.');
      return;
    }
    setError('');
    lookOnly(
      `In the app the AI writes a ${v.role} buyer from the approved customers and 3 to 5 approved objections: about ${money(COST.addBuyer)} of AI credit and about a minute. The buyer arrives as a draft.`,
    );
  };
  return (
    <form className="tq-box" onSubmit={submit} noValidate aria-label="Add a buyer" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <h4 className="tq-h3">Add a buyer</h4>
      <p className="tq-help" style={{ marginTop: -8 }}>
        The AI writes the buyer from the approved customers you choose and 3 to 5 approved objections. It uses AI credit (about {money(COST.addBuyer)}) and takes
        about a minute. The buyer arrives as a draft: learners meet them only after you approve.
      </p>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <Field label={kindName('role')} htmlFor={id('role')} error={error} style={half}>
          <select id={id('role')} className="tq-select" value={v.role} onChange={(e) => set({ role: e.target.value })} aria-invalid={!!error}>
            <option value="">Choose a role</option>
            {roles.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Employees" htmlFor={id('emp')} optional help="Leave it empty for 100 with SMBs, 1,000 with Enterprise, otherwise 300." style={{ maxWidth: 260 }}>
        <input id={id('emp')} className="tq-input" inputMode="numeric" value={v.employees} onChange={(e) => set({ employees: e.target.value })} />
      </Field>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Switch checked={v.is_certification} onChange={(c) => set({ is_certification: c })} labelledBy={id('cert-l')} />
        <span id={id('cert-l')}>Certification buyer</span>
      </div>
      <p className="tq-help" style={{ marginTop: -8 }}>
        Off: a practice buyer. On: learners must pass a call with this buyer to earn the certificate.
      </p>
      {v.is_certification ? (
        <p className="tq-small">{CERT_MOOD_NOTE}</p>
      ) : (
        <Field label="Mood" htmlFor={id('mood')} help={`${moodHelp(v.mood)} Used in every practice call with this buyer, whatever the learner picks.`} style={{ maxWidth: 420 }}>
          <select id={id('mood')} className="tq-select" value={v.mood} onChange={(e) => set({ mood: e.target.value })}>
            {BUYER_MOODS.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field label="Short prompt" htmlFor={id('prompt')} optional help={BUYER_PROMPT_HELP}>
        <textarea id={id('prompt')} className="tq-textarea" rows={2} value={v.prompt} onChange={(e) => set({ prompt: e.target.value })} maxLength={BUYER_PROMPT_MAX} />
      </Field>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Button type="submit" kind="primary">
          Build the buyer
        </Button>
        <Button onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

// ── AI buyers (course/BuyerList.jsx) ────────────────────────────────────

const ORDER = ['draft', 'approved'];

function BuyerList({ buyers, ctx }) {
  const { modal } = App.useApp();
  const lookOnly = useLookOnly();
  const [shown, setShown] = useState(true);
  const { editing, open, close } = ctx;
  const waiting = buyers.filter((b) => b.status === 'draft');
  const approved = buyers.filter((b) => b.status === 'approved');
  const adding = editing?.type === 'addBuyer';

  const confirmRetire = (b) =>
    modal.confirm({
      title: `Retire ${b.name}?`,
      content: 'Learners no longer meet this buyer. Past calls and scores are kept. You can approve the buyer again later.',
      okText: 'Retire',
      okButtonProps: { danger: true },
      cancelText: 'Keep them',
      onOk: () => lookOnly(`In the app ${b.name} is retired, and learners no longer meet them.`),
    });
  const confirmApproveAll = () =>
    modal.confirm({
      title: `Approve ${plural(waiting.length, 'buyer')}?`,
      content: 'Learners can meet them in practice and certification calls.',
      okText: 'Approve',
      cancelText: 'Not yet',
      onOk: () => lookOnly(`In the app ${plural(waiting.length, 'buyer')} are approved, and learners can meet them.`),
    });

  const row = (b) => {
    const [tone, label] = BUYER_STATUS[b.status];
    const editingThis = editing?.type === 'buyer' && editing.id === b.id;
    const who = [b.title, b.company?.name].filter(Boolean).join(' at ');
    // REAL-TOWNS (23 Dec 2026): the town after the company. RETIRED: const detail = [who, b.is_certification ...
    const detail = [b.company?.city ? `${who}, ${b.company.city}` : who, b.is_certification ? 'Certification buyer' : 'Practice buyer', moodText(b), b.calls ? plural(b.calls, 'call') : null]
      .filter(Boolean)
      .join(' · ');
    return (
      <li key={b.id} className="tq-li p12 soft" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
          <div className="tq-li-text" style={{ flex: '1 1 240px', minWidth: 0 }}>
            <span className="tq-li-title">{b.name}</span>
            <span className="tq-li-detail">{detail}</span>
          </div>
          <Pill tone={tone} sm>
            {label}
          </Pill>
          {!editingThis && (
            <span style={{ display: 'flex', gap: 16, flex: 'none' }}>
              <TextLink onClick={() => open({ type: 'buyer', id: b.id })} aria-label={`Edit buyer ${b.name}`}>
                Edit
              </TextLink>
              {b.status !== 'approved' && (
                <TextLink onClick={() => lookOnly(`In the app this approves ${b.name}, and learners can meet them.`)} aria-label={`Approve buyer ${b.name}`}>
                  Approve
                </TextLink>
              )}
              <TextLink onClick={() => confirmRetire(b)} aria-label={`Retire buyer ${b.name}`}>
                Retire
              </TextLink>
            </span>
          )}
        </div>
        {editingThis && <BuyerEditor buyer={b} onClose={close} />}
      </li>
    );
  };

  const summary = [
    plural(waiting.length + approved.length, 'buyer'),
    waiting.length && `${waiting.length} need${waiting.length === 1 ? 's' : ''} approval`,
    approved.length && `${approved.length} approved`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Card
      title="AI buyers"
      dim={shown ? summary : 'Who learners practise with'}
      aria-labelledby="buyers-h"
      extra={
        <Button size="sm" onClick={() => setShown((s) => !s)} aria-expanded={shown} aria-label={`${shown ? 'Hide' : 'Show'} the AI buyers`}>
          {shown ? 'Hide' : 'Show the AI buyers'}
        </Button>
      }
    >
      {!shown && <p className="tq-small">Made-up buyers for practice and certification calls. Learners meet only approved ones.</p>}
      {shown && (
        <div style={rowBox}>
          {(waiting.length > 0 || !adding) && (
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              {waiting.length > 0 && (
                <Button size="sm" kind="primary" onClick={confirmApproveAll}>
                  Approve all waiting ({waiting.length})
                </Button>
              )}
              {!adding && (
                <Button size="sm" onClick={() => open({ type: 'addBuyer', id: 'new' })}>
                  Add a buyer
                </Button>
              )}
            </div>
          )}
          {/* F-25: editing.role is set when opened from "Add a <role> buyer" in Practise by role */}
          {adding && <AddBuyer key={editing.role || 'any'} initialRole={editing.role} onCancel={close} />}
          {buyers.length === 0 && <p className="tq-small">No AI buyers yet. The AI builds them once the objections are approved.</p>}
          {ORDER.map((status) => {
            const group = buyers.filter((b) => b.status === status);
            if (!group.length) return null;
            return (
              <div key={status} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <h3 className="tq-label" id={`buyers-${status}`}>
                  {BUYER_STATUS[status][1]} ({group.length})
                </h3>
                <ul className="tq-list" aria-labelledby={`buyers-${status}`}>
                  {group.map(row)}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

// ── Objections (course/ObjectionList.jsx) ───────────────────────────────

/** Does the objection match the search (what the buyer says, the answer, the competitor) and the category? */
function objectionMatches(item, { text = '', category = '' }) {
  if (category && item.category !== category) return false;
  const t = text.trim().toLowerCase();
  if (!t) return true;
  return [item.objection, item.response, item.competitor].some((v) => String(v || '').toLowerCase().includes(t));
}

function ObjectionList({ product, objections }) {
  const { modal } = App.useApp();
  const lookOnly = useLookOnly();
  const [shown, setShown] = useState(true);
  const [filter, setFilter] = useState({ text: '', category: '' });
  const waiting = objections.filter((o) => o.status === 'draft');
  const approved = objections.filter((o) => o.status === 'approved');
  const categories = OBJECTION_CATEGORIES.map(([k]) => k).filter((k) => objections.some((o) => o.category === k));
  const filtering = !!filter.text.trim() || !!filter.category;
  const matching = objections.filter((o) => objectionMatches(o, filter));

  const confirmApproveAll = () =>
    modal.confirm({
      title: `Approve ${plural(waiting.length, 'objection')}?`,
      content: 'AI buyers built from now on can raise them.',
      okText: 'Approve',
      cancelText: 'Not yet',
      onOk: () => lookOnly(`In the app ${plural(waiting.length, 'objection')} are approved.`),
    });

  const row = (item) => {
    const [tone, label] = OBJECTION_STATUS[item.status];
    const detail = [categoryName(item.category), item.competitor].filter(Boolean).join(' · ');
    return (
      <li key={item.id} className="tq-li p12 soft" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
          <div className="tq-li-text" style={{ flex: '1 1 260px', minWidth: 0 }}>
            <span className="tq-li-title">“{item.objection}”</span>
            <span className="tq-li-detail">{item.response}</span>
            <span className="tq-li-detail">{detail}</span>
          </div>
          <Pill tone={tone} sm>
            {label}
          </Pill>
          <span style={{ display: 'flex', gap: 16, flex: 'none' }}>
            <TextLink
              onClick={() => lookOnly('In the app this opens the objection, to change what the buyer says, the answer and the category.')}
              aria-label={`Edit objection: ${item.objection}`}
            >
              Edit
            </TextLink>
            {item.status !== 'approved' && (
              <TextLink onClick={() => lookOnly('In the app this approves the objection.')} aria-label={`Approve objection: ${item.objection}`}>
                Approve
              </TextLink>
            )}
            <TextLink
              onClick={() => lookOnly('In the app this rejects the objection, and no new buyer raises it.')}
              aria-label={`Reject objection: ${item.objection}`}
            >
              Reject
            </TextLink>
          </span>
        </div>
      </li>
    );
  };

  // The product's count once the AI has written them (the prototype lists examples of them); none while it builds
  const total = objections.length ? (product.objections ?? objections.length) : 0;
  const summary = [plural(total, 'objection'), waiting.length && `${total} need approval`, approved.length && `${total} approved`].filter(Boolean).join(' · ');

  return (
    <Card
      title="Objections"
      dim={shown ? summary : 'What buyers push back with, and the answers'}
      aria-labelledby="objections-h"
      extra={
        <Button size="sm" onClick={() => setShown((s) => !s)} aria-expanded={shown} aria-label={`${shown ? 'Hide' : 'Show'} the objections`}>
          {shown ? 'Hide' : 'Show the objections'}
        </Button>
      }
    >
      {!shown && (
        <p className="tq-small">
          Common objections with suggested answers. AI buyers are built from the approved ones; an edit to one here does not change buyers already built.
        </p>
      )}
      {shown && (
        <div style={rowBox}>
          {waiting.length > 0 && (
            <div>
              <Button size="sm" kind="primary" onClick={confirmApproveAll}>
                Approve all waiting ({total})
              </Button>
            </div>
          )}
          {objections.length === 0 && <p className="tq-small">No objections yet. The AI writes them while it builds the course.</p>}
          {objections.length > 0 && (
            <>
              <p className="tq-small">
                The prototype shows {objections.length} examples of the product&apos;s {total} objections.
              </p>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <div className="tq-field" style={{ flex: '1 1 260px', maxWidth: 420 }}>
                  <label htmlFor={`obj-search-${product.id}`} className="tq-label sm">
                    Search the objections
                  </label>
                  <input
                    id={`obj-search-${product.id}`}
                    className="tq-input"
                    type="search"
                    placeholder="What the buyer says, the answer or a competitor"
                    value={filter.text}
                    onChange={(e) => setFilter((f) => ({ ...f, text: e.target.value }))}
                  />
                </div>
                {categories.length > 1 && (
                  <div className="tq-field" style={{ flex: '0 1 220px' }}>
                    <label htmlFor={`obj-cat-${product.id}`} className="tq-label sm">
                      Category
                    </label>
                    <select
                      id={`obj-cat-${product.id}`}
                      className="tq-select"
                      value={filter.category}
                      onChange={(e) => setFilter((f) => ({ ...f, category: e.target.value }))}
                    >
                      <option value="">All categories</option>
                      {categories.map((c) => (
                        <option key={c} value={c}>
                          {categoryName(c)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {filtering && (
                  <p className="tq-small" role="status">
                    {matching.length ? `${plural(matching.length, 'objection')} match` : 'No objection matches'}
                  </p>
                )}
              </div>
            </>
          )}
          {ORDER.map((status) => {
            const group = matching.filter((o) => o.status === status);
            if (!group.length) return null;
            return (
              <div key={status} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <h3 className="tq-label" id={`objections-${status}`}>
                  {OBJECTION_STATUS[status][1]} ({group.length})
                </h3>
                <ul className="tq-list" aria-labelledby={`objections-${status}`}>
                  {group.map(row)}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

// ── What the AI builds buyers from (buyers/BuyerSetup.jsx, BuildBuyers.jsx) ─

/** One card: show/hide, the origin pill, the read view, "Change the …", and its AI step. */
function SettingCard({ id, title, noun, dim, intro, view, actions }) {
  const lookOnly = useLookOnly();
  const [shown, setShown] = useState(false);
  const [tone, label] = ORIGIN.default;
  return (
    <Card
      title={title}
      dim={dim}
      aria-labelledby={`${id}-h`}
      extra={
        <span style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 'none' }}>
          <Pill tone={tone} sm>
            {label}
          </Pill>
          <Button size="sm" onClick={() => setShown((s) => !s)} aria-expanded={shown} aria-label={`${shown ? 'Hide' : 'Show'} the ${noun}`}>
            {shown ? 'Hide' : 'Show'}
          </Button>
        </span>
      }
    >
      {!shown && <p className="tq-small">{intro}</p>}
      {shown && (
        <div style={rowBox}>
          {view}
          <div>
            <Button size="sm" onClick={() => lookOnly(`In the app this opens the ${noun} to change them. Saving deletes nothing the AI already wrote.`)}>
              Change the {noun}
            </Button>
          </div>
          {actions}
        </div>
      )}
    </Card>
  );
}

/** Runs an AI step from a card (the real RunStep): here it only says what it would do. */
function RunStep({ label, detail, note }) {
  const lookOnly = useLookOnly();
  return note ? (
    <p className="tq-small">{note}</p>
  ) : (
    <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <Button size="sm" kind="primary" onClick={() => lookOnly(`In the app this starts the AI: ${detail}`)}>
        {label}
      </Button>
      <span className="tq-small">{detail}</span>
    </div>
  );
}

function profileState(product) {
  if (product.step === 'build') return ['new', 'Not written yet'];
  return product.objectionsApproved ? ['good', 'Approved'] : ['warn', 'Needs your review'];
}

function CustomersCard({ product }) {
  const list = DEFAULT_CUSTOMERS;
  const [tone, label] = profileState(product);
  // No customer has a page: a profile is written once (onboarding.service.js runSegments)
  const toWrite = product.step === 'build' ? list.length : 0;
  return (
    <SettingCard
      id="customers"
      title="Customers"
      noun="customers"
      dim={plural(list.length, 'customer')}
      intro="The kinds of buyer the AI writes a profile of: roles, and optionally industries, company sizes, team setups and needs."
      view={
        <ul className="tq-list" aria-label="Customers">
          {list.map((c) => (
            <li key={c.name} className="tq-li p12 soft">
              <span className="tq-li-text">
                <span className="tq-li-title">{c.name}</span>
                <span className="tq-li-detail">{kindName(c.dimension)} · Written from the product&apos;s material</span>
              </span>
              <Pill tone={tone} sm>
                {label}
              </Pill>
            </li>
          ))}
        </ul>
      }
      actions={
        <RunStep
          label="Write the profiles"
          detail={`${plural(toWrite, 'profile')} · about ${money(toWrite * COST.segments)} of AI credit · a few minutes. You approve them in Review, part 2.`}
          note={!toWrite ? 'Every customer has a profile.' : null}
        />
      }
    />
  );
}

function GroupsCard() {
  const { groups, competitor_groups: template } = DEFAULT_OBJECTION_GROUPS;
  // The prototype keeps no top competitors in "What the AI knows"
  const competitors = [];
  const count = groups.length + competitors.length;
  return (
    <SettingCard
      id="groups"
      title="Objection groups"
      noun="objection groups"
      dim={plural(count, 'group')}
      intro="The topics the AI writes objections for, each with good answers from the product's material. Buyers raise them in calls."
      view={
        <>
          <p className="tq-small" aria-label="Competitor groups">
            <strong>Competitor groups:</strong> one per top competitor in What the AI knows (Edit product), up to {template.max}. None listed yet.
          </p>
          <ul className="tq-list" aria-label="Objection groups">
            {groups.map((g) => (
              <li key={g.key} className="tq-li p12 soft">
                <span className="tq-li-text">
                  <span className="tq-li-title">{g.label}</span>
                  <span className="tq-li-detail">{g.focus}</span>
                  <span className="tq-li-detail">{g.target} objections · Searches the product&apos;s material</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      }
      actions={
        <RunStep
          label="Write the objections"
          detail={`about ${money(count * COST.objections)} of AI credit · a few minutes. Approved objections are never changed.`}
        />
      }
    />
  );
}

function PresetsCard({ product }) {
  const lookOnly = useLookOnly();
  const presets = presetStates(product);
  const todo = presets.filter((p) => p.state === 'todo').length;
  const describe = (p) =>
    [p.is_certification ? 'Certification' : 'Practice', p.role, p.employees ? `${Number(p.employees).toLocaleString('en-US')} employees` : null].filter(Boolean).join(' · ');
  const ready = product.step !== 'build' && product.objectionsApproved;
  return (
    <SettingCard
      id="presets"
      title="Buyer presets"
      noun="buyer presets"
      dim={plural(presets.length, 'preset')}
      intro="The buyers the AI builds: a role and a company size, for practice or for the certification call. The AI picks the rest."
      view={
        <ul className="tq-list" aria-label="Buyer presets">
          {presets.map((p) => {
            const [tone, label] = PRESET_STATE[p.state];
            return (
              <li key={p.key} className="tq-li p12 soft">
                <span className="tq-li-text">
                  <span className="tq-li-title">{p.label}</span>
                  <span className="tq-li-detail">{describe(p)}</span>
                  {p.state === 'built' && <span className="tq-li-detail">Built: {p.buyer}</span>}
                </span>
                <Pill tone={tone} sm>
                  {label}
                </Pill>
              </li>
            );
          })}
        </ul>
      }
      actions={
        // As BuildBuyers.jsx: nothing to say when every preset is built
        todo > 0 && (
          <div className="tq-box" style={{ display: 'flex', flexDirection: 'column', gap: 10 }} role="group" aria-label="Build the AI buyers">
            <p className="tq-small">No AI buyers yet. They are built from the approved customers and objections.</p>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <Button
                kind="primary"
                disabled={!ready}
                onClick={() =>
                  lookOnly(`In the app the AI builds ${plural(todo, 'buyer')}: about ${money(todo * COST.personas)} of AI credit · a few minutes. They arrive as drafts.`)
                }
              >
                Build the AI buyers
              </Button>
              {ready && (
                <span className="tq-small">
                  {plural(todo, 'buyer')} · about {money(todo * COST.personas)} of AI credit · a few minutes
                </span>
              )}
            </div>
            {!ready && <p className="tq-help">The customers and objections are approved first, in Review, part 2.</p>}
          </div>
        )
      }
    />
  );
}

function BuyerSetup({ product }) {
  return (
    <section aria-labelledby="setup-h" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div>
        <h2 id="setup-h" className="tq-h2 md">
          What the AI builds buyers from
        </h2>
        <p className="tq-small">
          Every product starts with the default customers, objection groups and buyer presets. The AI writes the profiles and the objections from this
          product&apos;s own material, and learners never change them.
        </p>
      </div>
      <CustomersCard product={product} />
      <GroupsCard />
      <PresetsCard product={product} />
    </section>
  );
}

// ── The tab ─────────────────────────────────────────────────────────────

export default function BuyersView({ product }) {
  // { type: buyer | addBuyer (with role), id }: one form open at a time, as the real useEditing
  const [editing, setEditing] = useState(null);
  const ctx = { editing, open: setEditing, close: () => setEditing(null) };
  const buyers = tabBuyers(product);
  const objections = tabObjections(product);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <Band>
        Look only: a copy of the app&apos;s AI buyers tab with example data. Show, Edit and the search work; Save, Add, Approve and the AI steps say what would
        happen, and nothing is saved.
      </Band>
      <PractiseByRole buyers={buyers} ctx={ctx} />
      <BuyerList buyers={buyers} ctx={ctx} />
      <ObjectionList product={product} objections={objections} />
      <BuyerSetup product={product} />
    </div>
  );
}
