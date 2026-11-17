import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeftRegular, ShareRegular, ClockRegular, PeopleRegular, LocationRegular, CheckmarkRegular, BackpackRegular,
  ShieldCheckmarkRegular, SubtractRegular, AddRegular, ChatRegular, EditRegular, CheckmarkStarburstFilled,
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
import './experiences.css'

const STATUS_NOTE = {
  pending: ['Waiting for review', 'The Wanda team checks every new experience. You’ll get a notification when it’s live.'],
  rejected: ['Needs changes', null],
  paused: ['Paused', 'People can’t see or book it until you resume it.'],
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

  if (x === undefined) return <div className="xd"><div className="xd-hero xq-skel" /><div className="xd-body"><div className="xq-skel" style={{ height: 28, width: '70%', borderRadius: 8 }} /><div className="xq-skel" style={{ height: 120, borderRadius: 12, marginTop: 16 }} /></div></div>
  if (!x) return <EmptyState mark title="We couldn’t find this experience" action={<Link to="/experiences" className="ui-btn ui-btn--primary">See things to do</Link>}>It may have been removed, or the link is wrong.</EmptyState>

  const mine = !!me && me === x.operator_id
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

  return (
    <article className="xd">
      <SEO title={`${x.title}${x.area ? ` in ${x.area}` : ''}: book on Wanda`} description={(x.summary || x.description || '').replace(/\s+/g, ' ').slice(0, 160)} image={x.photos[0]} jsonLd={jsonLd} noIndex={x.status !== 'published'} />

      <div className="xd-hero">
        {x.photos[0] && <img src={img(x.photos[0], 1280)} alt={x.title} fetchPriority="high" onClick={() => setViewer(0)} />}
        <button className="xd-round xd-back" aria-label="Back" onClick={() => goBack(navigate, '/experiences')}><ArrowLeftRegular /></button>
        <button className="xd-round xd-share" aria-label="Share" onClick={share}><ShareRegular /></button>
        {x.photos.length > 1 && <button className="xd-count" onClick={() => setViewer(0)}>1 / {x.photos.length}</button>}
      </div>
      {x.photos.length > 1 && (
        <div className="xd-thumbs">
          {x.photos.slice(1).map((p, i) => <button key={p} onClick={() => setViewer(i + 1)} aria-label={`Photo ${i + 2}`}><img src={img(p, 320)} alt="" loading="lazy" /></button>)}
        </div>
      )}

      <div className="xd-body">
        {mine && (
          <div className="xd-own">
            <span><b>{note ? note[0] : 'Live'}</b><small>{x.status === 'rejected' ? x.review_note || 'Open it, make the changes and save to send it again.' : note ? note[1] : 'People can find and book this.'}</small></span>
            <Link className="ui-btn" to={`/experiences/${x.slug}/manage`}><EditRegular /> Manage</Link>
          </div>
        )}

        <p className="xd-kind">{categoryLabel(x.category)}</p>
        <h1>{x.title}</h1>
        {x.summary && <p className="xd-sum">{x.summary}</p>}
        <ul className="xd-facts">
          {x.duration_min && <li><ClockRegular /> {durationLabel(x.duration_min)}</li>}
          <li><PeopleRegular /> Up to {x.group_size} {x.group_size === 1 ? 'guest' : 'guests'}</li>
          {x.area && <li><LocationRegular /> {x.area}</li>}
        </ul>

        <section>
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
        </section>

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

        {x.meeting_point && (
          <section>
            <h2>Where to meet</h2>
            <p className="xd-text">{x.meeting_point}</p>
            <a className="xd-more" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.lat && x.lng ? `${x.lat},${x.lng}` : `${x.meeting_point} ${x.area || ''} Lagos`)}`} target="_blank" rel="noopener noreferrer">Open in Maps</a>
          </section>
        )}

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

        <p className="xd-safe"><ShieldCheckmarkRegular aria-hidden="true" /> <span>Pay on Wanda by card, transfer or USSD. Your pass comes straight to your phone and email. To change or cancel, message the host.</span></p>
      </div>

      {!mine && x.status === 'published' && (
        <div className="xd-bar">
          <span>
            <b>{session ? naira(session.price * count) : naira(x.price)}</b>
            <small>{session ? `${count} ${count === 1 ? 'guest' : 'guests'} · ${new Date(session.start_date).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' })}` : 'per person'}</small>
          </span>
          <button className="ui-btn ui-btn--gold" disabled={!session || busy || !sales.enabled} onClick={book}>{busy ? 'Opening…' : !session ? 'No dates open' : sales.enabled ? 'Book' : 'Booking opens soon'}</button>
        </div>
      )}

      {booking && (
        <EventRegister event={booking} me={me} myName={myName} placesLeft={left} salesOn={sales.enabled} startQty={count}
          onClose={() => setBooking(null)} onShare={share}
          onDone={() => { trackFeature('experience.booked', { guests: count }); getExperience(slug).then((row) => row && setX(row)) }} />
      )}
      {viewer !== null && <FullscreenViewer images={x.photos.map((p) => img(p, 1600))} startIndex={viewer} onClose={() => setViewer(null)} />}
    </article>
  )
}
