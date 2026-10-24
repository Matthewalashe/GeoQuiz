import { useEffect, useState } from 'react'
import { BuildingBankRegular, CheckmarkCircleFilled } from '@fluentui/react-icons'
import { getPayoutBanks, checkPayoutAccount, connectEventPayout } from '../lib/events.js'
import { trackFeature } from '../lib/analytics.js'
import './event.css'

/**
 * Where an organiser's ticket money goes. Connected once, used for all their events:
 * Flutterwave pays each sale into this account and Wanda keeps its commission.
 */
export default function EventPayoutSetup({ payout, commission = 5, onConnected }) {
  const [open, setOpen] = useState(!payout)
  const [banks, setBanks] = useState([])
  const [bank, setBank] = useState('')
  const [acct, setAcct] = useState('')
  const [name, setName] = useState(null)
  const [state, setState] = useState('idle') // idle | resolving | connecting
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!open || banks.length) return
    let live = true
    getPayoutBanks().then((b) => { if (live) setBanks(b) }).catch((e) => { if (live) setError(e.message) })
    return () => { live = false }
  }, [open, banks.length])

  useEffect(() => {
    if (!bank || acct.length !== 10) return
    let live = true
    checkPayoutAccount(bank, acct)
      .then((r) => { if (live) { setName(r.account_name); setError(null); setState('idle') } })
      .catch((e) => { if (live) { setName(null); setError(e.message); setState('idle') } })
    return () => { live = false }
  }, [bank, acct])

  async function connect() {
    setState('connecting'); setError(null)
    try {
      const r = await connectEventPayout(bank, acct)
      trackFeature('event.payouts_connected')
      onConnected?.({ bank_name: r.bank_name, account_last4: r.account_last4, account_name: r.account_name, percentage_charge: r.commission })
      setOpen(false)
    } catch (e) {
      setError(e.message)
    }
    setState('idle')
  }

  if (payout && !open) {
    return (
      <div className="epo epo--done">
        <CheckmarkCircleFilled className="epo-ok" />
        <span>
          <b>Ticket money goes to {payout.bank_name || 'your bank'} ····{payout.account_last4}</b>
          <small>{payout.account_name}. Wanda keeps {Number(payout.percentage_charge)}% of each sale; Flutterwave pays the rest to you.</small>
        </span>
        <button type="button" className="ui-btn" onClick={() => setOpen(true)}>Change</button>
      </div>
    )
  }

  return (
    <div className="epo">
      <div className="epo-head"><BuildingBankRegular /><span><b>Where should we pay you?</b><small>Ticket sales settle straight into this account through Flutterwave, usually the next working day. Wanda keeps {commission}%.</small></span></div>
      <label className="epo-field">
        <span>Bank</span>
        <select value={bank} onChange={(e) => { setBank(e.target.value); setName(null); if (acct.length === 10) setState('resolving') }}>
          <option value="">{banks.length ? 'Choose your bank' : error ? 'Banks unavailable' : 'Loading banks…'}</option>
          <optgroup label="Popular">{banks.filter((b) => b.popular).map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}</optgroup>
          <optgroup label="All banks">{banks.filter((b) => !b.popular).map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}</optgroup>
        </select>
      </label>
      <label className="epo-field">
        <span>Account number</span>
        <input inputMode="numeric" maxLength={10} placeholder="10 digits" value={acct}
          onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 10); setAcct(v); setName(null); if (v.length === 10 && bank) setState('resolving') }} />
      </label>
      {state === 'resolving' && <small className="epo-muted">Checking the account…</small>}
      {name && <div className="epo-name"><CheckmarkCircleFilled /> {name}</div>}
      {error && <small className="epo-err">{error}</small>}
      <div className="epo-row">
        {payout && <button type="button" className="ui-btn" onClick={() => setOpen(false)}>Cancel</button>}
        <button type="button" className="ui-btn ui-btn--primary" disabled={!name || state === 'connecting'} onClick={connect}>
          {state === 'connecting' ? 'Connecting…' : 'Connect account'}
        </button>
      </div>
    </div>
  )
}
