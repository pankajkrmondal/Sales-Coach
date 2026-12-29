import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import api from '../../../../services/api.js';
import { Button, Card, Field, Pill, TextLink } from '../../../../tq/ui.jsx';
import { apiMessage, same } from '../course/shared.js';
import { buyersQuery } from '../course/queries.js';
import BuildBuyers from './BuildBuyers.jsx';
import {
  COST, freeKey, isSourceRef, keyPart, KINDS, kindName, lastRun, lines, money, ORIGIN, plural, saveSetting, startStep,
} from './setup.js';

/**
 * G-03: "What the AI builds buyers from", on the AI buyers tab (F-25). Three cards, folded shut:
 *  1. Customers       the customer profiles the AI writes (settings.segments); a page is optional
 *  2. Objection groups what the objection library is built from (settings.objection_groups); pages optional
 *  3. Buyer presets   the buyers Build the AI buyers makes (settings.personas)
 * Each list is the product's saved one, else its data file (MeraWork), else the default every product starts
 * with (origin pill). Save sends PUT /admin/products/:id/settings; "Use the default again" sends null. Saving
 * deletes nothing the AI already wrote. Only the Super Admin changes them or runs the AI, and not while the AI
 * works on the product; everyone else reads.
 */

const half = { flex: '1 1 180px', minWidth: 0 };
const rowBox = { display: 'flex', flexDirection: 'column', gap: 12 };

/** One card: show/hide, the origin pill, read view, edit form, Save / Use the default again / Cancel. */
function SettingCard({ id, title, noun, dim, intro, product, ctx, settingKey, value, origin, toRows, check, view, form, actions }) {
  const { message, modal } = App.useApp();
  const queryClient = useQueryClient();
  const canChange = ctx.isSuper && !ctx.readOnly;
  const [shown, setShown] = useState(false);
  const editingThis = ctx.editing?.type === 'setup' && ctx.editing.id === id;
  const [rows, setRows] = useState(null);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');

  // The form starts from the list as it is when Change is pressed; a later refetch does not reset it
  useEffect(() => {
    if (editingThis) {
      setRows(toRows(value));
      setErrors({});
      setServerError('');
    } else setRows(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingThis]);
  const dirty = !!rows && !same(rows, toRows(value));
  const { setDirty } = ctx;
  useEffect(() => {
    if (editingThis) setDirty(dirty);
  }, [dirty, editingThis, setDirty]);

  const refresh = () =>
    Promise.all([['product-setup', product.id], ['buyers', product.id], ['segments', product.id]].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
  const save = useMutation({
    mutationFn: (next) => saveSetting(product.id, settingKey, next),
    onMutate: () => setServerError(''),
    onSuccess: async () => {
      await refresh();
      ctx.onSaved(null, `${title} saved.`);
    },
    // A refusal keeps what was typed
    onError: (err) => setServerError(apiMessage(err, `The ${noun} were not saved.`)),
  });
  const reset = useMutation({
    mutationFn: () => saveSetting(product.id, settingKey, null),
    onSuccess: async () => {
      message.success(`The default ${noun} apply again.`);
      await refresh();
    },
    onError: (err) => message.error(apiMessage(err, `The ${noun} were not changed.`)),
  });

  const submit = (e) => {
    e.preventDefault();
    const { value: next, errors: found } = check(rows);
    setErrors(found);
    if (Object.keys(found).length) return;
    save.mutate(next);
  };
  const confirmReset = () =>
    ctx.guard(() =>
      modal.confirm({
        title: `Use the default ${noun} again?`,
        content: 'Your changes to this list are removed. Nothing the AI already wrote is deleted.',
        okText: 'Use the default',
        cancelText: 'Keep my list',
        onOk: () => reset.mutateAsync().catch(() => {}),
      }),
    );
  const hide = () =>
    ctx.guard(() => {
      if (editingThis) ctx.stopEditing();
      setShown(false);
    });
  const [tone, label] = ORIGIN[origin] || ORIGIN.none;
  const open = shown || editingThis;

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
          <Button size="sm" onClick={() => (open ? hide() : setShown(true))} aria-expanded={open} aria-label={`${open ? 'Hide' : 'Show'} the ${noun}`}>
            {open ? 'Hide' : 'Show'}
          </Button>
        </span>
      }
    >
      {!open && <p className="tq-small">{intro}</p>}
      {open && !editingThis && (
        <div style={rowBox}>
          {view}
          {canChange && (
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              <Button size="sm" onClick={() => ctx.open({ type: 'setup', id })}>
                Change the {noun}
              </Button>
              {origin === 'saved' && (
                <Button size="sm" onClick={confirmReset} disabled={reset.isPending}>
                  Use the default again
                </Button>
              )}
            </div>
          )}
          {actions}
        </div>
      )}
      {editingThis && rows && (
        <form onSubmit={submit} noValidate aria-label={`Change the ${noun}`} style={rowBox}>
          {form({ rows, setRows, errors, busy: save.isPending })}
          {serverError && (
            <p className="tq-error" role="alert">
              {serverError}
            </p>
          )}
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Button type="submit" kind="primary" disabled={save.isPending}>
              {save.isPending ? 'Saving…' : 'Save'}
            </Button>
            <Button onClick={ctx.close} disabled={save.isPending}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

/** Runs an AI step from a card (segments or objections): the product is busy and read only until it finishes. */
function RunStep({ product, step, label, detail, run, disabled, note }) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [error, setError] = useState('');
  const start = useMutation({
    mutationFn: () => startStep(product.id, step),
    onMutate: () => setError(''),
    onSuccess: async () => {
      message.success('The AI has started. This tab is read only until it finishes.');
      await Promise.all([['product', product.id], ['product-setup', product.id]].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    },
    onError: (err) => setError(apiMessage(err, 'The AI could not be started.')),
  });
  const last = lastRun(run);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {last && <p className={last.tone === 'bad' ? 'tq-error' : 'tq-small'}>{last.text}</p>}
      {note ? (
        <p className="tq-small">{note}</p>
      ) : (
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <Button size="sm" kind="primary" onClick={() => start.mutate()} disabled={disabled || start.isPending}>
            {start.isPending ? 'Starting…' : label}
          </Button>
          <span className="tq-small">{detail}</span>
        </div>
      )}
      {error && (
        <p className="tq-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** A row of a form list, with Remove. */
function FormRow({ label, onRemove, busy, children }) {
  return (
    <li className="tq-box" style={{ display: 'flex', flexDirection: 'column', gap: 10 }} aria-label={label}>
      {children}
      <div>
        <TextLink onClick={onRemove} disabled={busy} aria-label={`Remove ${label}`}>
          Remove
        </TextLink>
      </div>
    </li>
  );
}

const update = (setRows, i, patch) => setRows((cur) => cur.map((r, k) => (k === i ? { ...r, ...patch } : r)));
const remove = (setRows, i) => setRows((cur) => cur.filter((_, k) => k !== i));

// ── 1. Customers ──────────────────────────────────────────────────────

const customerRows = (list) => (list || []).map((s) => ({ dimension: s.dimension, name: s.name, url: s.url || '' }));

function checkCustomers(rows) {
  const errors = {};
  const seen = new Set();
  rows.forEach((r, i) => {
    const name = r.name.trim();
    if (!name) errors[`${i}-name`] = 'Give the customer a name.';
    else if (name.length > 100) errors[`${i}-name`] = 'Use 100 characters or fewer.';
    else if (seen.has(`${r.dimension}|${name.toLowerCase()}`)) errors[`${i}-name`] = `There is already a ${kindName(r.dimension).toLowerCase()} with this name.`;
    seen.add(`${r.dimension}|${name.toLowerCase()}`);
    if (!isSourceRef(r.url.trim())) errors[`${i}-url`] = 'Use a full web address starting with https://, or leave it empty.';
  });
  return { errors, value: rows.map((r) => ({ dimension: r.dimension, name: r.name.trim(), url: r.url.trim() || null })) };
}

function profileState(segment) {
  if (segment?.status === 'approved') return ['good', 'Approved'];
  if (segment?.profile?.summary) return ['warn', 'Needs your review'];
  return ['new', 'Not written yet'];
}

function CustomersCard({ product, setup, ctx, segments }) {
  const list = setup.settings?.segments || [];
  const byName = new Map((segments || []).map((s) => [`${s.dimension}|${s.name}`, s]));
  const written = (c) => !!byName.get(`${c.dimension}|${c.name}`)?.profile?.summary;
  const approved = (c) => byName.get(`${c.dimension}|${c.name}`)?.status === 'approved';
  const edited = (c) => !!byName.get(`${c.dimension}|${c.name}`)?.profile?._meta?.edited_at; // 6F: by hand, left alone
  // Rows without a page are written once; rows with a page are written again unless approved (onboarding.service.js runSegments)
  const toWrite = list.filter((c) => (c.url ? !approved(c) && !edited(c) : !written(c))).length;
  const canRun = ctx.isSuper && !ctx.readOnly;

  const view = list.length ? (
    <ul className="tq-list" aria-label="Customers">
      {list.map((c) => {
        const [tone, label] = profileState(byName.get(`${c.dimension}|${c.name}`));
        return (
          <li key={`${c.dimension}|${c.name}`} className="tq-li p12 soft">
            <span className="tq-li-text">
              <span className="tq-li-title">{c.name}</span>
              <span className="tq-li-detail">
                {kindName(c.dimension)} · {c.url ? `Written from ${c.url}` : "Written from the product's material"}
              </span>
            </span>
            <Pill tone={tone} sm>
              {label}
            </Pill>
          </li>
        );
      })}
    </ul>
  ) : (
    <p className="tq-small">No customers. Without a role, no buyer can be built.</p>
  );

  return (
    <SettingCard
      id="customers"
      title="Customers"
      noun="customers"
      dim={plural(list.length, 'customer')}
      intro="The kinds of buyer the AI writes a profile of: roles, and optionally industries, company sizes, team setups and needs."
      product={product}
      ctx={ctx}
      settingKey="segments"
      value={list}
      origin={setup.origin?.segments}
      toRows={customerRows}
      check={checkCustomers}
      view={view}
      actions={
        canRun && (
          <RunStep
            product={product}
            step="segments"
            run={setup.onboarding?.segments}
            label="Write the profiles"
            detail={`${plural(toWrite, 'profile')} · about ${money(toWrite * COST.segments)} of AI credit · a few minutes. You approve them in Review, part 2.`}
            note={list.length && !toWrite ? 'Every customer has a profile.' : !list.length ? 'Add a customer first.' : null}
          />
        )
      }
      form={({ rows, setRows, errors, busy }) => (
        <>
          <p className="tq-help">
            A page is optional. Left empty, the AI writes the profile from the product&apos;s material. Removing a customer keeps the profile and the buyers already
            written from it until you retire them.
          </p>
          <ul className="tq-list" aria-label="Customers to save" style={{ gap: 8 }}>
            {rows.map((r, i) => (
              <FormRow key={i} label={`customer ${i + 1}${r.name ? ` (${r.name})` : ''}`} onRemove={() => remove(setRows, i)} busy={busy}>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  <Field label="Kind" htmlFor={`cu-${i}-kind`} style={{ flex: '0 1 180px' }}>
                    <select id={`cu-${i}-kind`} className="tq-select" value={r.dimension} onChange={(e) => update(setRows, i, { dimension: e.target.value })} disabled={busy}>
                      {KINDS.map(([k, name]) => (
                        <option key={k} value={k}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Name" htmlFor={`cu-${i}-name`} error={errors[`${i}-name`]} style={half}>
                    <input id={`cu-${i}-name`} className="tq-input" value={r.name} onChange={(e) => update(setRows, i, { name: e.target.value })} aria-invalid={!!errors[`${i}-name`]} disabled={busy} />
                  </Field>
                  <Field label="Page" htmlFor={`cu-${i}-url`} optional error={errors[`${i}-url`]} style={{ flex: '2 1 260px', minWidth: 0 }}>
                    <input id={`cu-${i}-url`} className="tq-input" value={r.url} placeholder="https://" onChange={(e) => update(setRows, i, { url: e.target.value })} aria-invalid={!!errors[`${i}-url`]} disabled={busy} />
                  </Field>
                </div>
              </FormRow>
            ))}
          </ul>
          <div>
            <Button size="sm" onClick={() => setRows((cur) => [...cur, { dimension: 'role', name: '', url: '' }])} disabled={busy}>
              Add a customer
            </Button>
          </div>
        </>
      )}
    />
  );
}

// ── 2. Objection groups ───────────────────────────────────────────────

const groupRows = (config) =>
  (config?.groups || []).map((g) => ({ key: g.key, label: g.label, focus: g.focus, target: g.target || '10 to 14', pages: (g.urls || []).join('\n'), url_prefix: g.url_prefix || '' }));

function checkGroups(rows, config) {
  const errors = {};
  const taken = new Set(rows.filter((r) => r.key).map((r) => r.key));
  const groups = rows.map((r, i) => {
    if (r.label.trim().length < 2) errors[`${i}-label`] = 'Give the group a name.';
    else if (r.label.trim().length > 200) errors[`${i}-label`] = 'Use 200 characters or fewer.';
    if (r.focus.trim().length < 5) errors[`${i}-focus`] = 'Say what buyers object to.';
    else if (r.focus.trim().length > 2000) errors[`${i}-focus`] = 'Use 2,000 characters or fewer.';
    if (!r.target.trim() || r.target.trim().length > 20) errors[`${i}-target`] = 'For example: 10 to 14.';
    const urls = lines(r.pages);
    if (urls.some((u) => !isSourceRef(u))) errors[`${i}-pages`] = 'One full web address per line, starting with https://.';
    let key = r.key;
    if (!key) {
      const base = keyPart(r.label);
      key = freeKey(base.length >= 2 ? base.slice(0, 40) : `group-${base || 'new'}`, taken);
      taken.add(key);
    }
    return { key, label: r.label.trim(), focus: r.focus.trim(), urls, ...(r.url_prefix ? { url_prefix: r.url_prefix } : {}), target: r.target.trim() };
  });
  // Keeps the segment and competitor templates as they are
  return { errors, value: { ...(config || {}), groups } };
}

function GroupsCard({ product, setup, ctx }) {
  const config = setup.settings?.objection_groups || null;
  const groups = config?.groups || [];
  const template = config?.competitor_groups;
  const competitors = (setup.settings?.facts?.top_competitors || []).slice(0, Number.isInteger(template?.max) ? template.max : 3);
  const count = groups.length + (template ? competitors.length : 0);
  const canRun = ctx.isSuper && !ctx.readOnly;
  const source = (g) =>
    g.urls?.length ? plural(g.urls.length, 'page') : g.url_prefix ? `Pages under ${g.url_prefix}` : "Searches the product's material";

  const view = (
    <>
      {template && (
        <p className="tq-small" aria-label="Competitor groups">
          <strong>Competitor groups:</strong> one per top competitor in What the AI knows (Edit product), up to {template.max ?? 3}.{' '}
          {competitors.length ? `Now: ${competitors.join(', ')}.` : 'None listed yet.'}
        </p>
      )}
      {groups.length ? (
        <ul className="tq-list" aria-label="Objection groups">
          {groups.map((g) => (
            <li key={g.key} className="tq-li p12 soft">
              <span className="tq-li-text">
                <span className="tq-li-title">{g.label}</span>
                <span className="tq-li-detail">{g.focus}</span>
                <span className="tq-li-detail">
                  {g.target || '10 to 14'} objections · {source(g)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="tq-small">No objection groups.</p>
      )}
    </>
  );

  return (
    <SettingCard
      id="groups"
      title="Objection groups"
      noun="objection groups"
      dim={plural(count, 'group')}
      intro="The topics the AI writes objections for, each with good answers from the product's material. Buyers raise them in calls."
      product={product}
      ctx={ctx}
      settingKey="objection_groups"
      value={config}
      origin={setup.origin?.objection_groups}
      toRows={groupRows}
      check={(rows) => checkGroups(rows, config)}
      view={view}
      actions={
        canRun && (
          <RunStep
            product={product}
            step="objections"
            run={setup.onboarding?.objections}
            label="Write the objections"
            detail={`about ${money(setup.estimates?.objections ?? count * COST.objections)} of AI credit · a few minutes. Approved objections are never changed.`}
            note={!count ? 'Add an objection group first.' : null}
          />
        )
      }
      form={({ rows, setRows, errors, busy }) => (
        <>
          <p className="tq-help">Pages are optional. Left empty, the AI searches the product&apos;s material for the group&apos;s topic.</p>
          <ul className="tq-list" aria-label="Objection groups to save" style={{ gap: 8 }}>
            {rows.map((r, i) => (
              <FormRow key={i} label={`group ${i + 1}${r.label ? ` (${r.label})` : ''}`} onRemove={() => remove(setRows, i)} busy={busy}>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  <Field label="Name" htmlFor={`og-${i}-label`} error={errors[`${i}-label`]} style={{ flex: '3 1 260px', minWidth: 0 }}>
                    <input id={`og-${i}-label`} className="tq-input" value={r.label} onChange={(e) => update(setRows, i, { label: e.target.value })} aria-invalid={!!errors[`${i}-label`]} disabled={busy} />
                  </Field>
                  <Field label="How many" htmlFor={`og-${i}-target`} error={errors[`${i}-target`]} style={{ flex: '0 1 140px' }}>
                    <input id={`og-${i}-target`} className="tq-input" value={r.target} onChange={(e) => update(setRows, i, { target: e.target.value })} aria-invalid={!!errors[`${i}-target`]} disabled={busy} />
                  </Field>
                </div>
                <Field label="What buyers object to" htmlFor={`og-${i}-focus`} error={errors[`${i}-focus`]}>
                  <textarea id={`og-${i}-focus`} className="tq-textarea" rows={2} value={r.focus} onChange={(e) => update(setRows, i, { focus: e.target.value })} aria-invalid={!!errors[`${i}-focus`]} disabled={busy} />
                </Field>
                <Field label="Pages" htmlFor={`og-${i}-pages`} optional help={r.url_prefix ? `Also every page under ${r.url_prefix}.` : 'One web address per line.'} error={errors[`${i}-pages`]}>
                  <textarea id={`og-${i}-pages`} className="tq-textarea" rows={2} value={r.pages} onChange={(e) => update(setRows, i, { pages: e.target.value })} aria-invalid={!!errors[`${i}-pages`]} disabled={busy} />
                </Field>
              </FormRow>
            ))}
          </ul>
          <div>
            <Button size="sm" onClick={() => setRows((cur) => [...cur, { key: '', label: '', focus: '', target: '10 to 14', pages: '', url_prefix: '' }])} disabled={busy}>
              Add a group
            </Button>
          </div>
        </>
      )}
    />
  );
}

// ── 3. Buyer presets ──────────────────────────────────────────────────

const OPTIONAL_KINDS = KINDS.slice(1);
const presetRows = (list) =>
  (list || []).map((p) => ({
    key: p.key,
    label: p.label || '',
    use: p.is_certification ? 'cert' : 'practice',
    role: p.role || '',
    industry: p.industry || '',
    size: p.size || '',
    team: p.team || '',
    need: p.need || '',
    employees: p.employees ? String(p.employees) : '',
  }));

function checkPresets(rows) {
  const errors = {};
  const taken = new Set(rows.filter((r) => r.key).map((r) => r.key));
  const value = rows.map((r, i) => {
    if (!r.role) errors[`${i}-role`] = 'Choose a role.';
    if (r.label.trim().length > 200) errors[`${i}-label`] = 'Use 200 characters or fewer.';
    const emp = r.employees.trim();
    if (emp && (!/^\d+$/.test(emp) || Number(emp) < 2 || Number(emp) > 200000)) errors[`${i}-employees`] = 'A whole number from 2 to 200,000, or leave it empty.';
    let key = r.key;
    if (!key) {
      key = freeKey(`${r.use === 'cert' ? 'cert' : 'practice'}-${keyPart(r.role) || 'buyer'}`.slice(0, 50), taken);
      taken.add(key);
    }
    const out = { key, label: r.label.trim(), role: r.role, employees: emp ? Number(emp) : null, is_certification: r.use === 'cert' };
    for (const [k] of OPTIONAL_KINDS) out[k] = r[k] || null;
    return out;
  });
  return { errors, value };
}

const PRESET_STATE = {
  built: ['good', 'Built'],
  todo: ['new', 'Not built'],
  waiting: ['warn', 'Waiting'],
};

function PresetsCard({ product, setup, ctx, buyers }) {
  const list = setup.settings?.personas || [];
  const customers = setup.settings?.segments || [];
  const choices = (kind) => customers.filter((c) => c.dimension === kind).map((c) => c.name);
  const states = new Map((buyers?.presets || []).map((p) => [p.key, p]));
  const canBuild = ctx.isSuper && !ctx.readOnly;

  const describe = (p) =>
    [p.is_certification ? 'Certification' : 'Practice', p.role, p.employees ? `${Number(p.employees).toLocaleString('en-US')} employees` : null, ...OPTIONAL_KINDS.map(([k]) => p[k])]
      .filter(Boolean)
      .join(' · ');

  const view = list.length ? (
    <ul className="tq-list" aria-label="Buyer presets">
      {list.map((p) => {
        const s = states.get(p.key);
        const [tone, label] = PRESET_STATE[s?.state] || ['mist', '…'];
        return (
          <li key={p.key} className="tq-li p12 soft">
            <span className="tq-li-text">
              <span className="tq-li-title">{p.label || `${p.role} (${p.is_certification ? 'certification' : 'practice'})`}</span>
              <span className="tq-li-detail">{describe(p)}</span>
              {s?.state === 'built' && s.persona && <span className="tq-li-detail">Built: {s.persona.name}</span>}
              {s?.state === 'waiting' && <span className="tq-li-detail">{s.reason}</span>}
            </span>
            <Pill tone={tone} sm>
              {label}
            </Pill>
          </li>
        );
      })}
    </ul>
  ) : (
    <p className="tq-small">No buyer presets.</p>
  );

  return (
    <SettingCard
      id="presets"
      title="Buyer presets"
      noun="buyer presets"
      dim={plural(list.length, 'preset')}
      intro="The buyers the AI builds: a role and a company size, for practice or for the certification call. The AI picks the rest."
      product={product}
      ctx={ctx}
      settingKey="personas"
      value={list}
      origin={setup.origin?.personas}
      toRows={presetRows}
      check={checkPresets}
      view={view}
      actions={<BuildBuyers productId={product.id} data={buyers} canBuild={canBuild} showWaiting={false} />}
      form={({ rows, setRows, errors, busy }) => (
        <>
          <p className="tq-help">
            The role comes from the customers. Industry, size, team and need are optional: left empty, the AI picks what fits. A preset is built once its customer
            profiles are approved.
          </p>
          <ul className="tq-list" aria-label="Buyer presets to save" style={{ gap: 8 }}>
            {rows.map((r, i) => {
              const roles = [...new Set([...choices('role'), ...(r.role ? [r.role] : [])])];
              return (
                <FormRow key={i} label={`preset ${i + 1}${r.label ? ` (${r.label})` : ''}`} onRemove={() => remove(setRows, i)} busy={busy}>
                  <Field label="Name" htmlFor={`bp-${i}-label`} optional error={errors[`${i}-label`]}>
                    <input id={`bp-${i}-label`} className="tq-input" value={r.label} onChange={(e) => update(setRows, i, { label: e.target.value })} aria-invalid={!!errors[`${i}-label`]} disabled={busy} />
                  </Field>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <Field label="Used for" htmlFor={`bp-${i}-use`} style={half}>
                      <select id={`bp-${i}-use`} className="tq-select" value={r.use} onChange={(e) => update(setRows, i, { use: e.target.value })} disabled={busy}>
                        <option value="practice">Practice</option>
                        <option value="cert">Certification</option>
                      </select>
                    </Field>
                    <Field label="Role" htmlFor={`bp-${i}-role`} error={errors[`${i}-role`]} style={half}>
                      <select id={`bp-${i}-role`} className="tq-select" value={r.role} onChange={(e) => update(setRows, i, { role: e.target.value })} aria-invalid={!!errors[`${i}-role`]} disabled={busy}>
                        <option value="">Choose a role</option>
                        {roles.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Employees" htmlFor={`bp-${i}-emp`} optional error={errors[`${i}-employees`]} style={half}>
                      <input id={`bp-${i}-emp`} className="tq-input" inputMode="numeric" value={r.employees} onChange={(e) => update(setRows, i, { employees: e.target.value })} aria-invalid={!!errors[`${i}-employees`]} disabled={busy} />
                    </Field>
                  </div>
                  {OPTIONAL_KINDS.some(([k]) => choices(k).length || r[k]) && (
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                      {OPTIONAL_KINDS.filter(([k]) => choices(k).length || r[k]).map(([k, name]) => (
                        <Field key={k} label={name} htmlFor={`bp-${i}-${k}`} optional style={half}>
                          <select id={`bp-${i}-${k}`} className="tq-select" value={r[k]} onChange={(e) => update(setRows, i, { [k]: e.target.value })} disabled={busy}>
                            <option value="">Any</option>
                            {[...new Set([...choices(k), ...(r[k] ? [r[k]] : [])])].map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>
                        </Field>
                      ))}
                    </div>
                  )}
                </FormRow>
              );
            })}
          </ul>
          <div>
            <Button
              size="sm"
              onClick={() => setRows((cur) => [...cur, { key: '', label: '', use: 'practice', role: '', industry: '', size: '', team: '', need: '', employees: '' }])}
              disabled={busy}
            >
              Add a preset
            </Button>
          </div>
        </>
      )}
    />
  );
}

export default function BuyerSetup({ product, setup, ctx }) {
  const segmentsQ = useQuery({
    queryKey: ['segments', product.id],
    queryFn: async () => (await api.get(`/admin/products/${product.id}/segments`)).data?.segments || [],
  });
  const buyersQ = useQuery(buyersQuery(product.id));
  if (!setup) return null;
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
      <CustomersCard product={product} setup={setup} ctx={ctx} segments={segmentsQ.data} />
      <GroupsCard product={product} setup={setup} ctx={ctx} />
      <PresetsCard product={product} setup={setup} ctx={ctx} buyers={buyersQ.data} />
    </section>
  );
}
