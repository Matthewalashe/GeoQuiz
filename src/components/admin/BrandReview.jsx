import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { img, isImageUrl } from '../../lib/imageOptimizer.js'
import { isPrivateDoc, openPrivateDoc } from '../../lib/upload.js'

// private certificates open through a 10-minute link (the tab opens first so it isn't blocked)
async function openDoc(value) {
  const tab = window.open('', '_blank')
  try { const url = await openPrivateDoc(value); if (tab) tab.location.href = url; else window.location.href = url }
  catch (e) { tab?.close(); window.alert(e.message) }
}

const FILTERS = [
  { id: 'pending', label: 'Waiting' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
]

const CAC_KIND = { RC: 'Company', BN: 'Business name', IT: 'Trustees' }
const slugOf = (name) => String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

/**
 * CMS → Brands. Owners who say they're a registered business send their CAC number and
 * certificate; check it on the CAC public search, then approve (verified brand page) or reject.
 */
export default function BrandReview({ onToast }) {
  const [filter, setFilter] = useState('pending')
  const [rows, setRows] = useState(null)
  const [slugs, setSlugs] = useState({})
  const [busy, setBusy] = useState(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('business_listings')
      .select('*')
      .eq('brand_status', filter)
      .order('updated_at', { ascending: false })
    if (error) {
      onToast?.(/brand_status/.test(error.message) ? 'Run supabase/business-plans.sql to switch brands on.' : error.message, 'error')
      setRows([])
      return
    }
    const owners = [...new Set((data || []).map((l) => l.submitted_by).filter(Boolean))]
    const { data: people } = owners.length
      ? await supabase.from('profiles').select('id, username, full_name').in('id', owners)
      : { data: [] }
    const byId = Object.fromEntries((people || []).map((p) => [p.id, p]))
    setRows((data || []).map((l) => ({ ...l, owner: byId[l.submitted_by] })))
  }, [filter, onToast])

  useEffect(() => { load() }, [load]) // eslint-disable-line react-hooks/set-state-in-effect -- state is set only after the request resolves

  async function review(l, approve) {
    if (!approve && !window.confirm(`Reject ${l.name}? The owner is told to check their details and try again.`)) return
    setBusy(l.id)
    const { data, error } = await supabase.rpc('review_brand', { p_listing: l.id, p_approve: approve, p_slug: slugs[l.id] || null })
    setBusy(null)
    if (error || !data?.success) { onToast?.(error?.message || 'That listing no longer exists.', 'error'); return }
    onToast?.(approve ? `${l.name} is live at /brand/${data.slug}` : `${l.name} rejected`, 'success')
    load()
  }

  return (
    <div className="br">
      <p className="br-hint">Check each CAC number on the <a href="https://search.cac.gov.ng" target="_blank" rel="noreferrer">CAC public search</a> before approving. Approved brands get a verified badge and a page at /brand/name.</p>
      <div className="br-tabs" role="tablist">
        {FILTERS.map((f) => (
          <button key={f.id} role="tab" aria-selected={filter === f.id} className={filter === f.id ? 'on' : ''} onClick={() => { setRows(null); setFilter(f.id) }}>{f.label}</button>
        ))}
      </div>

      {rows === null ? <p className="admin-empty">Loading…</p>
        : rows.length === 0 ? <p className="admin-empty">{filter === 'pending' ? 'No brands waiting for review.' : 'Nothing here yet.'}</p>
          : (
            <div className="br-list">
              {rows.map((l) => {
                const m = String(l.cac_number || '').match(/^(RC|BN|IT)?(\d+)$/)
                const isPdf = /\.pdf($|\?)/i.test(l.cac_doc_url || '')
                return (
                  <article className="admin-card br-card" key={l.id}>
                    <header>
                      {isImageUrl(l.logo_url) ? <img src={img(l.logo_url, 96)} alt="" /> : <span className="br-logo">{l.name?.[0]}</span>}
                      <div>
                        <b>{l.name}</b>
                        <small>{[l.category, l.area].filter(Boolean).join(' · ')}{l.owner && ` · by @${l.owner.username || l.owner.full_name}`}</small>
                      </div>
                      <a href={`/business/${l.id}`} target="_blank" rel="noreferrer" className="admin-btn">Open shop</a>
                    </header>
                    <dl>
                      <div><dt>CAC</dt><dd>{m ? <>{m[1] || 'RC'} {m[2]} <small>({CAC_KIND[m[1] || 'RC']})</small></> : l.cac_number || 'Not given'}</dd></div>
                      <div><dt>Certificate</dt><dd>{!l.cac_doc_url ? 'Not uploaded' : isPrivateDoc(l.cac_doc_url)
                        ? <button type="button" className="admin-btn" onClick={() => openDoc(l.cac_doc_url)}>Open {isPdf ? 'PDF' : 'certificate'} (private)</button>
                        : <a href={l.cac_doc_url} target="_blank" rel="noreferrer">Open {isPdf ? 'PDF' : 'image'}</a>}</dd></div>
                      {l.brand_slug && <div><dt>Page</dt><dd><a href={`/brand/${l.brand_slug}`} target="_blank" rel="noreferrer">/brand/{l.brand_slug}</a></dd></div>}
                    </dl>
                    {l.cac_doc_url && !isPdf && !isPrivateDoc(l.cac_doc_url) && <a href={l.cac_doc_url} target="_blank" rel="noreferrer"><img className="br-doc" src={img(l.cac_doc_url, 640)} alt={`CAC certificate for ${l.name}`} /></a>}
                    {filter !== 'approved' ? (
                      <footer>
                        <label>/brand/
                          <input value={slugs[l.id] ?? slugOf(l.name)} onChange={(e) => setSlugs((s) => ({ ...s, [l.id]: slugOf(e.target.value) }))} />
                        </label>
                        <button className="admin-btn" disabled={busy === l.id} onClick={() => review(l, false)}>Reject</button>
                        <button className="admin-btn admin-btn-primary" disabled={busy === l.id} onClick={() => review(l, true)}>Approve</button>
                      </footer>
                    ) : (
                      <footer><button className="admin-btn" disabled={busy === l.id} onClick={() => review(l, false)}>Remove verification</button></footer>
                    )}
                  </article>
                )
              })}
            </div>
          )}
    </div>
  )
}
