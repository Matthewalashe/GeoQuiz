import { useEffect, useState } from 'react'
import { BuildingBankRegular, CheckmarkCircleFilled } from '@fluentui/react-icons'
import { getBanks, resolveAccount, connectPayouts, getPayout } from '../lib/payments.js'
import { PAY_PUBLIC_KEY } from '../lib/flutterwave.js'
import { trackFeature } from '../lib/analytics.js'
import './business.css'

/**
 * "Get paid on Wanda", the owner connects a bank account once. Customers' payments then
 * settle through Flutterwave straight into that account; Wanda never holds the money.
 */
export default function PayoutSetup({ listingId, accepting, onConnected }) {
  const [payout, setPayout] = useState(null)
  const [open, setOpen] = useState(false)
  const [banks, setBanks] = useState([])
  const [bank, setBank] = useState('')
  const [acct, setAcct] = useState('')
  const [name, setName] = useState(null)
  const [state, setState] = useState('idle') // idle | resolving | connecting
  const [error, setError] = useState(null)

  useEffect(() => {
    let live = true
    if (accepting) getPayout(listingId).then((p) => { if (live) setPayout(p) })
    return () => { live = false }
  }, [listingId, accepting])

  useEffect(() => {
    if (!open || banks.length) return
    let live = true
    getBanks().then((b) => { if (live) setBanks(b) }).catch((e) => { if (live) setError(e.message) })
    return () => { live = false }
  }, [open, banks.length])

  useEffect(() => {
    if (!bank || acct.length !== 10) return
    let live = true
    resolveAccount(bank, acct)
      .then((r) => { if (live) { setName(r.account_name); setError(null); setState('idle') } })
      .catch((e) => { if (live) { setName(null); setError(e.message); setState('idle') } })
    return () => { live = false }
  }, [bank, acct])

  if (!PAY_PUBLIC_KEY) return null

  async function connect() {
    setState('connecting'); setError(null)
    try {
      const r = await connectPayouts(listingId, bank, acct)
      trackFeature('business.payouts_connected')
      setPayout({ bank_name: r.bank_name, account_last4: r.account_last4, account_name: r.account_name, percentage_charge: r.commission })
      setOpen(false)
      onConnected?.()
    } catch (e) {
      setError(e.message)
    }
    setState('idle')
  }

  if (payout && !open) {
    return (
      <div className="bz-card bz-payout">
        <CheckmarkCircleFilled className="bz-ok" />
        <div>
          <b>Taking payments on Wanda</b>
          <small>Paid into {payout.bank_name || 'your bank'} ····{payout.account_last4} ({payout.account_name}). Wanda keeps {Number(payout.percentage_charge)}% per sale.</small>
        </div>
        <button className="ui-btn" onClick={() => setOpen(true)}>Change</button>
      </div>
    )
  }

  if (!open) {
    return (
      <div className="bz-card bz-payout">
        <BuildingBankRegular className="bz-bank" />
        <div>
          <b>Get paid on Wanda</b>
          <small>Let customers pay you by card, transfer or USSD. Money goes straight to your bank account.</small>
        </div>
        <button className="ui-btn ui-btn--primary" onClick={() => setOpen(true)}>Set up</button>
      </div>
    )
  }

  return (
    <div className="bz-card bz-payout-form">
      <b>Where should we send your money?</b>
      <label>
        <span>Bank</span>
        <select value={bank} onChange={(e) => { setBank(e.target.value); setName(null); if (acct.length === 10) setState('resolving') }}>
          <option value="">{banks.length ? 'Choose your bank' : 'Loading banks…'}</option>
          <optgroup label="Popular">{banks.filter((b) => b.popular).map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}</optgroup>
          <optgroup label="All banks">{banks.filter((b) => !b.popular).map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}</optgroup>
        </select>
      </label>
      <label>
        <span>Account number</span>
        <input inputMode="numeric" maxLength={10} placeholder="10 digits" value={acct}
          onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 10); setAcct(v); setName(null); if (v.length === 10 && bank) setState('resolving') }} />
      </label>
      {state === 'resolving' && <small className="bz-muted">Checking the account…</small>}
      {name && <div className="bz-name"><CheckmarkCircleFilled /> {name}</div>}
      {error && <small className="bz-err">{error}</small>}
      <div className="bz-row">
        <button className="ui-btn" onClick={() => setOpen(false)}>Cancel</button>
        <button className="ui-btn ui-btn--primary" disabled={!name || state === 'connecting'} onClick={connect}>
          {state === 'connecting' ? 'Connecting…' : 'Connect account'}
        </button>
      </div>
      <small className="bz-muted">Payments are processed by Flutterwave. Wanda keeps a small commission on each sale and never holds your money.</small>
    </div>
  )
}
