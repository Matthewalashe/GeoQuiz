import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'

const FILTERS = [
  { id: 'pending', label: 'Waiting' },
  { id: 'paid', label: 'Paid' },
  { id: 'rejected', label: 'Rejected' },
]
const DID = { game: 'played', rsvp: 'RSVP’d', purchase: 'bought', visit: 'planned a visit', update: 'posted', event: 'made an event' }
const naira = (n) => `₦${Number(n || 0).toLocaleString('en-NG')}`

/**
 * CMS → Gift withdrawals. Inaugural members who brought 10 active friends ask for their gift by
 * bank transfer. Check the friends look real (different people, real activity), send the money
 * from the bank, then mark it paid. Rejecting puts the money back in their wallet.
 */
export default function GiftWithdrawals({ onToast }) {
  const [filter, setFilter] = useState('pending')
  const [all, setAll] = useState(null)
  const [notes, setNotes] = useState({})
  const [busy, setBusy] = useState(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_gift_withdrawals')
    if (error) {
      onToast?.(/function|does not exist/i.test(error.message) ? 'Run supabase/update-2026-12-17-gift-withdrawals.sql to switch this on.' : error.message, 'error')
      setAll([])
      return
    }
    setAll(Array.isArray(data) ? data : [])
  }, [onToast])

  useEffect(() => { load() }, [load]) // eslint-disable-line react-hooks/set-state-in-effect -- state is set only after the request resolves

  async function decide(w, status) {
    if (status === 'paid' && !window.confirm(`Have you sent ${naira(w.naira)} to ${w.account_name} (${w.bank_name} ${w.account_number})?`)) return
    if (status === 'rejected' && !notes[w.id] && !window.confirm('Reject without a note? The money goes back to their wallet.')) return
    setBusy(w.id)
    const { data, error } = await supabase.rpc('admin_decide_gift_withdrawal', { p_id: w.id, p_status: status, p_note: notes[w.id] || null })
    setBusy(null)
    if (error || !data?.success) { onToast?.(error?.message || data?.reason || 'That didn’t work.', 'error'); return }
    onToast?.(status === 'paid' ? `Marked paid: ${w.name}` : `Rejected: ${naira(w.naira)} is back in ${w.name}’s wallet`, 'success')
    load()
  }

  const rows = (all || []).filter((w) => w.status === filter)
  return (
    <div className="br">
      <p className="br-hint">Check the 10 friends are real people who used Wanda. Send the money from the bank, then mark it paid.</p>
      <div className="br-tabs" role="tablist">
        {FILTERS.map((f) => (
          <button key={f.id} role="tab" aria-selected={filter === f.id} className={filter === f.id ? 'on' : ''} onClick={() => setFilter(f.id)}>
            {f.label}{all ? ` (${all.filter((w) => w.status === f.id).length})` : ''}
          </button>
        ))}
      </div>
      {all === null ? <p className="br-hint">Loading…</p>
        : rows.length === 0 ? <p className="br-hint">Nothing here.</p>
          : (
            <div className="br-list">
              {rows.map((w) => (
                <article className="admin-card br-card" key={w.id}>
                  <header>
                    <span className="br-logo">{(w.name || '?')[0]}</span>
                    <div>
                      <b>{w.name} · {naira(w.naira)}</b>
                      <small>{[w.username && `@${w.username}`, w.email].filter(Boolean).join(' · ')}</small>
                    </div>
                    <a href={`/profile/${w.user_id}`} target="_blank" rel="noreferrer" className="admin-btn">Profile</a>
                  </header>
                  <dl>
                    <div><dt>Bank</dt><dd>{w.bank_name} · {w.account_number} · {w.account_name}</dd></div>
                    <div><dt>Gift</dt><dd>{naira(w.gift)}{w.gift !== w.naira ? ` (${naira(w.naira)} left in the wallet)` : ''}</dd></div>
                    <div><dt>Asked</dt><dd>{new Date(w.created_at).toLocaleString('en-NG')}</dd></div>
                    <div><dt>Friends</dt><dd>
                      {(w.friends || []).length === 0 ? 'None' : (
                        <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>
                          {w.friends.map((f, i) => (
                            <li key={i}>
                              {f.name}{f.username ? ` (@${f.username})` : ''} · joined {new Date(f.joined).toLocaleDateString('en-NG')} · {f.active
                                ? Object.entries(f.did || {}).filter(([, v]) => v).map(([k]) => DID[k] || k).join(', ')
                                : 'not active yet'}
                            </li>
                          ))}
                        </ul>
                      )}
                    </dd></div>
                    {w.note && <div><dt>Note</dt><dd>{w.note}</dd></div>}
                    {w.decided_at && <div><dt>Done</dt><dd>{new Date(w.decided_at).toLocaleString('en-NG')}</dd></div>}
                  </dl>
                  {filter === 'pending' && (
                    <footer>
                      <label>Note
                        <input value={notes[w.id] || ''} placeholder="Optional, sent to them" onChange={(e) => setNotes((n) => ({ ...n, [w.id]: e.target.value }))} />
                      </label>
                      <button className="admin-btn" disabled={busy === w.id} onClick={() => decide(w, 'rejected')}>Reject</button>
                      <button className="admin-btn admin-btn-primary" disabled={busy === w.id} onClick={() => decide(w, 'paid')}>Mark paid</button>
                    </footer>
                  )}
                </article>
              ))}
            </div>
          )}
    </div>
  )
}
