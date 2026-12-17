import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { App } from 'antd';
import { useProto, productIdFor } from '../store.jsx';
import { TRACK_PURPOSES } from '../data.js';
import { Button, Card, CardHead, IconTile, PageHead, Pill, TBox, cx } from '../ui.jsx';
import Icon from '../icons.jsx';
import { trackLook } from '../selectors.js';

export const TRACK_STATUS = {
  live: ['good', 'Live', 'check'],
  review: ['warn', 'In review'],
  template: ['info', 'Template', 'copy'],
  draft: ['new', 'Draft'],
};

export function TrackStatusPill({ status }) {
  const [tone, label, icon] = TRACK_STATUS[status];
  return (
    <Pill tone={tone}>
      {icon && <Icon name={icon} size={13} width={2.2} />}
      {label}
    </Pill>
  );
}

const STARTS = [
  { key: 'ai', icon: 'sparkle', tone: 'learn', title: 'The AI builds it from sources', note: 'Upload a playbook or SOP, or give a link. The AI drafts the modules; you approve each one.' },
  { key: 'template', icon: 'copy', tone: 'practise', title: 'Start from a template', note: 'Copy a starter track, such as General sales skills, then change what you need.' },
  { key: 'hand', icon: 'pencil', tone: 'cert', title: 'Write it yourself', note: 'Type or paste the lessons. The AI tidies them and writes the quiz questions.' },
];

/** The "New track: two questions" card. */
function NewTrack({ onDone }) {
  const { state, act } = useProto();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const card = useRef(null);
  const templates = state.library.filter((t) => t.status === 'template');
  const [purpose, setPurpose] = useState('support');
  const [how, setHow] = useState('ai');
  const [from, setFrom] = useState(templates[0]?.id);

  useEffect(() => {
    card.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    card.current?.querySelector('input:checked')?.focus({ preventScroll: true });
  }, []);

  const go = () => {
    const id = productIdFor(`${purpose}-track`);
    act('TRACK_CREATE', { id, purpose, how, from: how === 'template' ? from : undefined });
    message.success('Saved as a draft. Give it a name and check its settings.');
    navigate(`/prototype/admin/tracks/${id}`);
  };

  return (
    <section ref={card} className="tq-card here" style={{ gap: 24 }} aria-labelledby="nt-h">
      <CardHead id="nt-h" icon="plus" tone="learn" title="New track: two questions" sub="Then the usual steps: Build, Review, Go live." />
      <fieldset className="tq-group">
        <legend>1. What is it for?</legend>
        <div className="tq-pick3">
          {Object.entries(TRACK_PURPOSES).map(([key, label]) => (
            <label key={key} className={cx('tq-choice', purpose === key && 'on')}>
              <input type="radio" name="nt-purpose" value={key} checked={purpose === key} onChange={() => setPurpose(key)} />
              <span style={{ fontWeight: 500 }}>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="tq-group">
        <legend>2. How do you want to start?</legend>
        <div className="tq-pick3">
          {STARTS.map((s) => (
            <label key={s.key} className={cx('tq-way', how === s.key && 'on')}>
              <span className="tq-way-top">
                <IconTile icon={s.icon} tone={s.tone} size={36} />
                <input type="radio" name="nt-how" value={s.key} checked={how === s.key} onChange={() => setHow(s.key)} />
              </span>
              <b>{s.title}</b>
              <span className="n">{s.note}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {how === 'template' && (
        <div className="tq-field">
          <label htmlFor="nt-from" className="tq-label">
            Template
          </label>
          <select id="nt-from" className="tq-select" style={{ maxWidth: 360 }} value={from} onChange={(e) => setFrom(e.target.value)}>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="tq-logactions">
        <Button kind="primary" arrow onClick={go}>
          Continue
        </Button>
        <Button onClick={onDone}>Cancel</Button>
      </div>
    </section>
  );
}

/** Learning tracks, Beta: the TTracksList board. */
export default function Tracks() {
  const { state } = useProto();
  const [params, setParams] = useSearchParams();
  const adding = params.get('new') === '1';
  const tracks = state.library;
  const mine = tracks.filter((t) => !t.example).length;

  return (
    <>
      <PageHead
        kicker="Manage · Beta in the prototype"
        title="Learning tracks"
        lead="Every track, built once. Attach it to products and give it to teams. Example rows only."
        extra={
          <Button kind="primary" after="plus" onClick={() => setParams({ new: '1' })} disabled={adding}>
            New track
          </Button>
        }
      />
      <Card aria-labelledby="at-h">
        <CardHead id="at-h" icon="layers" title="All tracks" sub={`Six example tracks across three companies${mine ? `, and ${mine} you added` : ''}`} />
        <TBox
          label="All tracks"
          minWidth={860}
          cols={[{ label: 'Track' }, { label: 'Purpose' }, { label: 'Products' }, { label: 'Teams' }, { label: 'Modules', num: true }, { label: 'Status' }]}
        >
          {tracks.map((t) => {
            const look = trackLook(t);
            return (
              <tr key={t.id}>
                <th scope="row">
                  <span className="tq-trackname">
                    <IconTile icon={look.icon} tone={look.tone} size={32} />
                    <Link to={`/prototype/admin/tracks/${t.id}`}>{t.name}</Link>
                  </span>
                </th>
                <td>
                  <Pill tone={look.pill}>{TRACK_PURPOSES[t.purpose]}</Pill>
                </td>
                <td>{t.products}</td>
                <td>{t.teams}</td>
                <td className="num">{t.modules.length}</td>
                <td>
                  <TrackStatusPill status={t.status} />
                </td>
              </tr>
            );
          })}
        </TBox>
      </Card>
      {adding && <NewTrack onDone={() => setParams({})} />}
    </>
  );
}
