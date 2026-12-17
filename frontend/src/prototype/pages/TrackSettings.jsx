import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { App } from 'antd';
import { useProto } from '../store.jsx';
import { DEFAULT_SETTINGS, TRACK_PURPOSES } from '../data.js';
import { Button, Card, CardHead, Crumbs, Field, LinkButton, PageHead, Switch } from '../ui.jsx';
import Icon from '../icons.jsx';
import { trackLook } from '../selectors.js';
import { TrackStatusPill } from './Tracks.jsx';

const STAGE_ROWS = [
  ['learning', 'Learning', `Modules and quizzes. Pass mark ${DEFAULT_SETTINGS.passMark}%.`],
  ['practise', 'Practise', `AI roleplay calls until readiness reaches ${DEFAULT_SETTINGS.readiness}%.`],
  ['cert', 'Certification', 'A scored call; the certificate follows.'],
];

/** A short list to add to and remove from: the skills scored, and the track's modules. */
function Tags({ id, items, onChange, placeholder, word }) {
  const [text, setText] = useState('');
  const add = () => {
    const value = text.trim();
    if (value && !items.includes(value)) onChange([...items, value]);
    setText('');
  };
  return (
    <>
      {items.length > 0 && (
        <div className="tq-chips" style={{ gap: 8 }}>
          {items.map((item) => (
            <span key={item} className="tq-tag">
              {item}
              <button type="button" aria-label={`Remove ${item}`} onClick={() => onChange(items.filter((x) => x !== item))}>
                ×
              </button>
            </span>
          ))}
        </div>
      )}
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          id={id}
          className="tq-input"
          style={{ flex: 1, minWidth: 0 }}
          placeholder={placeholder}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        <Button onClick={add} disabled={!text.trim()} aria-label={`Add ${word}`}>
          Add
        </Button>
      </div>
    </>
  );
}

const FIELDS = ['name', 'stages', 'plays', 'skills', 'certTitle', 'requires', 'modules'];
const pickFields = (t) => Object.fromEntries(FIELDS.map((k) => [k, t[k]]));

function Form({ track }) {
  const { act } = useProto();
  const { message } = App.useApp();
  const [draft, setDraft] = useState(() => pickFields(track));
  const set = (changes) => setDraft((d) => ({ ...d, ...changes }));
  const changed = JSON.stringify(draft) !== JSON.stringify(pickFields(track));
  const look = trackLook(track);
  const { stages } = draft;
  const example = track.status === 'template';

  // Certification is a scored call, so it needs Practise
  const setStage = (key, on) => {
    const next = { ...stages, [key]: on };
    if (key === 'practise' && !on) next.cert = false;
    if (key === 'cert' && on) next.practise = true;
    if (!next.learning && !next.practise) {
      message.info('A track needs at least Learning or Practise.');
      return;
    }
    set({ stages: next });
  };

  const save = () => {
    const name = draft.name.trim();
    set({ name });
    act('TRACK_SAVE', { id: track.id, changes: { ...draft, name } });
    message.success('Settings saved.');
  };

  const move = (status) => {
    act('TRACK_STATUS', { id: track.id, status });
    message.success(status === 'live' ? 'Approved. You can add this track to any product now.' : 'Sent for review.');
  };

  return (
    <div className="tq-wrap">
      <Card style={{ flex: '3 1 460px' }} aria-labelledby="ts-h">
        <CardHead id="ts-h" icon={look.icon} tone={look.tone} title="Track settings" sub="Its stages, rules and certificate." />
        <Field label="Name" htmlFor="ts-name" error={!draft.name.trim() ? 'Enter a name for the track.' : undefined}>
          <input id="ts-name" className="tq-input" value={draft.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={!draft.name.trim()} />
        </Field>
        <div>
          {STAGE_ROWS.map(([key, label, note]) => (
            <div key={key} className="tq-setrow">
              <span className="tq-li-text">
                <span id={`ts-${key}`} style={{ fontWeight: 600 }}>
                  {label}
                </span>
                <span className="tq-li-detail">{note}</span>
              </span>
              <Switch checked={stages[key]} onChange={(on) => setStage(key, on)} labelledBy={`ts-${key}`} />
            </div>
          ))}
        </div>
        {stages.practise && (
          <>
            <Field label="In Practise the AI plays" htmlFor="ts-plays" help="A buyer for sales; for support, an upset customer.">
              <input id="ts-plays" className="tq-input" value={draft.plays} onChange={(e) => set({ plays: e.target.value })} placeholder="For example: A buyer" />
            </Field>
            <Field label="Skills scored" htmlFor="ts-skills" help="The AI proposes these from the track’s sources; you can change them.">
              <Tags id="ts-skills" items={draft.skills} onChange={(skills) => set({ skills })} placeholder="Add a skill" word="the skill" />
            </Field>
          </>
        )}
        {stages.cert && (
          <Field label="Certificate" htmlFor="ts-cert" help="[Product] becomes the name of the product the track is added to.">
            <input id="ts-cert" className="tq-input" value={draft.certTitle} onChange={(e) => set({ certTitle: e.target.value })} placeholder="[Product] Sales Certification" />
          </Field>
        )}
        <Field label="Order" htmlFor="ts-requires">
          <select id="ts-requires" className="tq-select" value={draft.requires} onChange={(e) => set({ requires: e.target.value })}>
            <option value="">Open from the start</option>
            <option value="Product knowledge">Requires Product knowledge first</option>
          </select>
        </Field>
        <div className="tq-logactions">
          <Button kind="primary" onClick={save} disabled={!changed || !draft.name.trim()}>
            Save settings
          </Button>
          {changed && <span className="tq-help">You have changes that are not saved.</span>}
        </div>
      </Card>

      <div style={{ flex: '2 1 300px', display: 'flex', flexDirection: 'column', gap: 24, minWidth: 0 }}>
        <Card aria-labelledby="tm-h">
          <CardHead id="tm-h" icon="learn" title="Modules" sub={`${draft.modules.length} module${draft.modules.length === 1 ? '' : 's'}`} />
          {draft.modules.length > 0 && (
            <ol className="tq-minirows">
              {draft.modules.map((m, i) => (
                <li key={m}>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    {i + 1}. {m}
                  </span>
                  <button type="button" className="tq-iconbtn" aria-label={`Remove ${m}`} onClick={() => set({ modules: draft.modules.filter((x) => x !== m) })}>
                    <Icon name="close" size={14} width={2} />
                  </button>
                </li>
              ))}
            </ol>
          )}
          <AddModuleTitle items={draft.modules} onChange={(modules) => set({ modules })} />
        </Card>
        <Card aria-labelledby="tn-h">
          <CardHead id="tn-h" icon="flag" title="Status" extra={<TrackStatusPill status={track.status} />} />
          <p className="tq-small">
            {
              {
                draft: 'Only you see a draft. Send it for review when its modules and settings are right.',
                review: 'Check the modules and settings, then approve the track.',
                live: 'You can add this track to a product, on the product’s page or when you add a product.',
                template: 'A template is copied, never changed by the copies. Use it for a new track or a module.',
              }[track.status]
            }
          </p>
          {track.status === 'draft' && (
            <Button kind="primary" onClick={() => move('review')} disabled={changed || !track.modules.length}>
              Send for review
            </Button>
          )}
          {track.status === 'review' && (
            <Button kind="primary" onClick={() => move('live')} disabled={changed || !track.modules.length}>
              Approve the track
            </Button>
          )}
          {!example && track.status !== 'live' && (changed || !track.modules.length) && (
            <p className="tq-help">{changed ? 'Save the settings first.' : 'Add at least one module first.'}</p>
          )}
        </Card>
      </div>
    </div>
  );
}

function AddModuleTitle({ items, onChange }) {
  const [text, setText] = useState('');
  const add = () => {
    const value = text.trim();
    if (value && !items.includes(value)) onChange([...items, value]);
    setText('');
  };
  return (
    <form
      style={{ display: 'flex', gap: 8 }}
      onSubmit={(e) => {
        e.preventDefault();
        add();
      }}
    >
      <input className="tq-input" style={{ flex: 1, minWidth: 0 }} aria-label="Module title" placeholder="Add a module" value={text} onChange={(e) => setText(e.target.value)} />
      <Button type="submit" disabled={!text.trim()} aria-label="Add the module">
        Add
      </Button>
    </form>
  );
}

/** One track of the library, Beta: "Track settings" on the TTrackSetup board. */
export default function TrackSettings() {
  const { trackId } = useParams();
  const { state } = useProto();
  const track = state.library.find((t) => t.id === trackId);

  if (!track) {
    return (
      <section className="tq-card" style={{ alignItems: 'flex-start' }}>
        <h1 className="tq-h1">This track is not here</h1>
        <p className="tq-lead">It may have been added before you started over.</p>
        <LinkButton to="/prototype/admin/tracks">Back to tracks</LinkButton>
      </section>
    );
  }

  return (
    <>
      <PageHead
        crumbs={<Crumbs items={[{ label: 'Tracks', to: '/prototype/admin/tracks' }, { label: track.name }]} />}
        kicker={`${TRACK_PURPOSES[track.purpose]} · Beta in the prototype`}
        title={track.name}
        lead={`Products: ${track.products} · Teams: ${track.teams}`}
      />
      <Form key={track.id} track={track} />
    </>
  );
}
