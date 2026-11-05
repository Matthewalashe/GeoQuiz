import { useId } from 'react'
import './mascot.css'

/**
 * Dafe, Wanda's mascot: a round, plush gold explorer with big glossy eyes, a little black cap with
 * the gold W, white gloves and sneakers. Soft shading like an animated film character, not flat shapes.
 * Moods: happy, cheer, sad, think, wave. It breathes, blinks and moves (mascot.css); `animate={false}` holds still.
 */
const INK = '#1a1410'

// arms hang from the shoulders; each mood swings them (degrees, from hanging straight down)
const ARMS = { happy: [18, -18], wave: [18, -150], cheer: [150, -150], sad: [6, -6], think: [18, -128] }

export default function Mascot({ mood = 'happy', size = 120, animate = true, className = '', title = 'Dafe, the Wanda explorer' }) {
  const u = useId().replace(/[^a-zA-Z0-9]/g, '')
  const id = (k) => `${k}${u}`
  const [la, ra] = ARMS[mood] || ARMS.happy
  const sad = mood === 'sad', cheer = mood === 'cheer', think = mood === 'think'
  const look = sad ? [0, 4] : think ? [-5, -4] : cheer ? [0, -1] : [2, 0]
  const arm = (side, deg) => {
    const x = side < 0 ? 42 : 178
    return (
      <g className={`mascot-arm mascot-arm--${side < 0 ? 'l' : 'r'}`} style={{ transformOrigin: `${x}px 150px`, '--rest': `${deg}deg` }} transform={`rotate(${deg} ${x} 150)`}>
        <path d={`M${x - 9} 150 C ${x - 10} 170, ${x - 7} 186, ${x - 4} 196 L ${x + 6} 196 C ${x + 8} 186, ${x + 10} 170, ${x + 9} 150 Z`} fill={`url(#${id('arm')})`} />
        {/* the glove */}
        <circle cx={x + 1} cy="202" r="12.5" fill={`url(#${id('glove')})`} />
        <path d={`M${x + (side < 0 ? 10 : -8)} 197 q ${side < 0 ? 8 : -8} -3 ${side < 0 ? 7 : -7} 6`} stroke="#d9dde2" strokeWidth="2" fill="none" strokeLinecap="round" />
        <rect x={x - 9} y="186" width="20" height="7" rx="3.5" fill="#fff" />
      </g>
    )
  }
  return (
    <svg className={`mascot mascot--${mood} ${animate ? 'mascot--anim' : ''} ${className}`} width={size} height={size * 1.14}
      viewBox="0 0 220 250" role="img" aria-label={title}>
      <defs>
        <radialGradient id={id('body')} cx="38%" cy="30%" r="78%">
          <stop offset="0" stopColor="#FFF1A8" />
          <stop offset="0.35" stopColor="#FFD43B" />
          <stop offset="0.78" stopColor="#F0B90B" />
          <stop offset="1" stopColor="#C98A00" />
        </radialGradient>
        <radialGradient id={id('belly')} cx="50%" cy="35%" r="70%">
          <stop offset="0" stopColor="#FFF8DC" />
          <stop offset="1" stopColor="#FFE58A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('arm')} x1="0" x2="1">
          <stop offset="0" stopColor="#F7C21A" />
          <stop offset="1" stopColor="#B97E00" />
        </linearGradient>
        <radialGradient id={id('glove')} cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.7" stopColor="#f1f3f5" />
          <stop offset="1" stopColor="#c9ced4" />
        </radialGradient>
        <radialGradient id={id('eye')} cx="45%" cy="35%" r="70%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.8" stopColor="#f4f1ea" />
          <stop offset="1" stopColor="#dcd6c8" />
        </radialGradient>
        <radialGradient id={id('iris')} cx="50%" cy="40%" r="60%">
          <stop offset="0" stopColor="#8a5a2b" />
          <stop offset="0.6" stopColor="#5a3517" />
          <stop offset="1" stopColor="#2e1a0b" />
        </radialGradient>
        <linearGradient id={id('cap')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a3a3a" />
          <stop offset="1" stopColor="#0f0f10" />
        </linearGradient>
        <linearGradient id={id('shoe')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#dfe3e8" />
        </linearGradient>
        <radialGradient id={id('shadow')} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="rgba(0,0,0,0.28)" />
          <stop offset="1" stopColor="rgba(0,0,0,0)" />
        </radialGradient>
      </defs>

      <ellipse className="mascot-shadow" cx="110" cy="240" rx="66" ry="9" fill={`url(#${id('shadow')})`} />
      <g className="mascot-body">
        {/* legs and sneakers */}
        <g className="mascot-legs">
          <path d="M86 196 C 85 210, 85 220, 86 228 L 98 228 C 99 220, 99 210, 98 196 Z" fill={`url(#${id('arm')})`} />
          <path d="M122 196 C 121 210, 121 220, 122 228 L 134 228 C 135 220, 135 210, 134 196 Z" fill={`url(#${id('arm')})`} />
          <path d="M66 236 C 64 224, 80 218, 98 222 C 104 224, 104 232, 102 237 Z" fill={`url(#${id('shoe')})`} />
          <path d="M154 236 C 156 224, 140 218, 122 222 C 116 224, 116 232, 118 237 Z" fill={`url(#${id('shoe')})`} />
          <path d="M65 236 L102 237 M118 237 L155 236" stroke="#0E8C6C" strokeWidth="5" strokeLinecap="round" />
          <path d="M80 225 l10 4 M140 225 l-10 4" stroke="#F5C518" strokeWidth="3" strokeLinecap="round" />
        </g>

        {/* the body: one soft bean, lit from the top left */}
        <g className="mascot-torso">
          <path d="M110 34 C 160 34, 186 78, 186 132 C 186 180, 154 206, 110 206 C 66 206, 34 180, 34 132 C 34 78, 60 34, 110 34 Z" fill={`url(#${id('body')})`} />
          <ellipse cx="110" cy="166" rx="44" ry="32" fill={`url(#${id('belly')})`} />
          {/* rim light and a soft top highlight */}
          <path d="M168 86 C 180 108, 182 140, 172 166" stroke="rgba(255,255,255,0.45)" strokeWidth="5" fill="none" strokeLinecap="round" />
          <ellipse cx="80" cy="66" rx="22" ry="12" fill="rgba(255,255,255,0.55)" transform="rotate(-24 80 66)" />

          {/* cap with the gold W */}
          <path d="M62 64 C 70 30, 150 30, 158 64 C 140 56, 80 56, 62 64 Z" fill={`url(#${id('cap')})`} />
          <path d="M148 60 C 168 58, 186 64, 190 72 C 176 72, 160 68, 150 66 Z" fill="#111" />
          <circle cx="110" cy="35" r="5" fill="#2a2a2a" />
          <g transform="translate(97 40) scale(0.036)">
            <polyline points="259,424 261,642 484,284 606,566 772,185" fill="none" stroke="#F5C518" strokeWidth="118" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="260" cy="262" r="62" fill="#F5C518" />
          </g>

          {/* eyes: glossy whites, warm irises, two catchlights; lids blink */}
          <g className="mascot-eyes">
            {[[83, -1], [137, 1]].map(([cx, s]) => (
              <g key={cx}>
                <ellipse cx={cx} cy="110" rx="23" ry="26" fill={`url(#${id('eye')})`} />
                <circle className="mascot-pupil" cx={cx + look[0] + s} cy={112 + look[1]} r="14" fill={`url(#${id('iris')})`} />
                <circle cx={cx + look[0] + s} cy={112 + look[1]} r="7" fill={INK} />
                <circle cx={cx + look[0] + s + 4} cy={107 + look[1]} r="4" fill="#fff" />
                <circle cx={cx + look[0] + s - 4} cy={117 + look[1]} r="1.8" fill="#fff" opacity="0.85" />
                <ellipse className="mascot-lid" cx={cx} cy="110" rx="24" ry="27" fill={`url(#${id('body')})`} style={{ transformOrigin: `${cx}px 83px` }} />
              </g>
            ))}
          </g>
          {/* brows */}
          {sad && <path d="M66 84 Q 80 78 98 86 M154 84 Q 140 78 122 86" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />}
          {think && <path d="M68 80 Q 82 72 98 80 M124 86 Q 140 84 154 88" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />}
          {(mood === 'happy' || mood === 'wave' || cheer) && <path d="M68 80 Q 82 70 98 78 M122 78 Q 138 70 152 80" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />}

          {/* cheeks */}
          <ellipse cx="66" cy="140" rx="11" ry="7" fill="#ff8a7a" opacity={sad ? 0.25 : 0.55} />
          <ellipse cx="154" cy="140" rx="11" ry="7" fill="#ff8a7a" opacity={sad ? 0.25 : 0.55} />

          {/* mouth */}
          {cheer && (
            <g>
              <path d="M88 142 Q 110 176 132 142 Z" fill="#5b1a12" />
              <path d="M98 158 Q 110 168 122 158 Q 110 152 98 158 Z" fill="#ff6f61" />
              <path d="M90 143 L130 143" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
            </g>
          )}
          {(mood === 'happy' || mood === 'wave') && <path d="M92 144 Q 110 162 128 144" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />}
          {sad && <path d="M96 156 Q 110 146 124 156" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />}
          {think && <path d="M98 150 Q 108 146 122 150" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />}
        </g>

        {arm(-1, la)}
        {arm(1, ra)}
      </g>
      {cheer && (
        <g className="mascot-sparks" fill="#F5C518">
          <path d="M18 34 l4 9 9 4 -9 4 -4 9 -4 -9 -9 -4 9 -4z" />
          <path d="M198 26 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" />
          <circle cx="30" cy="80" r="3" />
          <circle cx="196" cy="78" r="3" />
        </g>
      )}
      {think && <g className="mascot-dots" fill="#c9ced4"><circle cx="176" cy="40" r="5" /><circle cx="190" cy="24" r="7" /></g>}
    </svg>
  )
}
