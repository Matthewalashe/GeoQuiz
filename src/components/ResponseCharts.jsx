import { useEffect, useMemo, useRef, useState } from 'react'
import { pct } from '../lib/responses.js'
import './responses.css'

/*
 * Charts for form responses. Each chart is one series in one validated hue (--rc-mark: #9A6B00 light,
 * #B88A00 dark), so the title names it and there's no legend. Bars are thin with rounded ends,
 * values sit at the bar tip in text colours, and every mark has a hover/tap tooltip.
 */

/** A choice question: one horizontal bar per option, in the form's own order. */
export function BarList({ bars, total }) {
  const max = Math.max(1, ...bars.map((b) => b.count))
  return (
    <ul className="rc-bars" role="list">
      {bars.map((b) => (
        <li key={b.label} className="rc-bar" title={`${b.label}: ${b.count} (${pct(b.count, total)})`}>
          <span className="rc-bar-label">{b.label || '(blank)'}</span>
          <span className="rc-bar-track">
            <i style={{ width: `${(b.count / max) * 100}%` }} className={b.count ? '' : 'zero'} />
            <b>{b.count}<small> · {pct(b.count, total)}</small></b>
          </span>
        </li>
      ))}
    </ul>
  )
}

/** A scale or rating: one column per value, the value on each cap. */
export function Columns({ columns, ends = [] }) {
  const max = Math.max(1, ...columns.map((c) => c.count))
  return (
    <div className="rc-cols-wrap">
      <div className="rc-cols" role="list">
        {columns.map((c) => (
          <div key={c.label} className="rc-col" role="listitem" title={`${c.label}: ${c.count}`} aria-label={`${c.label}: ${c.count}`}>
            <span className="rc-col-val">{c.count || ''}</span>
            <span className="rc-col-track"><i style={{ height: `${(c.count / max) * 100}%` }} className={c.count ? '' : 'zero'} /></span>
            <span className="rc-col-x">{c.label}</span>
          </div>
        ))}
      </div>
      {(ends[0] || ends[1]) && <div className="rc-ends"><small>{ends[0]}</small><small>{ends[1]}</small></div>}
    </div>
  )
}

const fmtDay = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })

/** Registrations per day: a 2px line over a light wash, with a crosshair and tooltip on hover or touch. */
export function DailyLine({ series }) {
  const ref = useRef(null)
  const box = useRef(null)
  const [hover, setHover] = useState(null)
  // drawn at its real width, so axis text stays the same size on a phone and on a laptop
  const [W, setW] = useState(360)
  useEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const H = 180, P = { l: 30, r: 12, t: 14, b: 26 }
  const max = Math.max(1, ...series.map((d) => d.count))
  const top = max <= 4 ? max : Math.ceil(max / 4) * 4
  const x = (i) => P.l + (series.length < 2 ? (W - P.l - P.r) / 2 : (i / (series.length - 1)) * (W - P.l - P.r))
  const y = (v) => P.t + (1 - v / top) * (H - P.t - P.b)
  const line = useMemo(() => series.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.count).toFixed(1)}`).join(' '), [series, W]) // eslint-disable-line react-hooks/exhaustive-deps
  const area = series.length ? `${line} L${x(series.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z` : ''
  const ticks = [0, top / 2, top].filter((v, i, a) => a.indexOf(v) === i)
  const labelEvery = Math.max(1, Math.ceil(series.length / Math.max(2, Math.floor(W / 70))))
  function move(e) {
    const r = ref.current?.getBoundingClientRect()
    if (!r || !series.length) return
    const px = ((e.touches ? e.touches[0].clientX : e.clientX) - r.left) / r.width * W
    const i = Math.max(0, Math.min(series.length - 1, Math.round(((px - P.l) / (W - P.l - P.r)) * (series.length - 1))))
    setHover(i)
  }
  if (!series.length) return <p className="rc-empty">No registrations yet.</p>
  const h = hover != null ? series[hover] : null
  return (
    <div className="rc-line" ref={box}>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Registrations per day, highest ${max}`}
        onMouseMove={move} onMouseLeave={() => setHover(null)} onTouchStart={move} onTouchMove={move}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} className="rc-grid" />
            <text x={P.l - 8} y={y(v) + 4} textAnchor="end" className="rc-tick">{Math.round(v)}</text>
          </g>
        ))}
        {series.map((d, i) => (i % labelEvery === 0 || i === series.length - 1) && (
          <text key={d.date} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === series.length - 1 ? 'end' : 'middle'} className="rc-tick">{fmtDay(d.date)}</text>
        ))}
        <path d={area} className="rc-area" />
        <path d={line} className="rc-path" />
        {h && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={H - P.b} className="rc-cross" />
            <circle cx={x(hover)} cy={y(h.count)} r="5" className="rc-dot" />
          </g>
        )}
        {!h && series.length > 0 && <circle cx={x(series.length - 1)} cy={y(series[series.length - 1].count)} r="4.5" className="rc-dot" />}
      </svg>
      {h && (
        <div className="rc-tip" style={{ left: `${(x(hover) / W) * 100}%` }}>
          <small>{fmtDay(h.date)}</small><b>{h.count} {h.count === 1 ? 'registration' : 'registrations'}</b>
        </div>
      )}
    </div>
  )
}

/** Headline numbers. */
export function Kpis({ items }) {
  return (
    <div className="rc-kpis">
      {items.map(([label, value]) => (
        <div key={label} className="rc-kpi"><small>{label}</small><b>{value}</b></div>
      ))}
    </div>
  )
}
