import { Link } from 'react-router-dom'
import { CheckmarkRegular } from '@fluentui/react-icons'
import { trackFeature } from '../lib/analytics.js'
import './event.css'

/**
 * For guests who RSVP'd or booked without an account: the one clear ask to join Wanda, with their
 * email filled in. Their passes and bookings move into the account once they confirm their email.
 */
export default function JoinWanda({ email, back, title = 'Keep your pass safe on Wanda', compact = false }) {
  const to = `/auth?mode=signup${email ? `&email=${encodeURIComponent(email)}` : ''}&redirect=${encodeURIComponent(back || '/pass')}`
  return (
    <div className={`jw ${compact ? 'jw--compact' : ''}`}>
      <b>{title}</b>
      {!compact && (
        <ul>
          <li><CheckmarkRegular /> All your passes in one place, on any phone</li>
          <li><CheckmarkRegular /> Reminders before it starts</li>
          <li><CheckmarkRegular /> RSVP in one tap next time</li>
        </ul>
      )}
      <Link to={to} className="ui-btn ui-btn--primary" onClick={() => trackFeature('join.from_guest', { from: back })}>Create my free account</Link>
      <small>Free. Use {email ? 'the same email' : 'the email you registered with'} and this pass moves into your account.</small>
    </div>
  )
}
