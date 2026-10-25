import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { StoreMicrosoftRegular, CheckmarkStarburstFilled, ImageRegular, DataBarVerticalRegular, ChevronRightRegular, RocketRegular, TagRegular } from '@fluentui/react-icons'
import { getPrices, shopStatus, isVerified, isBoosted, dealActive, buyService, buyExtra, setAutoRenew, fmtDate, naira, FALLBACK_PRICES } from '../lib/plans.js'
import { supabase } from '../lib/supabase.js'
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

/** Boost or deal, same flow as pay() above. */
async function payExtra(listing, service, weeks, trial, onDone, setBusy) {
  setBusy(service)
  try {
    const r = await buyExtra(listing.id, service, weeks, trial)
    if (r?.success) {
      trackFeature(`plan.${service}`, { id: listing.id, trial })
      toast(trial ? `Your free week has started. You show first until ${fmtDate(r.until)}.` : `Paid. Running until ${fmtDate(r.until)}.`)
      onDone(service === 'boost' ? { boost_until: r.until, ...(trial ? { boost_trial_used: true } : {}) } : { deal_until: r.until })
    } else if (r?.reason === 'insufficient_naira') {
      toast(`You need ${naira(r.needed - r.naira)} more in your wallet`)
      openTopUp('naira')
    } else if (r?.reason === 'no_deal') toast('Write your deal first')
    else toast('That didn’t go through. Try again.')
  } catch (e) {
    toast(e.message)
  }
  setBusy(null)
}

/** The shop's offer: write it, pay to run it, and see the codes customers claimed. */
function DealCard({ listing, price, busy, onPay, onChange }) {
  const [title, setTitle] = useState(listing.deal?.title || '')
  const [details, setDetails] = useState(listing.deal?.details || '')
  const [weeks, setWeeks] = useState(1)
  const [claims, setClaims] = useState(null)
  const running = dealActive(listing)
  useEffect(() => {
    if (!running) return
    supabase.from('deal_claims').select('code, created_at').eq('listing_id', listing.id).order('created_at', { ascending: false }).limit(50)
      .then(({ data }) => setClaims(data || []))
  }, [running, listing.id])
  async function save(e) {
    e.preventDefault()
    const deal = { title: title.trim().slice(0, 60), details: details.trim().slice(0, 200) }
    if (!deal.title) { toast('Write your deal first'); return }
    const { error } = await supabase.from('business_listings').update({ deal }).eq('id', listing.id)
    if (error) { toast('Your deal didn’t save. Try again.'); return }
    onChange({ deal })
    if (!running) onPay(weeks)
    else toast('Deal updated')
  }
  return (
    <form className="sp-bb" onSubmit={save}>
      <label><span>Your offer</span><input maxLength={60} required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. 10% off with Wanda" /></label>
      <label><span>Details (optional)</span><input maxLength={200} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="e.g. On orders above ₦10,000. Show your code at the counter." /></label>
      {!running && (
        <label><span>Weeks</span>
          <select value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}>{[1, 2, 3, 4].map((w) => <option key={w} value={w}>{w}</option>)}</select>
        </label>
      )}
      <button className="ui-btn ui-btn--gold" disabled={busy}>{busy ? 'Paying…' : running ? 'Save changes' : `Run it for ${naira(price.naira * weeks)}`}</button>
      {running && claims && (
        <small className="bz-muted">{claims.length ? `${claims.length} ${claims.length === 1 ? 'code' : 'codes'} claimed: ${claims.map((c) => c.code).join(', ')}` : 'No codes claimed yet. Customers show their code when they buy.'}</small>
      )}
    </form>
  )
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
  const [placement, setPlacement] = useState(listing.lat ? 'fixed' : 'rotation')
  return (
    <form className="sp-bb" onSubmit={(e) => { e.preventDefault(); onBook({ title, subtitle, placement, image: listing.logo_url }, weeks) }}>
      <label><span>Headline</span><input maxLength={40} required value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <label><span>Second line (optional)</span><input maxLength={60} value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="e.g. Free delivery in Yaba" /></label>
      <div className="sp-bb-row">
        <label><span>Where</span>
          <select value={placement} onChange={(e) => setPlacement(e.target.value)}>
            {listing.lat && <option value="fixed">A board near my shop</option>}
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
  const [showDeal, setShowDeal] = useState(false)

  useEffect(() => { getPrices().then(setPrices) }, [])

  const s = shopStatus(listing)
  const verified = isVerified(listing)
  const done = (service, r) => {
    if (service === 'verified') onChange({ verified_until: r.until })
    if (service === 'billboard') setShowBoard(false)
  }
  const auto = (service, on) => setAutoRenew(listing.id, service, on)
    .then(() => onChange({ auto_renew_verified: on }))
    .catch((e) => toast(e.message))

  if (s.state === 'review') {
    return <div className="bz-card sp-card"><StoreMicrosoftRegular className="bz-bank" /><div><b>Waiting for approval</b><small>We review new shops within a day. You'll get a notification.</small></div></div>
  }

  return (
    <div className="sp">
      <div className="bz-card sp-card">
        <StoreMicrosoftRegular className="bz-bank" />
        <div>
          <b>Your shop is live</b>
          <small>Listing on Wanda is free. People can find you in Explore, on the map and in Wanda World, message you and pay you.</small>
        </div>
      </div>

      <div className="bz-card sp-card">
        <CheckmarkStarburstFilled className="bz-ok" />
        <div>
          <b>{verified ? 'Verified business' : 'Get verified'}</b>
          <small>{verified ? `Badge, shop stats and a higher place in Explore until ${fmtDate(listing.verified_until)}.` : `${naira(prices.verified.naira)} a month: a verified badge, a higher place in Explore, and stats on who views, messages and pays you.`}</small>
          {verified && <Toggle on={listing.auto_renew_verified !== false} onChange={(v) => auto('verified', v)} label="Renew from my wallet" />}
        </div>
        {verified
          ? <button className="ui-btn" onClick={() => setShowStats((v) => !v)}><DataBarVerticalRegular /> {showStats ? 'Hide stats' : 'Stats'}</button>
          : <button className="ui-btn ui-btn--primary" disabled={busy === 'verified'} onClick={() => pay(listing, 'verified', 1, null, done, setBusy)}>{busy === 'verified' ? 'Paying…' : `Verify · ${naira(prices.verified.naira)}`}</button>}
      </div>
      {verified && showStats && <ShopStats listingId={listing.id} />}

      <div className="bz-card sp-card">
        <RocketRegular className={isBoosted(listing) ? 'bz-ok' : 'bz-bank'} />
        <div>
          <b>{isBoosted(listing) ? 'Boosted' : 'Boost your shop'}</b>
          <small>{isBoosted(listing) ? `You show first in Explore and search, marked “Sponsored”, until ${fmtDate(listing.boost_until)}.`
            : `${naira(prices.boost.naira)} a week: show first in Explore for your categories and in search, marked “Sponsored”.${listing.boost_trial_used ? '' : ' Your first week is free.'}`}</small>
        </div>
        {listing.boost_trial_used
          ? <button className="ui-btn" disabled={busy === 'boost'} onClick={() => payExtra(listing, 'boost', 1, false, onChange, setBusy)}>{busy === 'boost' ? 'Paying…' : isBoosted(listing) ? `Add a week · ${naira(prices.boost.naira)}` : `Boost · ${naira(prices.boost.naira)}`}</button>
          : <button className="ui-btn ui-btn--primary" disabled={busy === 'boost'} onClick={() => payExtra(listing, 'boost', 1, true, onChange, setBusy)}>{busy === 'boost' ? 'Starting…' : 'Try a free week'}</button>}
      </div>

      <div className="bz-card sp-card">
        <TagRegular className={dealActive(listing) ? 'bz-ok' : 'bz-bank'} />
        <div>
          <b>{dealActive(listing) ? `Deal running: ${listing.deal.title}` : 'Run a deal'}</b>
          <small>{dealActive(listing) ? `On your page and under Deals in Explore until ${fmtDate(listing.deal_until)}.`
            : `${naira(prices.deal.naira)} a week: an offer on your page and under Deals in Explore. Customers get a code to show you.`}</small>
        </div>
        <button className="ui-btn" onClick={() => setShowDeal((v) => !v)}>{showDeal ? 'Close' : dealActive(listing) ? 'Manage' : 'Set up'}</button>
      </div>
      {showDeal && <DealCard listing={listing} price={prices.deal} busy={busy === 'deal'} onChange={onChange} onPay={(weeks) => payExtra(listing, 'deal', weeks, false, onChange, setBusy)} />}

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
