import { CheckmarkStarburstFilled, CheckmarkCircleFilled, DocumentRegular, ImageAddRegular, AddRegular, DeleteRegular } from '@fluentui/react-icons'

/**
 * "Registered business or brand?" in the listing form. Brands give their CAC number and
 * certificate; once an admin approves, the listing gets a verified brand page with a cover
 * and a priced catalogue.
 */
export default function BrandSection({ brand, setBrand, status, onPickDoc, onPickCover }) {
  const set = (k) => (e) => setBrand((b) => ({ ...b, [k]: e.target.value }))
  const items = brand.catalog?.length ? brand.catalog : [{ name: '', price: '' }]
  const setItem = (i, k, v) => setBrand((b) => ({ ...b, catalog: items.map((it, j) => (j === i ? { ...it, [k]: v } : it)) }))

  const approved = status === 'approved'
  return (
    <div className="bs" id="brand">
      {approved ? (
        <div className="bs-done">
          <CheckmarkStarburstFilled />
          <div><b>Verified brand</b><small>Your brand page is live. Update its cover and catalogue here.</small></div>
        </div>
      ) : (
      <label className="bs-switch">
        <input type="checkbox" checked={brand.isBrand} onChange={(e) => setBrand((b) => ({ ...b, isBrand: e.target.checked }))} />
        <span>
          <b>This is a registered business or brand</b>
          <small>Get a verified brand page with your cover, catalogue and a badge. Needs your CAC registration.</small>
        </span>
      </label>
      )}
      {status === 'pending' && <p className="bs-note">Your CAC details are being reviewed. You'll get a notification.</p>}
      {status === 'rejected' && <p className="bs-note bs-note--warn">We couldn't verify the last details. Check them and submit again.</p>}

      {(brand.isBrand || approved) && (
        <div className="bs-fields">
          {!approved && <>
          <div className="bs-row">
            <label className="lb-label">Type
              <select className="lb-input" value={brand.cacType} onChange={set('cacType')}>
                <option value="RC">RC · Company</option>
                <option value="BN">BN · Business name</option>
                <option value="IT">IT · Trustees</option>
              </select>
            </label>
            <label className="lb-label">CAC number *
              <input className="lb-input" inputMode="numeric" placeholder="e.g. 1234567" value={brand.cacNumber}
                onChange={(e) => setBrand((b) => ({ ...b, cacNumber: e.target.value.replace(/\D/g, '').slice(0, 10) }))} />
            </label>
          </div>
          <label className="bs-file">
            <DocumentRegular />
            <span>{brand.docBusy ? 'Uploading your certificate…' : brand.docUrl ? <><b>Certificate saved</b> · tap to replace</> : 'Upload your CAC certificate (photo or PDF) *'}</span>
            {brand.docUrl && !brand.docBusy && <CheckmarkCircleFilled className="bs-ok" />}
            <input type="file" accept="image/*,application/pdf,.pdf" hidden disabled={brand.docBusy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onPickDoc(f) }} />
          </label>
          </>}
          <label className="bs-file">
            <ImageAddRegular />
            <span>{brand.coverBusy ? 'Uploading your cover…' : brand.coverUrl ? <><b>Cover saved</b> · tap to change</> : 'Brand cover image (wide photo, optional)'}</span>
            {brand.coverUrl && !brand.coverBusy && <img className="bs-cover" src={brand.coverUrl} alt="" />}
            <input type="file" accept="image/*" hidden disabled={brand.coverBusy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onPickCover(f) }} />
          </label>
          <div className="bs-catalog">
            <b>Catalogue with prices</b>
            <small>Customers can pick items and pay you on Wanda.</small>
            {items.map((it, i) => (
              <div className="bs-item" key={i}>
                <input className="lb-input" placeholder="Item" value={it.name} maxLength={60} onChange={(e) => setItem(i, 'name', e.target.value)} />
                <input className="lb-input" placeholder="₦ price" inputMode="numeric" value={it.price} onChange={(e) => setItem(i, 'price', e.target.value.replace(/\D/g, '').slice(0, 8))} />
                <button type="button" className="cv-icon" aria-label="Remove item" onClick={() => setBrand((b) => ({ ...b, catalog: items.filter((_, j) => j !== i) }))}><DeleteRegular /></button>
              </div>
            ))}
            {items.length < 30 && <button type="button" className="ui-btn" onClick={() => setBrand((b) => ({ ...b, catalog: [...items, { name: '', price: '' }] }))}><AddRegular /> Add item</button>}
          </div>
        </div>
      )}
    </div>
  )
}
