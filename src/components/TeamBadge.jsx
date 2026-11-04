// The Wanda team mark, the way X shows an organisation: a small gold square with the Wanda W,
// next to the verified check. Shown for the Wanda team (see isTeam in lib/team.js).
import './mentions.css'

export default function TeamBadge({ size = 18 }) {
  return (
    <span className="team-badge" style={{ width: size, height: size }} role="img" aria-label="Wanda team" title="Wanda team">
      <svg viewBox="150 110 724 600" aria-hidden="true">
        <polyline points="259,424 261,642 484,284 606,566 772,185" fill="none" stroke="#0F1419" strokeWidth="118" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="260" cy="262" r="62" fill="#0F1419" />
      </svg>
    </span>
  )
}
