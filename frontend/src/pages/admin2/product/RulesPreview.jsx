import { IconTile } from '../../../tq/ui.jsx';

/**
 * The certification rules in plain words, stage by stage: the preview beside the rules form on Go live,
 * and what a Company Admin reads in Settings. Looks as in the prototype (prototype RulesPreview); the real
 * course has three stages, as the prototype's "Sales training" stage has no rule in the API yet.
 * F-21: afterCourse and scoringConfirmed (the Practise and certificate switches) are worded only when given,
 * so a caller that does not pass them claims nothing.
 */
export function rulesInWords(s) {
  const min = Number(s?.minCalls) > 0 ? Number(s.minCalls) : 0;
  const n = Number(s?.certBuyers) || 1;
  const passMark = Number(s?.passMark) || 80;
  const readiness = Number(s?.readiness) || 80;
  const certTitle = s?.certTitle || 'certificate';
  const inOrder = s?.inOrder !== false;
  const opens = s?.afterCourse === true ? ' It opens once the learning is finished.' : s?.afterCourse === false ? ' It is open from the start.' : '';
  const pilot = s?.scoringConfirmed === false ? ' It says “Pilot certificate” until a sales lead confirms the scoring.' : '';

  return [
    {
      key: 'learning',
      icon: 'learn',
      tone: 'learn',
      title: '1. Learning',
      text: `Pass every module quiz at ${passMark}% or more.${inOrder ? ' Modules open in order.' : ''}`,
    },
    {
      key: 'practise',
      icon: 'practise',
      tone: 'practise',
      title: '2. Practise',
      text: `Reach ${readiness}% readiness in practice calls${min ? ` and make at least ${min} scored call${min === 1 ? '' : 's'}` : ''}.${opens}`,
      minSet: !!min,
    },
    {
      key: 'cert',
      icon: 'award',
      tone: 'cert',
      title: '3. Certification',
      text: `Pass ${n} certification call${n === 1 ? '' : 's'}. The ${String(certTitle).trim() || 'certificate'} is issued straight away.${pilot}`,
    },
  ];
}

export default function RulesPreview({ settings = {}, showHint }) {
  return (
    <ol className="tq-preview-steps">
      {rulesInWords(settings).map((r) => (
        <li key={r.key}>
          <IconTile icon={r.icon} tone={r.tone} size={36} iconSize={17} />
          <span style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
            <span style={{ fontSize: 15, fontWeight: 600, color: '#120E35' }}>{r.title}</span>
            <span style={{ fontSize: 14, lineHeight: 1.55, color: '#222222' }}>{r.text}</span>
            {showHint && r.key === 'practise' && !r.minSet && (
              <span style={{ fontSize: 13, lineHeight: 1.5, color: '#5B5773' }}>With a minimum set, it adds: &quot;and make at least 5 scored calls&quot;.</span>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}
