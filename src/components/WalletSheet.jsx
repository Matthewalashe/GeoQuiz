import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { DismissRegular, WalletRegular, CheckmarkCircleRegular, LockClosedRegular } from '@fluentui/react-icons'
import {
  getNaira, getServerBalance, topupAccount, confirmTopup,
  TOPUP_MIN, TOPUP_MAX,
} from '../engine/coinEconomy.js'
import { trackFeature } from '../lib/analytics.js'
import { openCheckout, PAY_PUBLIC_KEY } from '../lib/flutterwave.js'
import './WalletSheet.css'

const NAIRA_PRESETS = [500, 1000, 2000, 5000]
const naira = (n) => `₦${Number(n || 0).toLocaleString('en-NG')}`

/** Add real money with Flutterwave. Our server confirms with Flutterwave before anything is credited. */
function NairaTab({ account, preset, onAdded, onClose }) {
  const [amount, setAmount] = useState(preset || 1000)
  const [custom, setCustom] = useState(preset && !NAIRA_PRESETS.includes(preset) ? String(preset) : '')
  const [state, setState] = useState('idle') // idle | paying | confirming | done | error
  const [message, setMessage] = useState('')

  const value = custom ? Math.floor(Number(custom)) : amount
  const valid = value >= TOPUP_MIN && value <= TOPUP_MAX
  const busy = state === 'paying' || state === 'confirming'

  async function pay() {
    if (!valid || busy || !account) return
    setState('paying'); setMessage('')
    trackFeature('wallet.topup_start', { amount: value })
    try {
      // the reference carries the whole user id, so the server knows whose wallet to credit
      const reference = `wt_${account.userId}_${Date.now().toString(36)}`
      await openCheckout({
        tx_ref: reference, amount: value, currency: 'NGN', payment_options: 'card,banktransfer,ussd',
        customer: { email: account.email },
        meta: { user_id: account.userId, purpose: 'wallet_topup' },
        customizations: { title: 'Wanda wallet', logo: 'https://visitnaija.online/icon-192.png?v=3' },
      })
      setState('confirming')
      try {
        const r = await confirmTopup(reference)
        setMessage(r.alreadyCredited ? 'This payment was already in your wallet.' : `${naira(r.amount)} added to your wallet.`)
        setState('done')
        trackFeature('wallet.topup', { amount: r.amount })
        onAdded()
      } catch (e) {
        setMessage(`${e.message}. Your reference is ${reference}.`)
        setState('error')
      }
    } catch (e) {
      if (e.cancelled) { setState('idle'); return }
      setMessage(e.message); setState('error')
    }
  }

  if (!PAY_PUBLIC_KEY) return <p className="wt-note">Adding money is not switched on yet.</p>
  if (account === undefined) return <p className="wt-note">Checking your account…</p>
  if (!account) {
    return (
      <>
        <p className="wt-note">Sign in to add money.</p>
        <Link to="/auth" className="btn-gold wt-pay" onClick={onClose}>Sign in to add money</Link>
      </>
    )
  }
  if (state === 'done') {
    return <div className="wt-done"><CheckmarkCircleRegular fontSize={40} /><p>{message}</p></div>
  }
  return (
    <>
      <div className="wt-presets" role="radiogroup" aria-label="Amount">
        {NAIRA_PRESETS.map((p) => (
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
        {state === 'paying' ? 'Opening checkout…' : state === 'confirming' ? 'Confirming payment…' : `Pay ${naira(value)}`}
      </button>
      <p className="wt-fine"><LockClosedRegular /> Card, transfer or USSD</p>
    </>
  )
}

/** The wallet: Naira only. */
export default function WalletSheet({ onClose }) {
  const [account, setAccount] = useState(undefined) // undefined = checking, null = signed out
  const [nairaBal, setNairaBal] = useState(getNaira())

  useEffect(() => {
    let live = true
    topupAccount().then((a) => { if (live) setAccount(a) })
    getServerBalance().then(() => { if (live) setNairaBal(getNaira()) })
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    const onWallet = () => setNairaBal(getNaira())
    window.addEventListener('keydown', onKey)
    window.addEventListener('wanda:wallet-changed', onWallet)
    return () => { live = false; window.removeEventListener('keydown', onKey); window.removeEventListener('wanda:wallet-changed', onWallet) }
  }, [onClose])

  return (
    <div className="wt-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="wt-sheet" role="dialog" aria-modal="true" aria-labelledby="wt-title">
        <header>
          <WalletRegular fontSize={22} />
          <h2 id="wt-title">Wallet</h2>
          <button className="wt-x" aria-label="Close" onClick={onClose}><DismissRegular /></button>
        </header>
        <div className="wt-balance"><small>Balance</small><b>{account ? naira(nairaBal) : '-'}</b></div>
        <NairaTab account={account} onClose={onClose} onAdded={() => setNairaBal(getNaira())} />
      </div>
    </div>
  )
}
