/**
 * A lesson's text, set as on the LearnerLesson board (16/1.65). A bold lead-in before a
 * colon ("Time tracking: …") is shown in bold, as on the board. Sentences changed by an
 * approved update are marked.
 */
function Text({ text, changed }) {
  const marked = changed.some((c) => c && text.includes(c));
  const colon = text.indexOf(': ');
  const lead = colon > 0 && colon < 40 && !text.startsWith('A one-line') ? text.slice(0, colon + 1) : null;
  const body = lead ? (
    <>
      <strong>{lead}</strong>
      {text.slice(colon + 1)}
    </>
  ) : (
    text
  );
  return marked ? <mark>{body}</mark> : body;
}

export default function LessonBody({ blocks, changed = [] }) {
  return (
    <div className="tq-lesson">
      {blocks.map((b, idx) => {
        if (b.t === 'h2') return <h2 key={idx}>{b.text}</h2>;
        if (b.t === 'h3') return <h3 key={idx}>{b.text}</h3>;
        if (b.t === 'ul') {
          return (
            <ul key={idx}>
              {b.items.map((item) => (
                <li key={item}>
                  <Text text={item} changed={changed} />
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={idx}>
            <Text text={b.text} changed={changed} />
          </p>
        );
      })}
    </div>
  );
}
