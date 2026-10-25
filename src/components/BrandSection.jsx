import { CheckmarkStarburstFilled, CheckmarkCircleFilled, DocumentRegular, ImageAddRegular } from '@fluentui/react-icons'

/**
 * "Registered business or brand?" in the listing form. Brands give their CAC number and
 * certificate; once an admin approves, the listing gets its own brand page with a cover (products
 * are managed on the shop page: CatalogManager).
 */
export default function BrandSection({ brand, setBrand, status, onPickDoc, onPickCover }) {
  const set = (k) => (e) => setBrand((b) => ({ ...b, [k]: e.target.value }))

  const approved = status === 'approved'
  return (
    <div className="bs" id="brand">
      {approved ? (
        <div className="bs-done">
          <CheckmarkStarburstFilled />
          <div><b>Your brand page is live</b><small>Update its cover here. Manage your products from your shop page.</small></div>
        </div>
      ) : (
      <label className="bs-switch">
        <input type="checkbox" checked={brand.isBrand} onChange={(e) => setBrand((b) => ({ ...b, isBrand: e.target.checked }))} />
        <span>
          <b>This is a registered business or brand</b>
          <small>Get your own brand page with a cover photo. Needs your CAC registration.</small>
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
        </div>
      )}
    </div>
  )
}
