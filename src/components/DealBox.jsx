import { useState } from 'react'
import { Link } from 'react-router-dom'
import { TagRegular, CopyRegular } from '@fluentui/react-icons'
import { claimDeal, dealActive, fmtDate } from '../lib/plans.js'
import { copyText, toast } from '../lib/share.js'
import { trackFeature } from '../lib/analytics.js'

/** A shop's running deal, and the customer's personal code to show at the counter. */
export default function DealBox({ listing, signedIn, isOwner }) {
  const [code, setCode] = useState(null)
  const [busy, setBusy] = useState(false)
  if (!dealActive(listing)) return null
  async function get() {
    setBusy(true)
    try {
      const r = await claimDeal(listing.id)
      if (r?.success) { setCode(r.code); trackFeature('deal.claim', { id: listing.id }) }
      else toast(r?.reason === 'own_shop' ? 'This is your own deal' : 'This deal has ended')
    } catch (e) { toast(e.message) }
    setBusy(false)
  }
  return (
    <section className="deal">
      <TagRegular className="deal-ico" />
      <div className="deal-text">
        <small>Deal on Wanda · until {fmtDate(listing.deal_until)}</small>
        <b>{listing.deal.title}</b>
        {listing.deal.details && <span>{listing.deal.details}</span>}
      </div>
      {isOwner ? null : code ? (
        <button type="button" className="deal-code" onClick={() => copyText(code, 'Code copied')} aria-label={`Your code ${code}, tap to copy`}>
          <small>Show this code</small><b>{code}</b><CopyRegular />
        </button>
      ) : signedIn ? (
        <button type="button" className="ui-btn ui-btn--primary" disabled={busy} onClick={get}>{busy ? 'Getting…' : 'Get this deal'}</button>
      ) : (
        <Link to={`/auth?redirect=${encodeURIComponent(window.location.pathname)}`} className="ui-btn ui-btn--primary">Sign in to get it</Link>
      )}
    </section>
  )
}
