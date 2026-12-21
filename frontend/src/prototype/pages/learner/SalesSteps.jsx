// G-07: useEffect, useState, useProto, BASICS, checkReply and Button were used by the retired Try it (below)
import Icon from '../../icons.jsx';
import { Pill } from '../../ui.jsx';

/** What each step of a topic shows: Learn it and See it (approved images 03 to 05; Try it moved to Practise, G-07). */

export const MUTED = '#5B5773';
export const col = (gap) => ({ display: 'flex', flexDirection: 'column', gap, minWidth: 0 });

/** The numbered tiles of a lesson. */
function StepTiles({ items }) {
  return (
    <div className="tq-fourup">
      {items.map(([name, text], i) => (
        <div key={name} className="tq-tile" style={{ gap: 8 }}>
          <span className="tq-cs-badge on">{i + 1}</span>
          <b style={{ fontSize: 15 }}>{name}</b>
          <span className="tq-tile-label">{text}</span>
        </div>
      ))}
    </div>
  );
}

export function LearnIt({ learn }) {
  return (
    <>
      {learn.blocks.map((b, i) =>
        b.t === 'steps' ? (
          <StepTiles key={i} items={b.items} />
        ) : (
          <div key={i} className="tq-lesson">
            {b.t === 'h2' && <h2>{b.text}</h2>}
            {b.t === 'p' && <p>{b.text}</p>}
            {b.t === 'ul' && (
              <ul>
                {b.items.map(([name, text]) => (
                  <li key={name}>
                    <strong>{name}</strong> {text}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ),
      )}
      <div className="tq-note">
        <Icon name="info" size={18} stroke="#4F2FB8" style={{ flex: 'none' }} />
        <span>
          <b>Remember:</b> {learn.remember}
        </span>
      </div>
    </>
  );
}

/** What the customer says. Always marked as an example: these are not real calls. */
function Customer({ who, text }) {
  return (
    <div className="tq-box tq-customer">
      <span className="tq-buyer-avatar" aria-hidden="true">
        <Icon name="people" size={20} />
      </span>
      <div style={{ ...col(6), flex: 1 }}>
        <span style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, fontSize: 13, color: MUTED }}>
          <b style={{ color: '#120E35' }}>Customer</b> {who}
          <Pill sm tone="new">
            Example
          </Pill>
        </span>
        <p className="said">“{text}”</p>
      </div>
    </div>
  );
}

function Reply({ good, reply }) {
  return (
    <div className={`tq-reply${good ? ' good' : ''}`}>
      <span className={`tq-pill ${good ? 'good' : 'bad'}`} style={{ alignSelf: 'flex-start' }}>
        <Icon name={good ? 'check' : 'close'} size={12} width={2.5} />
        {good ? 'Good reply' : 'Poor reply'}
      </span>
      <p className="said">“{reply.text}”</p>
      <div className="why">
        <b style={{ fontSize: 13 }}>Why</b>
        <p className="tq-p">{reply.why}</p>
      </div>
    </div>
  );
}

export function SeeIt({ see }) {
  return (
    <>
      <p className="tq-lead">Read what the customer says, then compare the two replies.</p>
      <Customer who={see.who} text={see.text} />
      <div className="tq-replies">
        <Reply good reply={see.good} />
        <Reply reply={see.poor} />
      </div>
      <div className="tq-infonote">
        <Icon name="target" size={18} style={{ flex: 'none' }} />
        <p>
          <b>{see.note[0]}</b> {see.note[1]}
        </p>
      </div>
    </>
  );
}

/**
 * Which steps a reply used, each "done well" or "add this" (G-07: shared by the drill's
 * feedback in Practise; it was part of Try it's feedback).
 */
export function StepChecks({ heading, checks, headingLevel = 'h2' }) {
  const used = checks.filter((c) => c.used).length;
  const H = headingLevel;
  return (
    <div style={col(12)}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <H className="tq-h2">{heading}</H>
        <span className={`tq-pill ${used === checks.length ? 'good' : 'warn'}`}>
          {used} of {checks.length} steps used
        </span>
      </div>
      <ul className="tq-fb">
        {checks.map((c, i) => (
          <li key={c.name} className={c.used ? undefined : 'add'}>
            <span style={{ color: c.used ? '#0F7A3D' : '#7A4E00', marginTop: 1 }}>
              <Icon name={c.used ? 'check' : 'pencil'} size={18} width={2.2} />
            </span>
            <span style={col(3)}>
              <b style={{ fontSize: 14 }}>
                {i + 1}. {c.name} · {c.used ? 'done well' : 'add this'}
              </b>
              <span style={{ fontSize: 14, lineHeight: 1.45, color: '#222222' }}>{c.used ? c.done : c.add}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A model reply, marked as an example. */
export function ModelReply({ text }) {
  return (
    <div style={{ ...col(8), border: '1.5px solid #4F2FB8', borderRadius: 16, padding: '18px 20px' }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Icon name="sparkle" size={18} stroke="#4F2FB8" />
        <b style={{ fontSize: 15 }}>A model reply</b>
        <Pill sm tone="new">
          Example
        </Pill>
      </span>
      <p style={{ margin: 0, fontSize: 16, lineHeight: 1.6 }}>“{text}”</p>
    </div>
  );
}

/*
 * Retired by G-07 (21 Dec 2026): Try it left the sales topics and became a drill in
 * Practise ("Practise the basics", pages/learner/Drill.jsx). Its feedback lives on in
 * StepChecks and ModelReply above. Kept here, commented out, as it was:
 */
// /** The feedback on a reply: which steps it used, and a model reply. */
// function Feedback({ tryIt, reply, checks }) {
//   const used = checks.filter((c) => c.used).length;
//   return (
//     <>
//       <div className="tq-box" style={col(10)}>
//         <span className="tq-small">The customer said: “{tryIt.text}”</span>
//         <div style={{ ...col(4), background: '#F3F0FF', borderRadius: 12, padding: '12px 14px' }}>
//           <span className="tq-eyebrow">You replied</span>
//           <span style={{ fontSize: 15, lineHeight: 1.5, overflowWrap: 'anywhere' }}>{reply}</span>
//         </div>
//       </div>
//       <div style={col(12)}>
//         <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
//           <h2 className="tq-h2">{tryIt.heading}</h2>
//           <span className={`tq-pill ${used === checks.length ? 'good' : 'warn'}`}>
//             {used} of {checks.length} used
//           </span>
//         </div>
//         <ul className="tq-fb">
//           {checks.map((c, i) => (
//             <li key={c.name} className={c.used ? undefined : 'add'}>
//               <span style={{ color: c.used ? '#0F7A3D' : '#7A4E00', marginTop: 1 }}>
//                 <Icon name={c.used ? 'check' : 'pencil'} size={18} width={2.2} />
//               </span>
//               <span style={col(3)}>
//                 <b style={{ fontSize: 14 }}>
//                   {i + 1}. {c.name} · {c.used ? 'done well' : 'add this'}
//                 </b>
//                 <span style={{ fontSize: 14, lineHeight: 1.45, color: '#222222' }}>{c.used ? c.done : c.add}</span>
//               </span>
//             </li>
//           ))}
//         </ul>
//       </div>
//       <div style={{ ...col(8), border: '1.5px solid #4F2FB8', borderRadius: 16, padding: '18px 20px' }}>
//         <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
//           <Icon name="sparkle" size={18} stroke="#4F2FB8" />
//           <b style={{ fontSize: 15 }}>A model reply</b>
//           <Pill sm tone="new">
//             Example
//           </Pill>
//         </span>
//         <p style={{ margin: 0, fontSize: 16, lineHeight: 1.6 }}>“{tryIt.model}”</p>
//       </div>
//       <p className="tq-help">
//         In the app the AI reads your reply. In this prototype the feedback only looks for a few words, so it can miss a good reply that is worded differently.
//       </p>
//     </>
//   );
// }
//
// const OWN = 'own';
//
// /** Try it: pick a reply or write one, then read the feedback. It can be tried again freely. */
// export function TryIt({ topic, preview, crumb, onQuiz }) {
//   const { act } = useProto();
//   const { tryIt } = topic;
//   const [picked, setPicked] = useState(null);
//   const [own, setOwn] = useState('');
//   const [checks, setChecks] = useState(null);
//   const reply = picked === OWN ? own.trim() : tryIt.choices[picked] ?? '';
//
//   useEffect(() => {
//     window.scrollTo(0, 0);
//   }, [checks]);
//
//   const send = () => {
//     const result = checkReply(tryIt, reply);
//     if (!preview) act('SALES_STEP', { topic: topic.id, step: 'try', used: result.filter((c) => c.used).length, of: result.length });
//     setChecks(result);
//   };
//
//   if (checks) {
//     return (
//       <>
//         {crumb}
//         <h1 className="tq-lesson-h1">Your feedback</h1>
//         <Feedback tryIt={tryIt} reply={reply} checks={checks} />
//         <div className="tq-footbar">
//           <span style={{ fontSize: 13, color: MUTED }}>
//             Next: {topic.quiz.length} questions, pass mark {BASICS.passMark}%
//           </span>
//           <span style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
//             <Button onClick={() => setChecks(null)}>Try again</Button>
//             <Button kind="primary" arrow onClick={onQuiz}>
//               Go to the quiz
//             </Button>
//           </span>
//         </div>
//       </>
//     );
//   }
//
//   return (
//     <>
//       {crumb}
//       <h1 className="tq-lesson-h1">{tryIt.title}</h1>
//       <p className="tq-lead">Pick the reply you would give, or write your own.</p>
//       <Customer who={tryIt.who} text={tryIt.text} />
//       <fieldset style={{ ...col(10), border: 0, margin: 0, padding: 0 }}>
//         <legend style={{ fontSize: 14, fontWeight: 700, marginBottom: 10, padding: 0 }}>Your reply</legend>
//         {tryIt.choices.map((c, k) => (
//           <label key={c} className={`tq-choice${picked === k ? ' on' : ''}`}>
//             <input type="radio" name="reply" checked={picked === k} onChange={() => setPicked(k)} />
//             <span>{c}</span>
//           </label>
//         ))}
//         <div className={`tq-choice${picked === OWN ? ' on' : ''}`} style={{ flexDirection: 'column', alignItems: 'stretch' }}>
//           <label style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
//             <input type="radio" name="reply" checked={picked === OWN} onChange={() => setPicked(OWN)} style={{ margin: 0 }} />
//             <b>Write my own</b>
//           </label>
//           {picked === OWN && (
//             <>
//               <textarea
//                 className="tq-textarea"
//                 rows={3}
//                 maxLength={400}
//                 aria-label="Your own reply"
//                 placeholder="What would you say to this customer?"
//                 value={own}
//                 onChange={(e) => setOwn(e.target.value)}
//               />
//               <span className="tq-small">One to three sentences. Hinglish is fine.</span>
//             </>
//           )}
//         </div>
//       </fieldset>
//       <div className="tq-footbar">
//         <span style={{ fontSize: 13, color: MUTED }}>This is practice. It does not change your quiz score.</span>
//         <Button kind="primary" arrow disabled={!reply} onClick={send}>
//           Get feedback
//         </Button>
//       </div>
//     </>
//   );
// }
