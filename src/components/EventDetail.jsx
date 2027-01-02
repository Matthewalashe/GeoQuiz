import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { goBack } from '../lib/nav.js'
import { supabase } from '../lib/supabase.js'
import { shareLink, toast } from '../lib/share.js'
import { img } from '../lib/imageOptimizer.js'
import { getOrCreateConversation } from '../lib/messaging.js'
import { trackFeature } from '../lib/analytics.js'
import { celebrate } from '../lib/moments.js'
import { FullscreenViewer } from './PhotoGallery.jsx'
import { EmptyState } from './ui/index.jsx'
import EventRegister from './EventRegister.jsx'
import RegisterSheet from './RegisterSheet.jsx'
import { registerTarget } from '../lib/registerTarget.js'
import { splitDescription } from '../lib/eventText.js'
import { hasDraft } from '../lib/drafts.js'
import { OrganiserLinks, SponsorsStrip } from './EventExtras.jsx'
import { eventLinkItems } from '../lib/eventExtras.js'
import ManualPay from './ManualPay.jsx'
import EventMoments from './EventMoments.jsx'
import {
  CalendarRegular, LocationRegular, ShareRegular, CheckmarkCircleFilled, ArrowLeftRegular,
  VideoRegular, MoneyRegular, ChatRegular, CalendarAddRegular, DirectionsRegular,
  TicketDiagonalRegular, DismissRegular, PersonAvailableRegular, ImageRegular, ChevronRightRegular,
  CheckmarkStarburstFilled, CallRegular,
} from '@fluentui/react-icons'
import { WhatsAppIcon } from './PlaceParts.jsx'
import {
  eventWindow, eventStatus, money, naira, paysInApp, downloadIcs, shortLink, passPath, answerText,
  rsvpEvent, eventStats, getTicket, checkInGuest, savedPass, ticketSales,
  reviewRsvp, currentPrice, priceNote, ticketTypes, typesLeft, isLearning, isVote, POLLING_UNIT,
} from '../lib/events.js'
import { LinkUpPanel } from './LinkUp.jsx'
import { faceColour, faceInk } from '../lib/faceColour.js'
import './event.css'
import { AnswerValue } from './FormFile.jsx'
import SEO from './SEO.jsx'
import SourceNote from './SourceNote.jsx'
import { eventSeo } from '../lib/seoData.js'

const longDate = (d) => d.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
const time = (d) => d.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })
const guestName = (r) => r.guest_name || r.profiles?.full_name || r.profiles?.username || 'Guest'

// WhatsApp formatting, which organisers paste in: *bold*, _italic_, ~strike~. Stray markers are dropped.
const WA = /\*([^*\n]+)\*|_([^_\n]+)_|~([^~\n]+)~/
function waFormat(s, key = 'w') {
  const out = []
  let rest = s, n = 0
  for (let m = WA.exec(rest); m; m = WA.exec(rest)) {
    if (m.index) out.push(clean(rest.slice(0, m.index)))
    const inner = waFormat(m[1] ?? m[2] ?? m[3], `${key}${n}`)
    out.push(m[1] != null ? <b key={`${key}${n}`}>{inner}</b> : m[2] != null ? <i key={`${key}${n}`}>{inner}</i> : <s key={`${key}${n}`}>{inner}</s>)
    rest = rest.slice(m.index + m[0].length); n++
  }
  if (rest) out.push(clean(rest))
  return out
}
const clean = (s) => s.replace(/(^|[\s:.,!])[*_~]+|[*_~]+(?=[\s:.,!]|$)/g, '$1')

function Linkified({ text }) {
  return String(text || '').split(/(https?:\/\/[^\s]+)/g).map((p, i) => (i % 2
    ? <a key={i} href={p} target="_blank" rel="noopener noreferrer">{p.replace(/^https?:\/\//, '').slice(0, 40)}{p.length > 48 ? '…' : ''}</a>
    : <span key={i}>{waFormat(p, `p${i}`)}</span>))
}

function Avatar({ src, name, size = 36 }) {
  return (
    <span className="ed-av" style={{ width: size, height: size, ...(src && /^(https?:)?\//.test(src) ? {} : { background: faceColour(name), color: faceInk(name) }) }}>
      {src && /^(https?:)?\//.test(src) ? <img src={img(src, 96)} alt="" loading="lazy" /> : (name || '?').charAt(0).toUpperCase()}
    </span>
  )
}

const TIX_TONES = ['sand', 'sage', 'sky', 'blush', 'lilac']
const DARK_TONES = ['dark', 'night', 'wine'] // tables and boxes: charcoal, midnight, wine in turn

/** The organiser's logo; without one, their monogram in gold on charcoal (never a random colour). */
function OrgLogo({ src, name }) {
  const has = src && /^(https?:)?\//.test(src)
  const words = String(name || '').replace(/\(.*?\)/g, '').split(/\s+/).filter((w) => w && !/^(the|with|and|of|by|a|&)$/i.test(w))
  const mono = (words.length > 1 ? [...words[0]][0] + [...words[1]][0] : [...(words[0] || '?')][0]).toUpperCase()
  return <span className={`ed-logo ${has ? '' : 'ed-logo--mono'}`} aria-hidden="true">{has ? <img src={img(src, 160)} alt="" loading="lazy" /> : mono}</span>
}

export default function EventDetail() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const ticketId = params.get('ticket') // set by the QR code on a pass
  const [event, setEvent] = useState(undefined)
  const [me, setMe] = useState(null)
  const [momentsOpen, setMomentsOpen] = useState(false) // photos and reviews can be added (the event has started)
  const [myName, setMyName] = useState('')
  const [stats, setStats] = useState(null)
  const [rsvps, setRsvps] = useState([]) // organiser only
  const [mine, setMine] = useState(null)
  const [organizer, setOrganizer] = useState(null)
  const [busy, setBusy] = useState(false)
  // ?register=1 (from "Continue" on the dashboard) opens the form straight away
  const [register, setRegister] = useState(() => params.get('register') === '1')
  // keep ?register=1 in the address while the form is open, so a phone that reloads the page (switching apps) reopens it with the answers kept
  useEffect(() => {
    const u = new URL(window.location.href)
    if ((u.searchParams.get('register') === '1') === register) return
    if (register) u.searchParams.set('register', '1'); else u.searchParams.delete('register')
    window.history.replaceState(window.history.state, '', u.pathname + u.search + u.hash)
  }, [register])
  const [official, setOfficial] = useState(null) // the organiser's registration or checkout link being opened inside Wanda
  const officialMoment = useRef(false) // a share prompt waits for them to come back from the organiser's page
  const [pickTicket, setPickTicket] = useState(null)
  const [tiersLeft, setTiersLeft] = useState({})
  const [draft, setDraft] = useState(false)
  const [changing, setChanging] = useState(false)
  const [viewer, setViewer] = useState(false)
  const [pastAt, setPastAt] = useState(null)
  const [moreText, setMoreText] = useState(false)
  const [moreAso, setMoreAso] = useState(false)
  const [scanned, setScanned] = useState(null) // the pass an organiser just scanned
  const [sales, setSales] = useState({ enabled: false })
  const [now, setNow] = useState(() => Date.now())
  const [teamRole, setTeamRole] = useState(null) // 'admin' | 'door' when you help run this event

  const refresh = useCallback(async (ev, uid) => {
    const s = await eventStats(ev.id)
    if (s) setStats(s)
    if (ticketTypes(ev).length) typesLeft(ev.id).then(setTiersLeft).catch(() => {})
    // the organiser and their team see the guest list
    let staff = !!uid && uid === ev.organizer_id
    if (uid && !staff) {
      const { data: tr } = await supabase.from('event_team').select('role').eq('event_id', ev.id).eq('user_id', uid).eq('status', 'active').maybeSingle().then((x) => x, () => ({ data: null }))
      setTeamRole(tr?.role || null)
      staff = !!tr
    }
    if (staff) {
      const { data } = await supabase.from('event_rsvps').select('*, profiles:user_id(username,full_name,avatar_url)').eq('event_id', ev.id).order('created_at', { ascending: false })
      setRsvps(data || [])
      if (!s) { // before the 13 October update: count from the list
        const going = (data || []).filter((r) => r.status === 'interested')
        setStats({ going: going.length, maybe: (data || []).filter((r) => r.status === 'maybe').length, left: ev.max_capacity ? Math.max(0, ev.max_capacity - going.length) : null, faces: [] })
      }
    }
    if (uid) {
      const { data } = await supabase.from('event_rsvps').select('*').eq('event_id', ev.id).eq('user_id', uid).maybeSingle()
      setMine(data || null)
    } else {
      const id = savedPass(ev.slug)
      const t = id ? await getTicket(id) : null
      setMine(t && t.event_id === ev.id ? { ...t, guest: true } : null)
    }
  }, [])

  const [venues, setVenues] = useState([])
  useEffect(() => {
    if (!supabase) return
    let live = true
    ;(async () => {
      const [{ data: auth }, { data: ev }] = await Promise.all([
        supabase.auth.getSession(),
        supabase.from('events').select('*').eq('slug', slug).maybeSingle(),
      ])
      if (!live) return
      const uid = auth?.session?.user?.id || null
      setMe(uid)
      // a film's old event listing: films live on their own page now
      if (ev?.movie_slug && !params.get('ticket')) { navigate(`/movies/${ev.movie_slug}`, { replace: true }); return }
      // one date of an experience: visitors belong on the experience's page (the host, and a pass being scanned, stay here)
      if (ev?.experience_id && uid !== ev.organizer_id && !params.get('ticket')) {
        const { data: x } = await supabase.from('experiences').select('slug').eq('id', ev.experience_id).maybeSingle().then((r) => r, () => ({ data: null }))
        if (!live) return
        if (x?.slug) { navigate(`/experiences/${x.slug}`, { replace: true }); return }
      }
      setEvent(ev && ev.kind !== 'appointment' ? ev : null)
      setNow(Date.now())
      if (!ev) return
      refresh(ev, uid)
      // one event at several venues ("Greater Lagos Countdown 2027: Ikeja"): the others, to pick the nearest
      const series = String(ev.title).split(': ')[0]
      if (ev.curated && series.length > 11 && !/[%,()]/.test(series)) supabase.from('events').select('slug, title, venue_name, venue_address, image_url').eq('curated', true).eq('status', 'published').eq('visibility', 'public').eq('start_date', ev.start_date).ilike('title', `${series}%`).order('slug').limit(12)
        .then(({ data }) => live && setVenues((data || []).filter((v) => v.title === series || v.title.startsWith(`${series}: `))))
      else setVenues([])
      hasDraft(ev.id, !!uid).then((d) => live && setDraft(d)) // an unfinished form: "Continue your registration"
      ticketSales().then((s) => live && setSales(s))
      if (uid) supabase.from('profiles').select('full_name, username').eq('id', uid).maybeSingle().then(({ data }) => live && setMyName(data?.full_name || data?.username || ''))
      if (ev.organizer_id) {
        supabase.from('profiles').select('id, username, full_name, avatar_url').eq('id', ev.organizer_id).maybeSingle()
          .then(({ data }) => { if (live) setOrganizer(data) })
      }
    })()
    return () => { live = false }
    // only a new event reloads the page: the ?ticket= scan link and navigate don't
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, refresh])

  // an organiser scanning a pass at the door
  const isOwner = !!me && !!event && me === event.organizer_id
  // the organiser and co-admins run everything; door staff get the scanner and guest list
  const isOrganizer = isOwner || !!teamRole
  useEffect(() => {
    if (!isOrganizer || !ticketId) return
    let live = true
    getTicket(ticketId).then((t) => {
      if (!live) return
      const row = rsvps.find((r) => r.id === ticketId)
      setScanned(t && t.event_id === event.id ? { ...t, answers: row?.answers } : row ? { ...row, name: guestName(row) } : 'none')
    })
    return () => { live = false }
  }, [isOrganizer, ticketId, event, rsvps])
  const scan = isOrganizer && ticketId && (scanned === 'none' || scanned?.id === ticketId) ? scanned : null

  if (event === undefined) {
    return (
      <div className="ed" aria-busy="true">
        <div className="ed-top ed-skel" />
        <div className="ed-body"><div className="ed-skel" style={{ height: 28, width: '70%', borderRadius: 8 }} /><div className="ed-skel" style={{ height: 120, marginTop: 16, borderRadius: 18 }} /></div>
      </div>
    )
  }
  if (!event) {
    return <EmptyState noIndex mark title="We couldn’t find this event" action={<Link to="/pass" className="ui-btn ui-btn--primary">See events</Link>}>It may have been removed or the link is wrong.</EmptyState>
  }
  // scholarships, fellowships and training aren't on Wanda any more
  if (isLearning(event)) return <Navigate to="/pass" replace />

  const fields = Array.isArray(event.registration_fields) ? event.registration_fields : []
  const going = Number(stats?.going || 0)
  const left = stats?.left ?? (event.max_capacity ? Math.max(0, event.max_capacity - going) : null)
  const full = left === 0
  const status = eventStatus(event, now)
  const { start, end } = eventWindow(event)
  // a night that runs past midnight is still one day
  const sameDay = start && end && (start.toDateString() === end.toDateString() || end - start < 18 * 36e5)
  const physical = event.venue_type !== 'virtual' && (event.venue_name || event.venue_address)
  const online = (event.venue_type === 'virtual' || event.venue_type === 'both') && event.meeting_link
  const vote = isVote(event)
  const mapUrl = vote ? POLLING_UNIT : event.lat && event.lng
    ? `https://www.google.com/maps/dir/?api=1&destination=${event.lat},${event.lng}`
    : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent([event.venue_name, event.venue_address].filter(Boolean).join(', '))}`
  // the live map finds a venue by its name, or by the organiser's pin
  const mapQuery = physical && !vote && !status.ended && !/announced|\btba\b|\bvarious\b/i.test(`${event.venue_name} ${event.venue_address}`)
    ? (event.lat && event.lng ? `${event.lat},${event.lng}` : [event.venue_name, event.venue_address].filter(Boolean).join(', ')) : ''
  // events Wanda listed from public announcements show their real organiser, never the Wanda account that posted them
  const orgName = event.curated ? (event.organizer_name || 'To be announced') : (event.organizer_name || organizer?.full_name || organizer?.username || 'The organiser')
  // photo credits written into seeded descriptions stay in the CMS, not on the page
  // listed events: the "Tickets" paragraph goes once the ticket list shows the prices; phone numbers move to Reservations
  const { about, contacts } = splitDescription([event.description, event.about].filter(Boolean).join('\n\n').split(/\n\s*\n/)
    .filter((b) => !/^(Poster photo|Background photo|Photo|Photos):/i.test(b.trim())).join('\n\n'), { dropTickets: event.curated && ticketTypes(event).length > 0 })
  const longText = about.length > 420
  const waiting = mine?.status === 'interested' && mine?.approval_status === 'pending'
  const turnedDown = mine?.status === 'interested' && mine?.approval_status === 'declined'
  const isGoing = mine?.status === 'interested' && !waiting && !turnedDown
  // events Wanda lists: register or buy on the organiser's own page, opened inside Wanda (RegisterSheet)
  const officialUrl = event.curated ? (event.links?.register || event.links?.tickets || null) : null
  const officialTickets = !!officialUrl && !event.links?.register && !event.is_free
  const officialLabel = officialTickets ? 'Get tickets' : 'Register'
  // a listed event sold night by night (a checkout per ticket type): the main button takes you to the nights, not to one of them
  const pickNight = event.curated && new Set(ticketTypes(event).map((t) => t.url).filter(Boolean)).size > 1
  // url: a ticket type's own checkout, else the event's. Checkouts that can't show inside Wanda open straight away, no extra step.
  const officialDone = () => {
    if (!officialMoment.current) return
    officialMoment.current = false
    celebrate({ type: 'event', kind: 'interested', event }, 600)
  }
  const openOfficial = (url = officialUrl) => {
    if (url === officialUrl && pickNight) { document.getElementById('tickets')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return }
    const target = registerTarget(url)
    if (!target) return
    trackFeature('event.official_open', { provider: target.provider })
    // share prompt when they come back from the organiser's page (or close it inside Wanda)
    if (!isGoing) officialMoment.current = true
    if (target.kind === 'away') {
      window.open(url, '_blank', 'noopener')
      // back on Wanda (a tab switch, or an installed app coming to the front)
      const back = () => {
        if (document.visibilityState !== 'visible') return
        window.removeEventListener('focus', back); document.removeEventListener('visibilitychange', back)
        officialDone()
      }
      setTimeout(() => { window.addEventListener('focus', back); document.addEventListener('visibilitychange', back) }, 400)
    } else setOfficial(url)
    // signed in: it goes in their plans, with reminders, as they register
    if (me && !isGoing) rsvpEvent(event, 'interested', { userId: me }).then((r) => setMine((m) => ({ ...(m || {}), ...r, status: 'interested' }))).catch(() => {})
  }
  const pendingPay = mine?.status === 'pending'
  const inApp = paysInApp(event)
  const canBuy = inApp && sales.enabled
  const myPass = mine?.guest ? passPath(slug, mine.id) : passPath(slug)

  async function quickRsvp(statusValue) {
    if (busy) return
    setBusy(true)
    try {
      await rsvpEvent(event, statusValue, { userId: me })
      trackFeature('event.rsvp', { status: statusValue })
      toast('Got it. You’re not going')
      setChanging(false)
      refresh(event, me)
    } catch (e) { toast(e.message) }
    setBusy(false)
  }

  function share() {
    trackFeature('event.share')
    const when = start ? start.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' }) : ''
    shareLink({ title: event.title, text: [when, event.venue_name?.split(',')[0], money(event)].filter(Boolean).join(' · '), url: shortLink(event) })
  }

  async function message() {
    if (!me) { navigate(`/auth?redirect=${encodeURIComponent(`/pass/${slug}`)}`); return }
    try {
      const { conversation } = await getOrCreateConversation(me, event.organizer_id)
      if (conversation) navigate(`/messages/${conversation.id}`)
    } catch { toast('Couldn’t open the chat. Try again.') }
  }

  async function checkIn(id, undo = false) {
    try {
      const r = await checkInGuest(id, undo)
      toast(undo ? 'Check-in undone' : r.already ? 'Already checked in' : 'Checked in')
      setRsvps((list) => list.map((x) => (x.id === id ? { ...x, checked_in_at: r.checked_in_at } : x)))
      setScanned((s) => (s && s !== 'none' && s.id === id ? { ...s, checked_in_at: r.checked_in_at, already: r.already } : s))
    } catch (e) { toast(e.message) }
  }

  async function review(r, decision) {
    try {
      await reviewRsvp(r.id, decision)
      setRsvps((list) => list.map((x) => (x.id === r.id ? { ...x, approval_status: decision } : x)))
      toast(decision === 'approved' ? 'Approved. We’ve emailed their pass.' : 'Request declined')
    } catch (e) { toast(e.message) }
  }

  // the main button at the bottom
  let cta
  if (vote) cta = status.ended
    ? <button className="ui-btn ed-cta" disabled>Voting has closed</button>
    : <a className="ui-btn ui-btn--primary ed-cta" href={POLLING_UNIT} target="_blank" rel="noopener noreferrer" onClick={() => trackFeature('event.polling_unit', { slug: event.slug })}><LocationRegular /> Find my polling unit</a>
  else if (isOrganizer) cta = <Link className="ui-btn ui-btn--primary ed-cta" to={`/pass/${slug}/manage`}>Manage event</Link>
  else if (status.ended && momentsOpen) cta = (
    <button className="ui-btn ui-btn--primary ed-cta" onClick={() => document.getElementById('moments')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
      Add photos and reviews
    </button>
  )
  else if (status.ended) cta = <button className="ui-btn ed-cta" disabled>This event has ended</button>
  else if (officialUrl) cta = (
    <button className="ui-btn ui-btn--gold ed-cta" onClick={() => openOfficial()}>
      <TicketDiagonalRegular /> {isGoing ? `You’re going · ${officialTickets ? 'Tickets' : 'Registration'}` : pickNight ? 'Choose your night' : event.is_free && !officialTickets ? 'Register free' : officialLabel}
    </button>
  )
  else if (isGoing && event.curated) cta = <button className="ui-btn ed-cta" onClick={() => setChanging(true)}>You’re going</button>
  else if (isGoing) cta = <Link className="ui-btn ui-btn--primary ed-cta" to={myPass}><TicketDiagonalRegular /> My pass</Link>
  else if (waiting) cta = <button className="ui-btn ed-cta" onClick={() => setChanging(true)}>Request sent</button>
  else if (turnedDown) cta = <button className="ui-btn ed-cta" disabled>Not accepted</button>
  else if (full && event.allow_waitlist && !inApp) cta = <button className="ui-btn ui-btn--primary ed-cta" onClick={() => setRegister(true)}>Join the waitlist</button>
  else if (full) cta = <button className="ui-btn ed-cta" disabled>Sold out</button>
  else if (pendingPay) cta = <button className="ui-btn ui-btn--gold ed-cta" onClick={() => setRegister(true)}>Finish payment</button>
  else if (inApp && !sales.enabled) cta = <button className="ui-btn ed-cta" disabled>Tickets open soon</button>
  else cta = <button className={`ui-btn ${canBuy ? 'ui-btn--gold' : 'ui-btn--primary'} ed-cta`} onClick={() => { setRegister(true); trackFeature('event.rsvp_open', { draft }) }}>{draft ? 'Continue your registration' : canBuy ? 'Get tickets' : 'RSVP'}</button>

  // the price and the main button: a bar along the bottom on phones, the foot of the side column on wide screens
  const barInner = (
    <>
      {isGoing && !status.ended && !isOrganizer && !mine?.guest ? (
        <button type="button" className="ed-bar-state" onClick={() => setChanging(true)}>
          <CheckmarkCircleFilled />
          <span>You’re going<small>Change</small></span>
        </button>
      ) : waiting && !status.ended ? (
        <span className="ed-bar-state"><span className="ed-maybe" aria-hidden="true">…</span><span>Waiting for the host<small>You’ll get your pass by email</small></span></span>
      ) : isGoing && !status.ended ? (
        <span className="ed-bar-state"><CheckmarkCircleFilled /><span>You’re going</span></span>
      ) : status.ended && momentsOpen ? (
        <span className="ed-bar-state"><span>How was it?</span></span>
      ) : (
        <span className="ed-bar-price"><b>{vote ? 'Every vote counts' : money(event)}</b>{going > 0 ? <small>{going} going</small> : left !== null && left > 0 ? <small>{left} places</small> : null}</span>
      )}
      {cta}
    </>
  )

  return (
    <div className="ed">
      <SEO {...eventSeo(event, { start, end, organizer: orgName })} />
      {/* like a cinema: the poster on charcoal, with what, when and where below it */}
      <section className={`ed-top ${event.image_url ? '' : 'ed-top--blank'}`}>
        <button className="ed-float ed-float--l" aria-label="Back" onClick={() => goBack(navigate, '/pass')}><ArrowLeftRegular /></button>
        <button className="ed-float ed-float--r" aria-label="Share" onClick={share}><ShareRegular /></button>
        <div className="ed-top-in">
          {event.image_url && (
            <button type="button" className="ed-poster" onClick={() => setViewer(true)} aria-label="See the poster full screen">
              <img className="ed-poster-img" src={img(event.image_url, 960)} alt={`${event.title} poster`} fetchPriority="high" />
            </button>
          )}
          <div className="ed-head">
            <div className="ed-chips">
              {status.label && <span className={`ed-chip ${status.live ? 'live' : status.ended ? 'ended' : 'soon'}`}>{status.live && <i aria-hidden="true" />}{status.label}</span>}
              {event.category && <span className="ed-chip">{event.category}</span>}
              {event.visibility === 'private' && <span className="ed-chip">Invite only</span>}
            </div>
            <h1 className="ed-title">{event.title}{event.premium && <CheckmarkStarburstFilled className="ed-verified" aria-label="Verified event" />}</h1>
            <p className="ed-meta">{[start && start.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' }) + (event.start_time ? `, ${time(start)}` : ''), physical ? (event.venue_name || event.venue_address).split(',')[0] : online ? 'Online' : null].filter(Boolean).join(' · ')}</p>
            {going > 0 && (
              <div className="ed-crowd">
                {stats?.faces?.length > 0 && (
                  <span className="ed-stack">{stats.faces.slice(0, 5).map((f, i) => <Avatar key={i} src={f.avatar_url} name={f.name} size={28} />)}</span>
                )}
                <span><b>{going}</b> going</span>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="ed-body">
        {scan && (
          <div className={`ed-scan ${scan !== 'none' && scan.status === 'interested' && (!scan.approval_status || scan.approval_status === 'approved') ? (scan.checked_in_at && scan.already ? 'warn' : 'ok') : 'bad'}`} role="status">
            <button type="button" className="ed-scan-x" aria-label="Close" onClick={() => setParams({}, { replace: true })}><DismissRegular /></button>
            {scan === 'none' ? <><b>Not on your guest list</b><small>This pass doesn’t match anyone who registered.</small></>
              : scan.status !== 'interested' ? <><b>{scan.name} isn’t going</b><small>{scan.status === 'pending' ? 'Their payment didn’t go through.' : 'They changed their RSVP.'}</small></>
              : scan.approval_status === 'pending' ? <><b>{scan.name} is waiting for approval</b><small>Approve them first, then check them in.</small><button className="ui-btn ui-btn--primary" onClick={() => review(scan, 'approved').then(() => setScanned((s) => ({ ...s, approval_status: 'approved' })))}>Approve</button></>
              : scan.approval_status === 'declined' ? <><b>{scan.name} was declined</b><small>You turned down this request.</small></>
                : (
                  <>
                    <small>{scan.checked_in_at ? `Checked in ${new Date(scan.checked_in_at).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })}` : 'Valid pass'}</small>
                    <b>{scan.name}{scan.qty > 1 ? ` · admits ${scan.qty}` : ''}</b>
                    <small>{event.is_free ? 'Free event' : scan.payment_status === 'paid' ? `Paid ${naira(scan.amount)} on Wanda` : scan.has_paid ? (scan.organizer_confirmed ? 'Payment confirmed' : 'Says they’ve paid: check your account') : 'Not paid yet'}</small>
                    {fields.length > 0 && scan.answers && fields.map((f) => answerText(scan.answers[f.id]) && <small key={f.id}>{f.label}: <AnswerValue value={scan.answers[f.id]} /></small>)}
                    {scan.checked_in_at
                      ? <button className="ui-btn" onClick={() => checkIn(scan.id, true)}>Undo check-in</button>
                      : <button className="ui-btn ui-btn--gold" onClick={() => checkIn(scan.id)}><PersonAvailableRegular /> Check in</button>}
                  </>
                )}
          </div>
        )}
        <div className="ed-side">
        <div className="ed-tiles">
          {start && (
            <div className="ed-tile ed-tile--date">
              <span className="ed-cal" aria-hidden="true"><small>{start.toLocaleDateString('en-NG', { month: 'short' })}</small><b>{start.getDate()}</b><i>{start.toLocaleDateString('en-NG', { weekday: 'short' })}</i></span>
              <div>
                <small className="ed-tile-k">When</small>
                <b>{longDate(start)}{end && !sameDay && <> to {longDate(end)}</>}</b>
                {event.start_time && <small>{time(start)}{event.end_time && end ? ` to ${time(end)}` : ''}</small>}
                {!status.ended && <button type="button" className="ed-link" onClick={() => downloadIcs(event)}><CalendarAddRegular /> Add to calendar</button>}
              </div>
            </div>
          )}
          {physical && (
            <a className="ed-tile ed-tile--venue" href={mapUrl} target="_blank" rel="noopener noreferrer">
              <span className="ed-tile-ico"><LocationRegular /></span>
              <div>
                <small className="ed-tile-k">Where</small>
                <b>{event.venue_name || event.venue_address}</b>
                {event.venue_name && event.venue_address && <small>{event.venue_address}</small>}
                <span className="ed-link"><DirectionsRegular /> {vote ? 'Find yours' : 'Directions'}</span>
              </div>
            </a>
          )}
          {online && (
            <div className="ed-tile ed-tile--venue">
              <span className="ed-tile-ico"><VideoRegular /></span>
              <div>
                <small className="ed-tile-k">Where</small>
                <b>Online event</b>
                {isGoing || isOrganizer ? <a className="ed-link" href={event.meeting_link} target="_blank" rel="noopener noreferrer">Join link</a> : <small>The link shows here once you RSVP.</small>}
              </div>
            </div>
          )}
          {!vote && <div className="ed-tile ed-tile--price">
            <span className="ed-tile-ico"><MoneyRegular /></span>
            <div>
              <small className="ed-tile-k">Tickets</small>
              <b>{money(event)}{!event.is_free && !ticketTypes(event).length && currentPrice(event) > 0 && <small className="ed-inline"> per person</small>}</b>
              {priceNote(event) && <small className="ed-muted">Then {priceNote(event)}</small>}
              {inApp && <small>Pay on Wanda. Your pass arrives instantly.</small>}
              {left !== null && <small>{left > 0 ? `${left} of ${event.max_capacity} ${left === 1 ? 'place' : 'places'} left` : 'No places left'}</small>}
            </div>
          </div>}
          {going > 0 && (
            <div className="ed-tile ed-tile--going">
              <span className="ed-stack">{(stats?.faces || []).slice(0, 4).map((f, i) => <Avatar key={i} src={f.avatar_url} name={f.name} size={30} />)}</span>
              <div><small className="ed-tile-k">Going</small><b>{going} {going === 1 ? 'person' : 'people'}</b></div>
            </div>
          )}
        </div>
        <div className="ed-side-cta">{barInner}</div>
        </div>

        {/* once it has started: photos and reviews from the people who were there */}
        {!vote && (status.live || status.ongoing || status.ended) && <EventMoments event={event} me={me} onOpen={setMomentsOpen} />}

        {venues.length > 1 && (
          <section className="ed-sec ed-venues" aria-label="Venues">
            <h2>{venues.length} venues</h2>
            <div className="ed-venues-row" data-no-swipe>
              {venues.map((v) => (
                <Link key={v.slug} to={`/pass/${v.slug}`} className={v.slug === event.slug ? 'on' : ''} aria-current={v.slug === event.slug ? 'page' : undefined}>
                  <img src={img(v.image_url, 240)} alt="" loading="lazy" decoding="async" />
                  <b>{v.title.split(': ')[1] || String(v.venue_address || v.venue_name || '').split(',')[0]}</b>
                  <small>{v.venue_name}</small>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* photos from past editions: what the night looks like, to sell this one */}
        {Array.isArray(event.past_photos) && event.past_photos.length > 0 && (
          <section className={`ed-sec ed-past ${/poster|line-?up/i.test(event.past_label || '') ? 'ed-past--posters' : ''}`} aria-label={event.past_label || 'Past editions'}>
            <h2>{event.past_label || 'Past editions'}</h2>
            <div className="ed-past-row" data-no-swipe>
              {event.past_photos.map((src, i) => (
                <button key={src} type="button" className="ed-past-shot" onClick={() => setPastAt(i)} aria-label={`Photo ${i + 1} of ${event.past_photos.length}`}>
                  <img src={img(src, 640)} alt="" loading="lazy" decoding="async" />
                </button>
              ))}
            </div>
          </section>
        )}

        {mapQuery && (
          <section className="ed-sec ed-way" aria-label="Getting there">
            <h2>Getting there</h2>
            <div className="ed-way-card">
              <iframe title={`Map to ${event.venue_name || event.venue_address}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen
                src={`https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=15&output=embed`} />
              <div>
                <p><b>{event.venue_name || event.venue_address}</b>{event.venue_name && event.venue_address && <small>{event.venue_address}</small>}</p>
                <a className="ui-btn ui-btn--primary" href={mapUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackFeature('event.directions', { slug: event.slug })}><DirectionsRegular /> Get directions</a>
              </div>
            </div>
          </section>
        )}

        {/* good to know, like Eventbrite: the facts people scan for, as chips */}
        {(() => {
          const nDays = start && end && !sameDay ? Math.round((new Date(end.getFullYear(), end.getMonth(), end.getDate()) - new Date(start.getFullYear(), start.getMonth(), start.getDate())) / 864e5) + 1 : 1
          const facts = [
            event.category && [<TicketDiagonalRegular key="i" />, event.category],
            nDays > 1 && [<CalendarRegular key="i" />, `${nDays} days`],
            event.start_time && [<CalendarAddRegular key="i" />, `Starts ${time(start)}`],
            inApp && [<CheckmarkCircleFilled key="i" />, 'Instant pass on Wanda'],
            event.is_free && !vote && [<MoneyRegular key="i" />, 'Free entry'],
            online && [<VideoRegular key="i" />, 'Watch online'],
          ].filter(Boolean)
          return facts.length > 1 && (
            <section className="ed-sec ed-sec--card ed-good">
              <h2>Good to know</h2>
              <div className="ed-good-row">{facts.map(([icon, label]) => <span key={label}><i aria-hidden="true">{icon}</i>{label}</span>)}</div>
            </section>
          )
        })()}

        {ticketTypes(event).length > 0 && (
          <section className="ed-sec ed-tickets" id="tickets">
            <h2>Tickets</h2>
            <div className="ed-tix">
              {(() => { let darkN = 0; return ticketTypes(event).map((t, i) => {
                const l = tiersLeft[t.id]
                const out = l === 0 || !!t.sold_out // sold_out: copied from the seller's page, for events Wanda lists
                const buyable = inApp && sales.enabled && !isOrganizer && !isGoing && !status.ended && !full && !out
                // events Wanda lists: each ticket type goes straight to its own checkout (or the event's), never a homepage
                const buyAt = event.curated && !status.ended && !out ? (t.url || event.links?.tickets || null) : null
                const action = buyAt || buyable ? (Number(t.price) || t.price == null ? 'Get tickets' : 'Register') : null
                // every card its own colour: tables and boxes charcoal, VIP-type gold, the rest a rotation of soft tints
                const tone = t.tag === 'black' || /\b(table|box|section|suite)\b/i.test(t.name) ? DARK_TONES[darkN++ % DARK_TONES.length] : t.tag === 'gold' ? 'gold' : TIX_TONES[i % TIX_TONES.length]
                const body = (
                  <>
                    <span className="ed-tix-name">{t.name}</span>
                    {t.price != null && <b className="ed-tix-price">{Number(t.price) ? <>{t.from && <em>From</em>}{naira(t.price)}</> : 'Free'}</b>}
                    {t.about && <small>{t.about}</small>}
                    {(out || (l != null && l <= 20)) && <small className="ed-tix-left">{out ? 'Sold out' : `${l} left`}</small>}
                    {action && <span className="ed-tix-gap" />}
                    {action && <span className="ed-tix-stub">{action}<ChevronRightRegular aria-hidden="true" /></span>}
                  </>
                )
                const cls = `ed-tix-card ed-tix--${tone} ${out ? 'out' : ''}`
                if (buyAt) return <button key={t.id} type="button" className={cls} onClick={() => openOfficial(buyAt)}>{body}</button>
                return buyable
                  ? <button key={t.id} type="button" className={cls} onClick={() => { setPickTicket(t.id); setRegister(true); trackFeature('event.rsvp_open', { from: 'ticket_type' }) }}>{body}</button>
                  : <div key={t.id} className={cls}>{body}</div>
              }) })()}
            </div>
          </section>
        )}

        {/* tables and enquiries by phone: call or WhatsApp straight from here */}
        {contacts.length > 0 && !status.ended && (
          <section className="ed-sec ed-sec--card ed-resv">
            <h2>{contacts.some((c) => /table|reserv|book|section|box/i.test(c.label)) ? 'Reservations' : 'Enquiries'}</h2>
            <ul>
              {contacts.map((c) => (
                <li key={c.tel}>
                  <span className="ed-resv-who"><small>{c.label}</small><b>{c.show}</b></span>
                  <a className="ed-resv-btn" href={c.tel} aria-label={`Call ${c.show}`} onClick={() => trackFeature('event.reserve_call')}><CallRegular /> Call</a>
                  {c.wa && <a className="ed-resv-btn ed-resv-btn--wa" href={c.wa} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${c.show}`} onClick={() => trackFeature('event.reserve_whatsapp')}><WhatsAppIcon /> WhatsApp</a>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {event.premium && !status.ended && !isOrganizer && (
          <Link className="ed-dp" to={`/pass/${slug}/dp`}>
            <ImageRegular />
            <span><b>Make your “I’m going” picture</b><small>Add your photo and post it on your status</small></span>
            <ChevronRightRegular />
          </Link>
        )}

        {isGoing && !event.curated && !event.is_free && !inApp && (event.pay_details || event.payment_link) && !status.ended && (
          <ManualPay event={event} rsvp={mine} onReported={(p) => setMine((m) => ({ ...m, ...p }))} />
        )}

        {about && (
          <section className="ed-sec ed-sec--card">
            <h2>About</h2>
            <p className={`ed-about ${longText && !moreText ? 'clamped' : ''}`}><Linkified text={about} /></p>
            {longText && <button type="button" className="ed-more" onClick={() => setMoreText((v) => !v)}>{moreText ? 'Show less' : 'Read more'}</button>}
          </section>
        )}

        {!status.ended && event.visibility !== 'private' && <LinkUpPanel kind="event" target={event.slug} name={event.title} />}

        {event.curated ? (event.organizer_name && event.organizer_name !== 'Wanda') && (
          <section className="ed-sec">
            <h2>Organiser</h2>
            <div className="ed-host">
              <div className="ed-host-top">
                <OrgLogo src={event.organizer_logo_url} name={orgName} />
                <span className="ed-host-who"><small>Organised by</small><b>{orgName}</b></span>
              </div>
              <OrganiserLinks links={event.links} />
            </div>
            <SourceNote label="About this listing"><p>Listed by Wanda from the organiser’s public announcements. We keep times, tickets and changes up to date here.{event.source_url && <> <a href={event.source_url} target="_blank" rel="noopener noreferrer">Source</a></>}</p></SourceNote>
          </section>
        ) : (
        <section className="ed-sec">
          <h2>Organiser</h2>
          <div className="ed-host">
            <div className="ed-host-top">
              <Link to={event.organizer_id ? `/profile/${event.organizer_id}` : '#'} className="ed-host-me">
                <OrgLogo src={event.organizer_logo_url || organizer?.avatar_url} name={orgName} />
                <span className="ed-host-who"><small>Organised by</small><b>{orgName}</b>{organizer?.username && <em>@{organizer.username}</em>}</span>
              </Link>
              {event.organizer_id && !isOrganizer && <button className="ui-btn" onClick={message}><ChatRegular /> Message</button>}
            </div>
            <OrganiserLinks links={event.links} />
          </div>
        </section>
        )}

        {/* Wanda's own listings have no organiser card: their links (if any) stand alone, and only when there are some */}
        {event.curated && !(event.organizer_name && event.organizer_name !== 'Wanda') && eventLinkItems(event.links).length > 0 && (
          <section className="ed-sec">
            <h2>Website and socials</h2>
            <div className="ed-host"><OrganiserLinks links={event.links} /></div>
          </section>
        )}

        {Array.isArray(event.sponsors) && event.sponsors.length > 0 && (
          <section className="ed-sec"><SponsorsStrip sponsors={event.sponsors} title="Sponsored by" /></section>
        )}

        {(event.aso_ebi_details || event.aso_ebi_link) && (
          <section className="ed-sec">
            <h2>Aso-ebi and souvenirs</h2>
            <div className="ed-card">
              {event.aso_ebi_details && <p className={`ed-about ${event.aso_ebi_details.length > 420 && !moreAso ? 'clamped' : ''}`}><Linkified text={event.aso_ebi_details} /></p>}
              {event.aso_ebi_details?.length > 420 && <button type="button" className="ed-more" onClick={() => setMoreAso((v) => !v)}>{moreAso ? 'Show less' : 'Read more'}</button>}
              {event.aso_ebi_link && <a className="ui-btn" href={event.aso_ebi_link} target="_blank" rel="noopener noreferrer">Order or ask</a>}
            </div>
          </section>
        )}

      </div>

      <aside className="ed-bar">{barInner}</aside>

      {changing && (
        <div className="ed-sheet" role="dialog" aria-modal="true" aria-label="Change your RSVP" onClick={() => setChanging(false)}>
          <div className="ed-sheet-panel" onClick={(e) => e.stopPropagation()}>
            <div className="ed-sheet-head"><b>Change your RSVP</b><button type="button" className="cv-icon" aria-label="Close" onClick={() => setChanging(false)}><DismissRegular /></button></div>
            <button className="ui-btn ed-wide" disabled={busy} onClick={() => quickRsvp('not_interested')}>I can’t make it</button>
            {inApp && mine?.payment_status === 'paid' && <small className="ed-muted">For a refund, message the organiser.</small>}
          </div>
        </div>
      )}
      {register && (
        <EventRegister event={event} me={me} myName={myName} placesLeft={left} salesOn={sales.enabled} startTicket={pickTicket}
          onClose={() => { setRegister(false); setPickTicket(null); hasDraft(event.id, !!me).then(setDraft) }} onShare={share}
          onDone={(r) => { setMine((m) => ({ ...(m || {}), ...r })); refresh(event, me); if (r.approval_status !== 'pending') celebrate({ type: 'event', kind: r.has_paid ? 'pass' : 'going', event }, 1200) }} />
      )}
      {official && (
        <RegisterSheet event={event} url={official} tickets={officialTickets} signedIn={!!me} onClose={() => { setOfficial(null); officialDone() }}
          onRegistered={() => trackFeature('event.official_done')} />
      )}
      {viewer && <FullscreenViewer images={[img(event.image_url, 1600)]} startIndex={0} onClose={() => setViewer(false)} />}
      {pastAt !== null && <FullscreenViewer images={event.past_photos} startIndex={pastAt} onClose={() => setPastAt(null)} />}
    </div>
  )
}
