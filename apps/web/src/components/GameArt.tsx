import type { ReactNode } from 'react';

const W = 320;
const H = 200;

function Frame({ id, from, to, children }: { id: string; from: string; to: string; children?: ReactNode }) {
  return (
    <svg className="gart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`bg-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#bg-${id})`} />
      {children}
    </svg>
  );
}

const STARS: [number, number][] = [[30, 30], [80, 60], [140, 24], [210, 70], [290, 26], [260, 120], [40, 110], [120, 90]];

const ART: Record<string, () => ReactNode> = {
  hop: () => (
    <Frame id="hop" from="#14532d" to="#3f6212">
      <rect x="0" y="62" width="320" height="76" fill="#2b2d31" />
      <line x1="0" y1="100" x2="320" y2="100" stroke="#e5e7eb" strokeWidth="3" strokeDasharray="16 12" />
      <rect x="196" y="74" width="62" height="28" rx="8" fill="#ef4444" />
      <circle cx="210" cy="104" r="7" fill="#111827" />
      <circle cx="246" cy="104" r="7" fill="#111827" />
      <text x="70" y="128" fontSize="64">🐔</text>
    </Frame>
  ),

  crash: () => (
    <Frame id="crash" from="#12061f" to="#6b1d3f">
      {STARS.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 1.8 : 1.1} fill="#fff" opacity={0.7} />
      ))}
      <path d="M18 186 C110 180 190 150 262 48" fill="none" stroke="#ff7a59" strokeWidth="5" strokeLinecap="round" opacity="0.9" />
      <path d="M18 186 C110 180 190 150 262 48" fill="none" stroke="#ffd2a8" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
      <g transform="translate(266 44) rotate(38)">
        <path d="M0 -30 C12 -16 12 8 0 20 C-12 8 -12 -16 0 -30Z" fill="#f4f4f5" />
        <circle cx="0" cy="-10" r="5" fill="#38bdf8" />
        <path d="M-10 6 L-22 22 L-7 15Z" fill="#ef4444" />
        <path d="M10 6 L22 22 L7 15Z" fill="#ef4444" />
        <path d="M-5 20 L0 42 L5 20Z" fill="#fbbf24" />
      </g>
    </Frame>
  ),

  coinflip: () => (
    <Frame id="coinflip" from="#2a1d04" to="#8a5a0a">
      <circle cx="110" cy="138" r="44" fill="#b7791f" opacity="0.55" />
      <circle cx="214" cy="96" r="66" fill="#f5c451" />
      <circle cx="214" cy="96" r="66" fill="none" stroke="#fde68a" strokeWidth="4" />
      <circle cx="214" cy="96" r="52" fill="none" stroke="#b7791f" strokeWidth="3" />
      <text x="214" y="120" textAnchor="middle" fontSize="70" fontWeight="800" fill="#7a4a00" fontFamily="Inter, system-ui, sans-serif">
        H
      </text>
      <path d="M170 62 Q190 46 220 44" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.5" />
    </Frame>
  ),

  dice: () => (
    <Frame id="dice" from="#04281a" to="#0e6b3b">
      <g transform="rotate(-12 110 110)">
        <rect x="60" y="62" width="96" height="96" rx="16" fill="#f4f4f5" />
        {[[84, 86], [132, 86], [108, 110], [84, 134], [132, 134]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="8" fill="#111827" />
        ))}
      </g>
      <g transform="rotate(14 230 100)">
        <rect x="190" y="50" width="84" height="84" rx="14" fill="#f4f4f5" />
        {[[214, 74], [250, 110]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="8" fill="#dc2626" />
        ))}
      </g>
    </Frame>
  ),

  limbo: () => (
    <Frame id="limbo" from="#07132e" to="#1e40af">
      {[78, 58, 38, 18].map((r, i) => (
        <circle key={r} cx="228" cy="100" r={r} fill={i % 2 === 0 ? '#f4f4f5' : '#ef4444'} opacity={0.95} />
      ))}
      <line x1="40" y1="176" x2="222" y2="105" stroke="#fde68a" strokeWidth="4" strokeLinecap="round" />
      <polygon points="230,102 219,113 215,101" fill="#fde68a" />
    </Frame>
  ),

  roulette: () => (
    <Frame id="roulette" from="#240808" to="#7f1d1d">
      <circle cx="215" cy="104" r="86" fill="#17171a" stroke="#f5c451" strokeWidth="5" />
      <circle cx="215" cy="104" r="62" fill="none" stroke="#1f1f23" strokeWidth="40" />
      <circle cx="215" cy="104" r="62" fill="none" stroke="#b91c1c" strokeWidth="40" strokeDasharray="16.2 16.2" />
      <circle cx="215" cy="104" r="34" fill="#0f5132" stroke="#f5c451" strokeWidth="3" />
      <circle cx="215" cy="104" r="10" fill="#f5c451" />
      <circle cx="215" cy="30" r="7" fill="#fff" />
    </Frame>
  ),

  slots: () => (
    <Frame id="slots" from="#2a0a45" to="#7a4f06">
      <rect x="44" y="40" width="232" height="124" rx="16" fill="#1c1209" stroke="#f5c451" strokeWidth="4" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x={58 + i * 72} y="54" width="64" height="96" rx="10" fill="#f4f4f5" />
          <text x={90 + i * 72} y="118" textAnchor="middle" fontSize="52" fontWeight="800" fill="#dc2626" fontFamily="Inter, system-ui, sans-serif">
            7
          </text>
        </g>
      ))}
      <circle cx="160" cy="24" r="8" fill="#f5c451" />
    </Frame>
  ),

  mines: () => (
    <Frame id="mines" from="#022c2a" to="#0f766e">
      {Array.from({ length: 12 }).map((_, i) => {
        const c = i % 4;
        const r = Math.floor(i / 4);
        return (
          <rect key={i} x={58 + c * 54} y={34 + r * 48} width="46" height="40" rx="8" fill="#0b4a47" stroke="#2dd4bf" strokeWidth="2" opacity="0.9" />
        );
      })}
      <polygon points="189,36 207,54 189,74 171,54" fill="#5eead4" />
      <polygon points="243,132 261,150 243,168 225,150" fill="#5eead4" />
      <circle cx="81" cy="102" r="12" fill="#111827" />
      {[0, 45, 90, 135].map((a) => (
        <line key={a} x1="81" y1="102" x2={81 + 17 * Math.cos((a * Math.PI) / 180)} y2={102 + 17 * Math.sin((a * Math.PI) / 180)} stroke="#111827" strokeWidth="3" strokeLinecap="round" />
      ))}
      {[0, 45, 90, 135].map((a) => (
        <line key={`b${a}`} x1="81" y1="102" x2={81 - 17 * Math.cos((a * Math.PI) / 180)} y2={102 - 17 * Math.sin((a * Math.PI) / 180)} stroke="#111827" strokeWidth="3" strokeLinecap="round" />
      ))}
    </Frame>
  ),

  blackjack: () => (
    <Frame id="blackjack" from="#032312" to="#15803d">
      <g transform="rotate(-10 120 110)">
        <rect x="76" y="44" width="92" height="128" rx="12" fill="#f4f4f5" />
        <text x="90" y="74" fontSize="26" fontWeight="800" fill="#111827" fontFamily="Inter, system-ui, sans-serif">A</text>
        <text x="122" y="132" textAnchor="middle" fontSize="54" fill="#111827">♠</text>
      </g>
      <g transform="rotate(10 210 110)">
        <rect x="168" y="38" width="92" height="128" rx="12" fill="#f4f4f5" />
        <text x="182" y="68" fontSize="26" fontWeight="800" fill="#dc2626" fontFamily="Inter, system-ui, sans-serif">K</text>
        <text x="214" y="126" textAnchor="middle" fontSize="54" fill="#dc2626">♥</text>
      </g>
    </Frame>
  ),

  plinko: () => (
    <Frame id="plinko" from="#1a0833" to="#6d28d9">
      {[0, 1, 2, 3, 4, 5].flatMap((r) =>
        Array.from({ length: r + 2 }).map((_, c) => (
          <circle key={`${r}-${c}`} cx={160 + (c - (r + 1) / 2) * 34} cy={50 + r * 22} r="3.6" fill="#f4f4f5" opacity="0.9" />
        )),
      )}
      <circle cx="160" cy="26" r="9" fill="#f5c451" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} x={46 + i * 40} y="178" width="34" height="14" rx="4" fill={i === 2 || i === 3 ? '#f5c451' : '#c4b5fd'} opacity="0.85" />
      ))}
    </Frame>
  ),
  
};

export default function GameArt({ id }: { id: string }) {
  const art = ART[id];
  if (art) return <>{art()}</>;
  return (
    <Frame id="fallback" from="#18181b" to="#3f3f46">
      <text x="160" y="118" textAnchor="middle" fontSize="70" fill="#fff" opacity="0.6">?</text>
    </Frame>
  );
}