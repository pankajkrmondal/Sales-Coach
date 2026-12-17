import { useNavigate, useParams } from 'react-router-dom';
import { App } from 'antd';
import dayjs from 'dayjs';
import { useProto } from '../store.jsx';
import { Band, Button, Crumbs, LinkButton, PageHead, Pill } from '../ui.jsx';
import { DID, entryResult, entryState, logFor, roleText, when, wordDiff } from '../selectors.js';

const STATE_PILL = {
  waiting: ['warn', 'Waiting for review'],
  approved: ['good', 'Approved'],
  rejected: ['new', 'Rejected'],
  withdrawn: ['new', 'Withdrawn'],
  undone: ['new', 'Undone'],
};

const STATE_LEAD = {
  waiting: 'Learners still see the live text. The change reaches them only when it is approved in Review.',
  approved: 'This change is approved. Learners see the new text.',
  rejected: 'This change was rejected. Learners kept the text they had.',
  withdrawn: 'This change was withdrawn before it was approved. Learners never saw it.',
  undone: 'This change was approved, then undone. Learners see the earlier text again.',
};

function Side({ kind, title, parts }) {
  return (
    <div className={`tq-side ${kind}`}>
      <h3 className="k">{title}</h3>
      <p className="v">
        {parts.length ? parts.map((p, i) => (p.changed && p.text.trim() ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>)) : 'Nothing: the sentence is removed.'}
      </p>
    </div>
  );
}

/** Where the entry's subject can be opened, for the Super Admin. */
function openLink(entry, now, product) {
  if (entry.productId && !product) return null;
  const base = `/prototype/admin/products/${entry.productId}`;
  if (entry.updateId) return { to: `${base}?view=update`, label: now === 'waiting' ? 'Open in Review' : 'Open the updates' };
  if (entry.moduleTitle) {
    const m = product.modules.find((x) => x.title === entry.moduleTitle);
    if (m) return { to: `${base}?view=review&module=${m.n}`, label: now === 'waiting' ? 'Open in Review' : 'Open the module' };
  }
  if (entry.productId) return { to: base, label: 'Open the product' };
  if (entry.trackId) return { to: `/prototype/admin/tracks/${entry.trackId}`, label: 'Open the track' };
  return null;
}

/** One Activity log entry: the ActivityLog-Detail board. */
export default function ActivityDetail() {
  const { entryId } = useParams();
  const { state, act, me } = useProto();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const entry = logFor(state).find((a) => a.id === entryId);

  if (!entry) {
    return (
      <section className="tq-card" style={{ alignItems: 'flex-start' }}>
        <h1 className="tq-h1">This entry is not here</h1>
        <p className="tq-lead">It may belong to another company, or have been cleared when the example data started over.</p>
        <LinkButton to="/prototype/admin/activity">Back to the Activity log</LinkButton>
      </section>
    );
  }

  const admin = me?.role === 'super_admin';
  const did = DID[entry.did];
  const now = entryState(state, entry);
  const failed = entry.outcome === 'failed';
  const product = state.products.find((p) => p.id === entry.productId);
  const update = entry.updateId && product?.updates.find((u) => u.id === entry.updateId);
  const hasDiff = entry.before !== undefined && entry.after !== undefined;
  const [before, after] = hasDiff ? wordDiff(entry.before, entry.after) : [];
  const link = admin ? openLink(entry, now, product) : null;
  const undoAsked = update && product.updates.some((u) => u.undoes === update.id && u.status === 'pending');
  // An undo is not undone in turn: reject it, or approve the change again
  const canUndo = admin && update && !update.undoes && !undoAsked && (now === 'waiting' || now === 'approved');

  const title = update ? (entry.did === 'changed' ? 'Lesson text changed' : `${entry.item}${entry.item.startsWith('Lesson') ? `: ${did.label.toLowerCase()}` : ''}`) : entry.item;
  const lead = update ? STATE_LEAD[now] : failed ? entry.action : `${entry.action.replace(/\.$/, '')}.`;
  const live = update && now === 'waiting';
  const sideTitles = live ? ['Before · live now', 'After · proposed'] : update && now === 'approved' ? ['Before', 'After · live now'] : ['Before', 'After'];

  const undo = () => {
    act('UPDATE_UNDO', { productId: product.id, id: update.id });
    message.success(now === 'waiting' ? 'Withdrawn. Learners keep the live text.' : 'The old text is a proposed update now. Approve it to show it to learners.');
    navigate(`/prototype/admin/products/${product.id}?view=update`);
  };

  return (
    <>
      <PageHead
        crumbs={<Crumbs items={[{ label: 'Activity log', to: '/prototype/admin/activity' }, { label: when(entry.at) }]} />}
        tags={
          <>
            <Pill tone={did.tone}>{did.label}</Pill>
            {now && entry.did !== now && <Pill tone={STATE_PILL[now][0]}>{STATE_PILL[now][1]}</Pill>}
            {failed && <Pill tone="bad">Failed</Pill>}
          </>
        }
        title={title}
        lead={lead}
      />

      <div className="tq-facts3">
        <div className="tq-logfact">
          <p className="tq-label-caps">Who</p>
          <b>{entry.who}</b>
          <span>{roleText(entry, state)}</span>
        </div>
        <div className="tq-logfact">
          <p className="tq-label-caps">When</p>
          <b>{when(entry.at)}</b>
          <span>{dayjs(entry.at).format('D MMM YYYY')}</span>
        </div>
        <div className="tq-logfact">
          <p className="tq-label-caps">Where</p>
          <b>{entry.item}</b>
          <span>{entry.place}</span>
        </div>
      </div>

      {hasDiff ? (
        <>
          <h2 className="tq-sec">What changed</h2>
          <div className="tq-sides">
            <Side kind="before" title={sideTitles[0]} parts={before} />
            <Side kind="after" title={sideTitles[1]} parts={after} />
          </div>
        </>
      ) : (
        <section className="tq-logfact">
          <h2 className="tq-label-caps">Result</h2>
          <b>{entryResult(state, entry)}</b>
        </section>
      )}

      {canUndo && (
        <Band>
          <p>
            {now === 'waiting'
              ? 'This change is still waiting, so Undo withdraws it and learners keep the live text. Once a change is live, Undo saves the old text as a new proposed update.'
              : 'Undo saves the old text as a new proposed update, so it goes through Review like any other change.'}
          </p>
        </Band>
      )}
      {undoAsked && (
        <Band>
          <p>The old text is already a proposed update, waiting for review.</p>
        </Band>
      )}

      {(link || canUndo) && (
        <div className="tq-logactions">
          {link && (
            <LinkButton to={link.to} kind="primary" after="right">
              {link.label}
            </LinkButton>
          )}
          {canUndo && (
            <Button icon="undo" onClick={undo}>
              Undo this change
            </Button>
          )}
        </div>
      )}

      <p className="tq-small">
        Reference <code className="tq-mono">{entry.ref}</code>. Quote it if you ask for help.
      </p>
    </>
  );
}
