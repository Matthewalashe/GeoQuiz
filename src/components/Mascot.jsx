import { useState } from 'react'
import './mascot.css'

/**
 * Ajala, Wanda's 3D Golden Weaverbird Explorer (named after Ajala the legendary Nigerian traveller):
 * a tactile Duolingo-inspired matte-vinyl 3D weaverbird wearing a tilted charcoal Wanda cap and
 * a terracotta backpack with a rolled map sticking out.
 *
 * One character, 20 poses (like Duolingo's Duo): pass `mood` (kept for compatibility) or `pose`.
 * Poses: happy, wave, cheer, celebrate, walk, run, jump, roll, bike, phone, search,
 * binoculars, map, read, books, laptop, sit, eat, think, sad.
 */
const POSES = new Set([
  'happy',
  'wave',
  'cheer',
  'celebrate',
  'walk',
  'run',
  'jump',
  'roll',
  'bike',
  'phone',
  'search',
  'binoculars',
  'map',
  'read',
  'books',
  'laptop',
  'sit',
  'eat',
  'think',
  'sad',
])

const ASSET_VER = 'v=3'

export default function Mascot({
  mood = 'happy',
  pose,
  size = 120,
  animate = true,
  className = '',
  title = 'Ajala, the Wanda explorer',
}) {
  const requested = pose || mood || 'happy'
  const key = POSES.has(requested) ? requested : 'happy'
  const [failedKey, setFailedKey] = useState(null)
  const activeKey = failedKey === requested ? 'happy' : key
  const airborne = activeKey === 'cheer' || activeKey === 'jump'

  return (
    <span
      className={`mascot mascot--3d mascot--${activeKey} ${animate ? 'mascot--anim' : ''} ${className}`.trim()}
      style={{ width: size, height: Math.round(size * 1.05) }}
      role="img"
      aria-label={title}
    >
      <span className={`mascot-shadow ${airborne ? 'mascot-shadow--air' : ''}`} aria-hidden="true" />
      <span className="mascot-all">
        <img
          className="mascot-img"
          src={`/brand/ajala-${activeKey}.png?${ASSET_VER}`}
          alt=""
          width={size}
          height={size}
          decoding="async"
          draggable={false}
          onError={() => {
            if (activeKey !== 'happy') setFailedKey(requested)
          }}
        />
      </span>
    </span>
  )
}
