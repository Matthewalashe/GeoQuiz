import { useCallback, useEffect, useState } from 'react'
import { adminDevelopers, adminAddDeveloper, adminSetDeveloper, adminDeveloperPayout, adminSetDeveloperActive, cleanCode } from '../../lib/developers.js'
import { toast } from '../../lib/share.js'
import DeveloperPerformance from './DeveloperPerformance.jsx'
import '../developer.css'

const money = (n) => `₦${Number(n || 0).toLocaleString('en-NG', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 })}`

/**
 * Wanda's business developers: who they are, what they brought, what they've earned (their share of what Wanda
 * made), what Wanda has paid them and what's due. Anyone given the Business developer role in Users appears here
 * with a code; others can be added by email or username.
 */
export default function Developers() {
  const [list, setList] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [add, setAdd] = useState({ who: '', code: '', rate: '5' })
  const [link, setLink] = useState({ kind: 'listing', ref: '', code: '' })
  const [pay, setPay] = useState({}) // { [user_id]: { amount, note } }

  const load = useCallback(() => adminDevelopers().then((l) => { setList(l); setErr('') }).catch((e) => { setErr(e.message); setList([]) }), [])
  useEffect(() => { load() }, [load])

  const run = async (fn, done) => {
    setBusy(true)
    try { await fn(); toast(done); await load() } catch (e) { toast(e.message || 'That didn’t work.') }
    setBusy(false)
  }

  if (!list) return <p className="dv-muted">Loading business developers…</p>
  // what a developer earned and was paid, with the payment form: shown inside their card above
  const moneyFor = (id) => {
    const d = list.find((x) => x.user_id === id)
    if (!d) return null
    const p = pay[d.user_id] || { amount: '', note: '' }
    return (
      <div className="dva-dev">
        <div className="dva-head"><b>Earnings and payments</b><span>{d.email} · code {d.code} · {Number(d.rate)}%{d.active ? '' : ' · paused'}</span></div>
        <div className="dva-nums">
          <div><span>Wanda made</span><b>{money(d.wanda_made)}</b></div>
          <div><span>Earned</span><b>{money(d.earned)}</b></div>
          <div><span>Paid</span><b>{money(d.paid)}</b></div>
          <div><span>Due</span><b>{money(d.owed)}</b></div>
        </div>
        {(d.shops.length > 0 || d.events.length > 0) && (
          <ul className="dva-list">
            {d.shops.map((s) => <li key={s.id}><a href={`/business/${s.id}`} target="_blank" rel="noreferrer">{s.name}</a><span>shop · {s.sales} sales · Wanda {money(s.made)}</span></li>)}
            {d.events.map((e) => <li key={e.id}><a href={`/pass/${e.slug}`} target="_blank" rel="noreferrer">{e.title}</a><span>event · {e.tickets} tickets · Wanda {money(e.made)}</span></li>)}
          </ul>
        )}
        <form className="dva-form" onSubmit={(e) => { e.preventDefault(); run(() => adminDeveloperPayout(d.user_id, p.amount, p.note), 'Payment recorded').then(() => setPay({ ...pay, [d.user_id]: { amount: '', note: '' } })) }}>
          <label>Paid (₦)<input type="number" min="1" step="0.01" value={p.amount} onChange={(e) => setPay({ ...pay, [d.user_id]: { ...p, amount: e.target.value } })} required /></label>
          <label>Note<input value={p.note} onChange={(e) => setPay({ ...pay, [d.user_id]: { ...p, note: e.target.value } })} placeholder="e.g. December, bank transfer" /></label>
          <button className="ui-btn ui-btn--primary" disabled={busy}>Record payment</button>
          <button type="button" className="ui-btn" disabled={busy} onClick={() => run(() => adminSetDeveloperActive(d.user_id, !d.active), d.active ? 'Code paused' : 'Code active again')}>{d.active ? 'Pause code' : 'Resume code'}</button>
        </form>
      </div>
    )
  }

  const totals = list.reduce((t, d) => ({ made: t.made + Number(d.wanda_made || 0), owed: t.owed + Number(d.owed || 0), paid: t.paid + Number(d.paid || 0) }), { made: 0, owed: 0, paid: 0 })
  return (
    <div className="dva">
      {err && <p className="dv-muted" role="alert">{err}</p>}
      <section className="dv-card">
        <p className="dv-muted">Business developers earn a share (5% unless set otherwise) of what Wanda makes from the shops and events they bring: Wanda’s cut of shop sales and of tickets sold on Wanda, from the day each was linked to them. Give someone the Business developer role in Users and they appear here with a code, or add them below. They see their earnings in the app under My earnings.</p>
        <div className="dva-nums">
          <div><span>Developers</span><b>{list.length}</b></div>
          <div><span>Wanda made from them</span><b>{money(totals.made)}</b></div>
          <div><span>Paid to them</span><b>{money(totals.paid)}</b></div>
          <div><span>Due to them</span><b>{money(totals.owed)}</b></div>
        </div>
      </section>

      <DeveloperPerformance extra={moneyFor} />

      <section className="dv-card">
        <h3>Add a business developer</h3>
        <form className="dva-form" onSubmit={(e) => { e.preventDefault(); run(() => adminAddDeveloper(add.who, add.code, add.rate), 'Business developer added').then(() => setAdd({ who: '', code: '', rate: '5' })) }}>
          <label>Email or username<input value={add.who} onChange={(e) => setAdd({ ...add, who: e.target.value })} required /></label>
          <label>Code<input value={add.code} onChange={(e) => setAdd({ ...add, code: cleanCode(e.target.value) })} placeholder="TOLU" required minLength={3} /></label>
          <label>Share of what Wanda makes (%)<input type="number" min="0" max="50" step="0.5" value={add.rate} onChange={(e) => setAdd({ ...add, rate: e.target.value })} /></label>
          <button className="ui-btn ui-btn--primary" disabled={busy}>Add</button>
        </form>
      </section>

      <section className="dv-card">
        <h3>Link a shop or event</h3>
        <p className="dv-muted">For one that came through a developer but wasn’t linked. Leave the code empty to unlink.</p>
        <form className="dva-form" onSubmit={(e) => { e.preventDefault(); run(() => adminSetDeveloper(link.kind, link.ref, link.code), link.code ? 'Linked' : 'Unlinked').then(() => setLink({ ...link, ref: '' })) }}>
          <label>What<select value={link.kind} onChange={(e) => setLink({ ...link, kind: e.target.value })}><option value="listing">Shop</option><option value="event">Event</option></select></label>
          <label>{link.kind === 'listing' ? 'Shop id (from /business/…)' : 'Event link name or id (from /pass/…)'}<input value={link.ref} onChange={(e) => setLink({ ...link, ref: e.target.value.trim().replace(/^.*\/(business|pass)\//, '').replace(/[/?#].*$/, '') })} required /></label>
          <label>Developer code<input value={link.code} onChange={(e) => setLink({ ...link, code: cleanCode(e.target.value) })} /></label>
          <button className="ui-btn" disabled={busy}>Save</button>
        </form>
      </section>

    </div>
  )
}
