import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  DismissRegular, ChevronLeftRegular, ChevronRightRegular, CommentRegular, OpenRegular, SendRegular,
  CheckmarkRegular, ImageRegular, DocumentRegular,
} from '@fluentui/react-icons'
import { supabase } from '../../lib/supabase.js'
import { img, isImageUrl } from '../../lib/imageOptimizer.js'
import { isPrivateDoc, openPrivateDoc } from '../../lib/upload.js'
import { createNotification } from '../../lib/push.js'
import './listing-review.css'

// private certificates open through a short-lived link (the tab opens first so it isn't blocked)
async function openDoc(value) {
  if (!isPrivateDoc(value)) { window.open(value, '_blank', 'noopener'); return }
  const tab = window.open('', '_blank')
  try { const url = await openPrivateDoc(value); if (tab) tab.location.href = url; else window.location.href = url }
  catch (e) { tab?.close(); window.alert(e.message) }
}

const list = (v) => (Array.isArray(v) ? v : []).filter((x) => x !== '' && x != null)
const when = (d) => (d ? new Date(d).toLocaleString('en-NG', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '')
const naira = (n) => `₦${Number(n || 0).toLocaleString('en-NG')}`
const filled = (v) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0) && !(typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0)
const label = (k) => k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())

// what each section shows; anything not named here appears under "Everything else"
const SECTIONS = [
  { id: 'photos', title: 'Photos', keys: ['logo_url', 'cover_url', 'photos'] },
  { id: 'about', title: 'About', keys: ['name', 'listing_type', 'category', 'subcategory', 'trade', 'experience_years', 'price_range', 'description', 'products', 'service_areas', 'made_in_nigeria'] },
  { id: 'location', title: 'Location', keys: ['area', 'address', 'lat', 'lng'] },
  { id: 'contact', title: 'Contact', keys: ['phone', 'whatsapp', 'email', 'website', 'instagram', 'hours'] },
  { id: 'catalogue', title: 'Catalogue', keys: ['catalog'] },
  { id: 'brand', title: 'Registration', keys: ['brand_status', 'brand_method', 'brand_id_type', 'cac_number', 'cac_doc_url', 'brand_slug', 'verified_brand'] },
]
const HIDDEN = new Set(['id', 'submitted_by', 'owner'])
const SECTION_TITLES = { ...Object.fromEntries(SECTIONS.map((s) => [s.id, s.title])), general: 'General', other: 'Everything else' }

function Value({ k, v }) {
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  if (/_(at|until)$/.test(k) && typeof v === 'string') return when(v)
  if (typeof v === 'string' && /^https?:\/\//.test(v)) {
    return isImageUrl(v) ? <a href={v} target="_blank" rel="noopener noreferrer"><img className="lr-thumb" src={img(v, 160)} alt="" /></a>
      : <a href={v} target="_blank" rel="noopener noreferrer">{v}</a>
  }
  if (Array.isArray(v) && v.every((x) => typeof x !== 'object')) return v.join(', ')
  if (typeof v === 'object') return <pre className="lr-json">{JSON.stringify(v, null, 2)}</pre>
  return String(v)
}

function Row({ k, title, children }) {
  return <div className="lr-row"><dt>{title || label(k)}</dt><dd>{children}</dd></div>
}

/**
 * CMS: one listing, opened in full. Every photo large, every field, the catalogue, the papers,
 * who sent it, and the team's comments (any of which can go to the owner).
 */
export default function ListingReview({ listing: l, onClose, onApprove, onReject, busy }) {
  const [owner, setOwner] = useState(null)
  const [notes, setNotes] = useState(null)
  const [people, setPeople] = useState({})
  const [section, setSection] = useState('general')
  const [text, setText] = useState('')
  const [toOwner, setToOwner] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [view, setView] = useState(null) // index into pics

  const pics = useMemo(() => [[l.cover_url, 'Cover'], [l.logo_url, 'Logo'], ...list(l.photos).map((u) => [u, 'Photo']), ...list(l.catalog).flatMap((c) => [c?.image, ...list(c?.images)].filter((u, i, a) => a.indexOf(u) === i).map((u) => [u, 'Product']))]
    .filter(([u]) => typeof u === 'string' && isImageUrl(u)).map(([url, tag]) => ({ url, tag })), [l])

  const loadNotes = useCallback(async () => {
    const { data, error: e } = await supabase.from('listing_review_notes').select('*').eq('listing_id', l.id).order('created_at', { ascending: true })
    if (e) { setNotes([]); if (/listing_review_notes/.test(e.message)) setError('Run supabase/update-2026-12-08-listing-review.sql to switch comments on.'); return }
    setNotes(data || [])
    const ids = [...new Set((data || []).map((n) => n.author_id))]
    if (ids.length) {
      const { data: ps } = await supabase.from('profiles').select('id, username, full_name').in('id', ids)
      setPeople(Object.fromEntries((ps || []).map((p) => [p.id, p])))
    }
  }, [l.id])

  useEffect(() => {
    let live = true
    if (l.submitted_by) supabase.from('profiles').select('*').eq('id', l.submitted_by).maybeSingle().then(({ data }) => { if (live) setOwner(data || null) })
    Promise.resolve().then(() => { if (live) loadNotes() })
    return () => { live = false }
  }, [l.submitted_by, loadNotes])

  // Esc closes the picture, then the panel; arrows move through the pictures
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { if (view !== null) setView(null); else onClose() }
      if (view !== null && e.key === 'ArrowRight') setView((i) => (i + 1) % pics.length)
      if (view !== null && e.key === 'ArrowLeft') setView((i) => (i - 1 + pics.length) % pics.length)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view, pics.length, onClose])

  const comment = (id) => { setSection(id); document.getElementById('lr-note')?.focus() }

  async function addNote() {
    const body = text.trim()
    if (!body) return
    setSaving(true); setError('')
    const shared = toOwner && !!l.submitted_by
    const { error: e } = await supabase.from('listing_review_notes').insert({ listing_id: l.id, section, body, shared })
    if (e) { setError(e.message); setSaving(false); return }
    if (shared) {
      try {
        await createNotification(l.submitted_by, {
          type: 'listing', title: `About ${l.name}`, body: `${SECTION_TITLES[section]}: ${body}`.slice(0, 300),
          link: `/list-your-business/form?edit=${l.id}`,
        })
      } catch { setError('Comment saved, but it couldn’t be sent to the owner. Try again.') }
    }
    setText(''); setToOwner(false); setSaving(false)
    loadNotes()
  }

  const shown = new Set(SECTIONS.flatMap((s) => s.keys))
  const rest = Object.keys(l).filter((k) => !shown.has(k) && !HIDDEN.has(k) && filled(l[k])).sort()
  const notesFor = (id) => (notes || []).filter((n) => n.section === id).length
  const head = (id, title, extra) => (
    <header className="lr-sec-head">
      <h3>{title}</h3>
      {extra}
      <button type="button" className="lr-comment" onClick={() => comment(id)}><CommentRegular />{notesFor(id) ? notesFor(id) : 'Comment'}</button>
    </header>
  )
  const rows = (keys) => keys.filter((k) => filled(l[k])).map((k) => <Row key={k} k={k}><Value k={k} v={l[k]} /></Row>)

  return (
    <div className="lr-overlay" role="dialog" aria-modal="true" aria-label={`Review ${l.name}`}>
      <div className="lr">
        <header className="lr-top">
          {l.logo_url && isImageUrl(l.logo_url) ? <img className="lr-logo" src={img(l.logo_url, 120)} alt="" /> : <span className="lr-logo lr-logo--empty"><ImageRegular /></span>}
          <div className="lr-title">
            <h2>{l.name || 'Untitled listing'}</h2>
            <p>{[l.listing_type === 'handyman' ? 'Artisan' : 'Business', l.category, l.area].filter(Boolean).join(' · ')}</p>
          </div>
          <span className={`admin-badge admin-badge-${l.status}`}>{l.status}</span>
          <button type="button" className="lr-x" onClick={onClose} aria-label="Close"><DismissRegular /></button>
        </header>

        <div className="lr-body">
          <main className="lr-main">
            <section className="lr-sec">
              {head('photos', `Photos (${pics.length})`)}
              {pics.length === 0 ? <p className="lr-empty">No photos.</p> : (
                <div className="lr-gallery">
                  {pics.map((p, i) => (
                    <button key={`${p.url}-${i}`} type="button" onClick={() => setView(i)} className={p.tag === 'Cover' ? 'lr-wide' : ''}>
                      <img src={img(p.url, 600)} alt="" loading="lazy" />
                      <small>{p.tag}</small>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="lr-sec">
              {head('about', 'About')}
              <dl className="lr-dl">
                {rows(['name', 'listing_type', 'category', 'subcategory', 'trade', 'experience_years', 'price_range', 'made_in_nigeria'])}
                {list(l.products).length > 0 && <Row k="products" title="Products and services"><ul className="lr-list">{list(l.products).map((p) => <li key={p}>{p}</li>)}</ul></Row>}
                {list(l.service_areas).length > 0 && <Row k="service_areas"><ul className="lr-list">{list(l.service_areas).map((p) => <li key={p}>{p}</li>)}</ul></Row>}
              </dl>
              {l.description && <div className="lr-text"><b>Description</b><p>{l.description}</p></div>}
            </section>

            <section className="lr-sec">
              {head('location', 'Location', Number.isFinite(Number(l.lat)) && l.lat !== null && (
                <a className="lr-ext" href={`https://www.google.com/maps?q=${l.lat},${l.lng}`} target="_blank" rel="noopener noreferrer">Open map <OpenRegular /></a>
              ))}
              <dl className="lr-dl">{rows(['area', 'address', 'lat', 'lng'])}</dl>
            </section>

            <section className="lr-sec">
              {head('contact', 'Contact and hours')}
              <dl className="lr-dl">
                {rows(['phone', 'whatsapp', 'email'])}
                {l.website && <Row k="website"><a href={/^https?:/.test(l.website) ? l.website : `https://${l.website}`} target="_blank" rel="noopener noreferrer">{l.website}</a></Row>}
                {l.instagram && <Row k="instagram"><a href={`https://instagram.com/${String(l.instagram).replace(/^@/, '')}`} target="_blank" rel="noopener noreferrer">{l.instagram}</a></Row>}
                {rows(['hours'])}
              </dl>
            </section>

            {list(l.catalog).length > 0 && (
              <section className="lr-sec">
                {head('catalogue', `Catalogue (${list(l.catalog).length})`)}
                <div className="lr-products">
                  {list(l.catalog).map((c, i) => (
                    <article key={c.id || i} className="lr-product">
                      {isImageUrl(c.image) ? <button type="button" onClick={() => setView(pics.findIndex((p) => p.tag === 'Product' && p.url === c.image))}><img src={img(c.image, 300)} alt="" loading="lazy" /></button> : <span className="lr-product-none"><ImageRegular /></span>}
                      <div>
                        <b>{c.name || 'Unnamed'}</b>
                        {list(c.images).length > 1 && <small>{list(c.images).length} photos</small>}
                        <span>{Number(c.price) > 0 ? naira(c.price) : 'No price'}</span>
                        {c.description && <p>{c.description}</p>}
                        {Object.entries(c).filter(([k, v]) => !['id', 'name', 'price', 'image', 'images', 'description'].includes(k) && filled(v)).map(([k, v]) => <small key={k}>{label(k)}: {typeof v === 'object' ? JSON.stringify(v) : String(v)}</small>)}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {['brand_status', 'cac_number', 'cac_doc_url', 'brand_method'].some((k) => filled(l[k])) && (
              <section className="lr-sec">
                {head('brand', 'Registration')}
                <dl className="lr-dl">
                  {rows(['brand_status', 'brand_method', 'brand_id_type', 'cac_number', 'brand_slug', 'verified_brand'])}
                  {l.cac_doc_url && <Row k="cac_doc_url" title="Document"><button type="button" className="lr-ext" onClick={() => openDoc(l.cac_doc_url)}><DocumentRegular /> Open document</button></Row>}
                </dl>
              </section>
            )}

            {rest.length > 0 && (
              <section className="lr-sec">
                {head('other', 'Everything else')}
                <dl className="lr-dl">{rest.map((k) => <Row key={k} k={k}><Value k={k} v={l[k]} /></Row>)}</dl>
              </section>
            )}
          </main>

          <aside className="lr-side">
            <section className="lr-card">
              <h3>Sent by</h3>
              {owner ? (
                <dl className="lr-dl lr-dl--tight">
                  <Row k="n" title="Name">{owner.full_name || 'Not given'}</Row>
                  {owner.username && <Row k="u" title="Username">@{owner.username}</Row>}
                  {owner.email && <Row k="e" title="Email">{owner.email}</Row>}
                  {owner.created_at && <Row k="j" title="Joined">{when(owner.created_at)}</Row>}
                </dl>
              ) : <p className="lr-empty">{l.submitted_by ? 'Loading…' : 'Unknown'}</p>}
              <dl className="lr-dl lr-dl--tight">
                <Row k="s" title="Sent">{when(l.created_at)}</Row>
                {l.updated_at && <Row k="up" title="Updated">{when(l.updated_at)}</Row>}
              </dl>
            </section>

            <section className="lr-card lr-notes">
              <h3>Comments</h3>
              {notes === null ? <p className="lr-empty">Loading…</p> : notes.length === 0 ? <p className="lr-empty">No comments yet.</p> : (
                <ol>
                  {notes.map((n) => (
                    <li key={n.id}>
                      <div className="lr-note-meta"><b>{people[n.author_id]?.full_name || people[n.author_id]?.username || 'Team'}</b><span>{SECTION_TITLES[n.section] || n.section}</span>{n.shared && <span className="lr-shared"><SendRegular /> Owner</span>}</div>
                      <p>{n.body}</p>
                      <small>{when(n.created_at)}</small>
                    </li>
                  ))}
                </ol>
              )}
              <div className="lr-compose">
                <select value={section} onChange={(e) => setSection(e.target.value)} aria-label="About">
                  {Object.entries(SECTION_TITLES).map(([id, t]) => <option key={id} value={id}>{t}</option>)}
                </select>
                <textarea id="lr-note" rows={3} maxLength={1000} placeholder="Write a comment" value={text} onChange={(e) => setText(e.target.value)} />
                {l.submitted_by && <label className="lr-check"><input type="checkbox" checked={toOwner} onChange={(e) => setToOwner(e.target.checked)} /> Send to owner</label>}
                {error && <p className="lr-err">{error}</p>}
                <button type="button" className="admin-btn admin-btn-primary" disabled={saving || !text.trim()} onClick={addNote}>{saving ? 'Saving…' : toOwner ? 'Comment and send' : 'Comment'}</button>
              </div>
            </section>
          </aside>
        </div>

        {l.status === 'pending' && (onApprove || onReject) && (
          <footer className="lr-foot">
            {onReject && <button type="button" className="admin-btn admin-btn-danger" disabled={busy} onClick={() => onReject(l)}>Reject</button>}
            {onApprove && <button type="button" className="admin-btn admin-btn-primary" disabled={busy} onClick={() => onApprove(l)}><CheckmarkRegular /> Approve</button>}
          </footer>
        )}
      </div>

      {view !== null && pics[view] && (
        <div className="lr-viewer" onClick={() => setView(null)}>
          <img src={pics[view].url} alt="" onClick={(e) => e.stopPropagation()} />
          {pics.length > 1 && <>
            <button type="button" className="lr-prev" aria-label="Previous" onClick={(e) => { e.stopPropagation(); setView((i) => (i - 1 + pics.length) % pics.length) }}><ChevronLeftRegular /></button>
            <button type="button" className="lr-next" aria-label="Next" onClick={(e) => { e.stopPropagation(); setView((i) => (i + 1) % pics.length) }}><ChevronRightRegular /></button>
          </>}
          <span className="lr-count">{view + 1} / {pics.length}</span>
          <button type="button" className="lr-x lr-viewer-x" aria-label="Close" onClick={() => setView(null)}><DismissRegular /></button>
        </div>
      )}
    </div>
  )
}
