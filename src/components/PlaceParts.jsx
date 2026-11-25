import { useState } from 'react'
import { CopyRegular, CheckmarkRegular } from '@fluentui/react-icons'
import { openStatus } from '../lib/hours.js'
import { copyText } from '../lib/share.js'
import './place.css'

// Pieces shared by the business page (BusinessDetail) and the place page (ListingDetail).

export const WhatsAppIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 004.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0012.04 2zm5.8 14.13c-.25.69-1.44 1.32-2 1.4-.51.08-1.15.11-1.86-.12-.43-.13-.98-.32-1.69-.62-2.98-1.29-4.92-4.29-5.07-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.6-.37.79-.37h.57c.18 0 .43-.07.67.51.25.6.84 2.06.92 2.21.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.39-.45.52-.15.15-.3.31-.13.6.17.3.77 1.27 1.65 2.06 1.14 1.01 2.09 1.33 2.39 1.48.3.15.47.12.65-.07.17-.2.74-.87.94-1.17.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.35.07.12.07.72-.18 1.42z" /></svg>
)


/** "Open · Closes 10 PM" in green, "Closed · Opens 9 AM" in red, or nothing if the hours can't be read. */
export function OpenNow({ hours }) {
  const s = openStatus(hours)
  if (!s) return null
  const [state, rest] = s.label.split(' · ')
  return <span className={`pl-open ${s.open ? (s.soon ? 'soon' : 'yes') : 'no'}`}><b>{state}</b>{rest && <> · {rest}</>}</span>
}

/**
 * The round buttons under the name, like Google Maps. items: [{ icon, label, href?, onClick?, primary? }]
 */
export function PlaceActions({ items }) {
  return (
    <nav className="pl-actions" aria-label="Actions">
      {items.filter(Boolean).map((a) => {
        const inner = <><span className="pl-act-ico">{a.icon}</span><small>{a.label}</small></>
        const cls = `pl-act ${a.primary ? 'primary' : ''}`
        return a.href
          ? <a key={a.label} className={cls} href={a.href} target={a.href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer" onClick={a.onClick}>{inner}</a>
          : <button key={a.label} type="button" className={cls} onClick={a.onClick} disabled={a.disabled}>{inner}</button>
      })}
    </nav>
  )
}

/** One line of details with an icon; `copy` adds a copy button. */
export function InfoRow({ icon, children, href, copy, sub }) {
  const [copied, setCopied] = useState(false)
  const body = <span className="pl-row-text">{children}{sub && <small>{sub}</small>}</span>
  return (
    <div className="pl-row">
      <span className="pl-row-ico">{icon}</span>
      {href ? <a href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer">{body}</a> : body}
      {copy && (
        <button type="button" className="pl-copy" aria-label="Copy" onClick={() => { copyText(copy, 'Copied'); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>
          {copied ? <CheckmarkRegular /> : <CopyRegular />}
        </button>
      )}
    </div>
  )
}

// a small map from OpenStreetMap tiles: no map library, just the tiles around the point
const Z = 16
function tileXY(lat, lng) {
  const n = 2 ** Z
  const x = ((lng + 180) / 360) * n
  const r = (lat * Math.PI) / 180
  const y = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n
  return [x, y]
}

/** A still map with a pin; tapping it opens directions. */
export function MiniMap({ lat, lng, href, label = 'Open in Maps' }) {
  if (!Number.isFinite(+lat) || !Number.isFinite(+lng) || (!+lat && !+lng)) return null
  const [x, y] = tileXY(+lat, +lng)
  const tx = Math.floor(x), ty = Math.floor(y)
  const ox = (x - tx) * 256, oy = (y - ty) * 256
  const tiles = []
  for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) tiles.push([dx, dy])
  return (
    <a className="pl-map" href={href} target="_blank" rel="noopener noreferrer" aria-label={label}>
      <span className="pl-map-tiles" style={{ transform: `translate(calc(-${2 * 256 + ox}px + 50%), calc(-${256 + oy}px + 50%))` }}>
        {tiles.map(([dx, dy]) => (
          <img key={`${dx},${dy}`} alt="" loading="lazy" decoding="async" draggable={false}
            src={`https://tile.openstreetmap.org/${Z}/${tx + dx}/${ty + dy}.png`}
            style={{ left: (dx + 2) * 256, top: (dy + 1) * 256 }} />
        ))}
      </span>
      <span className="pl-map-pin" aria-hidden="true" />
      <span className="pl-map-cta">{label}</span>
      <small className="pl-map-attr">© OpenStreetMap</small>
    </a>
  )
}

/**
 * The top of a place or experience page that has no photo yet: its street map, toned down to
 * Wanda's dark look, with a gold pin and what kind of place it is. Better than an empty tile.
 */
export function MapHero({ lat, lng, label, icon }) {
  if (!Number.isFinite(+lat) || !Number.isFinite(+lng) || (!+lat && !+lng)) return null
  const z = 15
  const n = 2 ** z
  const x = ((+lng + 180) / 360) * n
  const r = (+lat * Math.PI) / 180
  const y = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n
  const tx = Math.floor(x), ty = Math.floor(y)
  const ox = (x - tx) * 256, oy = (y - ty) * 256
  const tiles = []
  for (let dy = -2; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) tiles.push([dx, dy])
  return (
    <div className="pl-maphero">
      <span className="pl-maphero-tiles" style={{ transform: `translate(calc(-${3 * 256 + ox}px + 50%), calc(-${2 * 256 + oy}px + 50%))` }}>
        {tiles.map(([dx, dy]) => (
          <img key={`${dx},${dy}`} alt="" decoding="async" draggable={false}
            src={`https://tile.openstreetmap.org/${z}/${tx + dx}/${ty + dy}.png`}
            style={{ left: (dx + 3) * 256, top: (dy + 2) * 256 }} />
        ))}
      </span>
      <span className="pl-maphero-pin" aria-hidden="true">{icon}</span>
      {label && <span className="pl-maphero-label">{label}</span>}
      <small className="pl-map-attr pl-maphero-attr">© OpenStreetMap</small>
    </div>
  )
}
