// ASHBOUND art — inline SVG silhouettes for enemies and glyph icons for
// cards and relics. No image files: everything is drawn by the game's code.

export const ICONS = {
  flame: '♨', spark: '✦', coals: '●●', hammer: '⚒', rain: '✺', lance: '➶',
  shield: '⛨', kindle: '✧', smoke: '☁', stoke: '↻', wind: '≋', glass: '◆',
  heart: '♥', skin: '⬢', blood: '♜', mind: '☾', dancer: '❋', coal: '⬣',
  brand: '♞', storm: '☄', aegis: '⛉', phoenix: '♛', crown: '♔', pyre: '♝',
  compass: '✜', bell: '♪', charm: '✿', gheart: '♡', feather: '❧', scrown: '♚',
};

// Each enemy is a layered silhouette: a dark body path, glowing eyes and an
// ember core, tinted by its hue. Distinct shapes per enemy kind.
const SHAPES = {
  imp: { body: 'M66 152 L52 108 L34 92 L46 78 L40 46 L58 62 L66 34 L76 62 L94 44 L88 78 L100 92 L82 108 L80 152 Z',
    extra: '<path d="M46 78 L18 104 L44 104 Z M88 78 L116 104 L90 104 Z" fill="RIM" opacity="0.55"/>',
    eyes: [[57, 84], [76, 84]], core: [66, 118] },
  hound: { body: 'M10 152 L16 112 L44 94 L58 62 L78 54 L92 34 L100 60 L120 76 L126 152 L102 152 L96 124 L46 124 L36 152 Z',
    extra: '<path d="M92 34 L122 22 L104 52 Z M16 112 L2 88 L26 96 Z" fill="RIM" opacity="0.55"/>',
    eyes: [[86, 62]], core: [64, 106] },
  wraith: { body: 'M66 12 C94 12 108 42 104 82 L114 154 L90 132 L74 156 L58 130 L40 154 L30 82 C26 42 40 12 66 12 Z',
    extra: '<path d="M34 84 L8 118 L36 112 Z M100 84 L126 118 L98 112 Z" fill="RIM" opacity="0.45"/>',
    eyes: [[53, 58], [79, 58]], core: [66, 96] },
  brute: { body: 'M24 154 L18 82 L34 40 L66 26 L98 40 L114 82 L108 154 L84 154 L78 114 L54 114 L48 154 Z',
    extra: '<path d="M34 40 L18 14 L48 30 Z M98 40 L114 14 L84 30 Z M40 92 L92 92 L86 104 L46 104 Z" fill="RIM" opacity="0.5"/>',
    eyes: [[53, 62], [79, 62]], core: [66, 128] },
  archer: { body: 'M66 18 L88 48 L82 94 L94 154 L70 154 L63 112 L52 154 L30 154 L46 90 L42 48 Z',
    extra: '<path d="M96 30 Q126 78 96 128" fill="none" stroke="RIM" stroke-width="5"/><path d="M96 30 L96 128" stroke="RIM" stroke-width="1.6" opacity="0.7"/>',
    eyes: [[57, 44], [75, 44]], core: [63, 82] },
  acolyte: { body: 'M66 10 L90 42 L98 154 L34 154 L42 42 Z',
    extra: '<path d="M42 42 L14 78 L40 74 Z M90 42 L118 78 L92 74 Z" fill="RIM" opacity="0.5"/><circle cx="66" cy="34" r="13" fill="none" stroke="RIM" stroke-width="3"/>',
    eyes: [[56, 52], [76, 52]], core: [66, 94] },
  knight: { body: 'M66 10 L94 32 L98 82 L112 154 L84 154 L75 108 L57 108 L48 154 L20 154 L34 82 L38 32 Z',
    extra: '<path d="M66 10 L66 -6 L84 6 L66 16 Z M20 82 L2 120 L30 112 Z M112 82 L130 120 L102 112 Z" fill="RIM" opacity="0.6"/>',
    eyes: [[53, 46], [79, 46]], core: [66, 80] },
  sovereign: { body: 'M66 22 L84 44 L114 30 L100 62 L110 154 L82 154 L73 104 L59 104 L50 154 L22 154 L32 62 L18 30 L48 44 Z',
    extra: '<path d="M40 26 L48 2 L60 20 L66 -4 L74 20 L86 2 L94 26 L78 34 L54 34 Z" fill="RIM"/><path d="M32 62 L4 104 L34 96 Z M100 62 L128 104 L98 96 Z" fill="RIM" opacity="0.5"/>',
    eyes: [[53, 54], [79, 54]], core: [66, 86] },
  hero: { body: 'M66 16 L88 44 L94 154 L38 154 L44 44 Z',
    extra: '<path d="M88 70 L124 118 L114 126 L82 86 Z" fill="RIM"/><path d="M44 60 L16 96 L42 90 Z" fill="RIM" opacity="0.55"/><circle cx="66" cy="40" r="15" fill="none" stroke="RIM" stroke-width="3.4"/>',
    eyes: [[57, 48], [75, 48]], core: [66, 92] },
};

export function enemySvg(shape, hue, phase = 1) {
  const s = SHAPES[shape] || SHAPES.imp;
  const body = phase === 2 ? `hsl(${hue} 30% 82%)` : `hsl(${hue} 38% 16%)`;
  const rim = phase === 2 ? '#fff3d6' : `hsl(${hue} 85% 58%)`;
  const eyes = s.eyes.map(([x, y]) =>
    `<circle cx="${x}" cy="${y}" r="4.4" fill="${phase === 2 ? '#ff5a1f' : '#ffd166'}"/>`).join('');
  const extra = (s.extra || '').replaceAll('RIM', rim);
  return `<svg viewBox="0 0 132 160" aria-hidden="true">
    <ellipse cx="66" cy="155" rx="46" ry="6" fill="rgba(0,0,0,.55)"/>
    ${extra}
    <path d="${s.body}" fill="${body}" stroke="${rim}" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="${s.core[0]}" cy="${s.core[1]}" r="10" fill="hsl(24 100% 55%)" opacity="0.9"/>
    <circle cx="${s.core[0]}" cy="${s.core[1]}" r="5" fill="#ffe2a8"/>
    ${eyes}
  </svg>`;
}

export const NODE_ICONS = { battle: '✕', elite: '☠', rest: '♨', event: '？', boss: '♛' };
export const NODE_LABELS = { battle: 'Battle', elite: 'Elite', rest: 'Rest', event: 'Event', boss: 'Sovereign' };

export function intentLabel(intent, enemyWeak) {
  if (!intent) return '';
  switch (intent.kind) {
    case 'attack': {
      const dmg = Math.max(0, intent.dmg - (enemyWeak > 0 ? 2 : 0));
      return `Attack ${dmg}${intent.hits > 1 ? ` ×${intent.hits}` : ''}`;
    }
    case 'block': return `Block ${intent.block}`;
    case 'charge': return `Charging +${intent.str}`;
    case 'hex': return `Hex${intent.vuln ? ` · Vuln ${intent.vuln}` : ''}${intent.weak ? ` · Weak ${intent.weak}` : ''}`;
    case 'summon': return 'Summoning';
    default: return intent.kind;
  }
}
