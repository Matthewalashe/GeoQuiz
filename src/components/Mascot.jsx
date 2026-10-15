import './mascot.css'

/**
 * Dafe, Wanda's mascot: a Lagos danfo with big eyes in its windscreen, gold and black like the
 * brand, a red bag on the roof rack and wheels for feet. Moods: happy, cheer, sad, think, wave.
 * Animation comes from mascot.css (bounce, wobble, jump), off when people prefer less motion.
 */
const INK = '#0f1419'
const GOLD = '#F5C518'
const GOLD_DARK = '#E0A526'
const GLASS = '#BDF2FF'

const ARMS = {
  happy: ['M44 122 C 22 128, 16 148, 26 160', 'M156 122 C 178 128, 184 148, 174 160'],
  cheer: ['M44 112 C 24 96, 18 72, 26 52', 'M156 112 C 176 96, 182 72, 174 52'],
  sad: ['M44 124 C 30 136, 28 152, 34 164', 'M156 124 C 170 136, 172 152, 166 164'],
  think: ['M44 122 C 22 128, 16 148, 26 160', 'M156 124 C 176 120, 168 104, 128 112'],
  wave: ['M44 122 C 22 128, 16 148, 26 160', 'M156 112 C 178 100, 186 78, 180 56'],
}
const HANDS = {
  happy: [[26, 162], [174, 162]],
  cheer: [[26, 48], [174, 48]],
  sad: [[34, 166], [166, 166]],
  think: [[26, 162], [124, 112]],
  wave: [[26, 162], [180, 52]],
}

export default function Mascot({ mood = 'happy', size = 120, animate = true, className = '', title = 'Dafe, the Wanda danfo' }) {
  const [a1, a2] = ARMS[mood] || ARMS.happy
  const [h1, h2] = HANDS[mood] || HANDS.happy
  const sad = mood === 'sad'
  const look = sad ? 4 : mood === 'think' ? -3 : 0
  return (
    <svg className={`mascot mascot--${mood} ${animate ? 'mascot--anim' : ''} ${className}`} width={size} height={size * 1.1}
      viewBox="0 0 200 220" role="img" aria-label={title}>
      <g className="mascot-body" strokeLinecap="round" strokeLinejoin="round">
        {/* roof rack and the bag on it */}
        <path d="M58 40 L58 30 M142 40 L142 30 M52 30 L148 30" stroke={INK} strokeWidth="6" fill="none" />
        <rect x="82" y="10" width="40" height="22" rx="7" fill="#ff4b45" stroke={INK} strokeWidth="5" />
        <path d="M92 10 L92 32 M112 10 L112 32" stroke="#ffad42" strokeWidth="5" />
        {/* arms behind the body */}
        <path d={a1} stroke={INK} strokeWidth="15" fill="none" />
        <path d={a2} stroke={INK} strokeWidth="15" fill="none" />
        <path d={a1} stroke={GOLD_DARK} strokeWidth="8" fill="none" />
        <path d={a2} stroke={GOLD_DARK} strokeWidth="8" fill="none" />
        <circle cx={h1[0]} cy={h1[1]} r="9" fill="#fff" stroke={INK} strokeWidth="5" />
        <circle cx={h2[0]} cy={h2[1]} r="9" fill="#fff" stroke={INK} strokeWidth="5" />
        {/* the bus */}
        <rect x="34" y="38" width="132" height="134" rx="30" fill={GOLD} stroke={INK} strokeWidth="6" />
        <rect x="48" y="52" width="104" height="54" rx="16" fill={GLASS} stroke={INK} strokeWidth="5" />
        <path d="M100 52 L100 106" stroke={INK} strokeWidth="5" />
        {/* eyes in the windscreen */}
        <circle cx="74" cy="80" r="17" fill="#fff" stroke={INK} strokeWidth="4" />
        <circle cx="126" cy="80" r="17" fill="#fff" stroke={INK} strokeWidth="4" />
        <circle className="mascot-pupil" cx={77} cy={80 + look} r="8" fill={INK} />
        <circle className="mascot-pupil" cx={123} cy={80 + look} r="8" fill={INK} />
        <circle cx={80} cy={76 + look} r="2.6" fill="#fff" />
        <circle cx={126} cy={76 + look} r="2.6" fill="#fff" />
        {sad && <path d="M58 60 L86 66 M142 60 L114 66" stroke={INK} strokeWidth="4" />}
        {/* mouth */}
        {mood === 'cheer' && <path d="M82 116 Q100 140 118 116 Z" fill="#ff4b45" stroke={INK} strokeWidth="4" />}
        {(mood === 'happy' || mood === 'wave') && <path d="M84 118 Q100 132 116 118" stroke={INK} strokeWidth="5" fill="none" />}
        {sad && <path d="M86 128 Q100 116 114 128" stroke={INK} strokeWidth="5" fill="none" />}
        {mood === 'think' && <path d="M88 124 L112 120" stroke={INK} strokeWidth="5" fill="none" />}
        {/* danfo stripes and lights */}
        <path d="M36 142 L164 142" stroke={INK} strokeWidth="8" />
        <path d="M36 156 L164 156" stroke={INK} strokeWidth="8" />
        <circle cx="50" cy="126" r="6" fill="#fff" stroke={INK} strokeWidth="3" />
        <circle cx="150" cy="126" r="6" fill="#fff" stroke={INK} strokeWidth="3" />
        {/* wheels for feet */}
        <circle cx="66" cy="180" r="18" fill={INK} />
        <circle cx="134" cy="180" r="18" fill={INK} />
        <circle cx="66" cy="180" r="7" fill="#9aa4ad" />
        <circle cx="134" cy="180" r="7" fill="#9aa4ad" />
      </g>
      {mood === 'cheer' && (
        <g className="mascot-sparks" fill={GOLD} stroke={INK} strokeWidth="3">
          <path d="M18 24 l4 9 9 4 -9 4 -4 9 -4 -9 -9 -4 9 -4z" />
          <path d="M178 18 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" />
        </g>
      )}
      <ellipse className="mascot-shadow" cx="100" cy="206" rx="58" ry="7" fill="rgba(0,0,0,0.14)" />
    </svg>
  )
}
