import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { StoreMicrosoftRegular, CheckmarkStarburstFilled, DataBarVerticalRegular, ChevronRightRegular, RocketRegular, TagRegular, ClockRegular } from '@fluentui/react-icons'
import { getPrices, shopStatus, isVerified, isBoosted, dealActive, buyService, buyExtra, setAutoRenew, myVerification, fmtDate, naira, FALLBACK_PRICES } from '../lib/plans.js'
import SocialBoost from './SocialBoost.jsx'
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
      toast(r.pending ? 'Paid. We’re checking your details, usually within a working day.' : `Paid. Active until ${fmtDate(r.until)}.`)
      onDone(service, r)
    } else if (r?.reason === 'insufficient_naira') {
      toast(`You need ${naira(r.needed - r.naira)} more in your wallet`)
      openTopUp('naira')
    } else if (r?.reason === 'bad_details') toast('Check the number: it doesn’t look right for that type.')
    else if (r?.reason === 'pending') toast('We’re still checking your last details.')
    else toast('That didn’t go through. Try again.')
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

const ID_TYPES = [['nin', 'NIN (11 digits)'], ['drivers_licence', 'Driver’s licence'], ['passport', 'International passport']]
const ID_HINT = { nin: '12345678901', drivers_licence: 'e.g. ABC12345AA01', passport: 'e.g. A12345678' }

/** The details we check before the badge shows: the business's RC or BN number, or the owner's ID. */
function VerifyForm({ prices, busy, onPay }) {
  const [method, setMethod] = useState('registration')
  const [regType, setRegType] = useState('RC')
  const [reg, setReg] = useState('')
  const [idType, setIdType] = useState('nin')
  const [id, setId] = useState('')
  const [plan, setPlan] = useState('verified')
  const details = method === 'registration' ? { method, reg_type: regType, reg_number: reg } : { method, id_type: idType, id_number: id }
  return (
    <form className="sp-bb" onSubmit={(e) => { e.preventDefault(); onPay(plan, details) }}>
      <div className="sp-seg" role="radiogroup" aria-label="How we verify you">
        <button type="button" role="radio" aria-checked={method === 'registration'} className={method === 'registration' ? 'on' : ''} onClick={() => setMethod('registration')}>Business registration</button>
        <button type="button" role="radio" aria-checked={method === 'identity'} className={method === 'identity' ? 'on' : ''} onClick={() => setMethod('identity')}>Owner’s ID</button>
      </div>
      {method === 'registration' ? (
        <div className="sp-bb-row">
          <label><span>Type</span><select value={regType} onChange={(e) => setRegType(e.target.value)}><option value="RC">RC (company)</option><option value="BN">BN (business name)</option></select></label>
          <label><span>Number</span><input inputMode="numeric" required value={reg} onChange={(e) => setReg(e.target.value.replace(/[^0-9]/g, '').slice(0, 9))} placeholder="e.g. 1234567" /></label>
        </div>
      ) : (
        <div className="sp-bb-row">
          <label><span>ID</span><select value={idType} onChange={(e) => { setIdType(e.target.value); setId('') }}>{ID_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label><span>Number</span><input required autoComplete="off" value={id} onChange={(e) => setId(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15))} placeholder={ID_HINT[idType]} /></label>
        </div>
      )}
      <div className="sp-seg" role="radiogroup" aria-label="Plan">
        <button type="button" role="radio" aria-checked={plan === 'verified'} className={plan === 'verified' ? 'on' : ''} onClick={() => setPlan('verified')}>{naira(prices.verified.naira)} a month</button>
        <button type="button" role="radio" aria-checked={plan === 'verified_year'} className={plan === 'verified_year' ? 'on' : ''} onClick={() => setPlan('verified_year')}>{naira(prices.verified_year.naira)} a year</button>
      </div>
      <button className="ui-btn ui-btn--gold" disabled={busy}>{busy ? 'Paying…' : `Pay ${naira(prices[plan].naira)} and verify`}</button>
      <small className="bz-muted">We check your details, usually within a working day, and the badge goes on once they match. If they don’t, your money comes back to your wallet. Only our team sees the full number, and we delete it once checked.</small>
    </form>
  )
}

/** The owner's view of their shop plan: verification, boost, deals, social media ads and brand page. */
export default function ShopPlan({ listing, onChange }) {
  const [prices, setPrices] = useState(FALLBACK_PRICES)
  const [busy, setBusy] = useState(null)
  const [showVerify, setShowVerify] = useState(false)
  const [showStats, setShowStats] = useState(false)
  const [showDeal, setShowDeal] = useState(false)
  const [check, setCheck] = useState(null) // the latest verification check

  useEffect(() => { getPrices().then(setPrices) }, [])
  useEffect(() => {
    if (!listing?.id || listing.verified_checked) return
    myVerification(listing.id).then(setCheck)
  }, [listing?.id, listing?.verified_checked])

  const s = shopStatus(listing)
  const verified = isVerified(listing)
  const pending = check?.status === 'pending'
  const done = (service, r) => {
    setShowVerify(false)
    if (r.pending) myVerification(listing.id).then(setCheck)
    else onChange({ verified_until: r.until })
  }
  const auto = (service, on) => setAutoRenew(listing.id, service, on)
    .then(() => onChange({ auto_renew_verified: on }))
    .catch((e) => toast(e.message))

  if (s.state === 'review') {
    return <div className="bz-card bsp-card"><StoreMicrosoftRegular className="bz-bank" /><div><b>Waiting for approval</b><small>We review new shops within a day. You'll get a notification.</small></div></div>
  }

  // like X Premium: subscribe for the gold mark; a shop that added its brand details also gets its brand page
  const brandDetails = ['pending', 'approved'].includes(listing.brand_status)
  return (
    <div className="bsp">
      <div className={`bz-card bsp-card ${verified || pending ? '' : 'sp-premium'}`}>
        {pending ? <ClockRegular className="bz-bank" /> : <CheckmarkStarburstFilled className="bz-ok" />}
        <div>
          <b>{verified ? (listing.verified_brand ? 'Verified brand' : 'Verified') : pending ? 'We’re checking your details' : brandDetails ? 'Get verified and your brand page' : 'Get verified'}</b>
          <small>{verified
            ? `Renews ${fmtDate(listing.verified_until)}. Your gold mark, a higher place in Explore${listing.verified_brand ? ', your brand page' : ''} and shop stats.`
            : pending ? `Sent ${fmtDate(check.created_at)}. The gold mark goes on once your ${check.method === 'registration' ? `${check.reg_type} number` : 'ID'} checks out, usually within a working day.`
            : `${naira(prices.verified.naira)} a month or ${naira(prices.verified_year.naira)} a year. We check your RC or BN number, or your ID, then the gold mark goes beside your name, with a higher place in Explore${brandDetails ? ', your own brand page' : ''} and stats on who views, messages and pays you.${check?.status === 'rejected' ? ' Your last details didn’t check out, so try again.' : ''}`}</small>
          {verified && <Toggle on={listing.auto_renew_verified !== false} onChange={(v) => auto('verified', v)} label="Renew monthly from my wallet" />}
        </div>
        {verified
          ? <button className="ui-btn" onClick={() => setShowStats((v) => !v)}><DataBarVerticalRegular /> {showStats ? 'Hide stats' : 'Stats'}</button>
          : pending ? null
            : listing.verified_checked
              ? <button className="ui-btn ui-btn--gold" disabled={busy === 'verified'} onClick={() => pay(listing, 'verified', 1, null, done, setBusy)}>{busy === 'verified' ? 'Paying…' : `Renew · ${naira(prices.verified.naira)}/mo`}</button>
              : <button className="ui-btn ui-btn--gold" onClick={() => setShowVerify((v) => !v)}>{showVerify ? 'Close' : 'Get verified'}</button>}
      </div>
      {showVerify && !verified && !pending && <VerifyForm prices={prices} busy={busy === 'verified' || busy === 'verified_year'} onPay={(plan, details) => pay(listing, plan, 1, details, done, setBusy)} />}
      {verified && showStats && <ShopStats listingId={listing.id} />}

      <div className="bz-card bsp-card">
        <RocketRegular className={isBoosted(listing) ? 'bz-ok' : 'bz-bank'} />
        <div>
          <b>{isBoosted(listing) ? 'Boosted' : 'Boost your shop'}</b>
          <small>{isBoosted(listing) ? `You show first in Explore and search, marked “Sponsored”, until ${fmtDate(listing.boost_until)}.`
            : `${naira(prices.boost.naira)} a week: show first in Explore for your categories and in search, marked “Sponsored”.${listing.boost_trial_used ? '' : ' Your first week is free.'}`}</small>
        </div>
        {listing.boost_trial_used
          ? <button className="ui-btn" disabled={busy === 'boost'} onClick={() => payExtra(listing, 'boost', 1, false, onChange, setBusy)}>{busy === 'boost' ? 'Paying…' : isBoosted(listing) ? `Add a week · ${naira(prices.boost.naira)}` : `Boost · ${naira(prices.boost.naira)}`}</button>
          : <button className="ui-btn ui-btn--soft" disabled={busy === 'boost'} onClick={() => payExtra(listing, 'boost', 1, true, onChange, setBusy)}>{busy === 'boost' ? 'Starting…' : 'Try a free week'}</button>}
      </div>

      <div className="bz-card bsp-card">
        <TagRegular className={dealActive(listing) ? 'bz-ok' : 'bz-bank'} />
        <div>
          <b>{dealActive(listing) ? `Deal running: ${listing.deal.title}` : 'Run a deal'}</b>
          <small>{dealActive(listing) ? `On your page and under Deals in Explore until ${fmtDate(listing.deal_until)}.`
            : `${naira(prices.deal.naira)} a week: an offer on your page and under Deals in Explore. Customers get a code to show you.`}</small>
        </div>
        <button className="ui-btn" onClick={() => setShowDeal((v) => !v)}>{showDeal ? 'Close' : dealActive(listing) ? 'Manage' : 'Set up'}</button>
      </div>
      {showDeal && <DealCard listing={listing} price={prices.deal} busy={busy === 'deal'} onChange={onChange} onPay={(weeks) => payExtra(listing, 'deal', weeks, false, onChange, setBusy)} />}

      <SocialBoost kind="listing" id={listing.id} name={listing.name} prices={prices} onBoosted={() => onChange({ boost_until: new Date(Date.now() + 7 * 864e5).toISOString() })} />

      {listing.listing_type !== 'handyman' && (
        listing.verified_brand && listing.brand_slug && verified ? (
          <Link to={`/brand/${listing.brand_slug}`} className="bz-card bsp-card sp-link"><CheckmarkStarburstFilled className="bz-ok" /><div><b>Your brand page</b><small>wanda/brand/{listing.brand_slug}</small></div><ChevronRightRegular /></Link>
        ) : brandDetails ? null : (
          <Link to={`/list-your-business/form?edit=${listing.id}&brand=1`} className="bz-card bsp-card sp-link"><CheckmarkStarburstFilled className="bz-bank" /><div><b>Are you a brand?</b><small>Add your registration number or ID to get your own brand page with your subscription.</small></div><ChevronRightRegular /></Link>
        )
      )}
    </div>
  )
}
