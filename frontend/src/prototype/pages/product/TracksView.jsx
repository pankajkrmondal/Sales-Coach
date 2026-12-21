import { Fragment, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { App, Modal } from 'antd';
import { useProto } from '../../store.jsx';
import { TRACK_PURPOSES } from '../../data.js';
import { ArrowLink, BetaTag, Button, Card, CardHead, IconTile, Pill, TBox, cx } from '../../ui.jsx';
import Icon from '../../icons.jsx';
import { inProductLearning, productTracks, trackLook, trackOf } from '../../selectors.js';
import { buyersSummary } from '../../buyersData.js';

/**
 * Learning tracks (agreed 14 Dec 2026, the TProductTracks board). Every product has its
 * tracks; in the pilot that is Product knowledge and Sales for any product. The Super Admin
 * opens a track to see its modules, and can add or move modules in the Sales track. Every
 * new module goes through Review, as today. Nothing here is MeraWork-specific.
 */

const STATUS = {
  live: ['good', 'Live'],
  approved: ['good', 'Approved'],
  review: ['warn', 'To review'],
  writing: ['new', 'Being written'],
  planned: ['new', 'Not written yet'],
};

/** "13 modules · live", or "3 modules · 2 live, 1 to review" */
export function trackSummary(mods) {
  const count = (s) => mods.filter((m) => m.status === s).length;
  const n = `${mods.length} module${mods.length === 1 ? '' : 's'}`;
  if (mods.length && count('live') === mods.length) return `${n} · live`;
  const parts = [
    count('live') && `${count('live')} live`,
    count('review') && `${count('review')} to review`,
    count('approved') && `${count('approved')} approved`,
    count('writing') && `${count('writing')} being written`,
    count('planned') && `${count('planned')} not written yet`,
  ].filter(Boolean);
  return parts.length ? `${n} · ${parts.join(', ')}` : n;
}

/** "Add a track", Beta: a track from the library, or a new one. Its modules go to Review first. */
function AddTrack({ product, open, onClose }) {
  const { state, act } = useProto();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const free = state.library.filter((t) => (t.status === 'live' || t.status === 'template') && !trackOf(product, t.id));
  const [picked, setPicked] = useState('');
  const track = free.find((t) => t.id === picked) ?? free[0];

  const add = () => {
    act('TRACK_ATTACH', { productId: product.id, trackId: track.id });
    message.success(`"${track.name}" is added to ${product.name}. Its modules wait for your review.`);
    onClose();
    navigate({ search: `?view=tracks&track=${track.id}` });
  };

  return (
    <Modal
      title={`Add a track to ${product.name}`}
      open={open}
      onCancel={onClose}
      destroyOnHidden
      footer={
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <Button onClick={() => navigate('/prototype/admin/tracks?new=1')}>Make a new track</Button>
          <Button kind="primary" onClick={add} disabled={!track}>
            Add the track
          </Button>
        </div>
      }
    >
      <div className="tq-panel">
        <BetaTag />
        {track ? (
          <>
            <div className="tq-field">
              <label htmlFor="at-track" className="tq-label sm">
                Track from the library
              </label>
              <select id="at-track" className="tq-select" value={track.id} onChange={(e) => setPicked(e.target.value)}>
                {free.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <p className="tq-small">
              {TRACK_PURPOSES[track.purpose]} · {track.modules.length} modules. They go to Review first; learners see a track once it is given to their team.
            </p>
          </>
        ) : (
          <p className="tq-small">Every track of the library is on this product already.</p>
        )}
      </div>
    </Modal>
  );
}

/** The product's tracks, one card each, under the step tracker on every view of a product. */
export function TrackStrip({ product, current }) {
  const [adding, setAdding] = useState(false);
  return (
    <nav aria-label="Tracks of this product" className="tq-tracks">
      {productTracks(product).map((t) => {
        const look = trackLook(t);
        return (
          <Link
            key={t.id}
            to={{ search: `?view=tracks&track=${t.id}` }}
            className="tq-tracktab"
            aria-current={current === t.id ? 'page' : undefined}
          >
            <IconTile icon={look.icon} tone={look.tone} size={36} />
            <span className="tq-tracktab-text">
              <span className="t">{t.name}</span>
              <span className="s">{trackSummary(product.modules.filter((m) => m.track === t.id))}</span>
            </span>
          </Link>
        );
      })}
      {/* G-07 step 6: the AI buyers tab, as the real strip (pages/admin2/product/TracksView.jsx, F-25); look only */}
      <Link to={{ search: '?view=buyers' }} className="tq-tracktab" aria-current={current === 'buyers' ? 'page' : undefined}>
        <IconTile icon="phone" tone="practise" size={36} />
        <span className="tq-tracktab-text">
          <span className="t">AI buyers</span>
          <span className="s">{buyersSummary(product)}</span>
        </span>
      </Link>
      {product.step !== 'build' && (
        <>
          <button type="button" className="tq-tracktab soon" onClick={() => setAdding(true)}>
            <Icon name="plus" size={16} width={2} />
            Add a track
            <BetaTag />
          </button>
          <AddTrack product={product} open={adding} onClose={() => setAdding(false)} />
        </>
      )}
    </nav>
  );
}

const STAGE_CHIPS = [
  ['learning', 'Learning', ''],
  ['practise', 'Practise', 'st-practise'],
  ['cert', 'Certification', 'st-cert'],
];

function StageChips({ track }) {
  return (
    <div className="tq-stagechips" aria-label="Stages of this track">
      {STAGE_CHIPS.map(([k, name, cls], idx) => (
        <Fragment key={k}>
          {idx > 0 && <Icon name="right" size={14} width={2} style={{ color: '#B5B3C7' }} />}
          {track.stages[k] ? (
            <span className={cx('tq-pill', cls)}>
              <span className="pdot" />
              {name}
            </span>
          ) : (
            <span className="tq-pill locked">{name} off</span>
          )}
        </Fragment>
      ))}
    </div>
  );
}

const WAYS = [
  { key: 'ai', icon: 'sparkle', title: 'The AI drafts it from the sources', note: '4 lessons and a 40-question quiz, from the website and documents of this product.' },
  { key: 'hand', icon: 'pencil', title: 'Write it yourself, the AI helps', note: 'You name the lessons. The AI tidies them and writes the quiz.' },
  { key: 'template', icon: 'copy', title: 'From a template', note: 'Start from a ready-made module and fit it to this product.', beta: true },
];

/** "Add a module": the three ways on the board; the template is Beta. */
function AddModule({ product, track, onDone }) {
  const { state, act } = useProto();
  const templates = state.library.filter((t) => t.status === 'template').flatMap((t) => t.modules);
  const { message } = App.useApp();
  const [title, setTitle] = useState('');
  const [how, setHow] = useState('ai');
  const [lessons, setLessons] = useState('');
  const [error, setError] = useState('');

  // The template's own title, unless one is typed already
  const pick = (way) => {
    setHow(way);
    if (way === 'template' && (!title.trim() || templates.includes(title))) setTitle(templates[0]);
    setError('');
  };

  const add = () => {
    const list = lessons
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (!title.trim()) {
      setError('Give the module a title, such as "Handling price objections"');
      return;
    }
    if (how === 'hand' && !list.length) {
      setError('Write at least one lesson title, one per line');
      return;
    }
    act('MODULE_ADD', { productId: product.id, track: track.id, title: title.trim(), how, lessons: list });
    message.success(`"${title.trim()}" is added to the ${track.name} track. It waits for your review; learners see it once you approve it.`);
    onDone();
  };

  return (
    <div className="tq-box" style={{ display: 'flex', flexDirection: 'column', gap: 16 }} role="group" aria-labelledby="am-h">
      <h3 id="am-h" className="tq-h3 w6">
        Add a module to the {track.name} track
      </h3>
      <div className="tq-field">
        <label htmlFor="am-title" className="tq-label sm">
          Module title
        </label>
        <input
          id="am-title"
          className="tq-input"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setError('');
          }}
          placeholder="For example: Handling price objections"
          aria-invalid={!!error && !title.trim()}
        />
      </div>
      <fieldset style={{ border: 0, margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <legend className="tq-label sm" style={{ marginBottom: 8 }}>
          How to write it
        </legend>
        {WAYS.map((w) => (
          <label key={w.key} className={cx('tq-choice', how === w.key && 'on')}>
            <input type="radio" name="am-how" value={w.key} checked={how === w.key} onChange={() => pick(w.key)} />
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                <Icon name={w.icon} size={16} width={2} style={{ color: '#4F2FB8' }} />
                {w.title}
                {w.beta && <BetaTag />}
              </span>
              <span className="tq-li-detail">{w.note}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {how === 'template' && (
        <div className="tq-field">
          <label htmlFor="am-template" className="tq-label sm">
            Template
          </label>
          <select id="am-template" className="tq-select" value={templates.includes(title) ? title : ''} onChange={(e) => setTitle(e.target.value)}>
            {!templates.includes(title) && <option value="">Pick a module to copy</option>}
            {templates.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      )}
      {how === 'hand' && (
        <div className="tq-field">
          <label htmlFor="am-lessons" className="tq-label sm">
            Lessons, one per line
          </label>
          <textarea
            id="am-lessons"
            className="tq-textarea"
            rows={4}
            value={lessons}
            onChange={(e) => {
              setLessons(e.target.value);
              setError('');
            }}
            placeholder={'Why price comes up\nAnswering "it costs too much"\nAgreeing the next step'}
          />
        </div>
      )}
      {error && (
        <p className="tq-error" role="alert">
          {error}
        </p>
      )}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <Button kind="primary" onClick={add}>
          Add the module
        </Button>
        <Button onClick={onDone}>Cancel</Button>
        <span className="tq-help">It goes to Review first, like every module.</span>
      </div>
    </div>
  );
}

/** Where a module's action leads: review it, change its text, or open it. */
function action(m, goTo) {
  const module = String(m.n);
  if (m.status === 'review') return <ArrowLink onClick={() => goTo('review', { module })}>Review</ArrowLink>;
  if (m.status === 'live') return <ArrowLink onClick={() => goTo('update', { module })}>Edit text</ArrowLink>;
  if (m.status === 'approved') return <ArrowLink onClick={() => goTo('review', { module })}>Open</ArrowLink>;
  return <span className="tq-muted">—</span>;
}

/** The learner's Product learning in small. The Sales track is not in it (17 Dec 2026). */
function LearnersSee({ product }) {
  const tracks = productTracks(product).filter(inProductLearning);
  const salesTrack = productTracks(product).some((t) => !t.beta && t.purpose === 'sales');
  const counted = tracks.filter((t) => t.required && t.stages.learning);
  const rows = (mods) => {
    const shown = mods.length > 4 ? mods.slice(0, 2) : mods;
    const rest = mods.length > 4 ? mods.slice(2) : [];
    return (
      <ol className="tq-minirows">
        {shown.map((m) => (
          <li key={m.n}>
            <span style={{ flex: 1, minWidth: 0 }}>
              {m.n}. {m.title}
            </span>
            {m.status !== 'live' && (
              <Pill tone="new" sm>
                Coming soon
              </Pill>
            )}
          </li>
        ))}
        {rest.length > 0 && (
          <li>
            <span style={{ flex: 1, minWidth: 0 }}>
              Modules {rest[0].n} to {rest[rest.length - 1].n}
            </span>
          </li>
        )}
      </ol>
    );
  };
  return (
    <Card as="aside" style={{ flex: '2 1 280px' }} aria-labelledby="ls-h">
      <CardHead id="ls-h" icon="learn" tone="mist" title="What learners see" sub="Learning: Product learning, before Sales learning" />
      {tracks.map((t) => (
        <div key={t.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <p className="tq-cs-group" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icon name={trackLook(t).icon} size={13} width={2} />
            {t.name}
          </p>
          {rows(product.modules.filter((m) => m.track === t.id))}
        </div>
      ))}
      <div className="tq-infonote">
        <Icon name="info" size={18} />
        <p>
          Sales learning opens when every quiz in {counted.map((t) => t.name).join(', ') || 'Product learning'} is passed. A module that is not live yet
          shows as coming soon.{salesTrack && ' Learners do not see the Sales track here: Sales learning is a separate part of Learning.'}
        </p>
      </div>
    </Card>
  );
}

/** One track of a product: its stages, rules and modules. */
export default function TracksView({ product, trackId, goTo }) {
  const { act } = useProto();
  const [adding, setAdding] = useState(false);
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);
  const tracks = productTracks(product);
  const track = trackOf(product, trackId) ?? tracks[0];
  if (!track) return null;
  const look = trackLook(track);
  const mods = product.modules.filter((m) => m.track === track.id);
  const requires = track.requires && trackOf(product, track.requires);
  const building = product.step === 'build';
  const canEdit = track.editable && !building;
  const sub = [
    track.required ? 'Required' : 'Optional',
    requires && `opens after ${requires.name}`,
    track.stages.cert ? `ends in the ${product.settings.certTitle}` : 'no certificate of its own',
  ]
    .filter(Boolean)
    .join(' · ');

  const move = (m, dir) => act('MODULE_MOVE', { productId: product.id, n: m.n, dir });
  const endDrag = () => {
    setDrag(null);
    setOver(null);
  };
  const drop = (m) => {
    if (drag && drag !== m.n) act('MODULE_MOVE', { productId: product.id, n: drag, to: m.n });
    endDrag();
  };
  // Dragging is for the mouse; the arrows do the same from the keyboard
  const dropRow = (m) =>
    drag
      ? {
          onDragOver: (e) => {
            e.preventDefault();
            setOver(m.n);
          },
          onDrop: (e) => {
            e.preventDefault();
            drop(m);
          },
        }
      : {};

  return (
    <div className="tq-wrap">
      <Card style={{ flex: '5 1 600px' }} aria-labelledby="tr-h">
        <CardHead id="tr-h" icon={look.icon} tone={look.tone} title={`${track.name} track`} sub={sub} extra={track.beta && <BetaTag />} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <StageChips track={track} />
          {canEdit && !adding && (
            <Button kind="primary" icon="plus" onClick={() => setAdding(true)}>
              Add a module
            </Button>
          )}
        </div>
        {adding && <AddModule product={product} track={track} onDone={() => setAdding(false)} />}
        <TBox
          label={`Modules of the ${track.name} track`}
          minWidth={620}
          cols={[{ label: 'Module' }, { label: 'Lessons', num: true }, { label: 'Quiz' }, { label: 'Status' }, { label: 'Action' }]}
        >
          {mods.map((m, idx) => (
            <tr key={m.n} className={cx(drag === m.n && 'dragging', drag && drag !== m.n && over === m.n && 'over')} {...dropRow(m)}>
              <th scope="row">
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {canEdit && (
                    <span
                      className="tq-grip"
                      draggable
                      title="Drag to change the order"
                      aria-hidden="true"
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', String(m.n));
                        e.dataTransfer.setDragImage(e.currentTarget.closest('tr'), 20, 20);
                        setDrag(m.n);
                      }}
                      onDragEnd={endDrag}
                    >
                      <Icon name="grip" size={18} width={2.6} />
                    </span>
                  )}
                  {canEdit && (
                    <span className="tq-movebtns">
                      <button
                        type="button"
                        className="tq-iconbtn"
                        aria-label={`Move module ${m.n}, ${m.title}, up`}
                        disabled={idx === 0}
                        onClick={() => move(m, -1)}
                      >
                        <Icon name="up" size={16} width={2} />
                      </button>
                      <button
                        type="button"
                        className="tq-iconbtn"
                        aria-label={`Move module ${m.n}, ${m.title}, down`}
                        disabled={idx === mods.length - 1}
                        onClick={() => move(m, 1)}
                      >
                        <Icon name="down" size={16} width={2} />
                      </button>
                    </span>
                  )}
                  <span>
                    {m.n}. {m.title}
                  </span>
                </span>
              </th>
              <td className="num">{m.lessons.length}</td>
              <td className="nowrap">{['planned', 'writing'].includes(m.status) ? 'Not written yet' : `${m.questions - m.flagged.length} questions`}</td>
              <td>
                <Pill tone={STATUS[m.status][0]} sm>
                  {STATUS[m.status][1]}
                </Pill>
              </td>
              <td className="nowrap">{action(m, goTo)}</td>
            </tr>
          ))}
        </TBox>
        <p className="tq-help">
          {track.editable
            ? building
              ? 'You can add and move modules here once the build has finished.'
              : 'Every new module goes through Review, as today: learners see it only after you approve it. Drag a module, or use the arrows, to change the order; each learner’s progress moves with it.'
            : `In the pilot you change this track’s text and approve its modules, as today. Adding and moving modules comes to every track later.`}
        </p>
      </Card>
      <LearnersSee product={product} />
    </div>
  );
}
