import { useEffect, useState } from 'react'
import { ArrowDownloadRegular, ShareRegular } from '@fluentui/react-icons'
import { shopCard, shopUrl } from '../lib/shopCard.js'
import { shareLink, toast } from '../lib/share.js'
import { trackFeature } from '../lib/analytics.js'

/** For shop owners: their "We're on Wanda" card to download and share. */
export default function ShopCard({ listing, photos, verified }) {
  const [preview, setPreview] = useState(null)
  const [blob, setBlob] = useState(null)
  // redraw only when what's on the card changes
  const key = JSON.stringify([listing.id, listing.name, listing.logo_url, listing.description, listing.area, listing.category, listing.subcategory, (photos || [])[0], verified])
  useEffect(() => {
    let live = true, url = null
    shopCard(listing, { photos, verified }).then((b) => {
      if (!live || !b) return
      url = URL.createObjectURL(b)
      setBlob(b); setPreview(url)
    }).catch(() => {})
    return () => { live = false; if (url) URL.revokeObjectURL(url) }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  const file = () => new File([blob], `${(listing.name || 'shop').replace(/[^\w]+/g, '-').toLowerCase()}-on-wanda.png`, { type: 'image/png' })
  function download() {
    if (!blob) return
    trackFeature('shop.card_download')
    const a = Object.assign(document.createElement('a'), { href: preview, download: file().name })
    document.body.appendChild(a); a.click(); a.remove()
    toast('Saved. Post it on your status and pages.')
  }
  async function share() {
    trackFeature('shop.card_share')
    const text = `We’re on Wanda! Find ${listing.name} there: ${shopUrl(listing)}`
    try {
      if (blob && navigator.canShare?.({ files: [file()] })) { await navigator.share({ files: [file()], title: `${listing.name} on Wanda`, text }); return }
    } catch (e) { if (e?.name === 'AbortError') return }
    shareLink({ title: `${listing.name} on Wanda`, text, url: shopUrl(listing) })
  }
  return (
    <section className="bz-card sc" aria-label="Your shop card">
      <div className="sc-head">
        <b>Your shop card</b>
        <span>Share it on WhatsApp, Instagram and your flyers so customers find you on Wanda.</span>
      </div>
      <div className="sc-preview">{preview ? <img src={preview} alt={`${listing.name} shop card`} /> : <div className="sc-skel" aria-busy="true" />}</div>
      <div className="sc-actions">
        <button type="button" className="ui-btn" onClick={download} disabled={!blob}><ArrowDownloadRegular /> Download</button>
        <button type="button" className="ui-btn ui-btn--primary" onClick={share} disabled={!blob}><ShareRegular /> Share</button>
      </div>
    </section>
  )
}
