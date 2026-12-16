export function rulesInWords(s) {
  const min = Number(s?.minCalls) > 0 ? Number(s.minCalls) : 0;
  const n = Number(s?.certBuyers) || 1;
  const passMark = Number(s?.passMark) || 80;
  const readiness = Number(s?.readiness) || 80;
  const certTitle = s?.certTitle || 'certificate';
  const inOrder = s?.inOrder !== false;

  return [
    {
      key: 'learning',
      title: '1. Learning',
      text: `Pass every module quiz at ${passMark}% or more.${inOrder ? ' Modules open in order.' : ''}`,
    },
    {
      key: 'practise',
      title: '2. Practise',
      text: `Reach ${readiness}% readiness in practice calls${min ? ` and make at least ${min} scored call${min === 1 ? '' : 's'}` : ''}.`,
      minSet: !!min,
    },
    {
      key: 'cert',
      title: '3. Certification',
      text: `Pass ${n} certification call${n === 1 ? '' : 's'}. The ${String(certTitle).trim() || 'certificate'} is issued straight away.`,
    },
  ];
}

export default function RulesPreview({ settings = {}, showHint }) {
  return (
    <ol style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: 0, listStyle: 'none' }}>
      {rulesInWords(settings).map((r) => (
        <li key={r.key} style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 16px', background: '#F9F7FB', borderRadius: 6, border: '1px solid #ECE8FA' }}>
          <span style={{ fontSize: 15, fontWeight: 600, color: '#120E35' }}>{r.title}</span>
          <span style={{ fontSize: 14, lineHeight: 1.55, color: '#222222' }}>{r.text}</span>
          {showHint && r.key === 'practise' && !r.minSet && (
            <span style={{ fontSize: 13, lineHeight: 1.5, color: '#5B5773' }}>With a minimum set, it adds: &quot;and make at least 5 scored calls&quot;.</span>
          )}
        </li>
      ))}
    </ol>
  );
}
