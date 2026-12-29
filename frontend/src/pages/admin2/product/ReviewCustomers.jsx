import { useState } from 'react';
import api from '../../../services/api.js';
import { Button, Pill, TextLink } from '../../../tq/ui.jsx';
import { Confirm } from '../../../tq/Dialog.jsx';
import CustomerEditor from './course/CustomerEditor.jsx';
import useLessonJob from './course/useLessonJob.js';

/**
 * F-21 step 2: the customer profiles (product_segments) in Review part 2, "Customers and objections".
 * Before, they could only be approved in /admin/classic (ContentReview.jsx). Approved customers are
 * what AI buyers are written from, and approved roles are the learners' "Practise by role" cards.
 */

/** The kinds of customer, named as in the old admin (PersonaReview.jsx). */
export const DIMENSION_LABEL = { role: 'Role', industry: 'Industry', size: 'Company size', team: 'Team setup', need: 'Main need', custom: 'Other' };

/** A profile can be approved once the AI has written it (content.controller.js approveSegment answers 409 before). */
export const canApproveCustomer = (s) => s.status !== 'approved' && !!s.profile?.summary;

function statusOf(s) {
  if (s.status === 'approved') return ['good', 'Approved'];
  return s.profile?.summary ? ['warn', 'Needs your review'] : ['new', 'Not written yet'];
}

const withAnswer = (text, answer) => (
  <>
    {text}
    {answer && <span className="tq-muted"> Answer: {answer}</span>}
  </>
);

/** What the AI wrote about this customer, as ContentReview.jsx ProfileDetail shows it. */
function Profile({ profile }) {
  const parts = [
    ['Pains', profile.pains || []],
    ['Goals', profile.goals || []],
    ['What they measure', profile.measures || []],
    ['Objections they raise', (profile.objections || []).map((o) => withAnswer(o.objection, o.supported_answer))],
    ['Questions they ask', (profile.faqs || []).map((f) => withAnswer(f.question, f.answer))],
    ['Proof points', profile.proof_points || []],
  ].filter(([, items]) => items.length);
  return (
    <div className="tq-box" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {parts.map(([title, items]) => (
        <div key={title} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <p className="tq-eyebrow" style={{ margin: 0 }}>
            {title}
          </p>
          <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 'var(--tq-t-text)', lineHeight: 1.5 }}>
            {items.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        </div>
      ))}
      {!parts.length && <p className="tq-help">Only the summary was written.</p>}
    </div>
  );
}

/**
 * customers: GET /admin/products/:id/segments. onApprove(customer) approves one; approving is the caller's
 * mutation, so the part's single "Approve customers and objections" can approve them all too. canApprove:
 * the admin edits this product. busy: an approval is running (approvingId: the one being approved).
 * 6F: edit = { readOnly, isEditing, open, close, setDirty, onSaved, refresh } for the editor and "Write again with AI".
 */
export default function ReviewCustomers({ customers, ...rest }) {
  return (
    <ul className="tq-list" aria-label="Customers">
      {customers.map((s) => (
        <Customer key={s.id} customer={s} {...rest} />
      ))}
    </ul>
  );
}

function Customer({ customer: s, canApprove, onApprove, approvingId, busy, edit }) {
  const [shown, setShown] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  const [writing, follow] = useLessonJob(s.id, {
    onDone: () => {
      setShown(true);
      edit.refresh(`The AI wrote ${s.name}. Read the profile, then approve it.`);
    },
    onFailed: (why) => setError(`The AI did not finish the profile. ${why || 'Try again.'}`),
  });
  const write = async () => {
    const { data } = await api.post(`/admin/segments/${s.id}/regenerate`);
    setError('');
    setAsking(false);
    follow(data.jobId);
  };
  const [tone, label] = statusOf(s);
  const written = !!s.profile?.summary;
  const kind = DIMENSION_LABEL[s.dimension] || s.dimension;
  const editing = edit.isEditing(s.id);
  const canChange = !edit.readOnly && !writing && !editing;
  return (
    <li className="tq-li" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <span className="tq-li-text" style={{ flex: '1 1 300px' }}>
          <span className="tq-li-title">
            {s.name} <span className="tq-dim">· {kind}</span>
          </span>
          <span className="tq-li-detail" style={{ lineHeight: 1.5 }}>
            {s.profile?.summary || 'The AI has not written this profile yet, so it cannot be approved.'}
          </span>
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 16, flex: 'none' }}>
          {written && !editing && (
            <TextLink onClick={() => setShown(!shown)} aria-expanded={shown} aria-label={`${shown ? 'Hide' : 'Show'} the profile of ${s.name}`}>
              {shown ? 'Hide the profile' : 'Show the profile'}
            </TextLink>
          )}
          <Pill tone={tone} sm>
            {label}
          </Pill>
          {canApprove && !writing && !editing && canApproveCustomer(s) && (
            <Button size="sm" onClick={() => onApprove(s)} disabled={busy} aria-label={`Approve customer ${s.name}`}>
              {approvingId === s.id ? 'Approving…' : 'Approve'}
            </Button>
          )}
        </span>
      </div>
      {canChange && (
        <span style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          <TextLink onClick={() => edit.open(s.id)} aria-label={`Edit customer ${s.name}`}>
            Edit
          </TextLink>
          <TextLink onClick={() => setAsking(true)} aria-label={`${written ? 'Write again' : 'Write'} with AI: ${s.name}`}>
            {written ? 'Write again with AI' : 'Write with AI'}
          </TextLink>
        </span>
      )}
      {writing && (
        <p className="tq-small" role="status">
          The AI is writing this profile. You can leave this page.
        </p>
      )}
      {error && (
        <p className="tq-error" role="alert">
          {error}
        </p>
      )}
      {editing ? (
        <CustomerEditor customer={s} onSaved={edit.onSaved} onCancel={edit.close} onDirty={edit.setDirty} />
      ) : (
        shown && written && <Profile profile={s.profile} />
      )}
      {asking && (
        <Confirm
          title={written ? `Write ${s.name} again?` : `Write ${s.name}?`}
          action={written ? 'Write again' : 'Write it'}
          onClose={() => setAsking(false)}
          onAction={write}
          affected={`${
            written ? 'The AI replaces the whole profile, also what you changed by hand. The old one is not kept.' : 'The AI writes the profile.'
          } You approve it before it is used. This uses AI credit.`}
          kept={
            s.status === 'approved' &&
            `The approved profile stays in use while the AI writes.${s.dimension === 'role' ? ' After that, learners do not see this role on their Practise page until you approve it.' : ''}`
          }
        />
      )}
    </li>
  );
}
