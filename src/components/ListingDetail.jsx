import { addressState, stateOf } from '../lib/states.js'
import { useParams, useNavigate, Link, Navigate } from 'react-router-dom'
import { goBack } from '../lib/nav.js'
import { shareLink } from '../lib/share.js'
import { useState, useEffect } from 'react'
import {
  ArrowLeftRegular, StarFilled, CallRegular, GlobeRegular, ShareRegular, DirectionsRegular, LocationRegular, ClockRegular, ChevronRightRegular, PlayCircleRegular,
  ShieldCheckmarkRegular, CameraRegular, TagRegular, MailRegular, PersonRegular, CalendarRegular } from '@fluentui/react-icons'
import { getListings } from '../lib/cms.js'
import { PlaceGetaways, PlaceReviews } from './PlaceExtras.jsx'
import './trips.css'
import { supabase } from '../lib/supabase.js'
import { waNumber } from '../lib/place.js'
import { openStatus } from '../lib/hours.js'
import { PlaceActions, InfoRow, MiniMap, MapHero, OpenNow, WhatsAppIcon } from './PlaceParts.jsx'
import { trackFeature } from '../lib/analytics.js'
import { img } from '../lib/imageOptimizer.js'
import PhotoGallery, { FullscreenViewer } from './PhotoGallery.jsx'
import { EmptyState } from './ui/index.jsx'
import PlaceTile, { PlaceIcon } from './PlaceTile.jsx'
import SEO from './SEO.jsx'
import { placeSeo } from '../lib/seoData.js'
import { LinkUpPanel } from './LinkUp.jsx'
import PlanVisit from './PlanVisit.jsx'
import './business.css'

// a quick game that fits each kind of place
const QUIZ = {
  attraction: { path: '/trivia', label: 'Heritage quiz' },
  culture: { path: '/trivia', label: 'Culture quiz' },
  experience: { path: '/trivia', label: 'Lagos quiz' },
  park: { path: '/trivia', label: 'Nature quiz' },
  nightlife: { path: '/trivia', label: 'Lagos nightlife quiz' },
  hotel: { path: '/postcards', label: 'Landmark photo quiz' },
  restaurant: { path: '/trivia', label: 'Naija food quiz' },
  shopping: { path: '/trivia', label: 'Markets quiz' },
}

const naira = (n) => `₦${Number(n).toLocaleString('en-NG')}`

/** Plain text from the CMS: a short line on its own is a heading, and "• " lines are a list. */
function PlaceDescription({ text }) {
  const blocks = String(text).split(/\n\s*\n/)
  return (
    <div className="pl-desc">
      {blocks.map((block, i) => {
        const lines = block.split('\n').map((l) => l.trim()).filter(Boolean)
        const head = lines.length > 1 && lines[0].length <= 40 && !lines[0].startsWith('• ') ? lines.shift() : null
        // where the facts come from stays in the CMS, not on the page
        if (head === 'Sources' || /^(Photo|Photos|Poster photo|Background photo)( credit)?s?:/i.test(lines[0] || '')) return null
        const items = lines.filter((l) => l.startsWith('• '))
        const paras = lines.filter((l) => !l.startsWith('• '))
        return (
          // "The story" reads like a feature; "Sources" sits small at the end so readers can check it
          <section key={i} className={head === 'The story' ? 'pl-story' : head === 'Sources' ? 'pl-sources' : head === 'Why you should visit' ? 'pl-why' : undefined}>
            {head && <h2>{head}</h2>}
            {paras.map((p, j) => <p key={j}>{p}</p>)}
            {items.length > 0 && <ul>{items.map((l, j) => <li key={j}>{l.slice(2)}</li>)}</ul>}
          </section>
        )
      })}
    </div>
  )
}

/**
 * A place Wanda lists (cms_listings) that no one manages yet. Like Google Maps, it leads with
 * directions and asks "Own this business?": claiming it (ClaimPlace) turns it into the owner's shop,
 * and this link then forwards to the shop.
 */
export default function ListingDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [listings, setListings] = useState(null)
  const [error, setError] = useState(null)
  const [retry, setRetry] = useState(0)
  const [fullscreenIdx, setFullscreenIdx] = useState(null)
  const [forward, setForward] = useState(undefined) // shop id once the place has been claimed

  useEffect(() => {
    let live = true
    getListings()
      .then(({ data, error: err }) => { if (live) { setListings(data || []); setError(err || null) } })
      .catch((e) => { if (live) { setListings([]); setError(e.message || 'Failed to load this place.') } })
    return () => { live = false }
  }, [retry])

  // a Wanda user already runs this place: show their shop, not a seeded copy with a claim banner
  useEffect(() => {
    if (!supabase || !id) return
    let live = true
    supabase.rpc('place_business_match', { p_place: id }).then(({ data }) => { if (live && data) setForward(data) }, () => {})
    return () => { live = false }
  }, [id])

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
  if (!error && !listing && forward === undefined) return <ClaimedRedirect id={id} onResult={setForward} />
  if (forward) return <Navigate to={`/business/${forward}`} replace />
  if (error || !listing) {
    return (
      <EmptyState mark noIndex={!error} title={error ? "Couldn't load this place" : 'Place not found'} action={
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
  // similar places, the same state first (Olumo Rock suggests Abeokuta before Abuja)
  const similar = listings.filter((l) => l.category === listing.category && l.id !== listing.id)
    .sort((x, y) => (stateOf(x) === stateOf(listing) ? 0 : 1) - (stateOf(y) === stateOf(listing) ? 0 : 1)).slice(0, 4)
  const quiz = stateOf(listing) === 'Lagos' ? QUIZ[listing.category] : null // the quizzes are about Lagos
  const mapsUrl = listing.lat && listing.lng
    ? `https://www.google.com/maps/dir/?api=1&destination=${listing.lat},${listing.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([listing.name, listing.address, listing.area, addressState(listing)].filter(Boolean).join(' '))}`
  const price = listing.price_min
    ? `From ${naira(listing.price_min)}${listing.price_max ? ` – ${naira(listing.price_max)}` : ''}`
    : listing.price_min === 0 ? 'Free entry' : null

  // always the public page (it has a preview), wherever it was opened
  function share() {
    shareLink({ title: listing.name, text: listing.description ? listing.description.slice(0, 140) : `${listing.name} on Wanda`, url: `${window.location.origin}/explore/${listing.id}` })
  }

  // getaways are for leisure, stays and tours: not shops, restaurants, offices, schools or hospitals
  const canGetaway = ['attraction', 'park', 'beach', 'heritage', 'culture', 'art', 'experience', 'hotel'].includes(String(listing.category || '').toLowerCase())
    && !/universit|polytechnic|college|council|institut|library|hub|office|cinema|terminal|hospital/i.test(`${listing.subcategory || ''} ${listing.name || ''}`)
  // guides who take visitors round this place (cms_listings.guides: [{ name, note, phone, whatsapp, website }])
  const guides = (Array.isArray(listing.guides) ? listing.guides : []).filter((g) => g && g.name)
  const hasPin = Number.isFinite(+listing.lat) && +listing.lat !== 0

  return (
    <section className="ld-page bz-page pl-page">
      <SEO {...placeSeo(listing, photos)} />
      {fullscreenIdx !== null && photos.length > 0 && <FullscreenViewer images={photos} startIndex={fullscreenIdx} onClose={() => setFullscreenIdx(null)} />}

      <div className={`ld-hero ${photos.length ? '' : 'bz-hero--plain'}`}>
        {photos.length > 0
          ? <PhotoGallery photos={photos} name={listing.name} onPhotoClick={setFullscreenIdx} />
          : hasPin
            ? <MapHero lat={listing.lat} lng={listing.lng} label={listing.subcategory || listing.category} icon={<PlaceIcon category={listing.category} />} />
            : <div className="bd-brandhero pt-hero"><PlaceTile category={listing.category} label={listing.subcategory || listing.category} size="lg" /></div>}
        <div className="ld-hero-overlay">
          <button className="ld-back-btn" onClick={() => goBack(navigate, '/explore')} aria-label="Back"><ArrowLeftRegular fontSize={20} /></button>
          <div className="ld-hero-actions">
            <button className="ld-icon-btn" onClick={share} aria-label="Share"><ShareRegular fontSize={18} /></button>
          </div>
        </div>
      </div>

      <div className="ld-content pl-body">
        <header className="pl-head">
          <h1>{listing.name}</h1>
          <p className="pl-meta">
            {listing.rating > 0 && <span className="pl-stars"><StarFilled /> {Number(listing.rating).toFixed(1)}</span>}
            <span>{listing.subcategory || listing.category}</span>
            {listing.area && <span>{listing.area}</span>}
            {price && <span>{price}</span>}
          </p>
          {listing.hours && <p className="pl-meta"><OpenNow hours={listing.hours} /></p>}
        </header>

        {/* phones: one column in the order below (--o); wide screens: the story left, the practical column right */}
        <aside className="pl-side">
          <div className="pl-o" style={{ '--o': 1 }}>
        <div className="pl-cta">
          <a className="ui-btn ui-btn--primary" href={mapsUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackFeature('place.directions', { id })}><DirectionsRegular /> Directions</a>
        </div>
          </div>
          <div className="pl-o" style={{ '--o': 2 }}>
        <PlaceActions items={[
          listing.phone && { icon: <CallRegular />, label: 'Call', href: `tel:${listing.phone}`, onClick: () => trackFeature('place.call', { id }) },
          listing.whatsapp && { icon: <WhatsAppIcon />, label: 'WhatsApp', href: `https://wa.me/${waNumber(listing.whatsapp)}`, onClick: () => trackFeature('place.whatsapp', { id }) },
          listing.website && { icon: <GlobeRegular />, label: 'Website', href: listing.website, onClick: () => trackFeature('place.website', { id }) },
          { icon: <ShareRegular />, label: 'Share', onClick: share },
        ]} />
          </div>
          <div className="pl-o" style={{ '--o': 4 }}>
          <div className="pl-info">
            {(listing.address || listing.area) && <InfoRow icon={<LocationRegular />} copy={[listing.address, listing.area, addressState(listing)].filter(Boolean).join(', ')}>{[listing.address, listing.area].filter(Boolean).join(', ')}, {addressState(listing)}</InfoRow>}
            {listing.hours && <InfoRow icon={<ClockRegular />} sub={listing.hours}><OpenNow hours={listing.hours} />{!openStatus(listing.hours) && listing.hours}</InfoRow>}
            {listing.phone && <InfoRow icon={<CallRegular />} href={`tel:${listing.phone}`} copy={listing.phone}>{listing.phone}</InfoRow>}
            {listing.email && <InfoRow icon={<MailRegular />} href={`mailto:${listing.email.split(/[\s,]+/)[0]}`} copy={listing.email.split(/[\s,]+/)[0]}>{listing.email.split(/[\s,]+/)[0]}</InfoRow>}
            {listing.website && <InfoRow icon={<GlobeRegular />} href={listing.website}>{listing.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}</InfoRow>}
            {listing.instagram && <InfoRow icon={<CameraRegular />} href={`https://instagram.com/${listing.instagram.replace('@', '')}`}>@{listing.instagram.replace('@', '')}</InfoRow>}
            {listing.tags?.filter((x) => !['OpenStreetMap', 'Wikimedia Commons'].includes(x)).length > 0 && (
              <InfoRow icon={<TagRegular />}>{listing.tags.filter((x) => !['OpenStreetMap', 'Wikimedia Commons'].includes(x)).slice(0, 4).join(' · ')}</InfoRow>
            )}
            {/* like Google: a quiet line for the owner, leading to a proper claim */}
            <Link to={`/explore/${listing.id}/claim`} rel="nofollow" className="pl-row pl-claim" onClick={() => trackFeature('place.claim_open', { id })}>
              <span className="pl-row-ico"><ShieldCheckmarkRegular /></span>
              <span className="pl-row-text"><b>Own this business?</b><small>Claim it to update details, reply to customers and take payments</small></span>
              <ChevronRightRegular />
            </Link>
          </div>
          </div>
          <div className="pl-o" style={{ '--o': 8 }}>
          {hasPin && <MiniMap lat={listing.lat} lng={listing.lng} href={mapsUrl} label="Get directions" />}
          </div>
          <div className="pl-o" style={{ '--o': 11 }}>
          {/* plan a getaway here (inside Plan your visit when the place has a pin) */}
          {canGetaway && !hasPin && <Link to={`/getaways/plan?place=${listing.id}`} className="tr-cta" onClick={() => trackFeature('trip.cta', { id })}>
            <span className="tr-cta-ico" aria-hidden="true"><CalendarRegular /></span>
            <span><b>Plan a getaway here</b><small>Stay, travel and costs, split with friends</small></span>
            <ChevronRightRegular />
          </Link>}
          </div>
        </aside>
        <div className="pl-main">
          <div className="pl-o" style={{ '--o': 3 }}>
          {listing.description && <PlaceDescription text={listing.description} />}
          </div>
          <div className="pl-o" style={{ '--o': 5 }}>
          {hasPin && <PlanVisit place={listing} listings={listings} canGetaway={canGetaway} />}
          </div>
          <div className="pl-o" style={{ '--o': 6 }}>
          <PlaceGetaways place={listing} />
          </div>
          <div className="pl-o" style={{ '--o': 7 }}>
          {guides.length > 0 && (
            <section className="pl-sec pl-guides" aria-label="Tour guides">
              <h3>Tour guides</h3>
              <ul>
                {guides.map((g, i) => (
                  <li key={i} className="pl-guide">
                    <span className="pl-guide-ico" aria-hidden="true"><PersonRegular /></span>
                    <span className="pl-guide-text"><b>{g.name}</b>{g.note && <small>{g.note}</small>}</span>
                    <span className="pl-guide-act">
                      {g.phone && <a href={`tel:${g.phone}`} aria-label={`Call ${g.name}`} onClick={() => trackFeature('place.guide_call', { id })}><CallRegular /></a>}
                      {g.whatsapp && <a href={`https://wa.me/${waNumber(g.whatsapp)}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${g.name}`} onClick={() => trackFeature('place.guide_whatsapp', { id })}><WhatsAppIcon /></a>}
                      {g.website && <a href={g.website} target="_blank" rel="noopener noreferrer" aria-label={`${g.name} website`} onClick={() => trackFeature('place.guide_web', { id })}><GlobeRegular /></a>}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          </div>
          <div className="pl-o" style={{ '--o': 9 }}>
          {quiz && (
            <Link to={quiz.path} className="bz-card bz-ownercard bz-quiz">
              <PlayCircleRegular className="bz-bank" />
              <span className="bz-ownercard-text"><b>Play the {quiz.label}</b><small>Learn about Lagos as you play</small></span>
              <ChevronRightRegular />
            </Link>
          )}
          </div>
          <div className="pl-o" style={{ '--o': 10 }}>
          <PlaceReviews place={listing} />
          </div>
          <div className="pl-o" style={{ '--o': 12 }}>
          <LinkUpPanel kind="place" target={listing.id} name={listing.name} />
          </div>
          <div className="pl-o" style={{ '--o': 13 }}>
          {similar.length > 0 && (
            <section className="pl-sec">
              <h3>Similar places</h3>
              <div className="bz-similar">
                {similar.map((s) => (
                  <Link key={s.id} to={`/explore/${s.id}`} className="bz-similar-card">
                    <span className="bz-similar-img"><PlaceTile category={s.category} size="sm" />{s.photos?.[0] && <img src={img(s.photos[0], 320)} alt="" loading="lazy" decoding="async" />}</span>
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

/** A place that's no longer listed may have been claimed: find its shop. */
function ClaimedRedirect({ id, onResult }) {
  useEffect(() => {
    let live = true
    if (!supabase) { onResult(null); return }
    supabase.rpc('place_claimed_to', { p_place: id }).then(({ data }) => { if (live) onResult(data || null) }, () => live && onResult(null))
    return () => { live = false }
  }, [id, onResult])
  return <section className="ld-page" aria-busy="true"><div className="bz-skel bz-skel-hero" /></section>
}
