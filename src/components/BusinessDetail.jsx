import { useParams, useNavigate, Link } from 'react-router-dom'
import { goBack } from '../lib/nav.js'
import { trackFeature } from '../lib/analytics.js'
import { img, isImageUrl } from '../lib/imageOptimizer.js'
import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase.js'
import { parseStringArray } from '../lib/cms.js'
import { getOrCreateConversation } from '../lib/messaging.js'
import { getLevel, getLevelTitle, getCurrentLeague } from '../engine/xp.js'
import Gallery from './Gallery.jsx'
import PhotoGallery, { FullscreenViewer } from './PhotoGallery.jsx'
import { ListingPostFeed } from './SellerPosts.jsx'
import PayBusiness from './PayBusiness.jsx'
import PayoutSetup from './PayoutSetup.jsx'
import ShopPlan from './ShopPlan.jsx'
import { ShopProgress } from './ProfileProgress.jsx'
import CatalogManager from './CatalogManager.jsx'
import PlaceTile from './PlaceTile.jsx'
import ProductPhotos from './ProductPhotos.jsx'
import { photosOf } from '../lib/completeness.js'
import { businessKind } from '../lib/places.js'
import './catalog.css'
import { isLive, isVerified, naira } from '../lib/plans.js'
import { shareLink } from '../lib/share.js'
import { EmptyState, Segmented } from './ui/index.jsx'
import {
  ArrowLeftRegular, ShareRegular, CheckmarkCircleFilled, CheckmarkStarburstFilled,
  ChevronRightRegular, EditRegular, ChatRegular,
  LocationRegular, StarFilled, ClockRegular, PaymentRegular, DirectionsRegular, GlobeRegular, CameraRegular,
} from '@fluentui/react-icons'
import { PlaceActions, InfoRow, MiniMap, OpenNow } from './PlaceParts.jsx'
import { openStatus } from '../lib/hours.js'
import ShopCard from './ShopCard.jsx'
import MarketNudge from './MarketNudge.jsx'
import SEO from './SEO.jsx'
import { shopSeo } from '../lib/seoData.js'
import './business.css'

/**
 * Business page. Routed at /business/:id, and at /brand/:slug for verified brands (which get a
 * cover, their logo and a priced catalogue). It used to open as an overlay in the 3D game too
 * of the paused game by passing `id` and `onBack`.
 * Contact order: Message on Wanda first, Pay when the business takes payments, then the
 * phone, WhatsApp and directions as secondary options.
 */
/** Wide screens (the two-column page): address, hours and map move to the side column. */
function useWide(q = '(min-width: 1100px)') {
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const on = () => setWide(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [q])
  return wide
}

export default function BusinessDetail({ id: idProp, onBack } = {}) {
  const params = useParams()
  const slug = idProp ? null : params.slug
  const id = idProp ?? params.id
  const navigate = useNavigate()
  const wide = useWide()
  const back = () => (onBack ? onBack() : goBack(navigate, '/explore'))
  const [listing, setListing] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [session, setSession] = useState(null)
  const [fullscreenIdx, setFullscreenIdx] = useState(null)
  const [detailTab, setDetailTab] = useState('about')
  const [msgLoading, setMsgLoading] = useState(false)
  const [ownerProfile, setOwnerProfile] = useState(null)
  // ?buy=<product id> (from the Marketplace) opens payment with that product picked
  const [buyId] = useState(() => new URLSearchParams(window.location.search).get('buy'))
  const [paying, setPaying] = useState(() => !!new URLSearchParams(window.location.search).get('buy'))
  const currentUserId = session?.user?.id || null

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data: { session: s } }) => setSession(s))
  }, [])

  useEffect(() => {
    let live = true
    async function load() {
      try {
        if (!supabase) throw new Error('Service unavailable.')
        const q = supabase.from('business_listings').select('*')
        const { data, error: fetchErr } = await (slug ? q.eq('brand_slug', slug).eq('verified_brand', true) : q.eq('id', id)).single()
        if (fetchErr) throw fetchErr
        data.photos = parseStringArray(data.photos)
        data.products = parseStringArray(data.products)
        data.service_areas = parseStringArray(data.service_areas)
        if (!live) return
        setListing(data)
        setError(null)
        if (data.submitted_by) {
          supabase.from('profiles').select('username, full_name, avatar_url, level, total_xp, role').eq('id', data.submitted_by).single()
            .then(({ data: prof }) => { if (live && prof) setOwnerProfile(prof) })
        }
      } catch (err) {
        if (live) setError(err.message || 'Failed to load business.')
      }
      if (live) setLoading(false)
    }
    load()
    return () => { live = false }
  }, [id, slug])

  function handleShare() {
    if (!listing) return
    trackFeature('business.share', { id: listing.id })
    // the public link (with a rich preview), never an overlay URL
    const path = listing.verified_brand && listing.brand_slug ? `/brand/${listing.brand_slug}` : `/business/${listing.id}`
    shareLink({ title: listing.name, text: listing.description ? listing.description.slice(0, 140) : `${listing.name} on Wanda`, url: window.location.origin + path })
  }

  async function handleDM() {
    trackFeature('business.message', { id: listing?.id })
    if (!currentUserId) {
      navigate('/auth?redirect=' + encodeURIComponent(window.location.pathname))
      return
    }
    if (!listing?.submitted_by) return
    setMsgLoading(true)
    try {
      const { conversation } = await getOrCreateConversation(currentUserId, listing.submitted_by)
      if (conversation) navigate(`/messages/${conversation.id}`)
    } catch (e) {
      console.error('DM error:', e)
    }
    setMsgLoading(false)
  }

  if (loading) {
    return (
      <section className="ld-page" aria-busy="true">
        <div className="bz-skel bz-skel-hero" />
        <div className="ld-content">
          <div className="bz-skel" style={{ width: '30%', height: 12 }} />
          <div className="bz-skel" style={{ width: '70%', height: 26, marginTop: 10 }} />
          <div className="bz-skel" style={{ width: '50%', height: 14, marginTop: 10 }} />
          <div className="bz-skel" style={{ height: 48, marginTop: 20, borderRadius: 999 }} />
        </div>
      </section>
    )
  }

  if (error || !listing) {
    return (
      <EmptyState noIndex mark title="We couldn't find this business" action={<button className="ui-btn ui-btn--primary" onClick={back}>Go back</button>}>
        It may have been removed or the link is wrong.
      </EmptyState>
    )
  }

  const isOwnerView = !!currentUserId && currentUserId === listing.submitted_by
  if (!isOwnerView && !isLive(listing)) {
    return (
      <EmptyState mark title={`${listing.name} isn't open on Wanda right now`} action={<button className="ui-btn ui-btn--primary" onClick={back}>Go back</button>}>
        It may still be waiting for review. Try again later, or explore similar places.
      </EmptyState>
    )
  }

  const photos = (Array.isArray(listing.photos) ? listing.photos : []).filter(isImageUrl)
  const hasLogo = isImageUrl(listing.logo_url)
  const viewerPhotos = [...photos, ...(hasLogo ? [listing.logo_url] : [])]

  const isBrand = !!listing.verified_brand && !!listing.brand_slug && isVerified(listing) // the brand page comes with the paid plan
  const catalog = (Array.isArray(listing.catalog) ? listing.catalog : []).filter((c) => c?.name)
  const off = (c) => c.in_stock === false || (!listing?.accepts_payments && !canMessage)
  const forSale = catalog.filter((c) => c.in_stock !== false && Number(c.price) > 0)
  const cover = isBrand ? (listing.cover_url || photos[0]) : null
  const openPay = () => { trackFeature('business.pay_open', { id: listing.id }); setPaying(true) }
  const isOwner = !!currentUserId && currentUserId === listing.submitted_by
  const canMessage = !!listing.submitted_by
  // a business shows its website quietly in its details, like a profile link, never as a big button:
  // customers buy and talk on Wanda. Only shops Wanda's team listed keep a Website button.
  const seeded = ['admin', 'moderator'].includes(ownerProfile?.role)
  const websiteButton = seeded ? listing.website : null
  const hasPin = Number.isFinite(+listing.lat) && +listing.lat !== 0
  const mapsUrl = hasPin
    ? `https://www.google.com/maps/dir/?api=1&destination=${listing.lat},${listing.lng}`
    : listing.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${listing.address} ${listing.area || ''}`)}` : null
  const level = ownerProfile ? (ownerProfile.level || getLevel(ownerProfile.total_xp || 0)) : null
  const kind = businessKind(listing)
  // the area once, even when the street address already ends with it
  const fullAddress = listing.address && listing.area && listing.address.toLowerCase().includes(listing.area.toLowerCase()) ? listing.address : [listing.address, listing.area].filter(Boolean).join(', ')
  const price = /[0-9A-Za-z]/.test(listing.price_range || '') ? listing.price_range : null

  // address, hours, links and the map: in Overview on phones, in the side column on wide screens
  const contact = (
    <>
      <div className="pl-info">
        {fullAddress && <InfoRow icon={<LocationRegular />} copy={fullAddress}>{fullAddress}</InfoRow>}
        {listing.hours && <InfoRow icon={<ClockRegular />} sub={listing.hours}><OpenNow hours={listing.hours} />{!openStatus(listing.hours) && listing.hours}</InfoRow>}
        {listing.website && <InfoRow icon={<GlobeRegular />} href={listing.website}>{listing.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}</InfoRow>}
        {listing.instagram && <InfoRow icon={<CameraRegular />} href={`https://instagram.com/${listing.instagram.replace('@', '')}`}>@{listing.instagram.replace('@', '')}</InfoRow>}
      </div>

      {hasPin && <MiniMap lat={listing.lat} lng={listing.lng} href={mapsUrl} label="Get directions" />}
    </>
  )

  return (
    <section className="ld-page bz-page pl-page">
      <SEO {...shopSeo(listing, photos)} />
      {fullscreenIdx !== null && viewerPhotos.length > 0 && (
        <FullscreenViewer images={viewerPhotos} startIndex={fullscreenIdx} onClose={() => setFullscreenIdx(null)} />
      )}
      {paying && listing.accepts_payments && <PayBusiness listing={forSale.length ? { ...listing, products: forSale } : listing} initialItem={catalog.find((c) => c.id === buyId)?.name} signedIn={!!currentUserId} onMessage={canMessage ? handleDM : null} onClose={() => setPaying(false)} />}

      {/* Brands: a cover. Others: their photos, or a plain header when there are none yet */}
      <div className={`ld-hero ${isBrand ? 'bz-cover' : photos.length ? '' : 'bz-cover bz-cover--logo'}`}>
        {isBrand ? (
          cover ? <img src={img(cover, 1280)} alt={listing.name} className="bz-cover-img" fetchPriority="high" /> : hasLogo ? <div className="bz-logohero" aria-hidden="true" /> : <div className="bz-cover-img bz-cover-blank" />
        ) : photos.length > 0 ? (
          <PhotoGallery photos={photos} name={listing.name} onPhotoClick={(i) => setFullscreenIdx(i)} />
        ) : (
          // no photos yet: a plain charcoal header (their logo sits on it below)
          hasLogo
            ? <div className="bz-logohero" aria-hidden="true" />
            : <div className="bz-logohero bz-logohero--plain" aria-hidden="true"><span>{(listing.name || '?').trim().charAt(0).toUpperCase()}</span></div>
        )}
        <div className="ld-hero-overlay">
          <button className="ld-back-btn" onClick={back} aria-label="Back"><ArrowLeftRegular fontSize={20} /></button>
          <div className="ld-hero-actions">
            <button className="ld-icon-btn" onClick={handleShare} aria-label="Share"><ShareRegular fontSize={18} /></button>
          </div>
        </div>
      </div>

      <div className="ld-content pl-body">
        <header className={`pl-head ${hasLogo || isBrand ? 'has-logo' : ''}`}>
          {(hasLogo || isBrand) && (
            <button type="button" className="pl-logo" onClick={() => hasLogo && setFullscreenIdx(viewerPhotos.length - 1)} aria-label="Logo">
              {hasLogo ? <img src={img(listing.logo_url, 200)} alt="" /> : <span>{(listing.name || '?').trim().charAt(0).toUpperCase()}</span>}
            </button>
          )}
          <h1>{listing.name}{isVerified(listing) && <CheckmarkStarburstFilled className="bz-verified" aria-label="Verified business" />}</h1>
          <p className="pl-meta">
            {listing.rating > 0 && <span className="pl-stars"><StarFilled /> {Number(listing.rating).toFixed(1)}</span>}
            <span>{kind}</span>
            {listing.area && <span>{listing.area}</span>}
            {price && <span>{price}</span>}
          </p>
          <p className="pl-meta"><OpenNow hours={listing.hours} /></p>
          <div className="pl-badges">
            {canMessage && !isBrand && <span className="pl-badge"><CheckmarkCircleFilled /> Claimed</span>}
            {listing.made_in_nigeria && <span className="ng-mark"><i aria-hidden="true" />Made in Nigeria</span>}
            {listing.accepts_payments && <span className="pl-badge gold"><PaymentRegular /> Pays on Wanda</span>}
          </div>
        </header>


        {/* phones: one column in the order below (--o); wide screens: products and the tabs left, contact right */}
        <aside className="pl-side">
        {!isOwner && (
          <>
            <div className="pl-o" style={{ '--o': 1 }}>
            <div className="pl-cta">
              {canMessage && <button className="ui-btn ui-btn--primary" onClick={handleDM} disabled={msgLoading}><ChatRegular /> {msgLoading ? 'Opening…' : 'Message'}</button>}
              {listing.accepts_payments && <button className="ui-btn ui-btn--gold" onClick={openPay}><PaymentRegular /> Pay</button>}
            </div>
            </div>
            <div className="pl-o" style={{ '--o': 2 }}>
            <PlaceActions items={[
              mapsUrl && { icon: <DirectionsRegular />, label: 'Directions', href: mapsUrl, onClick: () => trackFeature('business.directions', { id: listing.id }) },
              websiteButton && { icon: <GlobeRegular />, label: 'Website', href: websiteButton },
              { icon: <ShareRegular />, label: 'Share', onClick: handleShare },
            ]} />
            </div>
          </>
        )}
        {wide && <div className="pl-o bz-contact" style={{ '--o': 7 }}>{contact}</div>}
        </aside>

        <div className="pl-main">
        {isOwner && (
          <div className="bz-owner pl-o" style={{ '--o': 3 }}>
            <MarketNudge listing={listing} onChange={(patch) => setListing((l) => ({ ...l, ...patch }))} />
            <ShopProgress listing={listing} />
            <button className="ui-btn" onClick={() => navigate(`/list-your-business/form?edit=${listing.id}`)}><EditRegular /> Edit listing</button>
            <ShopCard listing={listing} photos={photos} verified={isVerified(listing)} />
            <ShopPlan listing={listing} onChange={(patch) => setListing((l) => ({ ...l, ...patch }))} />
            <CatalogManager listing={listing} userId={currentUserId} onChange={(patch) => setListing((l) => ({ ...l, ...patch }))} />
            <div id="payouts" className="bz-anchor"><PayoutSetup listingId={listing.id} accepting={listing.accepts_payments} onConnected={() => setListing((l) => ({ ...l, accepts_payments: true }))} /></div>
          </div>
        )}

        {!isOwner && catalog.length > 0 && (
          <section className="pg pl-o" style={{ '--o': 4 }} id="catalogue" aria-label="Products">
            <div className="pg-head"><h3>Products</h3><small>{listing.accepts_payments ? 'Tap to buy on Wanda' : canMessage ? 'Tap to ask about it' : ''}</small></div>
            <div className="pg-grid">
              {catalog.map((c, i) => (
                <div key={c.id || i} role="button" tabIndex={off(c) ? -1 : 0} aria-disabled={off(c)} className={`pg-item ${off(c) ? 'pg-item--off' : ''}`}
                  onClick={() => { if (!off(c)) (listing.accepts_payments ? openPay() : handleDM()) }}
                  onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !off(c)) { e.preventDefault(); (listing.accepts_payments ? openPay() : handleDM()) } }}>
                  <span className="pg-img">{isImageUrl(c.image) ? <ProductPhotos photos={photosOf(c)} size={400} /> : <PlaceTile category={listing.category} size="sm" />}{c.in_stock === false && <span className="pg-out">Out of stock</span>}</span>
                  <b>{c.name}</b>
                  <span>{c.price > 0 ? naira(c.price) : 'Ask for price'}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="pl-o" style={{ '--o': 5 }}>
        <Segmented value={detailTab} onChange={setDetailTab} label="Sections" options={[['about', 'Overview'], ['updates', 'Updates'], ['gallery', 'Photos']]} />
        </div>
        <div className="pl-o" style={{ '--o': 6 }}>

        {detailTab === 'about' && (
          <div className="pl-overview">
            {listing.description && <p className="pl-desc">{listing.description}</p>}

            {!wide && contact}

            {Array.isArray(listing.products) && listing.products.length > 0 && (
              <section className="pl-sec">
                <h3>Products & services</h3>
                <div className="bz-tags">{listing.products.map((p, i) => <span key={i}>{p}</span>)}</div>
              </section>
            )}
            {Array.isArray(listing.service_areas) && listing.service_areas.length > 0 && (
              <section className="pl-sec">
                <h3>Areas served</h3>
                <div className="bz-tags">{listing.service_areas.map((a, i) => <span key={i}>{a}</span>)}</div>
              </section>
            )}
            {listing.submitted_by && (
              <Link to={`/profile/${listing.submitted_by}`} className="bz-card bz-ownercard">
                <span className="bz-avatar">
                  {isImageUrl(ownerProfile?.avatar_url) ? <img src={img(ownerProfile.avatar_url, 96)} alt="" /> : (ownerProfile?.username || ownerProfile?.full_name || listing.name || '?').charAt(0).toUpperCase()}
                </span>
                <span className="bz-ownercard-text">
                  <b>Run by {ownerProfile?.full_name || ownerProfile?.username || 'the owner'}</b>
                  <small>{level ? `${getLevelTitle(level).title} · Level ${level} · ${getCurrentLeague(ownerProfile.total_xp || 0).name} league` : 'View profile'}</small>
                </span>
                <ChevronRightRegular />
              </Link>
            )}
          </div>
        )}
        {detailTab === 'updates' && <ListingPostFeed listingId={listing.id} isOwner={isOwner} session={session} />}
        {detailTab === 'gallery' && <Gallery listingId={listing.id} isOwner={isOwner} session={session} />}
        </div>
        </div>
      </div>
    </section>
  )
}
