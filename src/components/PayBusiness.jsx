import { useEffect, useMemo, useState } from 'react'
import { img, isImageUrl } from '../lib/imageOptimizer.js'
import { Link } from 'react-router-dom'
import { DismissRegular, CheckmarkCircleRegular, LockClosedRegular, ChatRegular, AddRegular, SubtractRegular } from '@fluentui/react-icons'
import { payBusiness } from '../lib/payments.js'
import { PAY_PUBLIC_KEY } from '../lib/flutterwave.js'
import { trackFeature } from '../lib/analytics.js'
import './WalletSheet.css'

const naira = (n) => `₦${Number(n || 0).toLocaleString('en-NG')}`
const priceOf = (p) => Math.round(Number(String(p.price ?? '').replace(/[^\d.]/g, '')) || 0)

/**
 * Pay a business on Wanda. Money goes through Flutterwave straight to the business's bank.
 * After paying, the buyer is pointed to Wanda messages (not WhatsApp) for follow-up.
 */
export default function PayBusiness({ listing, signedIn, onMessage, onClose, initialItem }) {
  const products = useMemo(() => (Array.isArray(listing.products) ? listing.products : []).filter((p) => p?.name && priceOf(p) > 0).slice(0, 20), [listing.products])
  // opened from a product (Marketplace "Buy"): that product starts picked
  const [qty, setQty] = useState(() => { const i = products.findIndex((p) => p.name === initialItem); return i >= 0 ? { [i]: 1 } : {} })
  const [custom, setCustom] = useState('')
  const [note, setNote] = useState('')
  const [state, setState] = useState('idle') // idle | paying | done | error
  const [message, setMessage] = useState('')
  const [order, setOrder] = useState(null)

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && state !== 'paying') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, state])

  const picked = products.map((p, i) => ({ name: p.name, price: priceOf(p), qty: qty[i] || 0 })).filter((x) => x.qty > 0)
  const itemsTotal = picked.reduce((s, x) => s + x.price * x.qty, 0)
  const amount = itemsTotal || Math.floor(Number(custom) || 0)
  const valid = amount >= 100 && amount <= 5000000

  async function pay() {
    if (!valid || state === 'paying') return
    setState('paying'); setMessage('')
    trackFeature('business.pay_start', { amount })
    try {
      const o = await payBusiness({ listingId: listing.id, amount, items: picked.length ? picked : null, note: note.trim() || null })
      setOrder(o); setState('done')
      trackFeature('business.paid', { amount })
    } catch (e) {
      if (e.cancelled) { setState('idle'); return }
      setMessage(e.message); setState('error')
    }
  }

  const step = (i, d) => setQty((q) => ({ ...q, [i]: Math.max(0, Math.min(99, (q[i] || 0) + d)) }))

  let body
  if (!PAY_PUBLIC_KEY) body = <p className="wt-note">Payments are not switched on yet. You can message {listing.name} on Wanda.</p>
  else if (!signedIn) {
    body = (
      <>
        <p className="wt-note">Sign in to pay so your receipt and order stay in your account.</p>
        <Link to={`/auth?redirect=${encodeURIComponent(location.pathname)}`} className="btn-gold wt-pay" onClick={onClose}>Sign in to pay</Link>
      </>
    )
  } else if (state === 'done') {
    body = (
      <>
        <div className="wt-done"><CheckmarkCircleRegular fontSize={40} /><p>Paid {naira(order?.amount)} to {listing.name}</p></div>
        <p className="wt-note" style={{ textAlign: 'center' }}>They've been notified. Your receipt is in Me → Orders.</p>
        <button className="btn-gold wt-pay" onClick={() => { onClose(); onMessage?.() }}><ChatRegular /> Message {listing.name}</button>
      </>
    )
  } else {
    body = (
      <>
        {products.length > 0 && (
          <div className="pb-items">
            {products.map((p, i) => (
              <div className="pb-item" key={i}>
                <span><b>{p.name}</b><small>{naira(priceOf(p))}</small></span>
                <span className="pb-qty">
                  <button aria-label={`Remove one ${p.name}`} onClick={() => step(i, -1)} disabled={!qty[i]}><SubtractRegular /></button>
                  <b>{qty[i] || 0}</b>
                  <button aria-label={`Add one ${p.name}`} onClick={() => step(i, 1)}><AddRegular /></button>
                </span>
              </div>
            ))}
          </div>
        )}
        {!itemsTotal && (
          <label className="wt-custom">
            <span>{products.length ? 'Or enter an amount' : 'Amount'}</span>
            <div><b>₦</b><input inputMode="numeric" placeholder="e.g. 5000" value={custom} onChange={(e) => setCustom(e.target.value.replace(/\D/g, '').slice(0, 7))} /></div>
          </label>
        )}
        <label className="wt-custom">
          <span>Note for {listing.name} (optional)</span>
          <div><input maxLength={300} placeholder="What it's for, delivery details…" value={note} onChange={(e) => setNote(e.target.value)} /></div>
        </label>
        {state === 'error' && <p className="wt-err">{message}</p>}
        <button className="btn-gold wt-pay" disabled={!valid || state === 'paying'} onClick={pay}>
          {state === 'paying' ? 'Waiting for payment…' : `Pay ${naira(amount)}`}
        </button>
        <p className="wt-fine"><LockClosedRegular /> Paid through Flutterwave straight to {listing.name}'s bank account. Card, transfer or USSD.</p>
      </>
    )
  }

  return (
    <div className="wt-backdrop" onClick={(e) => { if (e.target === e.currentTarget && state !== 'paying') onClose() }}>
      <div className="wt-sheet" role="dialog" aria-modal="true" aria-labelledby="pb-title">
        <header>
          {isImageUrl(listing.logo_url) ? <img className="pb-logo" src={img(listing.logo_url, 96)} alt="" /> : null}
          <h2 id="pb-title">Pay {listing.name}</h2>
          <button className="wt-x" aria-label="Close" onClick={onClose} disabled={state === 'paying'}><DismissRegular /></button>
        </header>
        {body}
      </div>
    </div>
  )
}
