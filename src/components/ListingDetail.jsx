import { useParams, useNavigate, Link } from 'react-router-dom'
import { useState, useEffect } from 'react'
import {
  ArrowLeftRegular, StarFilled, CallRegular, GlobeRegular, ShareRegular, CheckmarkRegular,
  DirectionsRegular, LocationRegular, ClockRegular, StoreMicrosoftRegular, ChevronRightRegular, PlayCircleRegular,
} from '@fluentui/react-icons'
import { getListings } from '../lib/cms.js'
import { trackFeature } from '../lib/analytics.js'
import { img } from '../lib/imageOptimizer.js'
import PhotoGallery, { FullscreenViewer } from './PhotoGallery.jsx'
import { EmptyState } from './ui/index.jsx'
import './business.css'

// a quick game that fits each kind of place
const QUIZ = {
  attraction: { path: '/trivia', label: 'Heritage quiz' },
  culture: { path: '/trivia', label: 'Culture quiz' },
  experience: { path: '/trivia', label: 'Lagos quiz' },
  park: { path: '/trivia', label: 'Nature quiz' },
  nightlife: { path: '/trivia', label: 'Lagos nightlife quiz' },
  hotel: { path: '/postcards', label: 'Landmark postcards' },
  restaurant: { path: '/trivia', label: 'Naija food quiz' },
  shopping: { path: '/trivia', label: 'Markets quiz' },
}

const naira = (n) => `₦${Number(n).toLocaleString('en-NG')}`

/**
 * A curated place (cms_listings). These have no owner account yet, so the page leads with
 * directions and invites the owner to claim it — claimed businesses get Wanda messaging and payments.
 */
export default function ListingDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [listings, setListings] = useState(null)
  const [error, setError] = useState(null)
  const [retry, setRetry] = useState(0)
  const [fullscreenIdx, setFullscreenIdx] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let live = true
    getListings()
      .then(({ data, error: err }) => { if (live) { setListings(data || []); setError(err || null) } })
      .catch((e) => { if (live) { setListings([]); setError(e.message || 'Failed to load this place.') } })
    return () => { live = false }
  }, [retry])

  if (!listings) {
    return (
      <section className="ld-page" aria-busy="true">
        <div className="bz-skel bz-skel-hero" />
        <div className="ld-content">
          <div className="bz-skel" style={{ width: '30%', height: 12 }} />
          <div className="bz-skel" style={{ width: '70%', height: 26, marginTop: 10 }} />
          <div className="bz-skel" style={{ height: 48, marginTop: 20, borderRadius: 999 }} />
        </div>
      </section>
    )
  }

  const listing = listings.find((l) => l.id === id)
  if (error || !listing) {
    return (
      <EmptyState mark title={error ? "Couldn't load this place" : 'Place not found'} action={
        <div className="ui-row">
          {error && <button className="ui-btn ui-btn--primary" onClick={() => { setListings(null); setRetry((n) => n + 1) }}>Try again</button>}
          <Link className="ui-btn" to="/explore">Back to Explore</Link>
        </div>
      }>
        {error || 'It may have been removed or the link is wrong.'}
      </EmptyState>
    )
  }

  const photos = Array.isArray(listing.photos) ? listing.photos.filter(Boolean) : []
  const similar = listings.filter((l) => l.category === listing.category && l.id !== listing.id).slice(0, 4)
  const quiz = QUIZ[listing.category]
  const mapsUrl = listing.lat && listing.lng
    ? `https://www.google.com/maps/dir/?api=1&destination=${listing.lat},${listing.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${listing.name} ${listing.area || ''} Lagos`)}`
  const price = listing.price_min
    ? `From ${naira(listing.price_min)}${listing.price_max ? ` – ${naira(listing.price_max)}` : ''}`
    : listing.price_min === 0 ? 'Free entry' : null

  function share() {
    if (navigator.share) navigator.share({ title: listing.name, text: listing.description, url: window.location.href }).catch(() => {})
    else { navigator.clipboard?.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2000) }
  }

  return (
    <section className="ld-page bz-page">
      {fullscreenIdx !== null && photos.length > 0 && <FullscreenViewer images={photos} startIndex={fullscreenIdx} onClose={() => setFullscreenIdx(null)} />}

      <div className={`ld-hero ${photos.length ? '' : 'bz-hero--plain'}`}>
        {photos.length > 0
          ? <PhotoGallery photos={photos} name={listing.name} onPhotoClick={setFullscreenIdx} />
          : <div className="bd-brandhero"><span className="bd-brandhero-ini">{listing.name.charAt(0).toUpperCase()}</span></div>}
        <div className="ld-hero-overlay">
          <button className="ld-back-btn" onClick={() => navigate(-1)} aria-label="Back"><ArrowLeftRegular fontSize={20} /></button>
          <div className="ld-hero-actions">
            <button className="ld-icon-btn" onClick={share} aria-label="Share">{copied ? <CheckmarkRegular fontSize={18} /> : <ShareRegular fontSize={18} />}</button>
          </div>
        </div>
      </div>

      <div className="ld-content bz-layout">
        <header className="bz-head">
          <div className="bz-head-main">
            <div className="ui-eyebrow">{listing.subcategory || listing.category}</div>
            <h1>{listing.name}</h1>
            {listing.area && <p className="bz-loc"><LocationRegular /> {listing.area}, Lagos</p>}
          </div>
          {listing.rating > 0 && <div className="bz-rating"><StarFilled /> {Number(listing.rating).toFixed(1)}</div>}
        </header>

        <div className="bz-chips">
          {price && <span className="bz-chip">{price}</span>}
          {listing.hours && <span className="bz-chip"><ClockRegular /> {listing.hours}</span>}
          {listing.tags?.slice(0, 3).map((t) => <span key={t} className="bz-chip">{t}</span>)}
        </div>

        <aside className="bz-side">
          <div className="bz-actions">
            <div className="bz-actions-main">
              <a className="ui-btn ui-btn--primary bz-grow" href={mapsUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackFeature('place.directions', { id })}>
                <DirectionsRegular /> Get directions
              </a>
            </div>
            <div className="bz-actions-more">
              {listing.phone && <a className="bz-mini" href={`tel:${listing.phone}`} onClick={() => trackFeature('place.call', { id })}><CallRegular /><span>Call</span></a>}
              {listing.website && <a className="bz-mini" href={listing.website} target="_blank" rel="noopener noreferrer" onClick={() => trackFeature('place.website', { id })}><GlobeRegular /><span>Website</span></a>}
              {listing.whatsapp && (
                <a className="bz-mini" href={`https://wa.me/${String(listing.whatsapp).replace(/\D/g, '').replace(/^0/, '234')}`} target="_blank" rel="noopener noreferrer" onClick={() => trackFeature('place.whatsapp', { id })}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 004.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0012.04 2zm5.8 14.13c-.25.69-1.44 1.32-2 1.4-.51.08-1.15.11-1.86-.12-.43-.13-.98-.32-1.69-.62-2.98-1.29-4.92-4.29-5.07-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.6-.37.79-.37h.57c.18 0 .43-.07.67.51.25.6.84 2.06.92 2.21.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.39-.45.52-.15.15-.3.31-.13.6.17.3.77 1.27 1.65 2.06 1.14 1.01 2.09 1.33 2.39 1.48.3.15.47.12.65-.07.17-.2.74-.87.94-1.17.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.35.07.12.07.72-.18 1.42z" /></svg>
                  <span>WhatsApp</span>
                </a>
              )}
            </div>
            <Link to="/list-your-business" className="bz-claim">
              <StoreMicrosoftRegular />
              <span><b>Run this place?</b><small>Claim it to chat with customers and take payments on Wanda.</small></span>
              <ChevronRightRegular />
            </Link>
          </div>
        </aside>

        <div className="bz-main">
          {listing.description && <p className="bz-desc">{listing.description}</p>}

          {quiz && (
            <Link to={quiz.path} className="bz-card bz-ownercard bz-quiz">
              <PlayCircleRegular className="bz-bank" />
              <span className="bz-ownercard-text"><b>Play the {quiz.label}</b><small>Earn Wanda Coins while you learn about Lagos</small></span>
              <ChevronRightRegular />
            </Link>
          )}

          <div className="bz-about">
            {(listing.phone || listing.instagram || listing.website || listing.hours) && (
              <section>
                <h3>Details</h3>
                <dl className="bz-details">
                  {listing.hours && <><dt>Hours</dt><dd>{listing.hours}</dd></>}
                  {listing.phone && <><dt>Phone</dt><dd><a href={`tel:${listing.phone}`}>{listing.phone}</a></dd></>}
                  {listing.instagram && <><dt>Instagram</dt><dd><a href={`https://instagram.com/${listing.instagram.replace('@', '')}`} target="_blank" rel="noopener noreferrer">@{listing.instagram.replace('@', '')}</a></dd></>}
                  {listing.website && <><dt>Website</dt><dd><a href={listing.website} target="_blank" rel="noopener noreferrer">{listing.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}</a></dd></>}
                </dl>
              </section>
            )}
            {similar.length > 0 && (
              <section>
                <h3>Similar places</h3>
                <div className="bz-similar">
                  {similar.map((s) => (
                    <Link key={s.id} to={`/explore/${s.id}`} className="bz-similar-card">
                      {s.photos?.[0] ? <img src={img(s.photos[0], 320)} alt="" loading="lazy" decoding="async" /> : <span className="bz-similar-ph">{s.name.charAt(0)}</span>}
                      <b>{s.name}</b>
                      <small>{s.area}</small>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
