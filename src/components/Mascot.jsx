import './mascot.css'

/**
 * Dafe, Wanda's mascot: a Lagos danfo explorer. Gold bus with black stripes and its eyes in the
 * windscreen, a red backpack with straps over the roof, legs in sneakers and a folded map.
 * Moods: happy, cheer, sad, think, wave. Animation comes from mascot.css.
 */
const INK = '#0f1419'
const GOLD = '#F5C518'
const ARM = '#ffad42'
const GLASS = '#BDF2FF'
const RED = '#ff4b45'

// arm paths (from the shoulders) and where each hand ends up
const POSES = {
  happy: { l: 'M52 132 C 30 140, 22 162, 30 176', r: 'M168 132 C 190 136, 200 150, 196 166', lh: [30, 178], rh: [196, 168], map: 'r' },
  cheer: { l: 'M52 124 C 34 104, 28 80, 34 58', r: 'M168 124 C 186 104, 192 80, 186 58', lh: [34, 54], rh: [186, 54], map: null },
  sad: { l: 'M52 134 C 40 150, 38 168, 42 182', r: 'M168 134 C 180 150, 182 168, 178 182', lh: [42, 184], rh: [178, 184], map: null },
  think: { l: 'M52 132 C 30 140, 22 162, 30 176', r: 'M168 134 C 190 130, 180 112, 138 124', lh: [30, 178], rh: [136, 124], map: 'l' },
  wave: { l: 'M52 132 C 30 140, 22 162, 30 176', r: 'M170 130 C 204 122, 214 90, 208 52', lh: [30, 178], rh: [208, 48], map: 'l' },
}

function FoldedMap({ x, y }) {
  return (
    <g transform={`translate(${x - 22} ${y - 30}) rotate(-8 22 22)`}>
      <path d="M0 6 L14 0 L28 6 L42 0 L42 34 L28 40 L14 34 L0 40 Z" fill="#9ee3ff" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M14 0 L14 34 M28 6 L28 40" stroke={INK} strokeWidth="2.5" />
      <path d="M6 26 Q16 14 26 22 T38 12" stroke={RED} strokeWidth="2.5" fill="none" strokeDasharray="3 3" />
      <circle cx="37" cy="12" r="4" fill="#2d6cff" stroke={INK} strokeWidth="2" />
    </g>
  )
}

export default function Mascot({ mood = 'happy', size = 120, animate = true, className = '', title = 'Dafe, the Wanda danfo explorer' }) {
  const pose = POSES[mood] || POSES.happy
  const sad = mood === 'sad'
  const look = sad ? 4 : mood === 'think' ? -3 : 0
  return (
    <svg className={`mascot mascot--${mood} ${animate ? 'mascot--anim' : ''} ${className}`} width={size} height={size * 1.14}
      viewBox="0 0 220 250" role="img" aria-label={title}>
      <ellipse className="mascot-shadow" cx="110" cy="240" rx="62" ry="7" fill="rgba(0,0,0,0.14)" />
      <g className="mascot-body" strokeLinecap="round" strokeLinejoin="round">
        {/* backpack behind the bus: the pack, its top flap and a rolled mat */}
        <rect x="150" y="62" width="44" height="86" rx="16" fill={RED} stroke={INK} strokeWidth="6" />
        <path d="M150 84 L194 84" stroke={INK} strokeWidth="5" />
        <rect x="160" y="96" width="24" height="22" rx="6" fill="#ff7a6e" stroke={INK} strokeWidth="4" />
        <rect x="146" y="48" width="52" height="18" rx="9" fill="#2d6cff" stroke={INK} strokeWidth="5" />

        {/* legs and sneakers */}
        <path d="M86 196 L84 222" stroke={INK} strokeWidth="16" />
        <path d="M134 196 L136 222" stroke={INK} strokeWidth="16" />
        <path d="M86 196 L84 222" stroke={ARM} strokeWidth="8" />
        <path d="M134 196 L136 222" stroke={ARM} strokeWidth="8" />
        <path d="M64 232 C 64 218, 92 216, 98 224 L 98 232 Z" fill="#fff" stroke={INK} strokeWidth="5" />
        <path d="M122 224 C 128 216, 156 218, 156 232 L 122 232 Z" fill="#fff" stroke={INK} strokeWidth="5" />
        <path d="M66 232 L98 232 M122 232 L156 232" stroke={RED} strokeWidth="5" />
        <path d="M80 222 L86 226 M140 222 L134 226" stroke={GOLD} strokeWidth="3" />

        {/* arms */}
        <path d={pose.l} stroke={INK} strokeWidth="15" fill="none" />
        <path d={pose.r} stroke={INK} strokeWidth="15" fill="none" />
        <path d={pose.l} stroke={ARM} strokeWidth="8" fill="none" />
        <path d={pose.r} stroke={ARM} strokeWidth="8" fill="none" />

        {/* the danfo */}
        <rect x="40" y="46" width="132" height="152" rx="30" fill={GOLD} stroke={INK} strokeWidth="6" />
        {/* windscreen with the eyes */}
        <rect x="54" y="62" width="104" height="56" rx="16" fill={GLASS} stroke={INK} strokeWidth="5" />
        <path d="M106 62 L106 118" stroke={INK} strokeWidth="5" />
        <circle cx="80" cy="90" r="17" fill="#fff" stroke={INK} strokeWidth="4" />
        <circle cx="132" cy="90" r="17" fill="#fff" stroke={INK} strokeWidth="4" />
        <circle className="mascot-pupil" cx="83" cy={90 + look} r="8" fill={INK} />
        <circle className="mascot-pupil" cx="129" cy={90 + look} r="8" fill={INK} />
        <circle cx="86" cy={86 + look} r="2.6" fill="#fff" />
        <circle cx="132" cy={86 + look} r="2.6" fill="#fff" />
        {sad && <path d="M64 76 L92 69 M148 76 L120 69" stroke={INK} strokeWidth="4" />}
        {/* mouth */}
        {mood === 'cheer' && <path d="M88 128 Q106 154 124 128 Z" fill={RED} stroke={INK} strokeWidth="4" />}
        {(mood === 'happy' || mood === 'wave') && <path d="M90 130 Q106 144 122 130" stroke={INK} strokeWidth="5" fill="none" />}
        {sad && <path d="M92 140 Q106 128 120 140" stroke={INK} strokeWidth="5" fill="none" />}
        {mood === 'think' && <path d="M94 136 L118 132" stroke={INK} strokeWidth="5" fill="none" />}
        {/* backpack shoulder straps down the sides, with buckles */}
        <path d="M48 54 L48 150 M164 54 L164 150" stroke={INK} strokeWidth="13" />
        <path d="M48 54 L48 150 M164 54 L164 150" stroke={ARM} strokeWidth="6" />
        <rect x="41" y="122" width="14" height="10" rx="3" fill="#9aa4ad" stroke={INK} strokeWidth="3" />
        <rect x="157" y="122" width="14" height="10" rx="3" fill="#9aa4ad" stroke={INK} strokeWidth="3" />
        {/* danfo stripes, lights and wheel arches */}
        <path d="M42 160 L170 160" stroke={INK} strokeWidth="8" />
        <path d="M42 174 L170 174" stroke={INK} strokeWidth="8" />
        <circle cx="56" cy="142" r="6" fill="#fff" stroke={INK} strokeWidth="3" />
        <circle cx="156" cy="142" r="6" fill="#fff" stroke={INK} strokeWidth="3" />
        <path d="M50 198 A14 14 0 0 1 78 198 Z M134 198 A14 14 0 0 1 162 198 Z" fill={INK} />

        {/* hands, and the map in one of them */}
        {pose.map === 'r' && <FoldedMap x={pose.rh[0]} y={pose.rh[1]} />}
        {pose.map === 'l' && <FoldedMap x={pose.lh[0]} y={pose.lh[1]} />}
        <circle cx={pose.lh[0]} cy={pose.lh[1]} r="9" fill="#fff" stroke={INK} strokeWidth="5" />
        <circle cx={pose.rh[0]} cy={pose.rh[1]} r="9" fill="#fff" stroke={INK} strokeWidth="5" />
      </g>
      {mood === 'cheer' && (
        <g className="mascot-sparks" fill={GOLD} stroke={INK} strokeWidth="3">
          <path d="M14 30 l4 9 9 4 -9 4 -4 9 -4 -9 -9 -4 9 -4z" />
          <path d="M200 22 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" />
        </g>
      )}
    </svg>
  )
}
