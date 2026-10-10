import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { StoreMicrosoftRegular, CheckmarkStarburstFilled, ImageRegular, DataBarVerticalRegular, ChevronRightRegular } from '@fluentui/react-icons'
import { getPrices, shopStatus, isVerified, buyService, setAutoRenew, fmtDate, naira, FALLBACK_PRICES } from '../lib/plans.js'
import { openTopUp } from '../lib/topup.js'
import { trackFeature } from '../lib/analytics.js'
import { toast } from '../lib/share.js'
import ShopStats from './ShopStats.jsx'
import './business.css'

/** Pay from the wallet; if it's short, open "Add money" with the right amount in mind. */
async function pay(listing, service, periods, ad, onDone, setBusy) {
  setBusy(service)
  try {
    const r = await buyService(listing.id, service, periods, ad)
    if (r?.success) {
      trackFeature(`plan.${service}`, { id: listing.id })
      toast(service === 'billboard' ? 'Billboard booked. It goes live once reviewed.' : `Paid. Active until ${fmtDate(r.until)}.`)
      onDone(service, r)
    } else if (r?.reason === 'insufficient_naira') {
      toast(`You need ${naira(r.needed - r.naira)} more in your wallet`)
      openTopUp('naira')
    } else toast('That didn’t go through. Try again.')
  } catch (e) {
    toast(e.message)
  }
  setBusy(null)
}

function Toggle({ on, onChange, label }) {
  return (
    <label className="sp-toggle">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden="true" />
      {label}
    </label>
  )
}

function BillboardForm({ listing, price, onBook, busy }) {
  const [title, setTitle] = useState(listing.name)
  const [subtitle, setSubtitle] = useState('')
  const [weeks, setWeeks] = useState(1)
  const [placement, setPlacement] = useState(listing.latitude ? 'fixed' : 'rotation')
  return (
    <form className="sp-bb" onSubmit={(e) => { e.preventDefault(); onBook({ title, subtitle, placement, image: listing.logo_url }, weeks) }}>
      <label><span>Headline</span><input maxLength={40} required value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <label><span>Second line (optional)</span><input maxLength={60} value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="e.g. Free delivery in Yaba" /></label>
      <div className="sp-bb-row">
        <label><span>Where</span>
          <select value={placement} onChange={(e) => setPlacement(e.target.value)}>
            {listing.latitude && <option value="fixed">A board near my shop</option>}
            <option value="rotation">Boards across Lagos</option>
          </select>
        </label>
        <label><span>Weeks</span>
          <select value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}>
            {[1, 2, 3, 4].map((w) => <option key={w} value={w}>{w}</option>)}
          </select>
        </label>
      </div>
      <button className="ui-btn ui-btn--gold" disabled={busy}>{busy ? 'Booking…' : `Book for ${naira(price.naira * weeks)}`}</button>
      <small className="bz-muted">Uses your logo. Our team checks every board before it goes live, usually within a day.</small>
    </form>
  )
}

/** The owner's view of their shop plan, verification, billboards and brand page. */
export default function ShopPlan({ listing, onChange }) {
  const [prices, setPrices] = useState(FALLBACK_PRICES)
  const [busy, setBusy] = useState(null)
  const [showBoard, setShowBoard] = useState(false)
  const [showStats, setShowStats] = useState(false)

  useEffect(() => { getPrices().then(setPrices) }, [])

  const s = shopStatus(listing)
  const verified = isVerified(listing)
  const done = (service, r) => {
    if (service === 'shop') onChange({ shop_paid_until: r.until })
    if (service === 'verified') onChange({ verified_until: r.until })
    if (service === 'billboard') setShowBoard(false)
  }
  const auto = (service, on) => setAutoRenew(listing.id, service, on)
    .then(() => onChange(service === 'shop' ? { auto_renew_shop: on } : { auto_renew_verified: on }))
    .catch((e) => toast(e.message))

  if (s.state === 'review') {
    return <div className="bz-card sp-card"><StoreMicrosoftRegular className="bz-bank" /><div><b>Waiting for approval</b><small>We review new shops within a day. You'll get a notification.</small></div></div>
  }

  return (
    <div className="sp">
      <div className="bz-card sp-card">
        <StoreMicrosoftRegular className="bz-bank" />
        <div>
          <b>{s.state === 'expired' ? 'Your shop is not live' : s.state === 'grace' ? 'Your shop is live for free' : 'Your shop is live'}</b>
          <small>
            {s.legacy ? 'Plans start soon.'
              : s.state === 'expired' ? `Activate it for ${naira(prices.shop.naira)} a year so people can find, message and pay you.`
                : s.state === 'grace' ? `Free until ${fmtDate(s.until)}, then ${naira(prices.shop.naira)} a year.`
                  : `Paid until ${fmtDate(s.until)}.`}
          </small>
          {!s.legacy && s.state !== 'expired' && <Toggle on={listing.auto_renew_shop !== false} onChange={(v) => auto('shop', v)} label="Renew from my wallet" />}
        </div>
        {!s.legacy && (
          <button className={`ui-btn ${s.state === 'expired' ? 'ui-btn--primary' : ''}`} disabled={busy === 'shop'} onClick={() => pay(listing, 'shop', 1, null, done, setBusy)}>
            {busy === 'shop' ? 'Paying…' : s.state === 'expired' ? `Activate · ${naira(prices.shop.naira)}` : 'Pay a year ahead'}
          </button>
        )}
      </div>

      <div className="bz-card sp-card">
        <CheckmarkStarburstFilled className="bz-ok" />
        <div>
          <b>{verified ? 'Verified business' : 'Get verified'}</b>
          <small>{verified ? `Badge and shop stats until ${fmtDate(listing.verified_until)}.` : `${naira(prices.verified.naira)} a month: a verified badge and stats on who views, messages and pays you.`}</small>
          {verified && <Toggle on={listing.auto_renew_verified !== false} onChange={(v) => auto('verified', v)} label="Renew from my wallet" />}
        </div>
        {verified
          ? <button className="ui-btn" onClick={() => setShowStats((v) => !v)}><DataBarVerticalRegular /> {showStats ? 'Hide stats' : 'Stats'}</button>
          : <button className="ui-btn ui-btn--primary" disabled={busy === 'verified'} onClick={() => pay(listing, 'verified', 1, null, done, setBusy)}>{busy === 'verified' ? 'Paying…' : `Verify · ${naira(prices.verified.naira)}`}</button>}
      </div>
      {verified && showStats && <ShopStats listingId={listing.id} />}

      <div className="bz-card sp-card">
        <ImageRegular className="bz-bank" />
        <div>
          <b>Billboard in Wanda World</b>
          <small>{naira(prices.billboard.naira)} a week. Your shop on billboards players drive past; tapping it opens your page.</small>
        </div>
        <button className="ui-btn" onClick={() => setShowBoard((v) => !v)}>{showBoard ? 'Close' : 'Book'}</button>
      </div>
      {showBoard && <BillboardForm listing={listing} price={prices.billboard} busy={busy === 'billboard'} onBook={(ad, weeks) => pay(listing, 'billboard', weeks, ad, done, setBusy)} />}

      {listing.listing_type !== 'handyman' && (
        listing.verified_brand && listing.brand_slug ? (
          <Link to={`/brand/${listing.brand_slug}`} className="bz-card sp-card sp-link"><CheckmarkStarburstFilled className="bz-ok" /><div><b>Your brand page</b><small>wanda/brand/{listing.brand_slug}</small></div><ChevronRightRegular /></Link>
        ) : listing.brand_status === 'pending' ? (
          <div className="bz-card sp-card"><CheckmarkStarburstFilled className="bz-bank" /><div><b>Brand verification in review</b><small>We're checking your CAC details. You'll get a notification.</small></div></div>
        ) : (
          <Link to={`/list-your-business/form?edit=${listing.id}&brand=1`} className="bz-card sp-card sp-link"><CheckmarkStarburstFilled className="bz-bank" /><div><b>Registered business or brand?</b><small>Add your CAC number to get a verified brand page.</small></div><ChevronRightRegular /></Link>
        )
      )}
    </div>
  )
}
