import { useParams, useNavigate, Link } from 'react-router-dom'
import { trackFeature } from '../lib/analytics.js'
import { img } from '../lib/imageOptimizer.js'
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
import { isLive, isVerified } from '../lib/plans.js'
import { EmptyState, Segmented } from './ui/index.jsx'
import {
  ArrowLeftRegular, CallRegular, ShareRegular, CheckmarkRegular, CheckmarkCircleFilled, CheckmarkStarburstFilled,
  ChevronRightRegular, EditRegular, ChatRegular,
  LocationRegular, StarFilled, ClockRegular, PaymentRegular, DirectionsRegular, GlobeRegular,
} from '@fluentui/react-icons'
import './business.css'

function formatWhatsApp(number) {
  if (!number) return ''
  let digits = number.replace(/\D/g, '')
  if (digits.startsWith('0')) digits = '234' + digits.slice(1)
  else if (!digits.startsWith('234')) digits = '234' + digits
  return digits
}

/**
 * Business page. Normally routed at /business/:id; Wanda World also renders it as an overlay
 * on top of the paused game by passing `id` and `onBack`.
 * Contact order: Message on Wanda first, Pay when the business takes payments, then the
 * phone, WhatsApp and directions as secondary options.
 */
export default function BusinessDetail({ id: idProp, onBack } = {}) {
  const params = useParams()
  const id = idProp ?? params.id
  const navigate = useNavigate()
  const goBack = () => (onBack ? onBack() : navigate(-1))
  const [listing, setListing] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [session, setSession] = useState(null)
  const [fullscreenIdx, setFullscreenIdx] = useState(null)
  const [detailTab, setDetailTab] = useState('about')
  const [msgLoading, setMsgLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [ownerProfile, setOwnerProfile] = useState(null)
  const [paying, setPaying] = useState(false)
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
        const { data, error: fetchErr } = await supabase.from('business_listings').select('*').eq('id', id).single()
        if (fetchErr) throw fetchErr
        data.photos = parseStringArray(data.photos)
        data.products = parseStringArray(data.products)
        data.service_areas = parseStringArray(data.service_areas)
        if (!live) return
        setListing(data)
        setError(null)
        if (data.submitted_by) {
          supabase.from('profiles').select('username, full_name, avatar_url, level, total_xp').eq('id', data.submitted_by).single()
            .then(({ data: prof }) => { if (live && prof) setOwnerProfile(prof) })
        }
      } catch (err) {
        if (live) setError(err.message || 'Failed to load business.')
      }
      if (live) setLoading(false)
    }
    load()
    return () => { live = false }
  }, [id])

  function handleShare() {
    if (navigator.share && listing) {
      navigator.share({ title: listing.name, text: listing.description || '', url: window.location.href }).catch(() => {})
    } else {
      navigator.clipboard?.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  async function handleDM() {
    trackFeature('business.message', { id })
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
      <EmptyState mark title="We couldn't find this business" action={<button className="ui-btn ui-btn--primary" onClick={goBack}>Go back</button>}>
        It may have been removed or the link is wrong.
      </EmptyState>
    )
  }

  const isOwnerView = !!currentUserId && currentUserId === listing.submitted_by
  if (!isOwnerView && !isLive(listing)) {
    return (
      <EmptyState mark title={`${listing.name} isn't open on Wanda right now`} action={<button className="ui-btn ui-btn--primary" onClick={goBack}>Go back</button>}>
        The shop's plan has ended. Try again later, or explore similar places.
      </EmptyState>
    )
  }

  const allPhotos = []
  if (listing.logo_url) allPhotos.push(listing.logo_url)
  if (Array.isArray(listing.photos)) allPhotos.push(...listing.photos)

  const isHandyman = listing.listing_type === 'handyman'
  const isOwner = !!currentUserId && currentUserId === listing.submitted_by
  const canMessage = !!listing.submitted_by
  const mapsUrl = listing.latitude
    ? `https://www.google.com/maps/dir/?api=1&destination=${listing.latitude},${listing.longitude}`
    : listing.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${listing.address} ${listing.area || ''}`)}` : null
  const level = ownerProfile ? (ownerProfile.level || getLevel(ownerProfile.total_xp || 0)) : null

  return (
    <section className="ld-page bz-page">
      {fullscreenIdx !== null && allPhotos.length > 0 && (
        <FullscreenViewer images={allPhotos} startIndex={fullscreenIdx} onClose={() => setFullscreenIdx(null)} />
      )}
      {paying && <PayBusiness listing={listing} signedIn={!!currentUserId} onMessage={canMessage ? handleDM : null} onClose={() => setPaying(false)} />}

      {/* Photos, or a branded header when the listing has none yet */}
      <div className={`ld-hero ${allPhotos.length ? '' : 'bz-hero--plain'}`}>
        {allPhotos.length > 0 ? (
          <PhotoGallery photos={allPhotos} name={listing.name} onPhotoClick={(i) => setFullscreenIdx(i)} />
        ) : (
          <div className="bd-brandhero">
            <span className="bd-brandhero-ini">{(listing.name || '?').trim().charAt(0).toUpperCase()}</span>
          </div>
        )}
        <div className="ld-hero-overlay">
          <button className="ld-back-btn" onClick={goBack} aria-label="Back"><ArrowLeftRegular fontSize={20} /></button>
          <div className="ld-hero-actions">
            <button className="ld-icon-btn" onClick={handleShare} aria-label="Share">{copied ? <CheckmarkRegular fontSize={18} /> : <ShareRegular fontSize={18} />}</button>
          </div>
        </div>
      </div>

      <div className="ld-content bz-layout">
        <header className="bz-head">
          <div className="bz-head-main">
            <div className="ui-eyebrow">{isHandyman ? (listing.trade || 'Artisan') : (listing.subcategory || listing.category || 'Business')}</div>
            <h1>{listing.name}{(isVerified(listing) || listing.verified_brand) && <CheckmarkStarburstFilled className="bz-verified" aria-label="Verified business" />}</h1>
            {(listing.area || listing.address) && (
              <p className="bz-loc"><LocationRegular /> {[listing.area, listing.address].filter(Boolean).join(' · ')}</p>
            )}
          </div>
          {listing.rating > 0 && <div className="bz-rating"><StarFilled /> {Number(listing.rating).toFixed(1)}</div>}
        </header>

        <div className="bz-chips">
          {listing.verified_brand && listing.brand_slug && <Link to={`/brand/${listing.brand_slug}`} className="bz-chip bz-chip--gold"><CheckmarkStarburstFilled /> Official brand page</Link>}
          {listing.accepts_payments && <span className="bz-chip bz-chip--gold"><CheckmarkCircleFilled /> Pays on Wanda</span>}
          {listing.hours && <span className="bz-chip"><ClockRegular /> {listing.hours}</span>}
          {/[0-9A-Za-z]/.test(listing.price_range || '') && <span className="bz-chip">{listing.price_range}</span>}
          {isHandyman && listing.experience_years && <span className="bz-chip">{listing.experience_years}+ yrs experience</span>}
        </div>

        <aside className="bz-side">
        {!isOwner && (
          <div className="bz-actions">
            <div className="bz-actions-main">
              {canMessage && (
                <button className="ui-btn ui-btn--primary bz-grow" onClick={handleDM} disabled={msgLoading}>
                  <ChatRegular /> {msgLoading ? 'Opening…' : 'Message'}
                </button>
              )}
              {listing.accepts_payments && (
                <button className="ui-btn ui-btn--gold bz-grow" onClick={() => { trackFeature('business.pay_open', { id }); setPaying(true) }}>
                  <PaymentRegular /> Pay
                </button>
              )}
            </div>
            <div className="bz-actions-more">
              {listing.phone && <a className="bz-mini" href={`tel:${listing.phone}`} onClick={() => trackFeature('business.call', { id })}><CallRegular /><span>Call</span></a>}
              {mapsUrl && <a className="bz-mini" href={mapsUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackFeature('business.directions', { id })}><DirectionsRegular /><span>Directions</span></a>}
              {listing.website && <a className="bz-mini" href={listing.website} target="_blank" rel="noopener noreferrer"><GlobeRegular /><span>Website</span></a>}
              {listing.whatsapp && (
                <a className="bz-mini" href={`https://wa.me/${formatWhatsApp(listing.whatsapp)}`} target="_blank" rel="noopener noreferrer" onClick={() => trackFeature('business.whatsapp', { id })}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 004.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0012.04 2zm5.8 14.13c-.25.69-1.44 1.32-2 1.4-.51.08-1.15.11-1.86-.12-.43-.13-.98-.32-1.69-.62-2.98-1.29-4.92-4.29-5.07-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.6-.37.79-.37h.57c.18 0 .43-.07.67.51.25.6.84 2.06.92 2.21.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.39-.45.52-.15.15-.3.31-.13.6.17.3.77 1.27 1.65 2.06 1.14 1.01 2.09 1.33 2.39 1.48.3.15.47.12.65-.07.17-.2.74-.87.94-1.17.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.35.07.12.07.72-.18 1.42z" /></svg>
                  <span>WhatsApp</span>
                </a>
              )}
            </div>
          </div>
        )}

        {isOwner && (
          <div className="bz-owner">
            <button className="ui-btn" onClick={() => navigate(`/list-your-business/form?edit=${listing.id}`)}><EditRegular /> Edit listing</button>
            <ShopPlan listing={listing} onChange={(patch) => setListing((l) => ({ ...l, ...patch }))} />
            {!isHandyman && <PayoutSetup listingId={listing.id} accepting={listing.accepts_payments} onConnected={() => setListing((l) => ({ ...l, accepts_payments: true }))} />}
          </div>
        )}
        </aside>

        <div className="bz-main">
        {listing.description && <p className="bz-desc">{listing.description}</p>}

        <Segmented value={detailTab} onChange={setDetailTab} label="Sections" options={[['about', 'About'], ['updates', 'Updates'], ['gallery', 'Gallery']]} />

        {detailTab === 'about' && (
          <div className="bz-about">
            {Array.isArray(listing.products) && listing.products.length > 0 && (
              <section>
                <h3>{isHandyman ? 'Services' : 'Products & services'}</h3>
                <div className="bz-tags">{listing.products.map((p, i) => <span key={i}>{p}</span>)}</div>
              </section>
            )}
            {isHandyman && Array.isArray(listing.service_areas) && listing.service_areas.length > 0 && (
              <section>
                <h3>Areas served</h3>
                <div className="bz-tags">{listing.service_areas.map((a, i) => <span key={i}>{a}</span>)}</div>
              </section>
            )}
            <section>
              <h3>Details</h3>
              <dl className="bz-details">
                {listing.address && <><dt>Address</dt><dd>{listing.address}{listing.area ? `, ${listing.area}` : ''}</dd></>}
                {listing.hours && <><dt>Hours</dt><dd>{listing.hours}</dd></>}
                {listing.phone && <><dt>Phone</dt><dd><a href={`tel:${listing.phone}`}>{listing.phone}</a></dd></>}
                {listing.instagram && <><dt>Instagram</dt><dd><a href={`https://instagram.com/${listing.instagram.replace('@', '')}`} target="_blank" rel="noopener noreferrer">@{listing.instagram.replace('@', '')}</a></dd></>}
                {listing.website && <><dt>Website</dt><dd><a href={listing.website} target="_blank" rel="noopener noreferrer">{listing.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}</a></dd></>}
              </dl>
              {mapsUrl && <a className="bz-maplink" href={mapsUrl} target="_blank" rel="noopener noreferrer"><DirectionsRegular /> Get directions</a>}
            </section>
            {listing.submitted_by && (
              <Link to={`/profile/${listing.submitted_by}`} className="bz-card bz-ownercard">
                <span className="bz-avatar">
                  {ownerProfile?.avatar_url ? <img src={img(ownerProfile.avatar_url, 96)} alt="" /> : (ownerProfile?.username || ownerProfile?.full_name || listing.name || '?').charAt(0).toUpperCase()}
                </span>
                <span className="bz-ownercard-text">
                  <b>{ownerProfile?.username || ownerProfile?.full_name || 'Shop owner'}</b>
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
    </section>
  )
}
