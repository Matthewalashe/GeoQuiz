import { img } from '../../lib/imageOptimizer.js'
import './bubbles.css'

import { faceColour, faceInk } from '../../lib/faceColour.js'

/** Overlapping faces: a photo, or the first letter on a bright colour. */
export default function Bubbles({ faces = [], size = 28, max = 4, ring = 'var(--bg)' }) {
  return (
    <span className="bub" style={{ '--bub': `${size}px`, '--bub-ring': ring }} aria-hidden="true">
      {faces.slice(0, max).map((f, i) => {
        const src = f.avatar_url || f.avatar
        return (
          <i key={i} style={src ? undefined : { background: faceColour(f.name), color: faceInk(f.name) }}>
            {src && /^(https?:)?\//.test(src) ? <img src={img(src, size * 2)} alt="" loading="lazy" /> : (f.name || '?').charAt(0).toUpperCase()}
          </i>
        )
      })}
    </span>
  )
}
