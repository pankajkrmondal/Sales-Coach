/**
 * Line icons copied from the design boards (24×24, round caps). Icons the boards do not
 * have (activity log, preview, beta, close, send, copy) are drawn in the same style.
 * The Design v2 boards (14 Dec 2026) added the stage icons (award, target), the call
 * icons (phone, calls), the "needs your action" icons and the TrainIQ logo mark.
 */
const P = {
  home: [
    ['path', 'M3 11l9-7 9 7'],
    ['path', 'M5 10v10h14V10'],
  ],
  products: [
    ['path', 'M3 7l9-4 9 4-9 4z'],
    ['path', 'M3 7v10l9 4 9-4V7'],
    ['path', 'M12 11v10'],
  ],
  people: [
    ['circle', { cx: 9, cy: 8, r: 3.5 }],
    ['path', 'M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5'],
    ['path', 'M16 4.8a3.3 3.3 0 0 1 0 6.4'],
    ['path', 'M18 14.8c1.8.7 3 2.4 3.5 5.2'],
  ],
  companies: [
    ['path', 'M4 21V5l8-2v18'],
    ['path', 'M12 9h8v12'],
    ['path', 'M2 21h20'],
    ['path', 'M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2'],
  ],
  settings: [
    ['path', 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12'],
    ['circle', { cx: 16, cy: 6, r: 2 }],
    ['circle', { cx: 10, cy: 12, r: 2 }],
    ['circle', { cx: 18, cy: 18, r: 2 }],
  ],
  activity: [
    ['path', 'M4 6h10M4 12h6M4 18h6'],
    ['circle', { cx: 17, cy: 15, r: 4 }],
    ['path', 'M17 13v2l1.3 1.3'],
  ],
  learn: [
    ['path', 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z'],
    ['path', 'M4 19V5'],
  ],
  practise: [['path', 'M4 5h16v11H9l-5 4z']],
  progress: [['path', 'M4 20V11M10 20V5M16 20v-6M2 20h20']],
  preview: [
    ['path', 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z'],
    ['circle', { cx: 12, cy: 12, r: 3 }],
  ],
  award: [
    ['circle', { cx: 12, cy: 9, r: 5.5 }],
    ['path', 'M8.6 13.4L7 21l5-2.8 5 2.8-1.6-7.6'],
  ],
  target: [
    ['circle', { cx: 12, cy: 12, r: 8.5 }],
    ['circle', { cx: 12, cy: 12, r: 4.5 }],
    ['circle', { cx: 12, cy: 12, r: 0.8 }],
  ],
  phone: [['path', 'M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z']],
  calls: [
    ['path', 'M4 5h16v11H9l-5 4z'],
    ['path', 'M8 9h8M8 12h5'],
  ],
  flag: [
    ['path', 'M5 21V4'],
    ['path', 'M5 4h11l-2 4 2 4H5'],
  ],
  checkbox: [
    ['rect', { x: 4, y: 4, width: 16, height: 16, rx: 3 }],
    ['path', 'M8 12l3 3 5-6'],
  ],
  list: [
    ['path', 'M8 6h12M8 12h12M8 18h12'],
    ['circle', { cx: 4, cy: 6, r: 1 }],
    ['circle', { cx: 4, cy: 12, r: 1 }],
    ['circle', { cx: 4, cy: 18, r: 1 }],
  ],
  sync: [
    ['path', 'M20 11a8 8 0 0 0-14.3-4.9L4 8'],
    ['path', 'M4 3v5h5'],
    ['path', 'M4 13a8 8 0 0 0 14.3 4.9L20 16'],
    ['path', 'M20 21v-5h-5'],
  ],
  dollar: [
    ['circle', { cx: 12, cy: 12, r: 8.5 }],
    ['path', 'M14.5 9.2c-.6-.8-1.5-1.2-2.6-1.2-1.6 0-2.6.8-2.6 2s1 1.6 2.7 2c1.7.4 2.7 1 2.7 2.2s-1.1 2-2.8 2c-1.2 0-2.2-.5-2.8-1.3M12 6.5v1.5M12 16v1.5'],
  ],
  download: [['path', 'M12 4v11M7 10l5 5 5-5M5 20h14']],
  link: [
    ['path', 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1'],
    ['path', 'M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'],
  ],
  right: [['path', 'M9 6l6 6-6 6']],
  arrow: [['path', 'M5 12h14M13 6l6 6-6 6']],
  check: [['path', 'M5 12.5l4.5 4.5L19 7']],
  chevron: [['path', 'M6 9l6 6 6-6']],
  upload: [
    ['path', 'M12 16V4M7 9l5-5 5 5'],
    ['path', 'M4 16v4h16v-4'],
  ],
  file: [
    ['path', 'M6 3h8l4 4v14H6z'],
    ['path', 'M14 3v4h4'],
  ],
  document: [
    ['path', 'M14 3H6v18h12V7z'],
    ['path', 'M14 3v4h4'],
    ['path', 'M9 13h6M9 17h6'],
  ],
  mail: [
    ['rect', { x: 3, y: 5, width: 18, height: 14, rx: 2 }],
    ['path', 'M3 7l9 6 9-6'],
  ],
  globe: [
    ['circle', { cx: 12, cy: 12, r: 9 }],
    ['path', 'M3 12h18'],
    ['path', 'M12 3c2.5 2.8 3.8 5.8 3.8 9s-1.3 6.2-3.8 9c-2.5-2.8-3.8-5.8-3.8-9s1.3-6.2 3.8-9z'],
  ],
  info: [
    ['circle', { cx: 12, cy: 12, r: 9 }],
    ['path', 'M12 11v5'],
    ['path', 'M12 8h.01'],
  ],
  lock: [
    ['rect', { x: 5, y: 11, width: 14, height: 10, rx: 2 }],
    ['path', 'M8 11V8a4 4 0 0 1 8 0v3'],
  ],
  refresh: [
    ['path', 'M20 11a8 8 0 0 0-14.5-4.5L4 8'],
    ['path', 'M4 4v4h4'],
    ['path', 'M4 13a8 8 0 0 0 14.5 4.5L20 16'],
    ['path', 'M20 20v-4h-4'],
  ],
  clock: [
    ['circle', { cx: 12, cy: 12, r: 9 }],
    ['path', 'M12 7v5l3 2'],
  ],
  beta: [['path', 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3']],
  close: [['path', 'M6 6l12 12M18 6L6 18']],
  send: [['path', 'M4 12l16-8-6 16-3-7z']],
  // G-07: rating a buyer's reply in the role play chat
  thumbUp: [
    ['path', 'M7 10v11'],
    ['path', 'M15 5.9L14 10h5.8a2 2 0 0 1 1.9 2.6l-2.3 8a2 2 0 0 1-1.9 1.4H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.8a2 2 0 0 0 1.8-1.1L12 2a3.1 3.1 0 0 1 3 3.9z'],
  ],
  thumbDown: [
    ['path', 'M17 14V3'],
    ['path', 'M9 18.1l1-4.1H4.2a2 2 0 0 1-1.9-2.6l2.3-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.8a2 2 0 0 0-1.8 1.1L12 22a3.1 3.1 0 0 1-3-3.9z'],
  ],
  // G-07: dictation in the drill and role play chats
  mic: [
    ['rect', { x: 9, y: 3, width: 6, height: 11, rx: 3 }],
    ['path', 'M5 11a7 7 0 0 0 14 0M12 18v3'],
  ],
  copy: [
    ['rect', { x: 9, y: 9, width: 11, height: 11, rx: 2 }],
    ['path', 'M5 15V5a2 2 0 0 1 2-2h8'],
  ],
  warn: [
    ['path', 'M12 3l10 18H2z'],
    ['path', 'M12 10v5'],
    ['path', 'M12 18h.01'],
  ],
  // From the Learning tracks boards (14 Dec 2026); up and down move a module in its track
  plus: [['path', 'M12 5v14M5 12h14']],
  sparkle: [
    ['path', 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z'],
    ['path', 'M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z'],
  ],
  pencil: [
    ['path', 'M4 20h4L19 9l-4-4L4 16z'],
    ['path', 'M13.5 6.5l4 4'],
  ],
  up: [['path', 'M12 19V5M6 11l6-6 6 6']],
  down: [['path', 'M12 5v14M6 13l6 6 6-6']],
  // From the Activity log and Tracks boards (17 Dec 2026)
  search: [
    ['circle', { cx: 11, cy: 11, r: 6.5 }],
    ['path', 'M16 16l4.5 4.5'],
  ],
  calendar: [
    ['rect', { x: 4, y: 5, width: 16, height: 15, rx: 2.5 }],
    ['path', 'M4 10h16M8.5 3v4M15.5 3v4'],
  ],
  undo: [
    ['path', 'M9 5L4 10l5 5'],
    ['path', 'M4 10h10a5.5 5.5 0 0 1 0 11h-2'],
  ],
  tracks: [
    ['path', 'M4 6h11a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h11'],
    ['circle', { cx: 4, cy: 6, r: 1.3 }],
    ['circle', { cx: 20, cy: 18, r: 1.3 }],
  ],
  layers: [
    ['path', 'M12 4l9 5-9 5-9-5z'],
    ['path', 'M3 14l9 5 9-5'],
  ],
  headphones: [
    ['path', 'M4 14v-2a8 8 0 0 1 16 0v2'],
    ['path', 'M4 14h3v6H6a2 2 0 0 1-2-2zM20 14h-3v6h1a2 2 0 0 0 2-2z'],
  ],
  grip: [['path', 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01']],
};

/**
 * The TrainIQ mark from the Design v2 boards: an IQ monogram whose Q is a speech bubble
 * with lines of conversation. Filled, so it is drawn apart from the line icons.
 */
export function LogoMark({ size = 38 }) {
  return (
    <svg width={size} height={size} viewBox="120 120 1000 1000" fill="#FFFFFF" aria-hidden="true" style={{ flex: 'none', display: 'block' }}>
      <rect x="285" y="382" width="130" height="488" rx="65" />
      <path fillRule="evenodd" d="M712 380a252 252 0 1 0 0 504a252 252 0 1 0 0-504zM712 477a153 153 0 1 1 0 306a153 153 0 1 1 0-306z" />
      <path d="M852 733L968 738Q986 740 987 758L988 872Q986 896 964 886L862 818Z" />
      <rect x="623" y="550" width="182" height="40" rx="20" />
      <rect x="623" y="619" width="182" height="40" rx="20" />
      <rect x="623" y="686" width="182" height="40" rx="20" />
    </svg>
  );
}

export default function Icon({ name, size = 18, stroke = 'currentColor', width = 1.75, label, style, className }) {
  const parts = P[name] ?? [];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={stroke}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={label ? undefined : 'true'}
      aria-label={label}
      role={label ? 'img' : undefined}
      style={{ flex: 'none', ...style }}
      className={className}
    >
      {parts.map(([tag, attrs], i) => {
        if (tag === 'path') return <path key={i} d={attrs} />;
        if (tag === 'circle') return <circle key={i} {...attrs} />;
        return <rect key={i} {...attrs} />;
      })}
    </svg>
  );
}
