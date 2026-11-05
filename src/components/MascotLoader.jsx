import Mascot from './Mascot.jsx'
import './mascot.css'

/**
 * Loading and transition screen: Ajala travels along a moving road. Optional title, subtitle and
 * progress (0–100). `overlay` covers the screen; otherwise it fills its container.
 */
export default function MascotLoader({ title = 'Loading…', subtitle, progress = null, mood = 'happy', overlay = false, dark = false }) {
  return (
    <div className={`ml ${overlay ? 'ml--overlay' : ''} ${dark ? 'ml--dark' : ''}`} role="status" aria-live="polite">
      <div className="ml-stage">
        <Mascot mood={mood} size={120} className="ml-dafe" />
        <span className="ml-road" aria-hidden="true"><i /></span>
      </div>
      {title && <b className="ml-title">{title}</b>}
      {subtitle && <small className="ml-sub">{subtitle}</small>}
      {progress !== null && <span className="ml-bar"><i style={{ width: `${Math.max(4, Math.min(100, progress))}%` }} /></span>}
    </div>
  )
}
