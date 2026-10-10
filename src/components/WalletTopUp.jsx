import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { DismissRegular, WalletRegular, CheckmarkCircleRegular, LockClosedRegular } from '@fluentui/react-icons'
import {
  getBalance, getServerBalance, topupAccount, confirmTopup,
  TOPUP_MIN, TOPUP_MAX, PAYSTACK_PUBLIC_KEY,
} from '../engine/coinEconomy.js'
import { trackFeature } from '../lib/analytics.js'
import './WalletTopUp.css'

const PRESETS = [500, 1000, 2000, 5000]
const PAYSTACK_JS = 'https://js.paystack.co/v2/inline.js'

let paystackLoading = null
function loadPaystack() {
  if (window.PaystackPop) return Promise.resolve(window.PaystackPop)
  if (!paystackLoading) {
    paystackLoading = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = PAYSTACK_JS
      s.async = true
      s.onload = () => (window.PaystackPop ? resolve(window.PaystackPop) : reject(new Error('Paystack did not load')))
      s.onerror = () => { paystackLoading = null; reject(new Error('Could not reach Paystack. Check your connection.')) }
      document.head.appendChild(s)
    })
  }
  return paystackLoading
}

const naira = (n) => `₦${Number(n || 0).toLocaleString('en-NG')}`

/**
 * "Add money" sheet. Paystack takes the payment; our server confirms it with Paystack and
 * credits the wallet. Nothing is credited on the browser's word alone.
 */
export default function WalletTopUp({ onClose }) {
  const [account, setAccount] = useState(undefined) // undefined = checking, null = signed out
  const [balance, setBalance] = useState(getBalance())
  const [amount, setAmount] = useState(1000)
  const [custom, setCustom] = useState('')
  const [state, setState] = useState('idle') // idle | paying | confirming | done | error
  const [message, setMessage] = useState('')

  useEffect(() => {
    let live = true
    topupAccount().then((a) => { if (live) setAccount(a) })
    getServerBalance().then((b) => { if (live) setBalance(b) })
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { live = false; window.removeEventListener('keydown', onKey) }
  }, [onClose])

  const value = custom ? Math.floor(Number(custom)) : amount
  const valid = value >= TOPUP_MIN && value <= TOPUP_MAX
  const busy = state === 'paying' || state === 'confirming'

  async function pay() {
    if (!valid || busy || !account) return
    setState('paying'); setMessage('')
    trackFeature('wallet.topup_start', { amount: value })
    try {
      const PaystackPop = await loadPaystack()
      const reference = `wanda_${account.userId.slice(0, 8)}_${Date.now().toString(36)}`
      new PaystackPop().newTransaction({
        key: PAYSTACK_PUBLIC_KEY,
        email: account.email,
        amount: value * 100, // kobo
        currency: 'NGN',
        reference,
        metadata: { user_id: account.userId, purpose: 'wallet_topup' },
        onSuccess: async (tx) => {
          setState('confirming')
          try {
            const r = await confirmTopup(tx.reference || reference)
            setBalance(r.balance ?? getBalance())
            setMessage(r.alreadyCredited ? 'This payment was already in your wallet.' : `${naira(r.amount)} added to your wallet.`)
            setState('done')
            trackFeature('wallet.topup', { amount: r.amount })
          } catch (e) {
            setMessage(`${e.message}. Your reference is ${tx.reference || reference}.`)
            setState('error')
          }
        },
        onCancel: () => setState('idle'),
        onError: (e) => { setMessage(e?.message || 'Payment could not start'); setState('error') },
      })
    } catch (e) {
      setMessage(e.message); setState('error')
    }
  }

  let body
  if (!PAYSTACK_PUBLIC_KEY) {
    body = <p className="wt-note">Adding money is not switched on yet. You can still earn Naira by playing.</p>
  } else if (account === undefined) {
    body = <p className="wt-note">Checking your account…</p>
  } else if (!account) {
    body = (
      <>
        <p className="wt-note">Sign in so the money lands in your own wallet and follows you on every device.</p>
        <Link to="/auth" className="btn-gold wt-pay" onClick={onClose}>Sign in to add money</Link>
      </>
    )
  } else if (state === 'done') {
    body = (
      <>
        <div className="wt-done"><CheckmarkCircleRegular fontSize={40} /><p>{message}</p></div>
        <button className="btn-gold wt-pay" onClick={onClose}>Done</button>
      </>
    )
  } else {
    body = (
      <>
        <div className="wt-presets" role="radiogroup" aria-label="Amount">
          {PRESETS.map((p) => (
            <button key={p} role="radio" aria-checked={!custom && amount === p} className={`wt-chip ${!custom && amount === p ? 'on' : ''}`}
              disabled={busy} onClick={() => { setAmount(p); setCustom('') }}>{naira(p)}</button>
          ))}
        </div>
        <label className="wt-custom">
          <span>Other amount</span>
          <div><b>₦</b><input inputMode="numeric" placeholder={`${TOPUP_MIN}–${TOPUP_MAX.toLocaleString('en-NG')}`} value={custom} disabled={busy}
            onChange={(e) => setCustom(e.target.value.replace(/\D/g, '').slice(0, 6))} /></div>
        </label>
        {custom && !valid && <p className="wt-err">Enter between {naira(TOPUP_MIN)} and {naira(TOPUP_MAX)}.</p>}
        {state === 'error' && <p className="wt-err">{message}</p>}
        <button className="btn-gold wt-pay" disabled={!valid || busy} onClick={pay}>
          {state === 'paying' ? 'Opening Paystack…' : state === 'confirming' ? 'Confirming payment…' : `Pay ${naira(value)}`}
        </button>
        <p className="wt-fine"><LockClosedRegular /> Card, bank transfer or USSD through Paystack. Wallet Naira is spent inside Wanda and can't be withdrawn.</p>
      </>
    )
  }

  return (
    <div className="wt-backdrop" onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose() }}>
      <div className="wt-sheet" role="dialog" aria-modal="true" aria-labelledby="wt-title">
        <header>
          <WalletRegular fontSize={22} />
          <h2 id="wt-title">Add money</h2>
          <button className="wt-x" aria-label="Close" onClick={onClose} disabled={state === 'confirming'}><DismissRegular /></button>
        </header>
        <div className="wt-balance"><small>Wallet balance</small><b>{naira(balance)}</b></div>
        {body}
      </div>
    </div>
  )
}
