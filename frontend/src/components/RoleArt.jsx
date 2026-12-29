/**
 * Illustrations for the buyer roles on the roleplay page: a person in the role,
 * with a prop that says what the role cares about. Plain SVG, so no image files
 * or image service are needed. `roleArt(name)` picks the look from the role name.
 */

import { useState } from 'react';

const PALETTE = {
  violet: ['#ede7ff', '#c9b8fb', '#5a32d6'],
  rose: ['#ffe8f3', '#f8bcd9', '#e5408f'],
  cyan: ['#e2f8fc', '#a9e6f3', '#1aa6d6'],
  amber: ['#fff4dc', '#fbd98f', '#d98a00'],
  green: ['#e4f8ec', '#aee5c4', '#22a45d'],
  blue: ['#e6ecff', '#b9c8fd', '#3d5af1'],
};

/** Head and shoulders, drawn so the person sits on the right half of the frame. */
function Person({ skin, shade, hair, suit, shirt = '#ffffff', tie, longHair = false, glasses = false, grey = false, bindi = false }) {
  return (
    <g>
      {longHair && <path d="M124 76 C121 47 138 40 150 40 C163 40 180 47 176 78 L179 108 C168 113 132 113 121 108 Z" fill={hair} />}
      <path d="M96 140 C98 112 120 101 150 101 C180 101 202 112 204 140 Z" fill={suit} />
      <rect x="141" y="86" width="18" height="20" rx="6" fill={shade} />
      <path d="M137 102 L150 126 L163 102 Z" fill={shirt} />
      {tie && <path d="M147 105 L153 105 L156 125 L150 132 L144 125 Z" fill={tie} />}
      <path d="M128 104 L150 134 L139 140 L120 140 Z M172 104 L150 134 L161 140 L180 140 Z" fill="#000" opacity="0.12" />
      <circle cx="129" cy="73" r="5" fill={shade} />
      <circle cx="171" cy="73" r="5" fill={shade} />
      <ellipse cx="150" cy="70" rx="20" ry="23" fill={skin} />
      {longHair ? (
        <path d="M129 70 C128 50 140 43 151 43 C163 43 173 50 171 66 C163 62 154 55 149 50 C145 58 137 64 129 70 Z" fill={hair} />
      ) : (
        <path d="M129 70 C127 50 139 43 151 43 C164 43 174 51 171 70 C169 60 162 54 151 54 C140 54 132 60 129 70 Z" fill={hair} />
      )}
      {grey && <path d="M129 70 C129 64 130 61 132 59 L133 68 Z M171 70 C171 64 170 61 168 59 L167 68 Z" fill="#d9d9d9" />}
      <circle cx="142" cy="72" r="2.2" fill="#2b2b3a" />
      <circle cx="158" cy="72" r="2.2" fill="#2b2b3a" />
      <path d="M138 66 Q142 64 146 66 M154 66 Q158 64 162 66" stroke="#2b2b3a" strokeWidth="1.4" fill="none" strokeLinecap="round" opacity="0.6" />
      <path d="M144 82 Q150 87 156 82" stroke="#8a3b2e" strokeWidth="2" fill="none" strokeLinecap="round" />
      {bindi && <circle cx="150" cy="63" r="1.6" fill="#c0392b" />}
      {glasses && (
        <g stroke="#2b2b3a" strokeWidth="1.6" fill="none">
          <rect x="135" y="67" width="13" height="10" rx="4" />
          <rect x="152" y="67" width="13" height="10" rx="4" />
          <path d="M148 71 L152 71" />
        </g>
      )}
    </g>
  );
}

const PROPS = {
  // Growth and results
  ceo: (c) => (
    <g>
      <rect x="22" y="88" width="14" height="30" rx="3" fill="#fff" opacity="0.9" />
      <rect x="42" y="72" width="14" height="46" rx="3" fill="#fff" opacity="0.9" />
      <rect x="62" y="54" width="14" height="64" rx="3" fill={c} />
      <path d="M20 78 L46 60 L60 66 L84 40" stroke={c} strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M76 38 L86 38 L86 48" stroke={c} strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M80 98 h14 v4 a7 7 0 0 1 -14 0 Z M84 107 h6 v6 h-6 Z M81 113 h12 v4 h-12 Z" fill="#f5b301" />
    </g>
  ),
  // Cost, budget and return
  cfo: (c) => (
    <g>
      <circle cx="50" cy="66" r="28" fill="#fff" opacity="0.95" />
      <path d="M50 66 L50 38 A28 28 0 0 1 76 76 Z" fill={c} />
      <path d="M50 66 L76 76 A28 28 0 0 1 36 90 Z" fill={c} opacity="0.45" />
      <circle cx="50" cy="66" r="11" fill="#fff" />
      <circle cx="90" cy="108" r="15" fill="#f5b301" />
      <circle cx="90" cy="108" r="11" fill="none" stroke="#fff" strokeWidth="1.5" opacity="0.7" />
      <text x="90" y="113.5" textAnchor="middle" fontSize="15" fontWeight="700" fill="#fff" fontFamily="Arial, sans-serif">₹</text>
    </g>
  ),
  // People and teams
  chro: (c) => (
    <g>
      <rect x="18" y="44" width="58" height="40" rx="6" fill="#fff" opacity="0.95" />
      <circle cx="33" cy="60" r="7" fill={c} opacity="0.85" />
      <path d="M24 76 C25 68 41 68 42 76 Z" fill={c} opacity="0.85" />
      <rect x="47" y="55" width="22" height="4" rx="2" fill={c} opacity="0.5" />
      <rect x="47" y="63" width="16" height="4" rx="2" fill={c} opacity="0.3" />
      <rect x="38" y="92" width="58" height="36" rx="6" fill="#fff" opacity="0.8" />
      <circle cx="54" cy="106" r="6" fill="#f5b301" />
      <circle cx="70" cy="106" r="6" fill={c} opacity="0.6" />
      <circle cx="86" cy="106" r="6" fill="#22a45d" opacity="0.7" />
      <rect x="48" y="117" width="40" height="4" rx="2" fill={c} opacity="0.3" />
    </g>
  ),
  // Systems, integration and security
  tech: (c) => (
    <g>
      <rect x="16" y="46" width="80" height="54" rx="6" fill="#2b2b3a" />
      <rect x="21" y="51" width="70" height="44" rx="3" fill="#fff" />
      <path d="M38 64 L30 72 L38 80 M74 64 L82 72 L74 80 M60 61 L52 83" stroke={c} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M46 100 h20 l4 12 h-28 Z" fill="#2b2b3a" opacity="0.8" />
      <rect x="84" y="96" width="20" height="24" rx="4" fill="#f5b301" />
      <path d="M88 96 v-6 a6 6 0 0 1 12 0 v6" stroke="#f5b301" strokeWidth="3" fill="none" />
      <circle cx="94" cy="107" r="2.5" fill="#fff" />
    </g>
  ),
  // Delivery, process and service levels
  coo: (c) => (
    <g>
      <rect x="18" y="40" width="54" height="66" rx="6" fill="#fff" opacity="0.95" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x="26" y={52 + i * 17} width="10" height="10" rx="2.5" fill={i < 2 ? c : 'none'} stroke={c} strokeWidth="1.8" />
          {i < 2 && <path d={`M28.5 ${57 + i * 17} l2.2 2.4 l4 -4.6`} stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" />}
          <rect x="41" y={55 + i * 17} width={i === 1 ? 18 : 24} height="4" rx="2" fill={c} opacity="0.35" />
        </g>
      ))}
      <g transform="translate(86 108)">
        <circle r="13" fill="none" stroke="#f5b301" strokeWidth="7" strokeDasharray="5 3.2" />
        <circle r="9" fill="#f5b301" />
        <circle r="4" fill="#fff" />
      </g>
    </g>
  ),
  // Any other role: a conversation
  other: (c) => (
    <g>
      <path d="M18 50 a10 10 0 0 1 10 -10 h48 a10 10 0 0 1 10 10 v22 a10 10 0 0 1 -10 10 h-36 l-12 10 v-10 a10 10 0 0 1 -10 -10 Z" fill="#fff" opacity="0.95" />
      <rect x="30" y="54" width="42" height="4" rx="2" fill={c} opacity="0.5" />
      <rect x="30" y="64" width="28" height="4" rx="2" fill={c} opacity="0.3" />
      <path d="M50 96 a8 8 0 0 1 8 -8 h34 a8 8 0 0 1 8 8 v14 a8 8 0 0 1 -8 8 h-4 v8 l-10 -8 h-20 a8 8 0 0 1 -8 -8 Z" fill={c} />
    </g>
  ),
};

const LOOKS = [
  { re: /\bceo\b|founder|managing director|owner|executive/i, prop: 'ceo', color: 'violet', person: { skin: '#c68a62', shade: '#a8714d', hair: '#2a2a2a', suit: '#2f3a56', tie: '#5a32d6', grey: true } },
  { re: /\bcfo\b|financ/i, prop: 'cfo', color: 'rose', person: { skin: '#e0b08a', shade: '#c4926b', hair: '#3b2a20', suit: '#3b3f4a', shirt: '#fde7f1', longHair: true, glasses: true } },
  { re: /chro|\bhr\b|people|talent/i, prop: 'chro', color: 'cyan', person: { skin: '#b9784f', shade: '#9a603c', hair: '#1f1a17', suit: '#1f6f8b', shirt: '#ffffff', longHair: true, bindi: true } },
  { re: /\bcio\b|\bcto\b|\bit\b|technolog|security|information/i, prop: 'tech', color: 'amber', person: { skin: '#d49a72', shade: '#b57e58', hair: '#222', suit: '#33415c', shirt: '#eef3ff', glasses: true } },
  { re: /\bcoo\b|operat/i, prop: 'coo', color: 'green', person: { skin: '#a8693f', shade: '#8a532e', hair: '#151515', suit: '#264d3a', tie: '#22a45d' } },
];
const FALLBACK = [
  { skin: '#d49a72', shade: '#b57e58', hair: '#2a2a2a', suit: '#34405a', tie: '#3d5af1' },
  { skin: '#c68a62', shade: '#a8714d', hair: '#2a1d16', suit: '#4a3f5c', longHair: true },
];
const SPARES = ['blue', 'violet', 'cyan', 'green'];

/** The look for a role name: its colour and picture. */
export function roleArt(role = '', i = 0) {
  const look = LOOKS.find((l) => l.re.test(role));
  if (look) return look;
  return { prop: 'other', color: SPARES[i % SPARES.length], person: FALLBACK[i % FALLBACK.length] };
}

/** The drawn picture for one role, filling its container's width. */
export function RoleDrawing({ role, index = 0, className }) {
  const look = roleArt(role, index);
  const [light, mid, deep] = PALETTE[look.color] || PALETTE.blue;
  const id = `ra-${look.prop}-${index}`;
  return (
    <svg className={className} viewBox="0 0 240 140" role="img" aria-label={`${role} illustration`} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={mid} />
        </linearGradient>
      </defs>
      <rect width="240" height="140" fill={`url(#${id})`} />
      <circle cx="150" cy="78" r="54" fill="#fff" opacity="0.35" />
      <circle cx="214" cy="22" r="26" fill="#fff" opacity="0.25" />
      {PROPS[look.prop](deep)}
      <Person {...look.person} />
    </svg>
  );
}

/** File name for a role's photo: "CIO/CTO" -> "cio-cto". */
export const roleSlug = (role = '') => role.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const PHOTO_TYPES = ['webp', 'jpg', 'png'];

/**
 * A role's photo from public/roles/<slug>.webp|jpg|png when there is one,
 * otherwise the drawing. Each missing file type is tried once, then the drawing shows.
 */
export function RoleArt({ role, index = 0 }) {
  const [tried, setTried] = useState(0);
  const slug = roleSlug(role);
  if (!slug || tried >= PHOTO_TYPES.length) return <RoleDrawing role={role} index={index} />;
  return (
    <img
      className="mw-rp-role-photo"
      src={`${import.meta.env.BASE_URL}roles/${slug}.${PHOTO_TYPES[tried]}`}
      alt={`${role} buyer`}
      loading="lazy"
      onError={() => setTried((t) => t + 1)}
    />
  );
}

/**
 * A buyer's face from public/roles/people/<name-slug>.webp (for example
 * rohan-deshmukh.webp), or their initials when there is no photo.
 */
export function BuyerAvatar({ name = '', size = 40 }) {
  const slug = roleSlug(name);
  const [failedFor, setFailedFor] = useState(null);
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  return (
    <span className="mw-buyer-avatar" style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}>
      {slug && failedFor !== slug ? (
        <img src={`${import.meta.env.BASE_URL}roles/people/${slug}.webp`} alt="" onError={() => setFailedFor(slug)} />
      ) : initials}
    </span>
  );
}

/** Wide picture of the buyer you will meet (public/roles/people/<name-slug>-wide.webp), else the role picture. */
export function BuyerBanner({ name, role, index = 0 }) {
  const slug = roleSlug(name || '');
  const [failedFor, setFailedFor] = useState(null);
  if (!slug || failedFor === slug) return <RoleArt role={role} index={index} />;
  return (
    <img
      className="mw-rp-role-photo"
      src={`${import.meta.env.BASE_URL}roles/people/${slug}-wide.webp`}
      alt={name}
      onError={() => setFailedFor(slug)}
    />
  );
}

// 7E (29 Dec 2026): RETIRED, the role play page shows the round picture (BuyerAvatar).
// /** Passport-style portrait (public/roles/people/<name-slug>-passport.webp), else the round avatar. */
// export function BuyerPassport({ name = '', online = false }) {
//   const slug = roleSlug(name);
//   const [failedFor, setFailedFor] = useState(null);
//   return (
//     <span className="mw-rp-passport">
//       {slug && failedFor !== slug ? (
//         <img src={`${import.meta.env.BASE_URL}roles/people/${slug}-passport.webp`} alt={name} onError={() => setFailedFor(slug)} />
//       ) : <BuyerAvatar name={name} size={72} />}
//       {online && <i className="mw-rp-online" aria-hidden="true" />}
//     </span>
//   );
// }
