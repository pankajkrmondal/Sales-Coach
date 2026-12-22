import { IconTile } from '../../ui.jsx';
import { BASICS } from '../../salesData.js';

/**
 * The certification rules in plain words, stage by stage: the preview beside the rules
 * form (V2Rules board) and what a Company Admin reads in Settings.
 */
export function rulesInWords(s) {
  const min = Number(s.minCalls) > 0 ? Number(s.minCalls) : 0;
  const n = Number(s.certBuyers) || 1;
  return [
    { key: 'learning', icon: 'learn', tone: 'learn', title: '1. Learning: Product learning', text: `Pass every module quiz at ${s.passMark}% or more.${s.inOrder ? ' Modules open in order.' : ''}` },
    { key: 'sales', icon: 'target', tone: 'pink', title: '1. Learning: Sales learning', text: `Pass every ${BASICS.name} quiz at ${BASICS.passMark}% or more. Topics open in order.` },
    {
      key: 'practise',
      icon: 'practise',
      tone: 'practise',
      title: '2. Practise',
      text: `Reach ${s.readiness}% readiness in practice calls${min ? ` and make at least ${min} scored call${min === 1 ? '' : 's'}` : ''}.`,
      minSet: !!min,
    },
    {
      key: 'cert',
      icon: 'award',
      tone: 'cert',
      title: '3. Certification',
      text: `Pass ${n} certification call${n === 1 ? '' : 's'}. The ${String(s.certTitle).trim() || 'certificate'} is issued straight away.`,
    },
  ];
}

export default function RulesPreview({ settings, showHint }) {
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
