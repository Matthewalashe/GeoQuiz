import { tagColours } from '../../lib/events.js'
import './ticketTag.css'

/** A ticket type's tag: its name on its colour (Regular, VIP…). */
export default function TicketTag({ name, tag, className = '' }) {
  if (!name) return null
  const [bg, ink] = tagColours(tag)
  return <span className={`tk-tag ${className}`} style={{ background: bg, color: ink }}>{name}</span>
}
