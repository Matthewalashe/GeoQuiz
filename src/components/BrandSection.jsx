import { CheckmarkStarburstFilled, CheckmarkCircleFilled, DocumentRegular, ImageAddRegular, BuildingRegular, PersonRegular, LockClosedRegular } from '@fluentui/react-icons'

const ID_TYPES = [
  ['nin', 'NIN (National Identity Number)', '11 digits', 'numeric'],
  ['passport', 'International passport', 'e.g. A12345678', 'text'],
  ['drivers_licence', 'Driver’s licence', 'As printed on the licence', 'text'],
  ['voters_card', 'Voter’s card (PVC)', 'VIN on the card', 'text'],
]

/**
 * "Registered business or brand?" in the listing form. A brand is verified by its registration
 * number (RC, BN or IT), checked with the registry, or, if it has none to hand, by the owner's
 * identity (NIN checked instantly; other IDs reviewed by the Wanda team from a photo). The brand gets
 * its own page and a gold mark; products are managed on the shop page.
 */
export default function BrandSection({ brand, setBrand, status, onPickDoc, onPickCover }) {
  const set = (k) => (e) => setBrand((b) => ({ ...b, [k]: e.target.value }))
  const approved = status === 'approved'
  const byId = brand.method === 'identity'
  const idType = ID_TYPES.find((t) => t[0] === brand.idType) || ID_TYPES[0]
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
            <b>This is a brand</b>
            <small>Get your own brand page and the gold mark. We verify it with your registration number or, if you don’t have one, your ID.</small>
          </span>
        </label>
      )}
      {status === 'pending' && <p className="bs-note">We’re checking your details. You’ll get a notification.</p>}
      {status === 'rejected' && <p className="bs-note bs-note--warn">We couldn’t verify the last details. Check them and try again.</p>}

      {(brand.isBrand || approved) && (
        <div className="bs-fields">
          {!approved && <>
            <div className="bs-methods" role="radiogroup" aria-label="How should we verify your brand?">
              <button type="button" role="radio" aria-checked={!byId} className={!byId ? 'on' : ''} onClick={() => setBrand((b) => ({ ...b, method: 'registration' }))}>
                <BuildingRegular /><span><b>Registration number</b><small>RC, BN or IT. Checked with the registry in seconds.</small></span>
              </button>
              <button type="button" role="radio" aria-checked={byId} className={byId ? 'on' : ''} onClick={() => setBrand((b) => ({ ...b, method: 'identity' }))}>
                <PersonRegular /><span><b>No registration yet</b><small>Verify with your NIN, passport or another ID.</small></span>
              </button>
            </div>

            {!byId ? (
              <>
                <div className="bs-row">
                  <label className="lb-label">Type
                    <select className="lb-input" value={brand.cacType} onChange={set('cacType')}>
                      <option value="RC">RC · Company</option>
                      <option value="BN">BN · Business name</option>
                      <option value="IT">IT · Trustees</option>
                    </select>
                  </label>
                  <label className="lb-label">Registration number *
                    <input className="lb-input" inputMode="numeric" placeholder="e.g. 1234567" value={brand.cacNumber}
                      onChange={(e) => setBrand((b) => ({ ...b, cacNumber: e.target.value.replace(/\D/g, '').slice(0, 10) }))} />
                  </label>
                </div>
                <label className="bs-file">
                  <DocumentRegular />
                  <span>{brand.docBusy ? 'Uploading…' : brand.docUrl ? <><b>Certificate added</b> · tap to replace</> : 'Certificate (optional): helps if the registry check needs a person to confirm'}</span>
                  {brand.docUrl && !brand.docBusy && <CheckmarkCircleFilled className="bs-ok" />}
                  <input type="file" accept="image/*,application/pdf,.pdf" hidden disabled={brand.docBusy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onPickDoc(f) }} />
                </label>
              </>
            ) : (
              <>
                <div className="bs-row">
                  <label className="lb-label">ID *
                    <select className="lb-input" value={brand.idType} onChange={(e) => setBrand((b) => ({ ...b, idType: e.target.value, idNumber: '' }))}>
                      {ID_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </label>
                  <label className="lb-label">Number *
                    <input className="lb-input" inputMode={idType[3]} autoComplete="off" placeholder={idType[2]} value={brand.idNumber}
                      onChange={(e) => setBrand((b) => ({ ...b, idNumber: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 23) }))} />
                  </label>
                </div>
                <label className="bs-file">
                  <ImageAddRegular />
                  <span>{brand.docBusy ? 'Uploading…' : brand.docUrl ? <><b>Photo of your ID added</b> · tap to replace</> : 'A clear photo of the ID *'}</span>
                  {brand.docUrl && !brand.docBusy && <CheckmarkCircleFilled className="bs-ok" />}
                  <input type="file" accept="image/*,application/pdf,.pdf" hidden disabled={brand.docBusy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onPickDoc(f) }} />
                </label>
                <p className="bs-private"><LockClosedRegular /> Private. Only the Wanda team can see the photo, and we keep just the last 4 digits of the number. The name on the ID should match your name on Wanda.</p>
              </>
            )}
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
