/** "What was added": the card beside the product form, on Add a product and on the Add step. facts: [label, value][] */
export default function FactsCard({ facts }) {
  return (
    <aside className="tq-card p24" style={{ flex: '1 1 280px' }} aria-labelledby="facts-h">
      <h2 id="facts-h" className="tq-h2 md">
        What was added
      </h2>
      <div>
        {facts.map(([k, v]) => (
          <div key={k} className="tq-rowline">
            <span className="tq-muted">{k}</span>
            <span style={{ minWidth: 0, overflowWrap: 'anywhere', textAlign: 'right' }}>{v}</span>
          </div>
        ))}
      </div>
    </aside>
  );
}
