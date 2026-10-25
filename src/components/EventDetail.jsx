import { useState, useEffect, useRef, useCallback, Suspense, lazy } from 'react'
import { editImage } from '../lib/editImage.jsx'
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom'
import { goBack } from '../lib/nav.js'
import { supabase } from '../lib/supabase.js'
import { shareLink, copyText, toast } from '../lib/share.js'
import { uploadFile } from '../lib/cms.js'
import { img } from '../lib/imageOptimizer.js'
import { getOrCreateConversation } from '../lib/messaging.js'
import { trackFeature } from '../lib/analytics.js'
import { FullscreenViewer } from './PhotoGallery.jsx'
import { EmptyState } from './ui/index.jsx'
import QRCode from './ui/QRCode.jsx'
import { qrPng } from '../lib/qr.js'
import EventRegister from './EventRegister.jsx'
import { hasDraft } from '../lib/drafts.js'
import EventPayoutSetup from './EventPayoutSetup.jsx'
import { EventLinks, SponsorsStrip, TeamPanel } from './EventExtras.jsx'
import ManualPay from './ManualPay.jsx'
import { openPrivateDoc } from '../lib/upload.js'
import {
  CalendarRegular, LocationRegular, ShareRegular, CopyRegular, CheckmarkCircleFilled, ArrowLeftRegular,
  VideoRegular, MoneyRegular, ImageRegular, ChatRegular, CalendarAddRegular, DirectionsRegular,
  TicketDiagonalRegular, PeopleRegular, ChevronDownRegular, DismissRegular, ArrowDownloadRegular, QrCodeRegular,
  WarningRegular, PersonAvailableRegular,
 ReceiptRegular,
 EditRegular,
  CheckmarkStarburstFilled, DataBarVerticalRegular,
} from '@fluentui/react-icons'
import {
  eventWindow, eventStatus, money, naira, paysInApp, downloadIcs, eventLink, passPath, answerText,
  rsvpEvent, eventStats, getTicket, checkInGuest, savedPass, ticketSales, myEventPayout,
  reviewRsvp, currentPrice, priceNote,
} from '../lib/events.js'
import './event.css'
import { AnswerValue } from './FormFile.jsx'

const PassScanner = lazy(() => import('./PassScanner.jsx'))

const longDate = (d) => d.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
const time = (d) => d.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })
const guestName = (r) => r.guest_name || r.profiles?.full_name || r.profiles?.username || 'Guest'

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

/** A spreadsheet of the guest list and answers. */
function exportCsv(event, rsvps) {
  const fields = Array.isArray(event.registration_fields) ? event.registration_fields : []
  const head = ['Name', 'Email', 'Phone', 'Status', 'Tickets', 'Paid', 'Checked in', 'Registered', ...fields.map((f) => f.label)]
  const rows = rsvps.filter((r) => r.status !== 'not_interested').map((r) => [
    guestName(r), r.guest_email || '', r.guest_phone || '', r.status === 'interested' ? 'Going' : r.status === 'pending' ? 'Paying' : 'Not going',
    r.qty || 1, r.payment_status === 'paid' ? `₦${r.amount}` : r.has_paid ? (r.organizer_confirmed ? 'Confirmed' : 'Says paid') : '',
    r.checked_in_at ? new Date(r.checked_in_at).toLocaleString('en-NG') : '', new Date(r.created_at).toLocaleString('en-NG'),
    ...fields.map((f) => answerText(r.answers?.[f.id])),
  ])
  const csv = [head, ...rows].map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['﻿', csv], { type: 'text/csv' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `${event.slug}-guests.csv` })
  document.body.appendChild(a); a.click(); a.remove()
  URL.revokeObjectURL(url)
}

export default function EventDetail() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const ticketId = params.get('ticket') // set by the QR code on a pass
  const [event, setEvent] = useState(undefined)
  const [me, setMe] = useState(null)
  const [myName, setMyName] = useState('')
  const [stats, setStats] = useState(null)
  const [rsvps, setRsvps] = useState([]) // organiser only
  const [mine, setMine] = useState(null)
  const [organizer, setOrganizer] = useState(null)
  const [busy, setBusy] = useState(false)
  // ?register=1 (from "Continue" on the dashboard) opens the form straight away
  const [register, setRegister] = useState(() => params.get('register') === '1')
  const [draft, setDraft] = useState(false)
  const [changing, setChanging] = useState(false)
  const [viewer, setViewer] = useState(false)
  const [moreText, setMoreText] = useState(false)
  const [moreAso, setMoreAso] = useState(false)
  const [tools, setTools] = useState(false)
  const [openGuest, setOpenGuest] = useState(null)
  const [scanned, setScanned] = useState(null) // the pass an organiser just scanned
  const [scanner, setScanner] = useState(false) // the in-app door scanner
  const [scanResult, setScanResult] = useState(null)
  const [guestQuery, setGuestQuery] = useState('')
  const [sales, setSales] = useState({ enabled: false })
  const [payout, setPayout] = useState(undefined)
  const [now, setNow] = useState(() => Date.now())
  const [teamRole, setTeamRole] = useState(null) // 'admin' | 'door' when you help run this event
  const imageInput = useRef(null)

  const refresh = useCallback(async (ev, uid) => {
    const s = await eventStats(ev.id)
    if (s) setStats(s)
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
      setEvent(ev && ev.kind !== 'appointment' ? ev : null)
      setNow(Date.now())
      if (!ev) return
      refresh(ev, uid)
      hasDraft(ev.id, !!uid).then((d) => live && setDraft(d)) // an unfinished form: "Continue your registration"
      ticketSales().then((s) => live && setSales(s))
      if (uid) supabase.from('profiles').select('full_name, username').eq('id', uid).maybeSingle().then(({ data }) => live && setMyName(data?.full_name || data?.username || ''))
      if (uid && uid === ev.organizer_id && paysInApp(ev)) myEventPayout().then((p) => live && setPayout(p))
      if (ev.organizer_id) {
        supabase.from('profiles').select('id, username, full_name, avatar_url').eq('id', ev.organizer_id).maybeSingle()
          .then(({ data }) => { if (live) setOrganizer(data) })
      }
    })()
    return () => { live = false }
  }, [slug, refresh])

  // an organiser scanning a pass at the door
  const isOwner = !!me && !!event && me === event.organizer_id
  // the organiser and co-admins run everything; door staff get the scanner and guest list
  const isOrganizer = isOwner || !!teamRole
  const canAdmin = isOwner || teamRole === 'admin'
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
        <div className="ed-poster ed-skel" />
        <div className="ed-body"><div className="ed-skel" style={{ height: 28, width: '70%', borderRadius: 8 }} /><div className="ed-skel" style={{ height: 120, marginTop: 16, borderRadius: 18 }} /></div>
      </div>
    )
  }
  if (!event) {
    return <EmptyState mark title="We couldn’t find this event" action={<Link to="/pass" className="ui-btn ui-btn--primary">See events</Link>}>It may have been removed or the link is wrong.</EmptyState>
  }

  const fields = Array.isArray(event.registration_fields) ? event.registration_fields : []
  const going = Number(stats?.going || 0)
  const left = stats?.left ?? (event.max_capacity ? Math.max(0, event.max_capacity - going) : null)
  const full = left === 0
  const status = eventStatus(event, now)
  const { start, end } = eventWindow(event)
  const sameDay = start && end && start.toDateString() === end.toDateString()
  const physical = event.venue_type !== 'virtual' && (event.venue_name || event.venue_address)
  const online = (event.venue_type === 'virtual' || event.venue_type === 'both') && event.meeting_link
  const mapUrl = event.lat && event.lng
    ? `https://www.google.com/maps/dir/?api=1&destination=${event.lat},${event.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([event.venue_name, event.venue_address].filter(Boolean).join(', '))}`
  const orgName = event.organizer_name || organizer?.full_name || organizer?.username || 'The organiser'
  const about = [event.description, event.about].filter(Boolean).join('\n\n')
  const longText = about.length > 420
  const waiting = mine?.status === 'interested' && mine?.approval_status === 'pending'
  const turnedDown = mine?.status === 'interested' && mine?.approval_status === 'declined'
  const isGoing = mine?.status === 'interested' && !waiting && !turnedDown
  const pendingPay = mine?.status === 'pending'
  const inApp = paysInApp(event)
  const canBuy = inApp && sales.enabled
  const myPass = mine?.guest ? passPath(slug, mine.id) : passPath(slug)
  const list = rsvps.filter((r) => r.status === 'interested' || r.status === 'pending')
  const revenue = rsvps.filter((r) => r.payment_status === 'paid').reduce((s, r) => s + (r.amount || 0), 0)
  const checkedIn = rsvps.filter((r) => r.checked_in_at).length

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
    shareLink({ title: event.title, text: [when, event.venue_name?.split(',')[0], money(event)].filter(Boolean).join(' · '), url: eventLink(event.slug) })
  }

  function copyInvite() {
    const lines = [
      event.title,
      start ? `${longDate(start)}${event.start_time ? `, ${time(start)}` : ''}` : '',
      event.venue_name ? event.venue_name.split(',')[0] : online ? 'Online' : '',
      money(event),
      going > 0 ? `${going} going${left !== null && left > 0 && left <= 10 ? `, only ${left} spots left` : ''}` : '',
      '', `${canBuy ? 'Get tickets' : 'RSVP'} on Wanda: ${eventLink(event.slug)}`,
    ]
    copyText(lines.filter((l, i) => l || i === 5).join('\n'), 'Invite copied. Paste it in your groups.')
  }

  function downloadQr() {
    const a = Object.assign(document.createElement('a'), { href: qrPng(eventLink(event.slug)), download: `${event.slug}-qr.png` })
    document.body.appendChild(a); a.click(); a.remove()
  }

  async function message() {
    if (!me) { navigate(`/auth?redirect=${encodeURIComponent(`/pass/${slug}`)}`); return }
    try {
      const { conversation } = await getOrCreateConversation(me, event.organizer_id)
      if (conversation) navigate(`/messages/${conversation.id}`)
    } catch { toast('Couldn’t open the chat. Try again.') }
  }

  async function changeImage(picked) {
    const file = picked && await editImage(picked, { title: 'Event image', ratios: ['4:5', '1:1', '16:9'], ratio: '4:5' })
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
      toast(decision === 'approved' ? 'Approved. We’ve emailed their pass.' : decision === 'declined' ? 'Request declined' : 'Moved back to requests')
    } catch (e) { toast(e.message) }
  }

  // one scan at the door: look the pass up, check valid guests in straight away, explain anything else
  async function doorScan(id) {
    const t = await getTicket(id)
    const row = rsvps.find((r) => r.id === id)
    const p = t && t.event_id === event.id ? { ...row, ...t } : row ? { ...row, name: guestName(row) } : null
    const at = Date.now()
    const timeOf = (iso) => new Date(iso).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })
    if (!p) { setScanResult({ at, tone: 'bad', title: 'Not on your guest list', sub: 'This pass is for another event or was removed.' }); return }
    const who = `${p.name || 'Guest'}${p.qty > 1 ? ` · admits ${p.qty}` : ''}`
    if (p.status !== 'interested') { setScanResult({ at, tone: 'bad', title: `${p.name || 'This guest'} isn’t going`, sub: p.status === 'pending' ? 'Their payment didn’t go through.' : 'They changed their RSVP.' }); return }
    if (p.approval_status === 'declined') { setScanResult({ at, tone: 'bad', title: `${p.name} was declined`, sub: 'You turned down this request.' }); return }
    if (p.approval_status === 'pending') {
      setScanResult({ at, tone: 'warn', title: `${p.name} is waiting for approval`, sub: 'Approve to let them in.', action: { label: 'Approve and check in', run: async () => { await review(p, 'approved'); doorScan(id) } } })
      return
    }
    const unpaid = !event.is_free && p.payment_status !== 'paid' && !p.organizer_confirmed
    if (p.checked_in_at) { setScanResult({ at, tone: 'warn', title: `Already checked in at ${timeOf(p.checked_in_at)}`, sub: who }); return }
    try {
      const r = await checkInGuest(id)
      setRsvps((list) => list.map((x) => (x.id === id ? { ...x, checked_in_at: r.checked_in_at } : x)))
      setScanResult({ at, tone: unpaid ? 'warn' : 'ok', title: `Welcome, ${who}`, sub: unpaid ? (p.has_paid ? 'Checked in. They say they’ve paid: confirm it in your account.' : 'Checked in, but not paid yet.') : event.is_free ? 'Checked in' : 'Checked in · paid' })
    } catch (e) { setScanResult({ at, tone: 'bad', title: e.message }) }
  }

  // the organiser checks their bank and confirms (the guest is notified and gets their pass by email), or says it hasn't arrived
  async function openReceipt(value) {
    const tab = window.open('', '_blank')
    try { const url = await openPrivateDoc(value); if (tab) tab.location.href = url; else window.location.href = url }
    catch (e) { tab?.close(); toast(e.message) }
  }

  async function confirmPayment(r, received = true) {
    let { data, error } = await supabase.rpc('event_confirm_payment', { p_rsvp: r.id, p_received: received })
    if (error && /function|does not exist/i.test(error.message)) { ({ error } = await supabase.from('event_rsvps').update({ organizer_confirmed: received }).eq('id', r.id)); data = { success: !error } }
    if (error || !data?.success) { toast('That didn’t save. Try again.'); return }
    setRsvps((list) => list.map((x) => (x.id === r.id ? { ...x, organizer_confirmed: received, has_paid: received } : x)))
    if (received) {
      const token = (await supabase.auth.getSession()).data?.session?.access_token
      fetch('/api/send-email', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ type: 'rsvp_paid', to: 'guest', rsvpId: r.id }) }).catch(() => {})
    }
    toast(received ? 'Payment confirmed. We’ve sent them their pass.' : 'Marked as not received. They’ve been told.')
  }

  // the main button at the bottom
  let cta
  if (status.ended) cta = <button className="ui-btn ed-cta" disabled>This event has ended</button>
  else if (isOrganizer) cta = <button className="ui-btn ui-btn--primary ed-cta" onClick={() => { setTools(true); setTimeout(() => document.getElementById('ed-tools')?.scrollIntoView({ behavior: 'smooth' }), 50) }}><PeopleRegular /> Manage</button>
  else if (isGoing) cta = <Link className="ui-btn ui-btn--gold ed-cta" to={myPass}><TicketDiagonalRegular /> My pass</Link>
  else if (waiting) cta = <button className="ui-btn ed-cta" onClick={() => setChanging(true)}>Request sent</button>
  else if (turnedDown) cta = <button className="ui-btn ed-cta" disabled>Not accepted</button>
  else if (full && event.allow_waitlist && !inApp) cta = <button className="ui-btn ui-btn--primary ed-cta" onClick={() => setRegister(true)}>Join the waitlist</button>
  else if (full) cta = <button className="ui-btn ed-cta" disabled>Sold out</button>
  else if (pendingPay) cta = <button className="ui-btn ui-btn--gold ed-cta" onClick={() => setRegister(true)}>Finish payment</button>
  else if (inApp && !sales.enabled) cta = <button className="ui-btn ed-cta" disabled>Tickets open soon</button>
  else cta = <button className="ui-btn ui-btn--primary ed-cta" onClick={() => { setRegister(true); trackFeature('event.rsvp_open', { draft }) }}>{draft ? 'Continue your registration' : canBuy ? 'Get tickets' : 'RSVP'}</button>

  return (
    <div className="ed">
      <div className="ed-poster" onClick={() => event.image_url && setViewer(true)}>
        {event.image_url ? (
          <>
            <img className="ed-poster-bg" src={img(event.image_url, 320)} alt="" aria-hidden="true" />
            <img className="ed-poster-img" src={img(event.image_url, 960)} alt={`${event.title} poster`} fetchPriority="high" />
          </>
        ) : <span className="ed-poster-blank"><CalendarRegular /></span>}
        <button className="ed-float ed-float--l" aria-label="Back" onClick={(e) => { e.stopPropagation(); goBack(navigate, '/pass') }}><ArrowLeftRegular /></button>
        <button className="ed-float ed-float--r" aria-label="Share" onClick={(e) => { e.stopPropagation(); share() }}><ShareRegular /></button>
      </div>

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
        <div className="ed-chips">
          {status.label && <span className={`ed-chip ${status.live ? 'live' : status.ended ? 'ended' : 'soon'}`}>{status.live && <i aria-hidden="true" />}{status.label}</span>}
          {event.category && <span className="ed-chip">{event.category}</span>}
          {event.visibility === 'private' && <span className="ed-chip">Invite only</span>}
        </div>
        <h1 className="ed-title">{event.title}{event.premium && <CheckmarkStarburstFilled className="ed-verified" aria-label="Verified event" />}</h1>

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
              <b>{money(event)}{!event.is_free && currentPrice(event) > 0 && <small className="ed-inline"> per person</small>}</b>
              {priceNote(event) && <small className="ed-muted">Then {priceNote(event)}</small>}
              {inApp && <small>Pay securely on Wanda. Your pass arrives instantly.</small>}
              {left !== null && <small>{left > 0 ? `${left} of ${event.max_capacity} ${left === 1 ? 'place' : 'places'} left` : 'No places left'}</small>}
            </div>
          </div>
        </div>

        {going > 0 && (
          <div className="ed-crowd">
            {stats?.faces?.length > 0 && (
              <span className="ed-stack">{stats.faces.slice(0, 5).map((f, i) => <Avatar key={i} src={f.avatar_url} name={f.name} size={32} />)}</span>
            )}
            <span><b>{going}</b> going{stats?.faces?.[0]?.name && <> · including {stats.faces[0].name}</>}</span>
          </div>
        )}

        {isGoing && !event.is_free && !inApp && (event.pay_details || event.payment_link) && !status.ended && (
          <ManualPay event={event} rsvp={mine} onReported={(p) => setMine((m) => ({ ...m, ...p }))} />
        )}

        {about && (
          <section className="ed-sec">
            <h2>About</h2>
            <p className={`ed-about ${longText && !moreText ? 'clamped' : ''}`}><Linkified text={about} /></p>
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

        {event.links && Object.values(event.links).some(Boolean) && (
          <section className="ed-sec">
            <h2>Organiser’s website and socials</h2>
            <EventLinks links={event.links} />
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

        {isOrganizer && (
          <section className="ed-sec" id="ed-tools">
            <button type="button" className="ed-tools-head" aria-expanded={tools} onClick={() => setTools((v) => !v)}>
              <span><b>{isOwner ? 'Organiser tools' : teamRole === 'admin' ? 'Co-admin tools' : 'Door tools'}</b><small>{going} going{checkedIn ? ` · ${checkedIn} checked in` : ''}{revenue ? ` · ${naira(revenue)} sold` : ''}</small></span>
              <ChevronDownRegular style={{ transform: tools ? 'rotate(180deg)' : 'none' }} />
            </button>
            {tools && (
              <div className="ed-tools">
                {isOwner && inApp && payout === null && sales.enabled && (
                  <>
                    <div className="ed-card ed-warn"><WarningRegular /><span><b>Connect your bank to sell tickets</b><small>People can’t buy tickets until you add the account Flutterwave pays into.</small></span></div>
                    <EventPayoutSetup commission={sales.commission} onConnected={setPayout} />
                  </>
                )}
                <div className="ed-kpis">
                  <span><b>{going}</b><small>Going</small></span>
                  <span><b>{checkedIn}</b><small>Checked in</small></span>
                  {inApp ? <span><b>{naira(revenue)}</b><small>Ticket sales</small></span> : <span><b>{left ?? '∞'}</b><small>Places left</small></span>}
                </div>

                <button type="button" className="ui-btn ui-btn--gold ed-wide ed-scan-btn" onClick={() => { setScanResult(null); setScanner(true) }}><QrCodeRegular /> Scan passes at the door</button>
                <p className="ed-muted">Scanning inside Wanda keeps you signed in and checks guests in instantly. No signal? Search a name below.</p>

                <TeamPanel event={event} isOwner={isOwner} />

                <div className="ed-card ed-share">
                  <QRCode value={eventLink(event.slug)} size={132} label="QR code for the event page" />
                  <div>
                    <b>Share your event</b>
                    <small className="ed-url">{eventLink(event.slug).replace('https://', '')}</small>
                    <div className="ed-row">
                      <button className="ui-btn ui-btn--primary" onClick={share}><ShareRegular /> Share</button>
                      <button className="ui-btn" onClick={copyInvite}><CopyRegular /> Copy invite</button>
                      <button className="ui-btn" onClick={downloadQr}><ArrowDownloadRegular /> QR code</button>
                    </div>
                  </div>
                </div>

                <div className="ed-row">
                  {canAdmin && <Link className="ui-btn ui-btn--primary" to={`/pass/create?edit=${event.id}`}><EditRegular /> Edit event</Link>}
                  {canAdmin && <button className="ui-btn" onClick={() => imageInput.current?.click()}><ImageRegular /> Change image</button>}
                  {canAdmin && <Link className="ui-btn" to={`/pass/${event.slug}/responses`}><DataBarVerticalRegular /> Responses & charts</Link>}
                  {list.length > 0 && <button className="ui-btn" onClick={() => exportCsv(event, rsvps)}><ArrowDownloadRegular /> Export guest list</button>}
                  <input ref={imageInput} type="file" accept="image/*" hidden onChange={(e) => { changeImage(e.target.files?.[0]); e.target.value = '' }} />
                </div>

                <h3><PeopleRegular /> Guest list</h3>
                {list.length > 6 && <input className="ed-search" type="search" placeholder="Search guests by name, email or phone" value={guestQuery} onChange={(e) => setGuestQuery(e.target.value)} />}
                {list.length === 0 ? <p className="ed-muted">No one yet. Share the event to get people in.</p>
                  : list.filter((r) => !guestQuery.trim() || [guestName(r), r.guest_email, r.guest_phone].join(' ').toLowerCase().includes(guestQuery.trim().toLowerCase())).map((r) => {
                    const name = guestName(r)
                    const open = openGuest === r.id
                    const asks = r.status === 'interested' && r.approval_status === 'pending'
                    const hasDetail = fields.length > 0 || r.guest_email || r.guest_phone || asks || r.approval_status === 'declined'
                    return (
                      <div key={r.id} className={`ed-guest ${open ? 'open' : ''}`}>
                        <button type="button" className="ed-guest-row" onClick={() => setOpenGuest(open ? null : r.id)} aria-expanded={open} disabled={!hasDetail}>
                          <Avatar src={r.profiles?.avatar_url} name={name} size={34} />
                          <span><b>{name}{r.qty > 1 ? ` +${r.qty - 1}` : ''}</b><small>{new Date(r.created_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}{r.checked_in_at ? ' · checked in' : ''}</small></span>
                          <em className={asks ? 'pending' : r.approval_status === 'declined' ? 'off' : r.status}>{asks ? (r.waitlist ? 'Waitlist' : 'Request') : r.approval_status === 'declined' ? 'Declined' : r.status === 'interested' ? 'Going' : r.status === 'pending' ? 'Paying' : 'Not going'}</em>
                          {!event.is_free && (
                            <em className={r.payment_status === 'paid' || r.organizer_confirmed ? 'paid' : ''}>
                              {r.payment_status === 'paid' ? naira(r.amount) : r.has_paid ? (r.organizer_confirmed ? 'Paid' : 'Says paid') : 'Unpaid'}
                            </em>
                          )}
                        </button>
                        {open && (
                          <div className="ed-guest-more">
                            {r.guest_email && <small><b>Email</b> <a href={`mailto:${r.guest_email}`}>{r.guest_email}</a></small>}
                            {r.guest_phone && <small><b>Phone</b> <a href={`tel:${r.guest_phone}`}>{r.guest_phone}</a></small>}
                            {fields.map((f) => <small key={f.id}><b>{f.label}</b> <AnswerValue value={r.answers?.[f.id]} empty="No answer" /></small>)}
                            <div className="ed-row">
                              {asks && canAdmin && <><button className="ui-btn ui-btn--primary" onClick={() => review(r, 'approved')}>Approve</button><button className="ui-btn" onClick={() => review(r, 'declined')}>Decline</button></>}
                              {r.approval_status === 'declined' && <button className="ui-btn" onClick={() => review(r, 'approved')}>Approve after all</button>}
                              {r.status === 'interested' && r.approval_status !== 'pending' && r.approval_status !== 'declined' && (r.checked_in_at
                                ? <button className="ui-btn" onClick={() => checkIn(r.id, true)}>Undo check-in</button>
                                : <button className="ui-btn ui-btn--gold" onClick={() => checkIn(r.id)}><PersonAvailableRegular /> Check in</button>)}
                              {!event.is_free && !inApp && r.payment_proof_url && canAdmin && <button className="ui-btn" onClick={() => openReceipt(r.payment_proof_url)}><ReceiptRegular /> Receipt</button>}
                              {!event.is_free && !inApp && r.has_paid && !r.organizer_confirmed && canAdmin && <><button className="ui-btn ui-btn--gold" onClick={() => confirmPayment(r)}>Confirm payment</button><button className="ui-btn" onClick={() => confirmPayment(r, false)}>Not received</button></>}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
              </div>
            )}
          </section>
        )}
      </div>

      <div className="ed-bar">
        {isGoing && !status.ended && !isOrganizer && !mine?.guest ? (
          <button type="button" className="ed-bar-state" onClick={() => setChanging(true)}>
            <CheckmarkCircleFilled />
            <span>You’re going<small>Change</small></span>
          </button>
        ) : waiting && !status.ended ? (
          <span className="ed-bar-state"><span className="ed-maybe" aria-hidden="true">…</span><span>Waiting for the host<small>You’ll get your pass by email</small></span></span>
        ) : isGoing && !status.ended ? (
          <span className="ed-bar-state"><CheckmarkCircleFilled /><span>You’re going</span></span>
        ) : (
          <span className="ed-bar-price"><b>{money(event)}</b>{going > 0 ? <small>{going} going</small> : left !== null && left > 0 ? <small>{left} places</small> : null}</span>
        )}
        {cta}
      </div>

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
        <EventRegister event={event} me={me} myName={myName} placesLeft={left} salesOn={sales.enabled}
          onClose={() => { setRegister(false); hasDraft(event.id, !!me).then(setDraft) }} onShare={share}
          onDone={(r) => { setMine((m) => ({ ...(m || {}), ...r })); refresh(event, me) }} />
      )}
      {viewer && <FullscreenViewer images={[img(event.image_url, 1600)]} startIndex={0} onClose={() => setViewer(false)} />}
      {scanner && <Suspense fallback={null}><PassScanner onPass={doorScan} result={scanResult} onClose={() => { setScanner(false); refresh(event, me) }} /></Suspense>}
    </div>
  )
}
