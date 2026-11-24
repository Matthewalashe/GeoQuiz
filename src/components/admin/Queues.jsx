import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import './UsageAnalytics.css'

const fmt = (n) => `₦${Number(n || 0).toLocaleString('en-NG')}`
const when = (t) => (t ? new Date(t).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' }) : '')
const ID_NAMES = { nin: 'NIN', drivers_licence: 'Driver’s licence', passport: 'Passport' }
const needsSql = (e, fn) => (new RegExp(fn).test(e.message) ? 'Run supabase/update-2026-11-24-pricing.sql first.' : e.message)

/**
 * CMS → Verification: businesses that paid for the verified badge, with the RC/BN number or the owner's
 * ID to check. Approve puts the badge on for what they paid; reject refunds the wallet. The full ID number
 * shows only while the check is pending.
 */
export function Verifications() {
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(null)
  const [notes, setNotes] = useState({})
  const load = useCallback(() => supabase.rpc('list_verifications').then(({ data, error }) => {
    if (error) setErr(needsSql(error, 'list_verifications')); else { setErr(null); setRows(data || []) }
  }), [])
  useEffect(() => { load() }, [load])

  async function decide(r, approve) {
    if (!approve && !notes[r.id]?.trim() && !window.confirm('Reject without a reason? The owner sees “The details didn’t check out.”')) return
    setBusy(r.id)
    const { error } = await supabase.rpc('review_verification', { p_request: r.id, p_approve: approve, p_note: notes[r.id] || null })
    setBusy(null)
    if (error) { setErr(error.message); return }
    load()
  }

  if (err) return <div className="ua"><div className="ua-setup">{err}</div></div>
  if (!rows) return <div className="ua"><p className="ua-empty">Loading…</p></div>
  const pending = rows.filter((r) => r.status === 'pending')
  return (
    <div className="ua">
      <header className="ua-head"><div><h2>Verification</h2><p>Check each number against the official record, then approve or reject. Rejecting refunds the business in full.</p></div></header>
      <section className="ua-card ua-wide">
        <h3>Waiting <span>{pending.length}</span></h3>
        {!pending.length && <p className="ua-empty">Nothing to check.</p>}
        <div className="qb-list">
          {pending.map((r) => (
            <div key={r.id} className="qv-row">
              <div>
                <b>{r.listing_name}</b>
                <small>{[r.category, r.area, r.owner_name && `owner ${r.owner_name}`].filter(Boolean).join(' · ')} · paid {fmt(r.paid_naira)} on {when(r.created_at)}</small>
                <p className="qv-num">{r.method === 'registration' ? <>{r.reg_type} <b>{r.reg_number}</b></> : <>{ID_NAMES[r.id_type] || r.id_type} <b>{r.id_number}</b></>}</p>
                <input placeholder="Reason, if rejecting (the owner sees this)" value={notes[r.id] || ''} onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))} />
              </div>
              <div className="qv-act">
                <button className="qv-ok" disabled={busy === r.id} onClick={() => decide(r, true)}>Approve</button>
                <button disabled={busy === r.id} onClick={() => decide(r, false)}>Reject and refund</button>
              </div>
            </div>
          ))}
        </div>
      </section>
      {rows.some((r) => r.status !== 'pending') && (
        <section className="ua-card ua-wide">
          <h3>Decided in the last 30 days</h3>
          <div className="qb-list">
            {rows.filter((r) => r.status !== 'pending').map((r) => (
              <div key={r.id} className="qb-row"><span><b>{r.listing_name}</b><small>{r.status === 'approved' ? 'Approved' : `Rejected${r.note ? `: ${r.note}` : ''}`} · {when(r.decided_at)} · {r.method === 'registration' ? `${r.reg_type} ${r.reg_number}` : `${ID_NAMES[r.id_type]} ending ${r.id_last4}`}</small></span></div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

const PKG = { social: 'Social media boost', social_plus: 'Social media boost Plus' }
const STATES = [['new', 'New'], ['running', 'Running'], ['done', 'Done']]

/**
 * CMS → Social ads: shops and events that booked a social media boost. Make the ads, set them running,
 * and when they end write a short report (it goes to the owner). Refund if it can't be run.
 */
export function Promos() {
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(null)
  const [reports, setReports] = useState({})
  const load = useCallback(() => supabase.rpc('list_promos').then(({ data, error }) => {
    if (error) setErr(needsSql(error, 'list_promos')); else { setErr(null); setRows(data || []) }
  }), [])
  useEffect(() => { load() }, [load])

  async function set(r, status) {
    if (status === 'refunded' && !window.confirm(`Refund ${fmt(r.paid_naira)} to ${r.owner_name || 'the owner'}?`)) return
    if (status === 'done' && !reports[r.id]?.trim() && !window.confirm('Finish without a report? The owner gets a plain “finished” note.')) return
    setBusy(r.id)
    const { error } = await supabase.rpc('set_promo', { p_id: r.id, p_status: status, p_report: reports[r.id] || null })
    setBusy(null)
    if (error) { setErr(error.message); return }
    load()
  }

  if (err) return <div className="ua"><div className="ua-setup">{err}</div></div>
  if (!rows) return <div className="ua"><p className="ua-empty">Loading…</p></div>
  const open = rows.filter((r) => r.status === 'new' || r.status === 'running')
  return (
    <div className="ua">
      <header className="ua-head"><div><h2>Social ads</h2><p>Ads we run for shops and events. Start within one working day of booking; at least the ad budget shown goes on ad space.</p></div></header>
      <section className="ua-card ua-wide">
        <h3>To run <span>{open.length}</span></h3>
        {!open.length && <p className="ua-empty">No ads to run.</p>}
        <div className="qb-list">
          {open.map((r) => (
            <div key={r.id} className="qv-row">
              <div>
                <b><a href={r.link} target="_blank" rel="noopener noreferrer">{r.name}</a> <small>({r.kind === 'event' ? 'event' : 'shop'})</small></b>
                <small>{PKG[r.package]} × {r.weeks} {r.weeks === 1 ? 'week' : 'weeks'} · paid {fmt(r.paid_naira)} · ad budget at least {fmt(r.ad_budget)} · booked {when(r.created_at)}</small>
                <small>{[r.owner_name, r.owner_phone].filter(Boolean).join(' · ')}</small>
                {r.note && <p className="qv-note">“{r.note}”</p>}
                <input placeholder="Report for the owner when it ends (people reached, clicks, what ran)" value={reports[r.id] ?? r.report ?? ''} onChange={(e) => setReports((n) => ({ ...n, [r.id]: e.target.value }))} />
              </div>
              <div className="qv-act">
                {STATES.filter(([k]) => k !== r.status && k !== 'new').map(([k, l]) => (
                  <button key={k} className={k === 'running' || k === 'done' ? 'qv-ok' : ''} disabled={busy === r.id} onClick={() => set(r, k)}>{k === 'running' ? 'Mark running' : `Mark ${l.toLowerCase()}`}</button>
                ))}
                <button disabled={busy === r.id} onClick={() => set(r, 'refunded')}>Refund</button>
              </div>
            </div>
          ))}
        </div>
      </section>
      {rows.some((r) => r.status === 'done' || r.status === 'refunded') && (
        <section className="ua-card ua-wide">
          <h3>Finished</h3>
          <div className="qb-list">
            {rows.filter((r) => r.status === 'done' || r.status === 'refunded').map((r) => (
              <div key={r.id} className="qb-row"><span><b>{r.name}</b><small>{r.status === 'refunded' ? 'Refunded' : 'Done'} · {PKG[r.package]} × {r.weeks} · {fmt(r.paid_naira)}{r.report ? ` · ${r.report}` : ''}</small></span></div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
