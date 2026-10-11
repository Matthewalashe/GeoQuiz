import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { shareLink, copyText, toast } from '../lib/share.js'
import { uploadFile } from '../lib/cms.js'
import { img } from '../lib/imageOptimizer.js'
import { getOrCreateConversation } from '../lib/messaging.js'
import { trackFeature } from '../lib/analytics.js'
import { FullscreenViewer } from './PhotoGallery.jsx'
import { EmptyState } from './ui/index.jsx'
import {
  CalendarRegular, LocationRegular, ShareRegular, CopyRegular, CheckmarkCircleFilled, ArrowLeftRegular,
  VideoRegular, MoneyRegular, ImageRegular, ChatRegular, CalendarAddRegular, DirectionsRegular,
  TicketDiagonalRegular, PeopleRegular, ChevronDownRegular, DismissRegular,
} from '@fluentui/react-icons'
import { eventWindow, eventStatus } from '../lib/events.js'
import './event.css'

const SITE = 'https://visitnaija.online'

function money(event) {
  const p = Number(event?.price)
  if (event?.is_free) return 'Free'
  if (!p) return 'Ask the organiser'
  const sym = event.currency === 'USD' ? '$' : event.currency === 'GBP' ? '£' : event.currency === 'EUR' ? '€' : '₦'
  return `${sym}${p.toLocaleString('en-NG')}`
}

const longDate = (d) => d.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
const time = (d) => d.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })

/** A calendar file people can add to their phone's calendar. */
function downloadIcs(e) {
  const { start, end } = eventWindow(e)
  if (!start) return
  const f = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const esc = (s) => String(s || '').replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, '\\n')
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wanda//Events//EN', 'BEGIN:VEVENT',
    `UID:${e.id}@visitnaija.online`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(start)}`, `DTEND:${f(end || start)}`,
    `SUMMARY:${esc(e.title)}`, `LOCATION:${esc([e.venue_name, e.venue_address].filter(Boolean).join(', ') || e.meeting_link || '')}`,
    `URL:${SITE}/pass/${e.slug}`, `DESCRIPTION:${esc(`${SITE}/pass/${e.slug}`)}`, 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n')
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `${e.slug || 'event'}.ics` })
  document.body.appendChild(a); a.click(); a.remove()
  URL.revokeObjectURL(url)
}

function Linkified({ text }) {
  return String(text || '').split(/(https?:\/\/[^\s]+)/g).map((p, i) => (i % 2
    ? <a key={i} href={p} target="_blank" rel="noopener noreferrer">{p.replace(/^https?:\/\//, '').slice(0, 40)}{p.length > 48 ? '…' : ''}</a>
    : p))
}

function Avatar({ src, name, size = 36 }) {
  return (
    <span className="ed-av" style={{ width: size, height: size }}>
      {src && /^(https?:)?\//.test(src) ? <img src={img(src, 96)} alt="" loading="lazy" /> : (name || '?').charAt(0).toUpperCase()}
    </span>
  )
}

/** Guests give a name to RSVP; signed-in people skip this. */
function GuestSheet({ onSubmit, onClose, busy, slug }) {
  const [form, setForm] = useState({ name: '', phone: '', email: '' })
  return (
    <div className="ed-sheet" role="dialog" aria-modal="true" aria-label="Your details" onClick={onClose}>
      <form className="ed-sheet-panel" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); if (form.name.trim()) onSubmit(form) }}>
        <div className="ed-sheet-head"><b>Who’s coming?</b><button type="button" className="cv-icon" aria-label="Close" onClick={onClose}><DismissRegular /></button></div>
        <p className="ed-muted">So the organiser knows you’re coming. <Link to={`/auth?redirect=/pass/${slug}`}>Sign in</Link> to get your pass and updates.</p>
        <label className="ed-field"><span>Your name</span><input autoFocus required maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="ed-field"><span>Phone (optional)</span><input type="tel" inputMode="tel" maxLength={20} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
        <label className="ed-field"><span>Email (optional)</span><input type="email" maxLength={80} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
        <button className="ui-btn ui-btn--primary ed-wide" disabled={busy || !form.name.trim()}>{busy ? 'Saving…' : 'I’m going'}</button>
      </form>
    </div>
  )
}

export default function EventDetail() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const ticketId = useSearchParams()[0].get('ticket') // set by the QR code on a guest's pass
  const [event, setEvent] = useState(undefined)
  const [me, setMe] = useState(null)
  const [rsvps, setRsvps] = useState([])
  const [mine, setMine] = useState(null)
  const [organizer, setOrganizer] = useState(null)
  const [busy, setBusy] = useState(false)
  const [guestSheet, setGuestSheet] = useState(false)
  const [changing, setChanging] = useState(false)
  const [viewer, setViewer] = useState(false)
  const [moreText, setMoreText] = useState(false)
  const [moreAso, setMoreAso] = useState(false)
  const [tools, setTools] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const imageInput = useRef(null)

  const loadRsvps = useCallback(async (eventId, uid) => {
    const { data } = await supabase.from('event_rsvps').select('*, profiles:user_id(username,full_name,avatar_url)').eq('event_id', eventId)
    setRsvps(data || [])
    if (uid) setMine((data || []).find((r) => r.user_id === uid) || null)
  }, [])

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
      setEvent(ev || null)
      setNow(Date.now())
      if (!ev) return
      loadRsvps(ev.id, uid)
      if (ev.organizer_id) {
        supabase.from('profiles').select('id, username, full_name, avatar_url').eq('id', ev.organizer_id).maybeSingle()
          .then(({ data }) => { if (live) setOrganizer(data) })
      }
    })()
    return () => { live = false }
  }, [slug, loadRsvps])

  if (event === undefined) {
    return (
      <div className="ed" aria-busy="true">
        <div className="ed-poster ed-skel" />
        <div className="ed-body"><div className="ed-skel" style={{ height: 28, width: '70%', borderRadius: 8 }} /><div className="ed-skel" style={{ height: 120, marginTop: 16, borderRadius: 18 }} /></div>
      </div>
    )
  }
  if (!event) {
    return <EmptyState mark title="We couldn’t find this event" action={<Link to="/pass" className="ui-btn ui-btn--primary">See events</Link>}>It may have been removed or the link is wrong.</EmptyState>
  }

  const isOrganizer = !!me && me === event.organizer_id
  const going = rsvps.filter((r) => r.status === 'interested')
  const maybes = rsvps.filter((r) => r.status === 'maybe')
  const full = !!event.max_capacity && going.length >= event.max_capacity
  const status = eventStatus(event, now)
  const { start, end } = eventWindow(event)
  const sameDay = start && end && start.toDateString() === end.toDateString()
  const physical = event.venue_type !== 'virtual' && (event.venue_name || event.venue_address)
  const online = (event.venue_type === 'virtual' || event.venue_type === 'both') && event.meeting_link
  const mapUrl = event.lat && event.lng
    ? `https://www.google.com/maps/dir/?api=1&destination=${event.lat},${event.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([event.venue_name, event.venue_address].filter(Boolean).join(', '))}`
  const orgName = event.organizer_name || organizer?.full_name || organizer?.username || 'The organiser'
  const longText = (event.description || '').length > 420
  const isGoing = mine?.status === 'interested'
  const ticket = isOrganizer && ticketId ? rsvps.find((r) => r.id === ticketId) || 'none' : null

  async function rsvp(statusValue, guest) {
    if (busy) return
    setBusy(true)
    try {
      if (me) {
        const { data, error } = await supabase.from('event_rsvps')
          .upsert({ event_id: event.id, user_id: me, status: statusValue, updated_at: new Date().toISOString() }, { onConflict: 'event_id,user_id' })
          .select().single()
        if (error) throw error
        setMine(data)
      } else {
        const { error } = await supabase.from('event_rsvps').insert({
          event_id: event.id, guest_name: guest.name.trim(), guest_phone: guest.phone.trim() || null, guest_email: guest.email.trim() || null, status: statusValue,
        })
        if (error) throw error
        setMine({ status: statusValue, guest: true })
        setGuestSheet(false)
      }
      trackFeature('event.rsvp', { status: statusValue })
      toast(statusValue === 'interested' ? 'You’re going. See you there!' : statusValue === 'maybe' ? 'Saved as maybe' : 'Got it. You’re not going')
      setChanging(false)
      loadRsvps(event.id, me)
    } catch {
      toast('That didn’t save. Check your connection and try again.')
    }
    setBusy(false)
  }

  async function markPaid() {
    if (!mine?.id || busy) return
    setBusy(true)
    const { error } = await supabase.from('event_rsvps').update({ has_paid: true, paid_at: new Date().toISOString() }).eq('id', mine.id)
    setBusy(false)
    if (error) { toast('That didn’t save. Try again.'); return }
    setMine((m) => ({ ...m, has_paid: true }))
    toast('Thanks. The organiser will confirm your payment.')
  }

  function share() {
    trackFeature('event.share')
    const when = start ? start.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' }) : ''
    shareLink({ title: event.title, text: [when, event.venue_name?.split(',')[0], money(event)].filter(Boolean).join(' · '), url: `${SITE}/pass/${event.slug}` })
  }

  function copyInvite() {
    const left = event.max_capacity ? event.max_capacity - going.length : null
    const lines = [
      event.title,
      start ? `${longDate(start)}${event.start_time ? `, ${time(start)}` : ''}` : '',
      event.venue_name ? event.venue_name.split(',')[0] : online ? 'Online' : '',
      money(event),
      `${going.length} going${left !== null && left > 0 && left <= 10 ? `, only ${left} spots left` : ''}`,
      '', `RSVP on Wanda: ${SITE}/pass/${event.slug}`,
    ]
    copyText(lines.filter((l, i) => l || i === 5).join('\n'), 'Invite copied. Paste it in your groups.')
  }

  async function message() {
    if (!me) { navigate(`/auth?redirect=${encodeURIComponent(`/pass/${slug}`)}`); return }
    try {
      const { conversation } = await getOrCreateConversation(me, event.organizer_id)
      if (conversation) navigate(`/messages/${conversation.id}`)
    } catch { toast('Couldn’t open the chat. Try again.') }
  }

  async function changeImage(file) {
    if (!file) return
    toast('Uploading…')
    try {
      const url = await uploadFile(file, 'events')
      const { error } = await supabase.from('events').update({ image_url: url }).eq('id', event.id)
      if (error) throw error
      setEvent((e) => ({ ...e, image_url: url }))
      toast('Image updated')
    } catch { toast('The image didn’t upload. Try again.') }
  }

  // the main button at the bottom
  let cta
  if (status.ended) cta = <button className="ui-btn ed-cta" disabled>This event has ended</button>
  else if (isGoing && !mine.guest) cta = <Link className="ui-btn ui-btn--gold ed-cta" to={`/pass/${slug}/ticket`}><TicketDiagonalRegular /> View my pass</Link>
  else if (isGoing) cta = <Link className="ui-btn ui-btn--primary ed-cta" to={`/auth?redirect=/pass/${slug}/ticket`}>Sign in to get your pass</Link>
  else if (full) cta = <button className="ui-btn ed-cta" disabled>This event is full</button>
  else cta = <button className="ui-btn ui-btn--primary ed-cta" disabled={busy} onClick={() => (me ? rsvp('interested') : setGuestSheet(true))}>{busy ? 'Saving…' : 'I’m going'}</button>

  return (
    <div className="ed">
      <div className="ed-poster" onClick={() => event.image_url && setViewer(true)}>
        {event.image_url ? (
          <>
            <img className="ed-poster-bg" src={img(event.image_url, 320)} alt="" aria-hidden="true" />
            <img className="ed-poster-img" src={img(event.image_url, 960)} alt={`${event.title} poster`} fetchPriority="high" />
          </>
        ) : <span className="ed-poster-blank"><CalendarRegular /></span>}
        <button className="ed-float ed-float--l" aria-label="Back" onClick={(e) => { e.stopPropagation(); window.history.length > 1 ? navigate(-1) : navigate('/pass') }}><ArrowLeftRegular /></button>
        <button className="ed-float ed-float--r" aria-label="Share" onClick={(e) => { e.stopPropagation(); share() }}><ShareRegular /></button>
      </div>

      <div className="ed-body">
        {ticket && (
          <div className={`ed-ticket ${ticket !== 'none' && ticket.status === 'interested' ? 'ok' : 'bad'}`} role="status">
            {ticket === 'none' ? <><b>Not on your guest list</b><small>This pass doesn’t match anyone who RSVP’d.</small></>
              : ticket.status !== 'interested' ? <><b>{ticket.guest_name || ticket.profiles?.full_name || 'This guest'} isn’t going</b><small>They changed their RSVP.</small></>
                : <><b>Valid pass: {ticket.guest_name || ticket.profiles?.full_name || ticket.profiles?.username || 'Guest'}</b>
                  <small>{event.is_free ? 'Free event' : ticket.has_paid ? (ticket.organizer_confirmed ? 'Payment confirmed' : 'Says they’ve paid: check your account') : 'Not paid yet'}</small></>}
          </div>
        )}
        <div className="ed-chips">
          {status.label && <span className={`ed-chip ${status.live ? 'live' : status.ended ? 'ended' : 'soon'}`}>{status.live && <i aria-hidden="true" />}{status.label}</span>}
          {event.category && <span className="ed-chip">{event.category}</span>}
        </div>
        <h1 className="ed-title">{event.title}</h1>

        <div className="ed-facts">
          {start && (
            <div className="ed-fact">
              <CalendarRegular />
              <div>
                <b>{longDate(start)}{end && !sameDay && <> to {longDate(end)}</>}</b>
                {event.start_time && <small>{time(start)}{event.end_time && end ? ` to ${time(end)}` : ''}</small>}
                {!status.ended && <button type="button" className="ed-link" onClick={() => downloadIcs(event)}><CalendarAddRegular /> Add to calendar</button>}
              </div>
            </div>
          )}
          {physical && (
            <div className="ed-fact">
              <LocationRegular />
              <div>
                <b>{event.venue_name || event.venue_address}</b>
                {event.venue_name && event.venue_address && <small>{event.venue_address}</small>}
                <a className="ed-link" href={mapUrl} target="_blank" rel="noopener noreferrer"><DirectionsRegular /> Directions</a>
              </div>
            </div>
          )}
          {online && (
            <div className="ed-fact">
              <VideoRegular />
              <div>
                <b>Online event</b>
                {isGoing || isOrganizer ? <a className="ed-link" href={event.meeting_link} target="_blank" rel="noopener noreferrer">Join link</a> : <small>The link shows here once you RSVP.</small>}
              </div>
            </div>
          )}
          <div className="ed-fact">
            <MoneyRegular />
            <div>
              <b>{money(event)}{!event.is_free && Number(event.price) > 0 && <small className="ed-inline"> per person</small>}</b>
              {event.max_capacity && <small>{Math.max(0, event.max_capacity - going.length)} of {event.max_capacity} spots left</small>}
            </div>
          </div>
        </div>

        {(going.length > 0 || maybes.length > 0) && (
          <div className="ed-crowd">
            <span className="ed-stack">
              {going.slice(0, 5).map((r, i) => <Avatar key={r.id || i} src={r.profiles?.avatar_url} name={r.guest_name || r.profiles?.full_name || r.profiles?.username} size={32} />)}
            </span>
            <span><b>{going.length}</b> going{maybes.length > 0 && <> · {maybes.length} maybe</>}</span>
          </div>
        )}

        {isGoing && !event.is_free && event.payment_link && !status.ended && (
          <div className="ed-card ed-pay">
            <b>{mine.has_paid ? (mine.organizer_confirmed ? 'Payment confirmed' : 'Payment sent: waiting for the organiser') : `Pay ${money(event)} to hold your spot`}</b>
            {!mine.has_paid && (
              <div className="ed-row">
                <a className="ui-btn ui-btn--gold" href={event.payment_link} target="_blank" rel="noopener noreferrer">How to pay</a>
                {mine.id && <button className="ui-btn" disabled={busy} onClick={markPaid}>I’ve paid</button>}
              </div>
            )}
            {mine.has_paid && mine.organizer_confirmed && <CheckmarkCircleFilled className="ed-ok" />}
          </div>
        )}

        {event.description && (
          <section className="ed-sec">
            <h2>About</h2>
            <p className={`ed-about ${longText && !moreText ? 'clamped' : ''}`}><Linkified text={event.description} /></p>
            {longText && <button type="button" className="ed-more" onClick={() => setMoreText((v) => !v)}>{moreText ? 'Show less' : 'Read more'}</button>}
          </section>
        )}

        <section className="ed-sec">
          <h2>Organiser</h2>
          <div className="ed-card ed-org">
            <Link to={event.organizer_id ? `/profile/${event.organizer_id}` : '#'} className="ed-org-who">
              <Avatar src={event.organizer_logo_url || organizer?.avatar_url} name={orgName} size={44} />
              <span><b>{orgName}</b>{organizer?.username && <small>@{organizer.username}</small>}</span>
            </Link>
            {event.organizer_id && !isOrganizer && <button className="ui-btn" onClick={message}><ChatRegular /> Message</button>}
          </div>
        </section>

        {Array.isArray(event.sponsors) && event.sponsors.length > 0 && (
          <section className="ed-sec">
            <h2>Sponsors</h2>
            <div className="ed-tags">
              {event.sponsors.map((s, i) => (s.link
                ? <a key={i} href={s.link.startsWith('http') ? s.link : `https://${s.link}`} target="_blank" rel="noopener noreferrer">{s.name}</a>
                : <span key={i}>{s.name}</span>))}
            </div>
          </section>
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

        {isOrganizer && (
          <section className="ed-sec">
            <button type="button" className="ed-tools-head" aria-expanded={tools} onClick={() => setTools((v) => !v)}>
              <span><b>Organiser tools</b><small>{going.length} going · {maybes.length} maybe{!event.is_free ? ` · ${rsvps.filter((r) => r.has_paid).length} say they’ve paid` : ''}</small></span>
              <ChevronDownRegular style={{ transform: tools ? 'rotate(180deg)' : 'none' }} />
            </button>
            {tools && (
              <div className="ed-card ed-tools">
                <div className="ed-row">
                  <button className="ui-btn" onClick={copyInvite}><CopyRegular /> Copy invite</button>
                  <button className="ui-btn" onClick={() => imageInput.current?.click()}><ImageRegular /> Change image</button>
                  <input ref={imageInput} type="file" accept="image/*" hidden onChange={(e) => { changeImage(e.target.files?.[0]); e.target.value = '' }} />
                </div>
                <h3><PeopleRegular /> Guest list</h3>
                {rsvps.filter((r) => r.status !== 'not_interested').length === 0 ? <p className="ed-muted">No one yet. Share the event to get people in.</p>
                  : rsvps.filter((r) => r.status !== 'not_interested').map((r) => {
                    const name = r.guest_name || r.profiles?.full_name || r.profiles?.username || 'Guest'
                    return (
                      <div key={r.id} className="ed-guest">
                        <Avatar src={r.profiles?.avatar_url} name={name} size={32} />
                        <span><b>{name}</b><small>{[r.guest_phone, r.guest_email].filter(Boolean).join(' · ')}</small></span>
                        <em className={r.status}>{r.status === 'interested' ? 'Going' : 'Maybe'}</em>
                        {!event.is_free && <em className={r.has_paid ? 'paid' : ''}>{r.has_paid ? (r.organizer_confirmed ? 'Paid' : 'Says paid') : 'Unpaid'}</em>}
                      </div>
                    )
                  })}
                <Link to="/dashboard?tab=events" className="ed-link">Confirm payments in your dashboard</Link>
              </div>
            )}
          </section>
        )}
      </div>

      <div className="ed-bar">
        {isGoing && !status.ended ? (
          <button type="button" className="ed-bar-state" onClick={() => setChanging(true)}><CheckmarkCircleFilled /> <span>You’re going<small>Change</small></span></button>
        ) : (
          <span className="ed-bar-price"><b>{money(event)}</b>{!status.ended && mine?.status === 'maybe' ? <small>You said maybe</small> : going.length > 0 ? <small>{going.length} going</small> : null}</span>
        )}
        {cta}
      </div>

      {changing && (
        <div className="ed-sheet" role="dialog" aria-modal="true" aria-label="Change your RSVP" onClick={() => setChanging(false)}>
          <div className="ed-sheet-panel" onClick={(e) => e.stopPropagation()}>
            <div className="ed-sheet-head"><b>Change your RSVP</b><button type="button" className="cv-icon" aria-label="Close" onClick={() => setChanging(false)}><DismissRegular /></button></div>
            <button className="ui-btn ed-wide" disabled={busy} onClick={() => rsvp('maybe')}>Maybe</button>
            <button className="ui-btn ed-wide" disabled={busy} onClick={() => rsvp('not_interested')}>I can’t make it</button>
          </div>
        </div>
      )}
      {!me && !isGoing && !status.ended && !full && mine?.status !== 'maybe' && guestSheet && (
        <GuestSheet slug={slug} busy={busy} onClose={() => setGuestSheet(false)} onSubmit={(g) => rsvp('interested', g)} />
      )}
      {viewer && <FullscreenViewer images={[img(event.image_url, 1600)]} startIndex={0} onClose={() => setViewer(false)} />}
    </div>
  )
}
