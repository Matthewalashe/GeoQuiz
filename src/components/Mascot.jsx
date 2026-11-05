import { useId } from 'react'
import './mascot.css'

/**
 * Ajala, Wanda's explorer (named after Ajala the legendary traveller): a round gold character with a bold outline, big expressive eyes, a Wanda cap,
 * a backpack with a rolled map sticking out, white gloves and chunky sneakers.
 * One character, many poses (like Duolingo's Duo): pass `mood` (kept for older code) or `pose`.
 * Poses: happy, wave, cheer, sad, think, phone, search, binoculars, bike, run, walk, jump, roll, read,
 * books, laptop, sit, eat, map, celebrate. Animation comes from mascot.css; `animate={false}` holds still.
 */
const INK = '#23180F'
const GOLD = '#FFC52E'
const SKIN_L = '#FFE07A'
const RED = '#D9472B'
const STRAP = '#8A3A21'
const CREAM = '#F6E7BC'
const GREEN = '#0E8C6C'

// shoulders and hips on the body
const SL = [58, 150], SR = [182, 150], HL = [104, 194], HR = [136, 194]
const STAND = { l: [HL, [100, 214], [98, 232]], r: [HR, [140, 214], [142, 232]] }
const REST = { l: [SL, [38, 166], [42, 190]], r: [SR, [202, 166], [198, 190]] }

// every pose: arms (shoulder, elbow, hand), legs (hip, knee, foot), face, and props
const POSES = {
  happy: { arms: REST, legs: STAND, eyes: 'open', mouth: 'smile', brows: 'up', anim: 'bob' },
  wave: { arms: { l: REST.l, r: [SR, [216, 120], [222, 84]] }, legs: STAND, eyes: 'open', mouth: 'grin', brows: 'up', anim: 'wave' },
  cheer: { arms: { l: [SL, [26, 112], [24, 74]], r: [SR, [214, 112], [216, 74]] }, legs: { l: [HL, [90, 208], [100, 222]], r: [HR, [150, 208], [140, 222]] }, eyes: 'happy', mouth: 'open', brows: 'up', dy: -12, anim: 'jump', sparks: true },
  celebrate: { arms: { l: [SL, [26, 112], [24, 74]], r: [SR, [214, 112], [216, 74]] }, legs: STAND, eyes: 'happy', mouth: 'grin', brows: 'up', anim: 'jump', confetti: true },
  sad: { arms: { l: [SL, [50, 170], [58, 196]], r: [SR, [190, 170], [182, 196]] }, legs: STAND, eyes: 'open', look: [0, 6], mouth: 'sad', brows: 'sad', anim: 'droop' },
  think: { arms: { l: REST.l, r: [SR, [208, 172], [148, 146]] }, legs: STAND, eyes: 'open', look: [-6, -6], mouth: 'flat', brows: 'think', anim: 'tilt', dots: true },
  phone: { arms: { l: [SL, [52, 178], [128, 182]], r: [SR, [206, 176], [160, 176]] }, legs: STAND, eyes: 'open', look: [6, 7], mouth: 'smile', brows: 'up', props: [['phone', 'r']], anim: 'nod' },
  search: { arms: { l: REST.l, r: [SR, [210, 164], [178, 154]] }, legs: STAND, eyes: 'open', look: [3, 0], mouth: 'o', brows: 'up', props: [['lens', 'r']], anim: 'scan' },
  binoculars: { arms: { l: [SL, [30, 138], [86, 104]], r: [SR, [210, 138], [154, 104]] }, legs: STAND, eyes: 'hidden', mouth: 'open', brows: 'none', props: [['binoculars', null]], anim: 'sway' },
  bike: { arms: { l: [SL, [92, 166], [168, 158]], r: [SR, [202, 160], [180, 158]] }, legs: { l: [HL, [92, 212], [114, 232]], r: [HR, [154, 204], [132, 214]] }, eyes: 'open', look: [5, 0], mouth: 'grin', brows: 'up', dy: -8, props: [['bike', null]], anim: 'ride', lines: true },
  run: { arms: { l: [SL, [30, 150], [34, 122]], r: [SR, [210, 172], [214, 198]] }, legs: { l: [HL, [84, 210], [66, 220]], r: [HR, [152, 210], [164, 234]] }, eyes: 'open', look: [5, 0], mouth: 'grin', brows: 'up', rot: 6, anim: 'run', lines: true },
  walk: { arms: { l: [SL, [40, 166], [50, 188]], r: [SR, [200, 166], [192, 188]] }, legs: { l: [HL, [98, 214], [90, 232]], r: [HR, [144, 214], [152, 232]] }, eyes: 'open', look: [4, 0], mouth: 'smile', brows: 'up', anim: 'walk' },
  jump: { arms: { l: [SL, [26, 116], [30, 80]], r: [SR, [214, 116], [210, 80]] }, legs: { l: [HL, [88, 206], [98, 220]], r: [HR, [152, 206], [142, 220]] }, eyes: 'happy', mouth: 'open', brows: 'up', dy: -22, anim: 'jump' },
  roll: { arms: { l: [SL, [60, 176], [96, 182]], r: [SR, [180, 176], [144, 182]] }, legs: { l: [HL, [96, 208], [112, 214]], r: [HR, [144, 208], [128, 214]] }, eyes: 'happy', mouth: 'grin', brows: 'up', rot: 24, anim: 'roll', lines: true },
  read: { arms: { l: [SL, [50, 182], [90, 180]], r: [SR, [190, 182], [150, 180]] }, legs: STAND, eyes: 'open', look: [0, 8], lids: 0.3, mouth: 'smile', brows: 'flat', props: [['book', null]], anim: 'nod' },
  books: { arms: { l: [SL, [44, 178], [84, 182]], r: [SR, [196, 178], [156, 182]] }, legs: STAND, eyes: 'open', mouth: 'grin', brows: 'up', props: [['stack', null]], anim: 'bob' },
  laptop: { arms: { l: [SL, [58, 184], [98, 188]], r: [SR, [182, 184], [142, 188]] }, legs: { l: [[102, 204], [80, 222], [66, 232]], r: [[138, 204], [160, 222], [174, 232]] }, eyes: 'open', look: [0, 8], lids: 0.3, mouth: 'tongue', brows: 'flat', dy: 10, props: [['laptop', null]], anim: 'type' },
  sit: { arms: { l: [SL, [44, 182], [78, 210]], r: [SR, [196, 182], [162, 210]] }, legs: { l: [[102, 204], [80, 220], [66, 232]], r: [[138, 204], [160, 220], [174, 232]] }, eyes: 'open', mouth: 'smile', brows: 'up', dy: 10, anim: 'bob' },
  eat: { arms: { l: [SL, [40, 182], [80, 186]], r: [SR, [202, 160], [150, 138]] }, legs: STAND, eyes: 'happy', mouth: 'chew', brows: 'up', props: [['bowl', 'l'], ['spoon', 'r']], anim: 'eat' },
  map: { arms: { l: [SL, [36, 172], [70, 174]], r: [SR, [204, 172], [170, 174]] }, legs: STAND, eyes: 'open', look: [0, 7], mouth: 'o', brows: 'up', props: [['openmap', null]], anim: 'nod' },
}

const limbPath = ([a, b, c]) => `M${a[0]} ${a[1]} Q ${b[0]} ${b[1]} ${c[0]} ${c[1]}`
const legDown = ([a, b, c]) => [[a[0], a[1] + 16], [b[0], b[1] + 12], [c[0], c[1] + 6]]

function Shoe({ at, dir }) {
  const [x, y] = at
  return (
    <g transform={`translate(${x} ${y}) scale(${dir} 1)`}>
      <path d="M-9 -3 C -9 -13, 9 -15, 19 -5 C 28 2, 27 11, 17 11 L -11 11 C -16 11, -16 0, -9 -3 Z" fill="#fff" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
      <path d="M-13 8 L 24 8" stroke={GREEN} strokeWidth="5" strokeLinecap="round" />
      <path d="M2 -8 l5 5 M7 -10 l5 5" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
    </g>
  )
}

function Glove({ at }) {
  return <circle cx={at[0]} cy={at[1]} r="11.5" fill="#fff" stroke={INK} strokeWidth="4.5" />
}

function Prop({ kind, at, u }) {
  const [x, y] = at || [0, 0]
  const S = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: 'round', strokeLinecap: 'round' }
  switch (kind) {
    case 'phone': return (
      <g transform={`translate(${x - 14} ${y - 34}) rotate(-8 14 22)`}>
        <rect width="30" height="50" rx="7" fill="#1d1d22" {...S} />
        <rect x="5" y="7" width="20" height="33" rx="3" fill={GOLD} />
        <path d="M10 26 l3 -9 l3 7 l3 -7 l3 9" stroke={INK} strokeWidth="2.2" fill="none" strokeLinejoin="round" />
      </g>)
    case 'lens': return (
      <g>
        <path d={`M${x} ${y} L ${x - 16} ${y - 34}`} stroke={INK} strokeWidth="12" strokeLinecap="round" />
        <path d={`M${x} ${y} L ${x - 16} ${y - 34}`} stroke="#8a5a2b" strokeWidth="6" strokeLinecap="round" />
        <circle cx={x - 36} cy={y - 64} r="30" fill="rgba(190,235,255,0.55)" stroke={INK} strokeWidth="6" />
        <circle cx={x - 36} cy={y - 64} r="13" fill={`url(#iris${u})`} />
        <circle cx={x - 36} cy={y - 64} r="6" fill={INK} />
        <circle cx={x - 31} cy={y - 70} r="4" fill="#fff" />
        <path d={`M${x - 54} ${y - 76} q 6 -10 16 -12`} stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" />
      </g>)
    case 'binoculars': return (
      <g>
        <rect x="70" y="72" width="40" height="42" rx="12" fill="#2b2b30" {...S} />
        <rect x="130" y="72" width="40" height="42" rx="12" fill="#2b2b30" {...S} />
        <rect x="104" y="82" width="32" height="18" rx="6" fill="#3a3a40" {...S} />
        <circle cx="90" cy="74" r="14" fill="#9fd6ff" {...S} />
        <circle cx="150" cy="74" r="14" fill="#9fd6ff" {...S} />
        <circle cx="94" cy="70" r="4" fill="#fff" /><circle cx="154" cy="70" r="4" fill="#fff" />
      </g>)
    case 'bike': return (
      <g className="mascot-bike">
        {[[58, 226], [184, 226]].map(([cx, cy], i) => (
          <g key={i} className="mascot-wheel" style={{ transformOrigin: `${cx}px ${cy}px` }}>
            <circle cx={cx} cy={cy} r="28" fill="none" stroke={INK} strokeWidth="6" />
            <path d={`M${cx - 26} ${cy} H${cx + 26} M${cx} ${cy - 26} V${cy + 26} M${cx - 18} ${cy - 18} L${cx + 18} ${cy + 18} M${cx + 18} ${cy - 18} L${cx - 18} ${cy + 18}`} stroke="#8b8f96" strokeWidth="2" />
            <circle cx={cx} cy={cy} r="4" fill={INK} />
          </g>
        ))}
        <path d="M58 226 L 104 198 L 160 198 L 184 226 M104 198 L 128 226 L 160 198 M128 226 L 58 226 M160 198 L 174 158" stroke={RED} strokeWidth="7" fill="none" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M162 156 L 188 158" stroke={INK} strokeWidth="7" strokeLinecap="round" />
        <path d="M96 196 L 120 196" stroke={INK} strokeWidth="8" strokeLinecap="round" />
      </g>)
    case 'book': return (
      <g transform="translate(120 182)">
        <path d="M0 -6 C -16 -14, -34 -14, -44 -8 L -44 22 C -34 16, -16 16, 0 24 C 16 16, 34 16, 44 22 L 44 -8 C 34 -14, 16 -14, 0 -6 Z" fill="#fff" {...S} />
        <path d="M0 -6 L 0 24" {...S} />
        <path d="M-36 0 q 14 -5 28 0 M-36 8 q 14 -5 28 0 M8 0 q 14 -5 28 0 M8 8 q 14 -5 28 0" stroke="#c9ced4" strokeWidth="2.4" fill="none" />
        <path d="M-46 22 C -34 16, -16 16, 0 26 C 16 16, 34 16, 46 22 L 46 28 C 34 22, 16 22, 0 32 C -16 22, -34 22, -46 28 Z" fill={GREEN} {...S} />
      </g>)
    case 'stack': return (
      <g transform="translate(120 190)">
        <rect x="-40" y="-6" width="80" height="16" rx="3" fill={GREEN} {...S} />
        <rect x="-34" y="-22" width="70" height="16" rx="3" fill={RED} {...S} />
        <rect x="-38" y="-38" width="74" height="16" rx="3" fill="#2f6bd9" {...S} />
        <path d="M-28 -30 h40 M-24 -14 h36 M-30 2 h44" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      </g>)
    case 'laptop': return (
      <g transform="translate(120 190)">
        <path d="M-40 -42 L 40 -42 L 44 6 L -44 6 Z" fill="#3a3f46" {...S} />
        <path d="M-56 6 L 56 6 L 50 18 L -50 18 Z" fill="#c9ced4" {...S} />
        <g transform="translate(-10 -30) scale(0.03)"><polyline points="259,424 261,642 484,284 606,566 772,185" fill="none" stroke={GOLD} strokeWidth="118" strokeLinecap="round" strokeLinejoin="round" /><circle cx="260" cy="262" r="62" fill={GOLD} /></g>
      </g>)
    case 'bowl': return (
      <g transform={`translate(${x + 8} ${y - 4})`}>
        <path d="M-30 -8 C -24 -26, 24 -26, 30 -8 Z" fill="#E8611A" {...S} />
        <circle cx="-10" cy="-16" r="3" fill="#3aa856" /><circle cx="8" cy="-18" r="3" fill="#3aa856" /><circle cx="0" cy="-12" r="2.6" fill="#ffd34d" />
        <path d="M-34 -8 L 34 -8 C 30 14, -30 14, -34 -8 Z" fill="#fff" {...S} />
        <path d="M-24 2 h48" stroke="#2f6bd9" strokeWidth="3" strokeLinecap="round" />
      </g>)
    case 'spoon': return (
      <g>
        <path d={`M${x} ${y} L ${x - 22} ${y - 10}`} stroke={INK} strokeWidth="9" strokeLinecap="round" />
        <path d={`M${x} ${y} L ${x - 22} ${y - 10}`} stroke="#c9ced4" strokeWidth="4" strokeLinecap="round" />
        <ellipse cx={x - 28} cy={y - 13} rx="9" ry="6" fill="#c9ced4" stroke={INK} strokeWidth="4" transform={`rotate(24 ${x - 28} ${y - 13})`} />
        <circle cx={x - 29} cy={y - 16} r="3.4" fill="#E8611A" />
      </g>)
    case 'openmap': return (
      <g transform="translate(120 178)">
        <path d="M-52 -20 L -18 -26 L 18 -20 L 52 -26 L 52 22 L 18 28 L -18 22 L -52 28 Z" fill={CREAM} {...S} />
        <path d="M-18 -26 V 22 M18 -20 V 28" stroke={INK} strokeWidth="3" />
        <path d="M-42 12 C -30 -4, -12 16, 4 2 S 34 -10, 42 -4" stroke={RED} strokeWidth="3.5" fill="none" strokeDasharray="5 5" strokeLinecap="round" />
        <path d="M36 -10 l8 8 M44 -10 l-8 8" stroke={RED} strokeWidth="4" strokeLinecap="round" />
      </g>)
    default: return null
  }
}

function Eyes({ kind, look = [0, 0], lids = 0, u }) {
  if (kind === 'hidden') return null
  const eyes = [[99, 90], [141, 90]]
  if (kind === 'happy') return eyes.map(([cx, cy]) => <path key={cx} d={`M${cx - 15} ${cy + 6} Q ${cx} ${cy - 14} ${cx + 15} ${cy + 6}`} stroke={INK} strokeWidth="6.5" fill="none" strokeLinecap="round" />)
  return eyes.map(([cx, cy]) => (
    <g key={cx}>
      <ellipse cx={cx} cy={cy} rx="20" ry="24" fill="#fff" stroke={INK} strokeWidth="4.5" />
      <circle cx={cx + look[0]} cy={cy + 2 + look[1]} r="12.5" fill={`url(#iris${u})`} />
      <circle cx={cx + look[0]} cy={cy + 2 + look[1]} r="6.5" fill={INK} />
      <circle cx={cx + look[0] + 4.5} cy={cy - 3 + look[1]} r="4.2" fill="#fff" />
      <circle cx={cx + look[0] - 4} cy={cy + 7 + look[1]} r="1.8" fill="#fff" />
      {lids > 0 && <path d={`M${cx - 20} ${cy} A 20 24 0 0 1 ${cx + 20} ${cy} L ${cx + 20} ${cy - 24 + 48 * lids} L ${cx - 20} ${cy - 24 + 48 * lids} Z`} fill={GOLD} stroke={INK} strokeWidth="4" />}
      <ellipse className="mascot-lid" cx={cx} cy={cy} rx="21" ry="25" fill={GOLD} style={{ transformOrigin: `${cx}px ${cy - 24}px` }} />
    </g>
  ))
}

function Brows({ kind }) {
  const P = {
    up: 'M84 58 Q 98 48 112 56 M128 56 Q 142 48 156 58',
    flat: 'M86 60 Q 99 56 112 60 M128 60 Q 141 56 154 60',
    sad: 'M84 56 Q 98 60 112 66 M128 66 Q 142 60 156 56',
    think: 'M86 54 Q 99 46 112 54 M128 62 Q 142 60 156 64',
  }[kind]
  return P ? <path d={P} stroke={INK} strokeWidth="6" fill="none" strokeLinecap="round" /> : null
}

function Mouth({ kind }) {
  const S = { stroke: INK, strokeWidth: 5, strokeLinecap: 'round', strokeLinejoin: 'round' }
  switch (kind) {
    case 'smile': return <path d="M104 126 Q 120 140 136 126" fill="none" {...S} />
    case 'grin': return <g><path d="M100 122 Q 120 152 140 122 Z" fill="#5b1a12" {...S} /><path d="M110 137 Q 120 144 130 137 Q 120 131 110 137 Z" fill="#ff6f61" /><path d="M105 124 L 135 124" stroke="#fff" strokeWidth="4" strokeLinecap="round" /></g>
    case 'open': return <g><ellipse cx="120" cy="132" rx="14" ry="15" fill="#5b1a12" {...S} /><path d="M110 140 Q 120 134 130 140 Q 124 146 116 146 Z" fill="#ff6f61" /></g>
    case 'o': return <ellipse cx="120" cy="130" rx="7" ry="8" fill="#5b1a12" {...S} />
    case 'flat': return <path d="M108 130 Q 118 126 132 130" fill="none" {...S} />
    case 'sad': return <path d="M106 136 Q 120 124 134 136" fill="none" {...S} />
    case 'chew': return <g><path d="M108 128 q 6 6 12 0 q 6 6 12 0" fill="none" {...S} /><ellipse cx="80" cy="120" rx="10" ry="8" fill="#ff8a7a" opacity="0.75" /><ellipse cx="160" cy="120" rx="10" ry="8" fill="#ff8a7a" opacity="0.75" /></g>
    case 'tongue': return <g><path d="M104 126 Q 120 138 136 126" fill="none" {...S} /><path d="M126 131 q 4 10 10 2" fill="#ff6f61" stroke={INK} strokeWidth="3.5" /></g>
    default: return null
  }
}

export default function Mascot({ mood = 'happy', pose, size = 120, animate = true, className = '', title = 'Ajala, the Wanda explorer' }) {
  const u = useId().replace(/[^a-zA-Z0-9]/g, '')
  const key = pose || mood
  const P = POSES[key] || POSES.happy
  const props = P.props || []
  const handProp = (side) => props.filter(([, h]) => h === side).map(([k]) => <Prop key={k} kind={k} at={P.arms[side][2]} u={u} />)
  const arm = (side) => (
    <g className={`mascot-limb mascot-arm-${side}`} style={{ transformOrigin: `${P.arms[side][0][0]}px ${P.arms[side][0][1]}px` }}>
      <path d={limbPath(P.arms[side])} stroke={INK} strokeWidth="19" fill="none" strokeLinecap="round" />
      <path d={limbPath(P.arms[side])} stroke={GOLD} strokeWidth="10.5" fill="none" strokeLinecap="round" />
      {handProp(side)}
      <Glove at={P.arms[side][2]} />
    </g>
  )
  const legs = { l: legDown(P.legs.l), r: legDown(P.legs.r) }
  const leg = (side) => (
    <g className={`mascot-limb mascot-leg-${side}`} style={{ transformOrigin: `${legs[side][0][0]}px ${legs[side][0][1]}px` }}>
      <path d={limbPath(legs[side])} stroke={INK} strokeWidth="19" fill="none" strokeLinecap="round" />
      <path d={limbPath(legs[side])} stroke={GOLD} strokeWidth="10.5" fill="none" strokeLinecap="round" />
      <Shoe at={legs[side][2]} dir={side === 'l' ? -1 : 1} />
    </g>
  )
  return (
    <svg className={`mascot mascot--${key} ${animate ? 'mascot--anim' : ''} ${className}`} width={size} height={size * (268 / 240)}
      viewBox="0 0 240 268" role="img" aria-label={title}>
      <defs>
        <radialGradient id={`body${u}`} cx="36%" cy="28%" r="80%">
          <stop offset="0" stopColor={SKIN_L} /><stop offset="0.45" stopColor={GOLD} /><stop offset="1" stopColor="#E59A00" />
        </radialGradient>
        <radialGradient id={`iris${u}`} cx="45%" cy="38%" r="65%">
          <stop offset="0" stopColor="#9a6634" /><stop offset="0.65" stopColor="#5a3517" /><stop offset="1" stopColor="#2e1a0b" />
        </radialGradient>
      </defs>
      <ellipse className="mascot-shadow" cx="120" cy="254" rx={P.dy < -15 ? 44 : 64} ry="8" fill="rgba(0,0,0,0.16)" />
      {P.lines && <g className="mascot-lines" stroke="#c9ced4" strokeWidth="5" strokeLinecap="round"><path d="M8 120 h28 M2 150 h36 M12 180 h22" /></g>}
      <g className="mascot-all">
      <g transform={`translate(0 ${P.dy || 0}) rotate(${P.rot || 0} 120 140)`}>
        {key === 'bike' && <Prop kind="bike" />}
        {/* backpack and the rolled map, behind the body */}
        <g className="mascot-pack">
          <path d="M178 66 L 214 18" stroke={INK} strokeWidth="25" strokeLinecap="round" />
          <path d="M178 66 L 214 18" stroke={CREAM} strokeWidth="16" strokeLinecap="round" />
          <path d="M190 52 l 9 7 M202 36 l 9 7" stroke={RED} strokeWidth="4.5" strokeLinecap="round" />
          <ellipse cx="215" cy="17" rx="8" ry="6" fill="#e3cf94" stroke={INK} strokeWidth="4" transform="rotate(-53 215 17)" />
          <rect x="40" y="70" width="160" height="118" rx="34" fill={RED} stroke={INK} strokeWidth="5" />
          <rect x="190" y="112" width="20" height="40" rx="8" fill="#b83a22" stroke={INK} strokeWidth="4.5" />
          <rect x="30" y="112" width="20" height="40" rx="8" fill="#b83a22" stroke={INK} strokeWidth="4.5" />
        </g>
        {leg('l')}{leg('r')}
        <g className="mascot-torso">
          <clipPath id={`cl${u}`}><rect x="54" y="24" width="132" height="196" rx="66" /></clipPath>
          <rect x="54" y="24" width="132" height="196" rx="66" fill={`url(#body${u})`} />
          <g clipPath={`url(#cl${u})`}>
            {/* explorer shorts with a belt and buckle */}
            <path d="M40 168 H 200 V 230 H 40 Z" fill="#C8A465" />
            <path d="M40 168 H 200" stroke={INK} strokeWidth="4.5" />
            <rect x="40" y="168" width="160" height="12" fill={STRAP} />
            <path d="M40 180 H 200" stroke={INK} strokeWidth="3.5" />
            <path d="M120 182 V 222" stroke="#a5854b" strokeWidth="3" />
            <path d="M74 190 h 26 v 14 a 6 6 0 0 1 -6 6 h -14 a 6 6 0 0 1 -6 -6 z" fill="#b8955a" stroke={INK} strokeWidth="3" />
            <path d="M196 70 C 204 110, 200 150, 186 176" stroke="rgba(255,255,255,.35)" strokeWidth="6" fill="none" strokeLinecap="round" />
          </g>
          <rect x="54" y="24" width="132" height="196" rx="66" fill="none" stroke={INK} strokeWidth="5.5" />
          <rect x="109" y="166" width="22" height="16" rx="4" fill={GOLD} stroke={INK} strokeWidth="3.5" />
          <ellipse cx="82" cy="58" rx="12" ry="20" fill="#fff" opacity="0.4" transform="rotate(18 82 58)" />
          {/* backpack straps, shoulder to belt */}
          <path d="M66 112 C 70 132, 76 150, 82 168 M174 112 C 170 132, 164 150, 158 168" stroke={INK} strokeWidth="15" fill="none" strokeLinecap="round" />
          <path d="M66 112 C 70 132, 76 150, 82 168 M174 112 C 170 132, 164 150, 158 168" stroke={STRAP} strokeWidth="8" fill="none" strokeLinecap="round" />
          {/* cap with the gold W */}
          <path d="M62 52 C 66 14, 174 14, 178 52 C 154 44, 86 44, 62 52 Z" fill="#1d1d22" stroke={INK} strokeWidth="4.5" />
          <path d="M168 48 C 190 46, 210 52, 214 62 C 198 64, 180 60, 170 56 Z" fill="#111" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <g transform="translate(107 21) scale(0.034)"><polyline points="259,424 261,642 484,284 606,566 772,185" fill="none" stroke={GOLD} strokeWidth="118" strokeLinecap="round" strokeLinejoin="round" /><circle cx="260" cy="262" r="62" fill={GOLD} /></g>
          <ellipse cx="78" cy="118" rx="11" ry="7" fill="#ff8a7a" opacity={P.mouth === 'sad' ? 0.25 : 0.6} />
          <ellipse cx="162" cy="118" rx="11" ry="7" fill="#ff8a7a" opacity={P.mouth === 'sad' ? 0.25 : 0.6} />
          <Brows kind={P.brows} />
          <Eyes kind={P.eyes} look={P.look} lids={P.lids} u={u} />
          <Mouth kind={P.mouth} />
        </g>
        {props.filter(([, h]) => h === null).map(([k]) => k === 'bike' ? null : <Prop key={k} kind={k} u={u} />)}
        {arm('l')}{arm('r')}
      </g>
      </g>
      {P.sparks && <g className="mascot-sparks" fill={GOLD} stroke={INK} strokeWidth="3"><path d="M16 40 l4 9 9 4 -9 4 -4 9 -4 -9 -9 -4 9 -4z" /><path d="M214 92 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" /></g>}
      {P.confetti && <g className="mascot-sparks">{[['#2f6bd9', 20, 30], [RED, 210, 40], [GREEN, 40, 70], [GOLD, 196, 86], ['#ff4fa3', 14, 110]].map(([c, x, y], i) => <rect key={i} x={x} y={y} width="10" height="14" rx="2" fill={c} transform={`rotate(${i * 37} ${x} ${y})`} />)}</g>}
      {P.dots && <g className="mascot-dots" fill="#fff" stroke={INK} strokeWidth="3.5"><circle cx="196" cy="44" r="6" /><circle cx="212" cy="24" r="9" /></g>}
    </svg>
  )
}

