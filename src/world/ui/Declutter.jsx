import { EyeOffRegular, EyeRegular, ChevronDownRegular, ChevronUpRegular } from '@fluentui/react-icons'
import { useWorld } from '../store.js'
import { setHudMin } from './hud.js'

/** Show / hide everything that isn't essential for play. */
export function HudToggle() {
  const min = useWorld((s) => s.hudMin)
  return (
    <button className="ww-btn ww-btn--icon ww-hudtoggle" title={min ? 'Show HUD' : 'Hide HUD for a clear view'} aria-label={min ? 'Show HUD' : 'Hide HUD'} onClick={() => setHudMin(!min)}>
      {min ? <EyeRegular /> : <EyeOffRegular />}
    </button>
  )
}

/**
 * A panel that can shrink to a one-line bar. `bar` is what stays visible when minimised
 * (usually the question in short + its main action), `children` the full panel.
 */
export function Collapsible({ min, onToggle, bar, children, className = '', style }) {
  if (min) {
    return (
      <div className={`ww-panel ww-minibar ${className}`} style={style}>
        <button className="ww-minibar-expand" onClick={onToggle} aria-label="Expand"><ChevronUpRegular /></button>
        <div className="ww-minibar-body">{bar}</div>
      </div>
    )
  }
  return (
    <div className={`ww-panel ${className}`} style={style}>
      <button className="ww-collapse" onClick={onToggle} aria-label="Minimise" title="Minimise for a clear view"><ChevronDownRegular /></button>
      {children}
    </div>
  )
}
