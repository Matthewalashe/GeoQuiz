import { useParams, useNavigate, Link } from 'react-router-dom'
import { useState, useEffect, useRef, useCallback } from 'react'
import { getListings } from '../lib/cms.js'
import {
  ArrowLeftRegular, StarRegular, CallRegular,
  GlobeRegular, OpenRegular, ShareRegular, HeartRegular,
  ChevronLeftRegular, ChevronRightRegular
} from '@fluentui/react-icons'

function PhotoGallery({ photos, name }) {
  const [idx, setIdx] = useState(0)
  const trackRef = useRef(null)
  const touchStartX = useRef(0)

  const images = photos?.length > 0 ? photos : ['']

  const goTo = useCallback((i) => {
    const clamped = Math.max(0, Math.min(i, images.length - 1))
    setIdx(clamped)
    if (trackRef.current) {
      trackRef.current.style.transform = `translateX(-${clamped * 100}%)`
    }
  }, [images.length])

  const prev = () => goTo(idx - 1)
  const next = () => goTo(idx + 1)

  // Touch swipe support
  function handleTouchStart(e) {
    touchStartX.current = e.touches[0].clientX
  }
  function handleTouchEnd(e) {
    const diff = touchStartX.current - e.changedTouches[0].clientX
    if (Math.abs(diff) > 50) {
      diff > 0 ? next() : prev()
    }
  }

  return (
    <div className="ld-gallery" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
      <div className="ld-gallery-track" ref={trackRef} style={{ transform: `translateX(-${idx * 100}%)` }}>
        {images.map((src, i) => (
          <div className="ld-gallery-slide" key={i}>
            <img
              src={src}
              alt={`${name} photo ${i + 1}`}
              onError={e => { e.target.src = '' }}
            />
          </div>
        ))}
      </div>

      {/* Arrows */}
      {images.length > 1 && (
        <>
          {idx > 0 && (
            <button className="ld-gallery-arrow ld-gallery-arrow-left" onClick={prev} aria-label="Previous photo">
              <ChevronLeftRegular fontSize={20} />
            </button>
          )}
          {idx < images.length - 1 && (
            <button className="ld-gallery-arrow ld-gallery-arrow-right" onClick={next} aria-label="Next photo">
              <ChevronRightRegular fontSize={20} />
            </button>
          )}
        </>
      )}

      {/* Dots */}
      {images.length > 1 && (
        <div className="ld-gallery-dots">
          {images.map((_, i) => (
            <button
              key={i}
              className={`ld-gallery-dot${i === idx ? ' active' : ''}`}
              onClick={() => goTo(i)}
              aria-label={`Photo ${i + 1}`}
            />
          ))}
        </div>
      )}

      {/* Counter badge */}
      {images.length > 1 && (
        <span className="ld-gallery-counter">{idx + 1} / {images.length}</span>
      )}
    </div>
  )
}

export default function ListingDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(null)

  function loadListings() {
    setLoading(true)
    setFetchError(null)
    getListings()
      .then(({ data, error }) => {
        if (error) setFetchError(error)
        setListings(data || [])
        setLoading(false)
      })
      .catch(err => {
        setFetchError(err.message || 'Failed to load listing.')
        setLoading(false)
      })
  }

  useEffect(() => { loadListings() }, [])

  const listing = listings.find(l => l.id === id)

  const similar = listings
    .filter(l => listing && l.category === listing.category && l.id !== listing.id)
    .slice(0, 3)

  function handleShare() {
    if (navigator.share && listing) {
      navigator.share({ title: listing.name, text: listing.description, url: window.location.href })
    } else {
      navigator.clipboard?.writeText(window.location.href)
    }
  }

  // #40 — Track WhatsApp / Call taps
  function trackContact(type) {
    try {
      const evt = { listing_id: listing?.id, listing_name: listing?.name, type, timestamp: Date.now() }
      const events = JSON.parse(localStorage.getItem('wanda_contact_events') || '[]')
      events.push(evt)
      localStorage.setItem('wanda_contact_events', JSON.stringify(events))
      // If analytics is available
      if (typeof gtag === 'function') gtag('event', `${type}_tap`, { listing_id: listing?.id, listing_name: listing?.name })
    } catch (e) { /* silent */ }
  }

  // #41 — Category to game type mapping
  const CATEGORY_TO_GAME = {
 attraction: { path: '/trivia', label: 'Heritage Quiz', emoji: '' },
 culture: { path: '/trivia', label: 'Culture Quiz', emoji: '' },
 restaurant: { path: '/word', label: 'Food Word Game', emoji: '' },
 experience: { path: '/trivia', label: 'Experience Quiz', emoji: '' },
 hotel: { path: '/postcards', label: 'Landmark Quiz', emoji: '' },
 park: { path: '/trivia', label: 'Nature Quiz', emoji: '' },
 nightlife: { path: '/trivia', label: 'Lagos Nightlife Quiz', emoji: '' },
 shopping: { path: '/word', label: 'Market Word Game', emoji: '' },
  }
  const gameLink = listing ? CATEGORY_TO_GAME[listing.category] : null

  if (loading) {
    return (
      <section className="ld-page" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <button className="ld-back" onClick={() => navigate('/explore')}>← Back</button>
 <div className="loading-icon" style={{ animation: 'float 2s ease-in-out infinite', fontSize: '3rem' }}></div>
        <p style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>Loading place details...</p>
      </section>
    )
  }

  if (fetchError) {
    return (
      <section className="ld-page" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: '1rem' }}>
        <button className="ld-back" onClick={() => navigate('/explore')}>← Back</button>
 <div style={{ fontSize: '2.5rem' }}></div>
        <p style={{ color: '#ef4444', fontSize: '0.95rem', textAlign: 'center' }}>{fetchError}</p>
        <button onClick={loadListings} style={{ padding: '0.6rem 1.5rem', background: '#0F1419', color: '#fff', border: 'none', borderRadius: '0.5rem', fontWeight: 600, cursor: 'pointer' }}>Try Again</button>
      </section>
    )
  }

  if (!listing) {
    return (
      <section className="ld-page">
        <button className="ld-back" onClick={() => navigate('/explore')}>← Back</button>
 <div className="ex-empty"><span></span><p>Place not found.</p></div>
      </section>
    )
  }

  return (
    <section className="ld-page">
      {/* Photo gallery */}
      <div className="ld-hero">
        <PhotoGallery photos={listing.photos} name={listing.name} />
        <div className="ld-hero-overlay">
          <button className="ld-back-btn" onClick={() => navigate(-1)}>
            <ArrowLeftRegular fontSize={20} />
          </button>
          <div className="ld-hero-actions">
            <button className="ld-icon-btn" onClick={handleShare}><ShareRegular fontSize={18} /></button>
            <button className="ld-icon-btn"><HeartRegular fontSize={18} /></button>
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="ld-content">
        <div className="ld-header">
          <div>
            <span className="ld-category">{listing.subcategory}</span>
            <h1 className="ld-name">{listing.name}</h1>
 <p className="ld-area"> {listing.area}, Lagos</p>
          </div>
          <div className="ld-rating-badge">
            <StarRegular fontSize={14} /> {listing.rating}
          </div>
        </div>

        {/* Quick info chips */}
        <div className="ld-chips">
          <span className="ld-chip">
            {listing.price_min 
              ? `From ₦${listing.price_min.toLocaleString()}${listing.price_max ? ` – ₦${listing.price_max.toLocaleString()}` : ''}`
              : 'Free Entry'}
          </span>
 <span className="ld-chip"> {listing.hours}</span>
          {listing.tags?.slice(0, 3).map(t => (
            <span key={t} className="ld-chip">#{t}</span>
          ))}
        </div>

        {/* Description */}
        <p className="ld-desc">{listing.description}</p>

        {/* CTA buttons */}
        <div className="ld-cta-row">
          {listing.website && (
            <a href={listing.website} target="_blank" rel="noopener noreferrer" className="ld-cta-primary">
              <OpenRegular fontSize={16} /> Visit Website
            </a>
          )}
          {listing.phone && (
            <a href={`tel:${listing.phone}`} className="ld-cta-secondary" onClick={() => trackContact('call')}>
              <CallRegular fontSize={16} /> Call
            </a>
          )}
          {listing.whatsapp && (
            <a href={`https://wa.me/${listing.whatsapp.replace(/^0/,'234')}`} target="_blank" rel="noopener noreferrer" className="ld-cta-secondary" onClick={() => trackContact('whatsapp')}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="#25D366" style={{verticalAlign:'middle',marginRight:'4px'}}><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg> WhatsApp
            </a>
          )}
        </div>

        {/* #41 — Play quiz about this place */}
        {gameLink && (
          <Link to={gameLink.path} className="ld-quiz-prompt">
            <span className="ld-quiz-emoji">{gameLink.emoji}</span>
            <div className="ld-quiz-text">
              <strong>Test your knowledge — play the {gameLink.label}</strong>
              <span>+150 pts</span>
            </div>
            <span className="ld-quiz-arrow">→</span>
          </Link>
        )}

        {/* Contact info */}
        <div className="ld-contact-grid">
          {listing.phone && <div className="ld-contact-item"><strong>Phone</strong><span>{listing.phone}</span></div>}
          {listing.instagram && <div className="ld-contact-item"><strong>Instagram</strong><a href={`https://instagram.com/${listing.instagram.replace('@','')}`} target="_blank" rel="noopener noreferrer">{listing.instagram}</a></div>}
          {listing.website && <div className="ld-contact-item"><strong>Website</strong><a href={listing.website} target="_blank" rel="noopener noreferrer">{listing.website.replace('https://','')}</a></div>}
        </div>

        {/* Map */}
        {listing.lat && listing.lng && (
          <div className="ld-map-section">
            <h3>Location</h3>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${listing.lat},${listing.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="ld-map-link"
            >
              <GlobeRegular fontSize={16} /> Open in Google Maps →
            </a>
          </div>
        )}

        {/* Similar */}
        {similar.length > 0 && (
          <div className="ld-similar">
            <h3>Similar places</h3>
            <div className="ld-similar-row">
              {similar.map(s => (
                <Link key={s.id} to={`/explore/${s.id}`} className="ld-similar-card">
                  <img src={s.photos?.[0] || ''} alt={s.name}
                    onError={e => { e.target.src = '' }} />
                  <strong>{s.name}</strong>
                  <span>{s.area}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

