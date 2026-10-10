import { useParams, useNavigate, Link } from 'react-router-dom'
import { trackFeature } from '../lib/analytics.js'
import { useState, useEffect, useRef, useCallback } from 'react'
import { supabase } from '../lib/supabase.js'
import { parseStringArray } from '../lib/cms.js'
import { getOrCreateConversation } from '../lib/messaging.js'
import { getLevel, getLevelTitle, getCurrentLeague } from '../engine/xp.js'
import Gallery from './Gallery.jsx'
import { ListingPostFeed } from './SellerPosts.jsx'
import {
  ArrowLeftRegular, CallRegular, ShareRegular, HeartRegular,
  ChevronLeftRegular, ChevronRightRegular, OpenRegular, EditRegular,
  DismissRegular, ChatRegular, LocationRegular, StarRegular,
  ClockRegular, PersonRegular
} from '@fluentui/react-icons'

// ── Fullscreen Image Viewer ──
function FullscreenViewer({ images, startIndex, onClose }) {
  const [idx, setIdx] = useState(startIndex || 0)
  const touchStartX = useRef(0)

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') setIdx(i => Math.max(0, i - 1))
      if (e.key === 'ArrowRight') setIdx(i => Math.min(images.length - 1, i + 1))
    }
    window.addEventListener('keydown', handleKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', handleKey)
    }
  }, [images.length, onClose])

  function handleTouchStart(e) { touchStartX.current = e.touches[0].clientX }
  function handleTouchEnd(e) {
    const diff = touchStartX.current - e.changedTouches[0].clientX
    if (Math.abs(diff) > 50) {
      if (diff > 0) setIdx(i => Math.min(images.length - 1, i + 1))
      else setIdx(i => Math.max(0, i - 1))
    }
  }

  return (
    <div className="fs-viewer-overlay" onClick={onClose}
      onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
      <button className="fs-viewer-close" onClick={onClose}>
        <DismissRegular fontSize={24} />
      </button>
      <div className="fs-viewer-img-wrap" onClick={e => e.stopPropagation()}>
        <img src={images[idx]} alt={`Photo ${idx + 1}`}
          onError={e => { e.target.src = '' }} />
      </div>
      {images.length > 1 && (
        <>
          {idx > 0 && (
            <button className="fs-viewer-arrow fs-viewer-arrow-l"
              onClick={e => { e.stopPropagation(); setIdx(i => i - 1) }}>
              <ChevronLeftRegular fontSize={28} />
            </button>
          )}
          {idx < images.length - 1 && (
            <button className="fs-viewer-arrow fs-viewer-arrow-r"
              onClick={e => { e.stopPropagation(); setIdx(i => i + 1) }}>
              <ChevronRightRegular fontSize={28} />
            </button>
          )}
          <div className="fs-viewer-counter">{idx + 1} / {images.length}</div>
        </>
      )}
    </div>
  )
}

function PhotoGallery({ photos, name, onPhotoClick }) {
  const [idx, setIdx] = useState(0)
  const trackRef = useRef(null)
  const touchStartX = useRef(0)
  const images = photos?.length > 0 ? photos : ['']

  const goTo = useCallback((i) => {
    const clamped = Math.max(0, Math.min(i, images.length - 1))
    setIdx(clamped)
    if (trackRef.current) trackRef.current.style.transform = `translateX(-${clamped * 100}%)`
  }, [images.length])

  const prev = () => goTo(idx - 1)
  const next = () => goTo(idx + 1)

  function handleTouchStart(e) { touchStartX.current = e.touches[0].clientX }
  function handleTouchEnd(e) {
    const diff = touchStartX.current - e.changedTouches[0].clientX
    if (Math.abs(diff) > 50) diff > 0 ? next() : prev()
  }

  return (
    <div className="ld-gallery" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
      <div className="ld-gallery-track" ref={trackRef} style={{ transform: `translateX(-${idx * 100}%)` }}>
        {images.map((src, i) => (
          <div className="ld-gallery-slide" key={i} onClick={() => onPhotoClick && onPhotoClick(i)}
            style={{ cursor: 'pointer' }}>
            <img src={src} alt={`${name} photo ${i + 1}`}
              onError={e => { e.target.src = '' }} />
          </div>
        ))}
      </div>
      {images.length > 1 && (
        <>
          {idx > 0 && <button className="ld-gallery-arrow ld-gallery-arrow-left" onClick={prev}><ChevronLeftRegular fontSize={20} /></button>}
          {idx < images.length - 1 && <button className="ld-gallery-arrow ld-gallery-arrow-right" onClick={next}><ChevronRightRegular fontSize={20} /></button>}
          <div className="ld-gallery-dots">
            {images.map((_, i) => <button key={i} className={`ld-gallery-dot${i === idx ? ' active' : ''}`} onClick={() => goTo(i)} />)}
          </div>
          <span className="ld-gallery-counter">{idx + 1} / {images.length}</span>
        </>
      )}
    </div>
  )
}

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
 */
export default function BusinessDetail({ id: idProp, onBack } = {}) {
  const params = useParams()
  const id = idProp ?? params.id
  const navigate = useNavigate()
  const goBack = () => (onBack ? onBack() : navigate(-1))
  const [listing, setListing] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [currentUserId, setCurrentUserId] = useState(null)
  const [session, setSession] = useState(null)
  const [fullscreenIdx, setFullscreenIdx] = useState(null)
  const [detailTab, setDetailTab] = useState('about')
  const [msgLoading, setMsgLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [ownerProfile, setOwnerProfile] = useState(null)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setCurrentUserId(s?.user?.id || null)
      setSession(s)
    })
  }, [])

  useEffect(() => {
    async function load() {
      setLoading(true)
      setError(null)
      try {
        if (!supabase) throw new Error('Service unavailable.')
        const { data, error: fetchErr } = await supabase
          .from('business_listings')
          .select('*')
          .eq('id', id)
          .single()
        if (fetchErr) throw fetchErr
        data.photos = parseStringArray(data.photos)
        data.products = parseStringArray(data.products)
        data.service_areas = parseStringArray(data.service_areas)
        setListing(data)
        
        if (data.submitted_by) {
          supabase.from('profiles').select('*').eq('id', data.submitted_by).single()
            .then(({ data: prof }) => { if (prof) setOwnerProfile(prof) })
        }
      } catch (err) {
        setError(err.message || 'Failed to load business.')
      }
      setLoading(false)
    }
    load()
  }, [id])

  function handleShare() {
    if (navigator.share && listing) {
      navigator.share({ title: listing.name, text: listing.description || '', url: window.location.href })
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
      else alert('Could not start conversation. Please try again.')
    } catch (e) {
      console.error('DM error:', e)
      alert('Could not start conversation. Please try again.')
    }
    setMsgLoading(false)
  }

  if (loading) {
    return (
      <section className="ld-page" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
 <div style={{ animation: 'pulse 1.5s infinite', fontSize: '3rem' }}></div>
        <p style={{ marginTop: '1rem', color: 'var(--text-sub)' }}>Loading...</p>
      </section>
    )
  }

  if (error || !listing) {
    return (
      <section className="ld-page" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: '1rem' }}>
 <div style={{ fontSize: '2.5rem' }}></div>
        <p style={{ color: '#ef4444' }}>{error || 'Business not found.'}</p>
        <button onClick={goBack} className="btn btn-primary">Go Back</button>
      </section>
    )
  }

  const allPhotos = []
  if (listing.logo_url) allPhotos.push(listing.logo_url)
  if (Array.isArray(listing.photos)) allPhotos.push(...listing.photos)

  const isHandyman = listing.listing_type === 'handyman'
  const isOwner = currentUserId && listing.submitted_by && currentUserId === listing.submitted_by

  return (
    <section className="ld-page">
      {fullscreenIdx !== null && allPhotos.length > 0 && (
        <FullscreenViewer images={allPhotos} startIndex={fullscreenIdx} onClose={() => setFullscreenIdx(null)} />
      )}

      {/* Photo gallery (or a branded header when the listing has no photos yet) */}
      <div className="ld-hero" style={allPhotos.length ? undefined : { height: 'auto' }}>
        {allPhotos.length > 0 ? (
          <PhotoGallery photos={allPhotos} name={listing.name} onPhotoClick={(i) => setFullscreenIdx(i)} />
        ) : (
          <div className="bd-brandhero" style={{ paddingTop: 64 }}>
            <span className="bd-brandhero-ini">{(listing.name || '?').trim().charAt(0).toUpperCase()}</span>
            <div>
              <small>{isHandyman ? (listing.trade || 'Artisan') : (listing.category || 'Business')}</small>
              <h2 style={{ margin: '2px 0 0' }}>{listing.name}</h2>
            </div>
          </div>
        )}
        <div className="ld-hero-overlay">
          <button className="ld-back-btn" onClick={goBack}>
            <ArrowLeftRegular fontSize={20} />
          </button>
          <div className="ld-hero-actions">
            <button className="ld-icon-btn" onClick={handleShare}>
              <ShareRegular fontSize={18} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Main Content ── */}
      <div className="ld-content">
        {/* Header */}
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
          <div style={{ flex: 1 }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--primary)' }}>
 {isHandyman ? ` ${listing.trade || 'Handyman'}` : (listing.subcategory || listing.category)}
            </span>
            <h1 style={{ fontSize: '1.35rem', fontFamily: 'var(--font-head)', fontWeight: 700, margin: '0.25rem 0', lineHeight: 1.2 }}>
              {listing.name}
            </h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-sub)', fontSize: '0.85rem', overflowWrap: 'break-word', wordBreak: 'break-word', minWidth: 0 }}>
              <LocationRegular fontSize={14} style={{ flexShrink: 0 }} /> {listing.area}{listing.address ? ` · ${listing.address}` : ''}
            </div>
          </div>
          {listing.rating > 0 && (
            <div style={{ background: '#0F1419', color: '#fff', borderRadius: '10px', padding: '6px 10px', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 700, fontSize: '0.9rem', flexShrink: 0 }}>
              <StarRegular fontSize={14} /> {listing.rating}
            </div>
          )}
        </div>

        {/* Quick Info Chips */}
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
          {listing.price_range && (
            <span style={{ background: 'rgba(0,0,0,0.06)', color: 'var(--primary)', border: '1px solid rgba(0,0,0,0.10)', borderRadius: '8px', padding: '5px 10px', fontSize: '0.78rem', fontWeight: 600 }}>
              {listing.price_range}
            </span>
          )}
          {listing.hours && (
            <span style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px', padding: '5px 10px', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <ClockRegular fontSize={12} /> {listing.hours}
            </span>
          )}
          {isHandyman && listing.experience_years && (
            <span style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px', padding: '5px 10px', fontSize: '0.78rem' }}>
 {listing.experience_years}+ yrs experience
            </span>
          )}
          {listing.listing_type === 'business' && (
 <span style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px', padding: '5px 10px', fontSize: '0.78rem' }}> Business</span>
          )}
          {isHandyman && (
 <span style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px', padding: '5px 10px', fontSize: '0.78rem' }}> Service</span>
          )}
        </div>

        {/* ── CONTACT ACTIONS — Always-visible row ── */}
        {!isOwner && (() => {
          const actions = []
          if (listing.phone) actions.push('call')
          if (listing.whatsapp) actions.push('whatsapp')
          actions.push('message') // Always show message
          const cols = actions.length

          return (
            <div style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${cols}, 1fr)`,
              gap: '0.5rem', marginBottom: '1.25rem'
            }}>
              {listing.phone && (
                <a href={`tel:${listing.phone}`} style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
                  background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '12px',
                  padding: '12px 8px', textDecoration: 'none', color: 'var(--text)', fontSize: '0.78rem', fontWeight: 600
                }}>
                  <CallRegular fontSize={20} style={{ color: '#22c55e' }} />
                  Call
                </a>
              )}
              {listing.whatsapp && (
                <a href={`https://wa.me/${formatWhatsApp(listing.whatsapp)}`} target="_blank" rel="noopener noreferrer" style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
                  background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '12px',
                  padding: '12px 8px', textDecoration: 'none', color: 'var(--text)', fontSize: '0.78rem', fontWeight: 600
                }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="#25D366"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                  WhatsApp
                </a>
              )}
              <button onClick={handleDM} disabled={msgLoading} style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
                background: '#0F1419', border: 'none', borderRadius: '12px',
                padding: '12px 8px', color: '#fff', fontSize: '0.78rem', fontWeight: 600,
                cursor: msgLoading ? 'wait' : 'pointer', opacity: msgLoading ? 0.7 : 1
              }}>
                <ChatRegular fontSize={20} />
                {msgLoading ? 'Opening...' : 'Message'}
              </button>
            </div>
          )
        })()}

        {/* Owner edit button */}
        {isOwner && (
          <button onClick={() => navigate(`/list-your-business/form?edit=${listing.id}`)}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', width: '100%',
              background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '12px',
              padding: '10px', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer', color: 'var(--text)', marginBottom: '1rem'
            }}>
            <EditRegular fontSize={16} /> Edit My Listing
          </button>
        )}

        {/* Description */}
        {listing.description && (
          <div style={{ marginBottom: '1.25rem', lineHeight: 1.65, fontSize: '0.92rem', color: 'var(--text)', overflowWrap: 'break-word', wordBreak: 'break-word' }}>
            {listing.description}
          </div>
        )}

        {/* Tab navigation: About | Updates | Gallery */}
        <div style={{ display: 'flex', gap: 0, borderBottom: '2px solid var(--border)', margin: '0 0 1rem' }}>
          {['about', 'updates', 'gallery'].map(tab => (
            <button key={tab} onClick={() => setDetailTab(tab)}
              style={{ flex: 1, padding: '10px 0', border: 'none', background: 'none', fontSize: '0.9rem', fontWeight: 600, cursor: 'pointer', color: detailTab === tab ? 'var(--primary)' : 'var(--text-sub)', borderBottom: detailTab === tab ? '2px solid var(--primary)' : '2px solid transparent', marginBottom: '-2px', transition: 'all 0.2s', textTransform: 'capitalize' }}>
              {tab === 'about' ? 'About' : tab === 'updates' ? 'Updates' : 'Gallery'}
            </button>
          ))}
        </div>

        {/* About Tab */}
        {detailTab === 'about' && <>

        {/* Products / Services */}
        {Array.isArray(listing.products) && listing.products.length > 0 && (
          <div style={{ marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '0.9rem', fontFamily: 'var(--font-head)', fontWeight: 700, marginBottom: '0.5rem' }}>
              {isHandyman ? 'Services Offered' : 'Products & Services'}
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              {listing.products.map((p, i) => (
                <span key={i} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px', padding: '5px 10px', fontSize: '0.78rem' }}>#{p}</span>
              ))}
            </div>
          </div>
        )}

        {/* Service areas (handyman) */}
        {isHandyman && Array.isArray(listing.service_areas) && listing.service_areas.length > 0 && (
          <div style={{ marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '0.9rem', fontFamily: 'var(--font-head)', fontWeight: 700, marginBottom: '0.5rem' }}>Areas Served</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              {listing.service_areas.map((a, i) => (
 <span key={i} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px', padding: '5px 10px', fontSize: '0.78rem' }}> {a}</span>
              ))}
            </div>
          </div>
        )}

        {/* Additional CTA row — website */}
        {listing.website && (
          <a href={listing.website} target="_blank" rel="noopener noreferrer" style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
            background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '12px',
            padding: '11px', textDecoration: 'none', color: 'var(--text)', fontWeight: 600, fontSize: '0.85rem', marginBottom: '1.25rem'
          }}>
            <OpenRegular fontSize={16} /> Visit Website
          </a>
        )}

        {/* Contact Info Card */}
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '1rem', marginBottom: '1.25rem' }}>
          <h3 style={{ fontSize: '0.9rem', fontFamily: 'var(--font-head)', fontWeight: 700, marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <PersonRegular fontSize={16} /> Contact Info
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {listing.phone && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-sub)', fontSize: '0.82rem' }}>Phone</span>
                <a href={`tel:${listing.phone}`} style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text)', textDecoration: 'none' }}>{listing.phone}</a>
              </div>
            )}
            {listing.instagram && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-sub)', fontSize: '0.82rem' }}>Instagram</span>
                <a href={`https://instagram.com/${listing.instagram.replace('@','')}`} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--primary)', textDecoration: 'none', maxWidth: '60%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {listing.instagram.startsWith('@') ? listing.instagram : `@${listing.instagram}`}
                </a>
              </div>
            )}
            {listing.website && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-sub)', fontSize: '0.82rem' }}>Website</span>
                <a href={listing.website} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--primary)', textDecoration: 'none', maxWidth: '60%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'right' }}>
                  {listing.website.replace('https://','').replace('http://','').replace(/\/$/,'')}
                </a>
              </div>
            )}
            {listing.address && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-sub)', fontSize: '0.82rem' }}>Address</span>
                <span style={{ fontWeight: 600, fontSize: '0.85rem', textAlign: 'right', maxWidth: '60%', overflowWrap: 'break-word', wordBreak: 'break-word' }}>{listing.address}</span>
              </div>
            )}
          </div>
        </div>

        {/* Location link */}
        {(listing.latitude || listing.address) && (
          <div style={{ marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '0.9rem', fontFamily: 'var(--font-head)', fontWeight: 700, marginBottom: '0.5rem' }}>Location</h3>
            <a href={listing.latitude ? `https://maps.google.com/?q=${listing.latitude},${listing.longitude}` : `https://maps.google.com/?q=${encodeURIComponent(listing.address + ' ' + listing.area)}`}
              target="_blank" rel="noopener noreferrer"
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary)', fontSize: '0.85rem', fontWeight: 600, textDecoration: 'none' }}>
 Open in Google Maps →
            </a>
          </div>
        )}

        {/* View owner profile */}
        {listing.submitted_by && (
          <Link to={`/profile/${listing.submitted_by}`} style={{
            display: 'flex', alignItems: 'center', gap: '0.75rem',
            background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px',
            padding: '0.75rem 1rem', textDecoration: 'none', color: 'var(--text)', marginBottom: '1.25rem'
          }}>
            <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#0F1419', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: '0.9rem', overflow: 'hidden', flexShrink: 0 }}>
              {ownerProfile?.avatar_url ? (
                <img src={ownerProfile.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                (ownerProfile?.username || ownerProfile?.full_name || listing.name || '?').charAt(0).toUpperCase()
              )}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: '0.85rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {ownerProfile?.username || ownerProfile?.full_name || "Shop Owner"}
              </div>
              {ownerProfile && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px' }}>
                  <span style={{ fontSize: '0.7rem', background: 'var(--bg)', padding: '2px 6px', borderRadius: '4px', color: 'var(--text-sub)' }}>
                    {getLevelTitle(ownerProfile.level || getLevel(ownerProfile.total_xp || 0)).emoji} Lv {ownerProfile.level || getLevel(ownerProfile.total_xp || 0)}
                  </span>
                  <span style={{ fontSize: '0.7rem', background: 'var(--bg)', padding: '2px 6px', borderRadius: '4px', color: 'var(--text-sub)' }}>
                    {getCurrentLeague(ownerProfile.total_xp || 0).emoji} {getCurrentLeague(ownerProfile.total_xp || 0).name}
                  </span>
                </div>
              )}
              {!ownerProfile && <div style={{ fontSize: '0.75rem', color: 'var(--text-sub)' }}>View full profile</div>}
            </div>
            <span style={{ color: 'var(--text-sub)' }}>→</span>
          </Link>
        )}

        </>}

        {/* Updates Tab */}
        {detailTab === 'updates' && (
          <ListingPostFeed listingId={listing.id} isOwner={isOwner} session={session} />
        )}

        {/* Gallery Tab */}
        {detailTab === 'gallery' && (
          <Gallery listingId={listing.id} isOwner={isOwner} session={session} />
        )}
      </div>
    </section>
  )
}
