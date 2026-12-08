import { useEffect, useState } from 'react'
import { AddRegular, ImageAddRegular, EditRegular, DeleteRegular } from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { uploadPostImage } from '../lib/sellerPosts.js'
import { img, isImageUrl } from '../lib/imageOptimizer.js'
import { toast } from '../lib/share.js'
import { naira } from '../lib/plans.js'
import { trackFeature } from '../lib/analytics.js'
import './catalog.css'

const MAX_ITEMS = 60
// the product being added or changed is kept on this device, so a phone that reloads the page doesn't lose it
const draftKey = (listingId) => `wanda_product_draft_${listingId}`
const readDraft = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null') } catch { return null } }
const forgetDraft = (k) => { try { localStorage.removeItem(k) } catch { /* storage blocked */ } }
const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`

/** Add or change one product: photo, name, price, description, in stock. */
function ProductForm({ item, userId, onSave, onCancel, draft }) {
  const [f, setF] = useState(() => {
    const d = readDraft(draft)
    if (d && d.for === (item?.id || 'new') && d.f) return d.f
    return { name: '', description: '', in_stock: true, ...item, price: item?.price ? String(item.price) : '' }
  })
  const [start] = useState(() => JSON.stringify(f))
  // only once something's been typed or picked
  useEffect(() => { if (JSON.stringify(f) !== start) try { localStorage.setItem(draft, JSON.stringify({ for: item?.id || 'new', f })) } catch { /* storage full or blocked */ } }, [draft, item?.id, f, start])
  const [busy, setBusy] = useState(false)
  async function pick(file) {
    if (!file) return
    setBusy(true)
    try { setF((p) => ({ ...p, image: undefined })); const url = await uploadPostImage(userId, file); setF((p) => ({ ...p, image: url })) } catch (e) { toast(e.message) }
    setBusy(false)
  }
  function submit(e) {
    e.preventDefault()
    if (!f.name.trim()) return toast('Give the product a name')
    if (!(Number(f.price) > 0)) return toast('Add a price')
    if (!isImageUrl(f.image)) return toast('Add a photo of the product')
    onSave({ id: f.id || newId(), name: f.name.trim().slice(0, 80), price: Math.round(Number(f.price)), image: f.image, description: f.description.trim().slice(0, 400), in_stock: f.in_stock !== false, ...(Array.isArray(f.images) && f.images.length ? { images: f.images } : {}) })
  }
  return (
    <form className="cm-form" onSubmit={submit}>
      <label className={`cm-photo ${f.image ? 'has' : ''}`}>
        {isImageUrl(f.image) ? <img src={img(f.image, 400)} alt="" /> : <span><ImageAddRegular />{busy ? 'Uploading…' : 'Add a photo'}</span>}
        <input type="file" accept="image/*" hidden disabled={busy} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; pick(file) }} />
      </label>
      <div className="cm-fields">
        <label><span>Product name</span><input maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Handmade leather tote" /></label>
        <label><span>Price (₦)</span><input inputMode="numeric" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value.replace(/\D/g, '').slice(0, 9) })} placeholder="25000" /></label>
        <label><span>Description (optional)</span><textarea rows={3} maxLength={400} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Materials, sizes, colours, how long it takes" /></label>
        <label className="cm-stock"><input type="checkbox" checked={f.in_stock !== false} onChange={(e) => setF({ ...f, in_stock: e.target.checked })} /> In stock</label>
        <div className="cm-actions">
          <button type="button" className="ui-btn ui-btn--ghost" onClick={() => { forgetDraft(draft); onCancel() }}>Cancel</button>
          <button className="ui-btn ui-btn--primary" disabled={busy}>{item?.id ? 'Save product' : 'Add product'}</button>
        </div>
      </div>
    </form>
  )
}

/**
 * The owner's catalogue: products with photos and prices, shown on the shop page and in the
 * Marketplace. Saved straight to the listing (catalog).
 */
export default function CatalogManager({ listing, userId, onChange }) {
  const items = Array.isArray(listing.catalog) ? listing.catalog.filter((c) => c?.name) : []
  const draft = draftKey(listing.id)
  // an item, or 'new'; a form left open before the page reloaded comes back
  const [editing, setEditing] = useState(() => {
    const d = readDraft(draft)
    if (!d) return null
    if (d.for === 'new') return 'new'
    const it = items.find((x) => x.id === d.for)
    return it || null
  })
  // the Marketplace card's "Add a product" opens the form here
  useEffect(() => {
    const open = () => setEditing((e) => e || 'new')
    window.addEventListener('wanda:add-product', open)
    return () => window.removeEventListener('wanda:add-product', open)
  }, [])
  async function save(next, msg) {
    const { error } = await supabase.from('business_listings').update({ catalog: next }).eq('id', listing.id)
    if (error) { toast('That didn’t save. Try again.'); return false }
    onChange({ catalog: next }); toast(msg)
    return true
  }
  async function upsert(item) {
    const exists = items.some((x) => x.id === item.id)
    const next = exists ? items.map((x) => (x.id === item.id ? item : x)) : [item, ...items]
    if (await save(next, exists ? 'Product updated' : 'Product added')) { forgetDraft(draft); setEditing(null); trackFeature('catalog.save', { id: listing.id }) }
  }
  async function remove(item) {
    if (!window.confirm(`Remove ${item.name}?`)) return
    save(items.filter((x) => x !== item), 'Product removed')
  }
  return (
    <section className="cm" id="catalogue" aria-label="Your products">
      <div className="cm-head">
        <div><b>Your products</b><small>{items.length ? `${items.length} in your catalogue · shown here and in the Marketplace` : 'Add what you sell, with a photo and price. They show here and in the Marketplace.'}</small></div>
        {editing !== 'new' && items.length < MAX_ITEMS && <button type="button" className="ui-btn ui-btn--soft" onClick={() => setEditing('new')}><AddRegular /> Add a product</button>}
      </div>
      {editing === 'new' && <ProductForm draft={draft} item={null} userId={userId} onSave={upsert} onCancel={() => setEditing(null)} />}
      {items.length > 0 && (
        <ul className="cm-list">
          {items.map((it, i) => (
            editing?.id && editing.id === it.id ? (
              <li key={it.id || i} className="cm-editing"><ProductForm draft={draft} item={it} userId={userId} onSave={upsert} onCancel={() => setEditing(null)} /></li>
            ) : (
              <li key={it.id || i} className={it.in_stock === false ? 'out' : ''}>
                <span className="cm-thumb">{isImageUrl(it.image) ? <img src={img(it.image, 160)} alt="" loading="lazy" /> : <ImageAddRegular />}</span>
                <span className="cm-text"><b>{it.name}</b><small>{it.price ? naira(it.price) : 'No price'}{it.in_stock === false ? ' · out of stock' : ''}{!isImageUrl(it.image) ? ' · needs a photo' : ''}</small></span>
                <button type="button" className="cm-icon" aria-label={`Edit ${it.name}`} onClick={() => setEditing({ ...it, id: it.id || newId() })}><EditRegular /></button>
                <button type="button" className="cm-icon" aria-label={`Remove ${it.name}`} onClick={() => remove(it)}><DeleteRegular /></button>
              </li>
            )
          ))}
        </ul>
      )}
    </section>
  )
}
