import { useEffect, useState } from 'react'

/** The digital clock: days (while there are any), hours, minutes and seconds to midnight. Calls onDone at zero. */
export default function YearCountdown({ at, year, onDone }) {
  const [left, setLeft] = useState(() => Math.max(0, at - Date.now()))
  useEffect(() => {
    let t
    const tick = () => {
      const ms = Math.max(0, at - Date.now())
      setLeft(ms)
      if (!ms) { onDone?.(); return }
      t = setTimeout(tick, (ms % 1000) || 1000) // on the second, however long a tick took
    }
    tick()
    return () => clearTimeout(t)
  }, [at]) // eslint-disable-line react-hooks/exhaustive-deps
  const s = Math.ceil(left / 1000)
  const parts = [[Math.floor(s / 86400), 'Days'], [Math.floor(s / 3600) % 24, 'Hours'], [Math.floor(s / 60) % 60, 'Minutes'], [s % 60, 'Seconds']]
  const shown = parts[0][0] ? parts : parts.slice(1)
  return (
    <div className="yc" role="timer" aria-label={`Time left to ${year}: ${shown.slice(0, -1).map(([n, l]) => `${n} ${l.toLowerCase()}`).join(', ')}`}>
      {shown.map(([n, l]) => (
        <span key={l} aria-hidden="true">
          <b>{String(n).padStart(2, '0').split('').map((d, k) => <i key={`${k}${d}`}>{d}</i>)}</b>
          <small>{l}</small>
        </span>
      ))}
    </div>
  )
}
