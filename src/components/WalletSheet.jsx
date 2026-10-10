import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { DismissRegular, WalletRegular, CheckmarkCircleRegular, LockClosedRegular, ArrowRightRegular } from '@fluentui/react-icons'
import {
  getBalance, getNaira, getServerBalance, topupAccount, confirmTopup, buyCoins,
  TOPUP_MIN, TOPUP_MAX, PAYSTACK_PUBLIC_KEY, COINS_PER_NAIRA,
} from '../engine/coinEconomy.js'
import { Coins, CoinIcon } from './Coins.jsx'
import { trackFeature } from '../lib/analytics.js'
import './WalletSheet.css'

const NAIRA_PRESETS = [500, 1000, 2000, 5000]
const COIN_PACKS = [100, 500, 1000, 2000] // ₦ → ×10 coins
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

/** Buy Wanda Coins with Naira already in the wallet. */
function CoinsTab({ account, nairaBal, onNeedNaira, onBought, onClose }) {
  const [busy, setBusy] = useState(null)
  const [msg, setMsg] = useState(null)

  if (account === null) {
    return (
      <>
        <p className="wt-note">You're playing as a guest with play coins. Sign in to buy Wanda Coins and keep them on every device.</p>
        <Link to="/auth" className="btn-gold wt-pay" onClick={onClose}>Sign in</Link>
      </>
    )
  }

  async function buy(n) {
    if (n > nairaBal) { onNeedNaira(Math.max(TOPUP_MIN, n - nairaBal)); return }
    setBusy(n); setMsg(null)
    try {
      const r = await buyCoins(n)
      trackFeature('wallet.buy_coins', { naira: n })
      setMsg({ ok: true, text: `+${r.coinsAdded.toLocaleString('en-NG')} coins added` })
      onBought(r)
    } catch (e) {
      setMsg({ ok: false, text: e.message })
    }
    setBusy(null)
  }

  return (
    <>
      <div className="wt-packs">
        {COIN_PACKS.map((n) => (
          <button key={n} className="wt-pack" disabled={!!busy || account === undefined} onClick={() => buy(n)}>
            <span className="wt-pack-coins"><CoinIcon size="1.3em" /> {(n * COINS_PER_NAIRA).toLocaleString('en-NG')}</span>
            <span className="wt-pack-price">{busy === n ? 'Buying…' : naira(n)}</span>
          </button>
        ))}
      </div>
      {msg && <p className={msg.ok ? 'wt-ok' : 'wt-err'}>{msg.text}</p>}
      <p className="wt-fine">Paid from your Naira balance ({naira(nairaBal)}). {COINS_PER_NAIRA} coins per ₦1. Coins are for play and can't be turned back into Naira.</p>
      {nairaBal < COIN_PACKS[0] && account && (
        <button className="wt-linkbtn" onClick={() => onNeedNaira(1000)}>Add Naira to your wallet <ArrowRightRegular /></button>
      )}
    </>
  )
}

/** Add real money with Paystack. Our server confirms with Paystack before anything is credited. */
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
            setMessage(r.alreadyCredited ? 'This payment was already in your wallet.' : `${naira(r.amount)} added to your wallet.`)
            setState('done')
            trackFeature('wallet.topup', { amount: r.amount })
            onAdded()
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

  if (!PAYSTACK_PUBLIC_KEY) return <p className="wt-note">Adding money is not switched on yet.</p>
  if (account === undefined) return <p className="wt-note">Checking your account…</p>
  if (!account) {
    return (
      <>
        <p className="wt-note">Sign in so the money lands in your own wallet and follows you on every device.</p>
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
        {state === 'paying' ? 'Opening Paystack…' : state === 'confirming' ? 'Confirming payment…' : `Pay ${naira(value)}`}
      </button>
      <p className="wt-fine"><LockClosedRegular /> Card, bank transfer or USSD through Paystack. Use your Naira for Wanda Coins, ads, billboards and your shop. It can't be withdrawn.</p>
    </>
  )
}

/** The wallet: Wanda Coins (game money) and Naira (real money). */
export default function WalletSheet({ tab: initialTab = 'naira', onClose }) {
  const [tab, setTab] = useState(initialTab)
  const [account, setAccount] = useState(undefined) // undefined = checking, null = signed out
  const [coins, setCoins] = useState(getBalance())
  const [nairaBal, setNairaBal] = useState(getNaira())
  const [preset, setPreset] = useState(null)

  useEffect(() => {
    let live = true
    topupAccount().then((a) => { if (live) setAccount(a) })
    getServerBalance().then(() => { if (live) { setCoins(getBalance()); setNairaBal(getNaira()) } })
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    const onWallet = () => { setCoins(getBalance()); setNairaBal(getNaira()) }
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
        <div className="wt-balances">
          <button className={`wt-balance ${tab === 'coins' ? 'on' : ''}`} onClick={() => setTab('coins')}>
            <small>Wanda Coins · game money</small><b><Coins n={coins} /></b>
          </button>
          <button className={`wt-balance ${tab === 'naira' ? 'on' : ''}`} onClick={() => setTab('naira')}>
            <small>Naira · real money</small><b>{account ? naira(nairaBal) : '—'}</b>
          </button>
        </div>
        <div className="wt-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'coins'} className={tab === 'coins' ? 'on' : ''} onClick={() => setTab('coins')}>Buy coins</button>
          <button role="tab" aria-selected={tab === 'naira'} className={tab === 'naira' ? 'on' : ''} onClick={() => setTab('naira')}>Add money</button>
        </div>
        {tab === 'coins'
          ? <CoinsTab account={account} nairaBal={nairaBal} onClose={onClose}
              onNeedNaira={(n) => { setPreset(n); setTab('naira') }}
              onBought={(r) => { setCoins(r.coins); setNairaBal(r.naira) }} />
          : <NairaTab key={preset || 'none'} account={account} preset={preset} onClose={onClose}
              onAdded={() => setNairaBal(getNaira())} />}
      </div>
    </div>
  )
}
