import { useEffect, useState } from 'react'
import { MegaphoneRegular } from '@fluentui/react-icons'
import { buyPromo, myPromos, naira, fmtDate, AD_SHARE } from '../lib/plans.js'
import { openTopUp } from '../lib/topup.js'
import { trackFeature } from '../lib/analytics.js'
import { toast } from '../lib/share.js'
import './business.css'

const STATUS = { new: 'Booked, starting soon', running: 'Running now', done: 'Finished', refunded: 'Refunded' }

/**
 * Social media boost: Wanda makes and runs ads for a shop or an event on social media, a week at a time.
 * `kind` is 'listing' or 'event'. A shop's package also boosts it on Wanda for the same weeks.
 */
export default function SocialBoost({ kind, id, name, prices, onBoosted }) {
  const [open, setOpen] = useState(false)
  const [pkg, setPkg] = useState('social')
  const [weeks, setWeeks] = useState(1)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [past, setPast] = useState([])
  useEffect(() => { if (id) myPromos(kind, id).then(setPast) }, [kind, id])

  const price = (k) => prices?.[k]?.naira || 0
  const total = price(pkg) * weeks
  const live = past.find((p) => p.status === 'new' || p.status === 'running')

  async function book(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const r = await buyPromo(kind, id, pkg, weeks, note.trim())
      if (r?.success) {
        trackFeature('plan.social', { kind, pkg, weeks })
        toast('Booked. Your ads start within one working day.')
        setOpen(false); setNote('')
        myPromos(kind, id).then(setPast)
        if (kind === 'listing') onBoosted?.()
      } else if (r?.reason === 'insufficient_naira') {
        toast(`You need ${naira(r.needed - r.naira)} more in your wallet`)
        openTopUp('naira')
      } else toast('That didn’t go through. Try again.')
    } catch (err) { toast(err.message) }
    setBusy(false)
  }

  return (
    <>
      <div className="bz-card bsp-card">
        <MegaphoneRegular className={live ? 'bz-ok' : 'bz-bank'} />
        <div>
          <b>{live ? `Social media boost: ${STATUS[live.status].toLowerCase()}` : 'Social media boost'}</b>
          <small>{live
            ? `Booked ${fmtDate(live.created_at)} for ${live.weeks} ${live.weeks === 1 ? 'week' : 'weeks'}. We’ll send you a report when it ends.`
            : `From ${naira(price('social'))} a week. We make and run ads for ${name || (kind === 'event' ? 'your event' : 'your shop')} on social media, aimed at people near you${kind === 'listing' ? ', and boost you on Wanda too' : ''}.`}</small>
        </div>
        <button className="ui-btn" onClick={() => setOpen((v) => !v)}>{open ? 'Close' : live ? 'Book more' : 'Choose'}</button>
      </div>
      {open && (
        <form className="sp-bb sp-social" onSubmit={book}>
          <div className="sp-pkgs" role="radiogroup" aria-label="Package">
            {[['social', 'Boost', 'For a launch, an offer or a weekend event.'], ['social_plus', 'Boost Plus', 'Three times the ad space, for big events and openings.']].map(([k, t, d]) => (
              <button key={k} type="button" role="radio" aria-checked={pkg === k} className={`sp-pkg ${pkg === k ? 'on' : ''}`} onClick={() => setPkg(k)}>
                <b>{t}</b><span className="sp-pkg-price">{naira(price(k))}<small> a week</small></span>
                <small>{d} At least {naira(Math.round(price(k) * AD_SHARE[k]))} goes on ad space.</small>
              </button>
            ))}
          </div>
          <label><span>What should the ads say? (optional)</span>
            <textarea rows={3} maxLength={600} value={note} onChange={(e) => setNote(e.target.value)}
              placeholder={kind === 'event' ? 'e.g. Early bird tickets end Friday. For people who love live music.' : 'e.g. 20% off this month. For families in Lekki and Ajah.'} />
          </label>
          <label><span>Weeks</span>
            <select value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}>{[1, 2, 3, 4].map((w) => <option key={w} value={w}>{w}</option>)}</select>
          </label>
          <button className="ui-btn ui-btn--gold" disabled={busy}>{busy ? 'Paying…' : `Book for ${naira(total)}`}</button>
          <small className="bz-muted">We use the photos on your page, start within one working day and send you a report at the end. Paid from your Wanda wallet.</small>
        </form>
      )}
      {past.filter((p) => p.status === 'done' && p.report).slice(0, 1).map((p) => (
        <p key={p.id} className="bz-muted sp-report"><b>Last report:</b> {p.report}</p>
      ))}
    </>
  )
}
