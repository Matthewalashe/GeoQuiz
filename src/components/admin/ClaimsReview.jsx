import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { img } from '../../lib/imageOptimizer.js'
import { isPrivateDoc, openPrivateDoc } from '../../lib/upload.js'

const FILTERS = [
  { id: 'pending', label: 'Waiting' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
]
const METHOD = { document: 'Document', storefront: 'Storefront photo', website: 'Website or page' }

async function openProof(value) {
  if (!isPrivateDoc(value)) { window.open(value, '_blank', 'noopener'); return }
  const tab = window.open('', '_blank')
  try { const url = await openPrivateDoc(value); if (tab) tab.location.href = url; else window.location.href = url }
  catch (e) { tab?.close(); window.alert(e.message) }
}

/**
 * CMS → Claims. People who run a listed place ask to manage it ("Own this business?").
 * Check the proof (call the number on the place if unsure), then approve: the place becomes their
 * shop, keeping its photos, pin and details, and the old link forwards to it.
 */
export default function ClaimsReview({ onToast }) {
  const [filter, setFilter] = useState('pending')
  const [rows, setRows] = useState(null)
  const [notes, setNotes] = useState({})
  const [busy, setBusy] = useState(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('place_claims').select('*').eq('status', filter).order('created_at', { ascending: false }).limit(100)
    if (error) {
      onToast?.(/relation|does not exist/i.test(error.message) ? 'Run supabase/update-2026-10-18.sql to switch claims on.' : error.message, 'error')
      setRows([])
      return
    }
    const placeIds = [...new Set((data || []).map((c) => c.place_id))]
    const userIds = [...new Set((data || []).map((c) => c.user_id))]
    const [{ data: places }, { data: people }] = await Promise.all([
      placeIds.length ? supabase.from('cms_listings').select('id, name, area, phone, photos, status').in('id', placeIds) : { data: [] },
      userIds.length ? supabase.from('profiles').select('id, username, full_name').in('id', userIds) : { data: [] },
    ])
    const P = Object.fromEntries((places || []).map((p) => [p.id, p]))
    const U = Object.fromEntries((people || []).map((p) => [p.id, p]))
    setRows((data || []).map((c) => ({ ...c, place: P[c.place_id], who: U[c.user_id] })))
  }, [filter, onToast])

  useEffect(() => { load() }, [load]) // eslint-disable-line react-hooks/set-state-in-effect -- state is set only after the request resolves

  async function review(c, decision) {
    if (decision === 'rejected' && !notes[c.id] && !window.confirm('Reject without a note? Adding a reason helps them try again.')) return
    setBusy(c.id)
    const { data, error } = await supabase.rpc('place_claim_review', { p_claim: c.id, p_decision: decision, p_note: notes[c.id] || null })
    setBusy(null)
    if (error || !data?.success) {
      onToast?.(error?.message || { not_allowed: 'Only admins can review claims.', already_claimed: 'Someone already manages this place.', not_pending: 'This claim was already handled.' }[data?.reason] || 'That didn’t work.', 'error')
      return
    }
    onToast?.(decision === 'approved' ? `${c.place?.name || 'The place'} now belongs to ${c.full_name}` : 'Claim rejected', 'success')
    load()
  }

  return (
    <div className="br">
      <p className="br-hint">Check the proof matches the place. If unsure, call the number on the place or the claimant before approving. Approval turns the place into their shop.</p>
      <div className="br-tabs" role="tablist">
        {FILTERS.map((f) => (
          <button key={f.id} role="tab" aria-selected={filter === f.id} className={filter === f.id ? 'on' : ''} onClick={() => { setRows(null); setFilter(f.id) }}>{f.label}</button>
        ))}
      </div>
      {rows === null ? <p className="br-hint">Loading…</p>
        : rows.length === 0 ? <p className="br-hint">Nothing here.</p>
          : (
            <div className="br-list">
              {rows.map((c) => (
                <article className="admin-card br-card" key={c.id}>
                  <header>
                    {c.place?.photos?.[0] ? <img src={img(c.place.photos[0], 96)} alt="" /> : <span className="br-logo">{c.place?.name?.[0] || '?'}</span>}
                    <div>
                      <b>{c.place?.name || c.place_id}</b>
                      <small>{[c.place?.area, c.place?.phone && `place phone ${c.place.phone}`].filter(Boolean).join(' · ')}</small>
                    </div>
                    <a href={`/explore/${c.place_id}`} target="_blank" rel="noreferrer" className="admin-btn">Open place</a>
                  </header>
                  <dl>
                    <div><dt>Claimant</dt><dd>{c.full_name} <small>({c.role}{c.who ? `, @${c.who.username || c.who.full_name}` : ''})</small></dd></div>
                    <div><dt>Contact</dt><dd>{[c.phone, c.email].filter(Boolean).join(' · ') || 'None'}</dd></div>
                    <div><dt>Proof</dt><dd>{METHOD[c.method] || c.method}{c.proof_url && <> · <button type="button" className="admin-btn" onClick={() => openProof(c.proof_url)}>Open</button></>}</dd></div>
                    {c.note && <div><dt>Note</dt><dd>{c.note}</dd></div>}
                    <div><dt>Sent</dt><dd>{new Date(c.created_at).toLocaleString('en-NG')}</dd></div>
                    {c.review_note && <div><dt>Review</dt><dd>{c.review_note}</dd></div>}
                    {c.listing_id && <div><dt>Shop</dt><dd><a href={`/business/${c.listing_id}`} target="_blank" rel="noreferrer">Open shop</a></dd></div>}
                  </dl>
                  {filter === 'pending' && (
                    <footer>
                      <label>Note
                        <input value={notes[c.id] || ''} placeholder="Optional, sent to them" onChange={(e) => setNotes((n) => ({ ...n, [c.id]: e.target.value }))} />
                      </label>
                      <button className="admin-btn" disabled={busy === c.id} onClick={() => review(c, 'rejected')}>Reject</button>
                      <button className="admin-btn admin-btn-primary" disabled={busy === c.id} onClick={() => review(c, 'approved')}>Approve</button>
                    </footer>
                  )}
                </article>
              ))}
            </div>
          )}
    </div>
  )
}
