import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeftRegular, ShareRegular, ClockRegular, PeopleRegular, LocationRegular, CheckmarkRegular, BackpackRegular,
  ShieldCheckmarkRegular, SubtractRegular, AddRegular, ChatRegular, EditRegular, CheckmarkStarburstFilled, SendRegular, ChevronLeftRegular, ChevronRightRegular,
} from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { getExperience, naira, durationLabel, categoryLabel, timeLabel } from '../lib/experiences.js'
import { ticketSales } from '../lib/events.js'
import { getOrCreateConversation } from '../lib/messaging.js'
import { img, isImageUrl } from '../lib/imageOptimizer.js'
import { shareLink, toast } from '../lib/share.js'
import { goBack } from '../lib/nav.js'
import { trackFeature } from '../lib/analytics.js'
import { EmptyState } from './ui/index.jsx'
import EventRegister from './EventRegister.jsx'
import { FullscreenViewer } from './PhotoGallery.jsx'
import SEO from './SEO.jsx'
import SourceNote from './SourceNote.jsx'
import PlaceTile, { PlaceIcon } from './PlaceTile.jsx'
import { MapHero } from './PlaceParts.jsx'

import { LinkUpPanel } from './LinkUp.jsx'
import './experiences.css'

// the place tile icon for each kind of experience (when there's no photo)
const TILE = { boat: 'beach', beach: 'beach', tour: 'attraction', food: 'restaurant', class: 'culture', culture: 'culture', nightlife: 'nightlife', wellness: 'spa', adventure: 'park', other: 'attraction' }

const STATUS_NOTE = {
  pending: ['Waiting for review', 'The Wanda team checks every new experience. You’ll get a notification when it’s live.'],
  rejected: ['Needs changes', null],
  paused: ['Paused', 'People can’t see or book it until you resume it.'],
}

/** Photos you swipe through, like an Instagram post: dots below, a count in the corner. */
function Carousel({ photos, title, onOpen, empty, children }) {
  const [at, setAt] = useState(0)
  const ref = useRef(null)
  const onScroll = () => { const el = ref.current; if (el) setAt(Math.round(el.scrollLeft / el.clientWidth)) }
  const go = (i) => ref.current?.scrollTo({ left: i * ref.current.clientWidth, behavior: 'smooth' })
  if (!photos.length) return <div className="xd-media xd-media--empty">{empty}{children}</div>
  return (
    <div className="xd-media">
      {children}
      <div className="xd-track" ref={ref} onScroll={onScroll} data-no-swipe>
        {photos.map((p, i) => (
          <button key={p} type="button" className="xd-slide" onClick={() => onOpen(i)} aria-label={`Photo ${i + 1} of ${photos.length}, open full screen`}>
            <img src={img(p, 1080)} alt={i === 0 ? title : ''} loading={i === 0 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : 'auto'} draggable={false} />
          </button>
        ))}
      </div>
      {photos.length > 1 && (
        <>
          <span className="xd-count" aria-hidden="true">{at + 1}/{photos.length}</span>
          {at > 0 && <button type="button" className="xd-arrow xd-arrow--prev" aria-label="Previous photo" onClick={() => go(at - 1)}><ChevronLeftRegular /></button>}
          {at < photos.length - 1 && <button type="button" className="xd-arrow xd-arrow--next" aria-label="Next photo" onClick={() => go(at + 1)}><ChevronRightRegular /></button>}
          <div className="xd-dots" role="tablist" aria-label="Photos">
            {photos.map((p, i) => <button key={p} type="button" role="tab" aria-selected={i === at} aria-label={`Photo ${i + 1}`} className={i === at ? 'on' : ''} onClick={() => go(i)} />)}
          </div>
        </>
      )}
    </div>
  )
}

/** /experiences/:slug: what it is, the dates you can book, and the Book button. */
export default function ExperienceDetail() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [x, setX] = useState(undefined)
  const [me, setMe] = useState(null)
  const [myName, setMyName] = useState('')
  const [picked, setPicked] = useState(null) // the chosen date's session id
  const [guests, setGuests] = useState(1)
  const [sales, setSales] = useState({ enabled: false })
  const [booking, setBooking] = useState(null) // the full event row of the date being booked
  const [busy, setBusy] = useState(false)
  const [viewer, setViewer] = useState(null)
  const [more, setMore] = useState(false)

  useEffect(() => {
    let live = true
    getExperience(slug).then((row) => {
      if (!live) return
      setX(row)
      const open = row?.sessions?.find((s) => s.places_left === null || s.places_left > 0)
      if (open) setPicked(open.id)
    })
    ticketSales().then((s) => { if (live) setSales(s) }).catch(() => {})
    supabase?.auth.getSession().then(async ({ data }) => {
      const uid = data?.session?.user?.id || null
      if (!live) return
      setMe(uid)
      if (uid) {
        const { data: p } = await supabase.from('profiles').select('full_name, username').eq('id', uid).maybeSingle()
        if (live) setMyName(p?.full_name || p?.username || '')
      }
    })
    return () => { live = false }
  }, [slug])

  const session = useMemo(() => x?.sessions?.find((s) => s.id === picked) || null, [x, picked])
  const left = session ? session.places_left : null
  const maxGuests = Math.max(1, Math.min(10, left ?? 10))
  const count = Math.min(guests, maxGuests)

  if (x === undefined) return <div className="xd"><div className="xd-media xq-skel" /><div className="xd-body"><div className="xq-skel" style={{ height: 28, width: '70%', borderRadius: 8 }} /><div className="xq-skel" style={{ height: 120, borderRadius: 12, marginTop: 16 }} /></div></div>
  if (!x) return <EmptyState noIndex mark title="We couldn’t find this experience" action={<Link to="/experiences" className="ui-btn ui-btn--primary">See things to do</Link>}>It may have been removed, or the link is wrong.</EmptyState>

  const mine = !!me && me === x.operator_id && !x.curated
  // listed by Wanda from public details: no dates here, just how to go
  const guide = x.curated && x.sessions.length === 0
  const goUrl = x.booking_url || x.website
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.lat && x.lng ? `${x.lat},${x.lng}` : `${x.meeting_point || x.title} ${x.area || ''} Lagos`)}`
  const checked = x.checked_on ? new Date(x.checked_on).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' }) : null
  const shortPrice = /^free/i.test(x.price_note || '') ? 'Free entry' : x.price ? naira(x.price) : 'Prices vary'
  const hostName = x.host?.full_name || x.host?.username || 'Your host'
  const note = STATUS_NOTE[x.status]
  const share = () => { trackFeature('experience.share'); shareLink({ title: x.title, text: `${x.title} on Wanda:`, url: `https://visitnaija.online/experiences/${x.slug}` }) }
  const long = (x.description || '').length > 420

  async function book() {
    if (!session || busy) return
    setBusy(true)
    const { data: ev } = await supabase.from('events').select('*').eq('id', session.id).maybeSingle()
    setBusy(false)
    if (!ev) { toast('That date isn’t available any more. Pick another.'); return }
    trackFeature('experience.book_start', { guests: count })
    setBooking(ev)
  }
  async function message() {
    if (!me) { navigate(`/auth?redirect=${encodeURIComponent(`/experiences/${x.slug}`)}`); return }
    const { conversation } = await getOrCreateConversation(me, x.operator_id).catch(() => ({}))
    if (conversation) navigate(`/messages/${conversation.id}`)
  }

  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Product', name: x.title, description: x.summary || (x.description || '').slice(0, 200),
    image: x.photos, category: categoryLabel(x.category),
    offers: { '@type': 'Offer', price: x.price, priceCurrency: 'NGN', availability: x.sessions.length ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut', url: `https://visitnaija.online/experiences/${x.slug}` },
  }

  // the price and the main button: a bar along the bottom on phones, the foot of the booking column on wide screens
  const bar = guide ? (x.status === 'published' && (
    <>
      <span><b>{shortPrice}</b><small>{x.hours ? x.hours.replace(/^Reported: /, '') : 'Hours to be announced'}</small></span>
      {goUrl
        ? <a className="ui-btn ui-btn--gold" href={goUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackFeature('experience.go', { to: 'site' })}>{x.booking_url ? 'Book on their site' : 'Visit their site'}</a>
        : <a className="ui-btn ui-btn--gold" href={maps} target="_blank" rel="noopener noreferrer" onClick={() => trackFeature('experience.go', { to: 'maps' })}>Get directions</a>}
    </>
  )) : (!mine && x.status === 'published' && (
    <>
      <span>
        <b>{session ? naira(session.price * count) : naira(x.price)}</b>
        <small>{session ? `${count} ${count === 1 ? 'guest' : 'guests'} · ${new Date(session.start_date).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' })}` : 'per person'}</small>
      </span>
      <button className="ui-btn ui-btn--gold" disabled={!session || busy || !sales.enabled} onClick={book}>{busy ? 'Opening…' : !session ? 'No dates open' : sales.enabled ? 'Book' : 'Booking opens soon'}</button>
    </>
  ))

  return (
    <article className="xd">
      <SEO title={`${x.title}${x.area && !x.title.includes(x.area) ? ` in ${x.area}` : ''}${guide ? ': what to know before you go' : ': book on Wanda'}`} description={(x.summary || x.description || '').replace(/\s+/g, ' ').slice(0, 160)} image={x.photos[0]} jsonLd={jsonLd} noIndex={x.status !== 'published'} />

      {/* like an Instagram post: the photos (back and share float on them), the actions, then the caption */}
      <Carousel photos={x.photos} title={x.title} onOpen={setViewer}
        empty={x.lat && x.lng
          ? <MapHero lat={x.lat} lng={x.lng} label={categoryLabel(x.category)} icon={<PlaceIcon category={TILE[x.category] || 'attraction'} />} />
          : <PlaceTile category={TILE[x.category] || 'attraction'} label={categoryLabel(x.category)} size="lg" />}>
        <button className="xd-round xd-back" aria-label="Back" onClick={() => goBack(navigate, '/experiences')}><ArrowLeftRegular /></button>
        <button className="xd-round xd-share" aria-label="Share" onClick={share}><ShareRegular /></button>
      </Carousel>

      <div className="xd-actions">
        <button type="button" onClick={share} aria-label="Share"><SendRegular /></button>
        {!x.curated && !mine && <button type="button" onClick={message} aria-label="Message the host"><ChatRegular /></button>}
        {x.curated && <a href={`https://wa.me/2348184495633?text=${encodeURIComponent(`About ${x.title} on Wanda: `)}`} target="_blank" rel="noopener noreferrer" aria-label="Report a change"><ChatRegular /></a>}
        {x.meeting_point && <a href={maps} target="_blank" rel="noopener noreferrer" aria-label="Directions"><LocationRegular /></a>}
        <span className="xd-actions-gap" />
        <span className="xd-kindtag">{categoryLabel(x.category)}</span>
      </div>

      <div className="xd-body">
        {mine && (
          <div className="xd-own">
            <span><b>{note ? note[0] : 'Live'}</b><small>{x.status === 'rejected' ? x.review_note || 'Open it, make the changes and save to send it again.' : note ? note[1] : 'People can find and book this.'}</small></span>
            <Link className="ui-btn" to={`/experiences/${x.slug}/manage`}><EditRegular /> Manage</Link>
          </div>
        )}

        <h1>{x.title}</h1>
        {x.summary && <p className="xd-sum">{x.summary}</p>}
        <ul className="xd-facts">
          {x.duration_min && <li><ClockRegular /> {guide ? 'About ' : ''}{durationLabel(x.duration_min)}</li>}
          {!guide && <li><PeopleRegular /> Up to {x.group_size} {x.group_size === 1 ? 'guest' : 'guests'}</li>}
          {x.area && <li><LocationRegular /> {x.area}</li>}
        </ul>

        {guide ? (
          <section className="xd-book">
            <h2>Plan your visit</h2>
            <dl className="xd-plan">
              {x.price_note && <div><dt>Cost</dt><dd>{x.price_note}</dd></div>}
              {x.hours && <div><dt>When</dt><dd>{x.hours}</dd></div>}
              {x.meeting_point && <div><dt>Where</dt><dd>{x.meeting_point}<a href={maps} target="_blank" rel="noopener noreferrer">Open in Maps</a></dd></div>}
              {x.phone && <div><dt>Call</dt><dd><a href={`tel:${x.phone.replace(/\s/g, '')}`}>{x.phone}</a></dd></div>}
              {x.website && <div><dt>Website</dt><dd><a href={x.website} target="_blank" rel="noopener noreferrer">{x.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</a></dd></div>}
            </dl>
            {bar && <div className="xd-book-cta">{bar}</div>}
          </section>
        ) : (
        <section className="xd-book">
          <h2>Choose a date</h2>
          {x.sessions.length === 0 ? (
            <p className="xd-muted">No dates are open right now. Message the host to ask about the next one.</p>
          ) : (
            <div className="xd-dates" role="radiogroup" aria-label="Date">
              {x.sessions.map((s) => {
                const d = new Date(s.start_date)
                const full = s.places_left === 0
                return (
                  <button key={s.id} role="radio" aria-checked={picked === s.id} disabled={full} className={`xd-date ${picked === s.id ? 'on' : ''}`} onClick={() => setPicked(s.id)}>
                    <small>{d.toLocaleDateString('en-NG', { weekday: 'short' })}</small>
                    <b>{d.getDate()}</b>
                    <small>{d.toLocaleDateString('en-NG', { month: 'short' })}</small>
                    <span>{timeLabel(d)}</span>
                    <em>{full ? 'Full' : s.places_left !== null && s.places_left <= 5 ? `${s.places_left} left` : ' '}</em>
                  </button>
                )
              })}
            </div>
          )}
          {session && (
            <div className="xd-guests">
              <span><b>Guests</b><small>{naira(session.price)} each</small></span>
              <div className="xd-step" role="group" aria-label="Number of guests">
                <button type="button" aria-label="One less" disabled={count <= 1} onClick={() => setGuests(count - 1)}><SubtractRegular /></button>
                <output aria-live="polite">{count}</output>
                <button type="button" aria-label="One more" disabled={count >= maxGuests} onClick={() => setGuests(count + 1)}><AddRegular /></button>
              </div>
            </div>
          )}
          {bar && <div className="xd-book-cta">{bar}</div>}
        </section>
        )}

        {x.description && (
          <section>
            <h2>What you’ll do</h2>
            <p className={`xd-text ${long && !more ? 'clamp' : ''}`}>{x.description}</p>
            {long && <button className="xd-more" onClick={() => setMore((v) => !v)}>{more ? 'Show less' : 'Read more'}</button>}
          </section>
        )}

        {x.includes.length > 0 && (
          <section>
            <h2>What’s included</h2>
            <ul className="xd-list">{x.includes.map((i) => <li key={i}><CheckmarkRegular aria-hidden="true" /> {i}</li>)}</ul>
          </section>
        )}
        {x.bring.length > 0 && (
          <section>
            <h2>What to bring</h2>
            <ul className="xd-list">{x.bring.map((i) => <li key={i}><BackpackRegular aria-hidden="true" /> {i}</li>)}</ul>
          </section>
        )}

        {x.meeting_point && !guide && (
          <section>
            <h2>Where to meet</h2>
            <p className="xd-text">{x.meeting_point}</p>
            <a className="xd-more" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.lat && x.lng ? `${x.lat},${x.lng}` : `${x.meeting_point} ${x.area || ''} Lagos`)}`} target="_blank" rel="noopener noreferrer">Open in Maps</a>
          </section>
        )}

        {x.status === 'published' && <LinkUpPanel kind="experience" target={x.slug} name={x.title} />}

        {x.curated ? (
          <SourceNote label="About this listing">
            <p>Listed by Wanda from public information{checked ? `, checked on ${checked}` : ''}{x.source_url && <>: <a href={x.source_url} target="_blank" rel="noopener noreferrer">source</a></>}. We keep prices and opening times up to date and recheck them regularly.</p>
            {Array.isArray(x.photo_credits) && x.photo_credits.length > 0 && (
              <p>Photos: {x.photo_credits.map((c, i) => <span key={i}>{i > 0 && '; '}<a href={c.page} target="_blank" rel="noopener noreferrer">{c.by}</a> ({c.license})</span>)}, via Wikimedia Commons.</p>
            )}
            <p><a href={`https://wa.me/2348184495633?text=${encodeURIComponent(`About ${x.title} on Wanda: `)}`} target="_blank" rel="noopener noreferrer">Report a change</a> · <Link to="/experiences/new">Run this? Take bookings on Wanda</Link></p>
          </SourceNote>
        ) : (
        <section>
          <h2>Your host</h2>
          <div className="xd-host">
            <Link to={`/profile/${x.operator_id}`} className="xd-host-who">
              <span className="xd-face">{isImageUrl(x.host?.avatar_url) ? <img src={img(x.host.avatar_url, 96)} alt="" /> : hostName.charAt(0).toUpperCase()}</span>
              <span><b>{hostName}{x.host?.verified && <CheckmarkStarburstFilled className="xd-verified" aria-label="Verified" />}</b>{x.host?.username && <small>@{x.host.username}</small>}</span>
            </Link>
            {!mine && <button className="ui-btn" onClick={message}><ChatRegular /> Message</button>}
          </div>
        </section>
        )}

        {!guide && <p className="xd-safe"><ShieldCheckmarkRegular aria-hidden="true" /> <span>Pay on Wanda by card, transfer or USSD. Your pass comes straight to your phone and email. To change or cancel, message the host.</span></p>}
      </div>

      {bar && <div className="xd-bar">{bar}</div>}

      {booking && (
        <EventRegister event={booking} me={me} myName={myName} placesLeft={left} salesOn={sales.enabled} startQty={count}
          onClose={() => setBooking(null)} onShare={share}
          onDone={() => { trackFeature('experience.booked', { guests: count }); getExperience(slug).then((row) => row && setX(row)) }} />
      )}
      {viewer !== null && <FullscreenViewer images={x.photos.map((p) => img(p, 1600))} startIndex={viewer} onClose={() => setViewer(null)} />}
    </article>
  )
}
