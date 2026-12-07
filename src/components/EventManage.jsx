import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowDownloadRegular, ArrowLeftRegular, CheckmarkRegular, CheckmarkStarburstFilled, ChevronDownRegular, ChevronRightRegular, CopyRegular,
  ClipboardTaskListLtrRegular, DataBarVerticalRegular, DismissRegular, EditRegular, ImageRegular, LinkRegular, LockClosedRegular, MegaphoneRegular,
  OpenRegular, PeopleTeamRegular, PrintRegular, QrCodeRegular, ReceiptRegular, SearchRegular, ShareRegular, StarRegular, TicketDiagonalRegular,
} from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { editImage } from '../lib/editImage.jsx'
import { uploadFile } from '../lib/cms.js'
import { img } from '../lib/imageOptimizer.js'
import { copyText, shareLink, toast } from '../lib/share.js'
import { openPrivateDoc } from '../lib/upload.js'
import { openTopUp } from '../lib/topup.js'
import { qrPng } from '../lib/qr.js'
import { printHandTags } from '../lib/handTags.js'
import AttendanceSheet from './AttendanceSheet.jsx'
import { trackFeature } from '../lib/analytics.js'
import { getPrices, FALLBACK_PRICES } from '../lib/plans.js'
import SocialBoost from './SocialBoost.jsx'
import {
  SITE, answerText, checkInGuest, eventStatus, eventWindow, getTicket, money, myEventPayout, naira, paysInApp, reviewRsvp, shortLink, ticketSales, ticketTypes, sendPass, emailSentPass, cancelPass, passPath, tagColours,
} from '../lib/events.js'
import TicketTag from './ui/TicketTag.jsx'
import { broadcastToGuests, buyEventPremium, csvCell, guestName } from '../lib/responses.js'
import EventPayoutSetup from './EventPayoutSetup.jsx'
import EventResponses from './EventResponses.jsx'
import { TeamPanel } from './EventExtras.jsx'
import { AnswerValue } from './FormFile.jsx'
import { EmptyState } from './ui/index.jsx'
import { drawDp } from '../lib/eventDp.js'
import './event.css'
import './WalletSheet.css'
import './eventManage.css'

const PassScanner = lazy(() => import('./PassScanner.jsx'))
const PromoCodes = lazy(() => import('./PromoCodes.jsx'))
const longDate = (d) => d.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const isAsking = (r) => r.status === 'interested' && r.approval_status === 'pending'
const isIn = (r) => r.status === 'interested' && r.approval_status !== 'pending' && r.approval_status !== 'declined'
const toConfirm = (e, r) => !e.is_free && !paysInApp(e) && r.has_paid && !r.organizer_confirmed

/** A spreadsheet of the guest list and answers. */
function exportGuests(event, rsvps) {
  const fields = Array.isArray(event.registration_fields) ? event.registration_fields : []
  const head = ['Name', 'Email', 'Phone', 'Status', 'Ticket type', 'Tickets', 'Paid', 'Promo code', 'Checked in', 'Registered', ...fields.map((f) => f.label)]
  const rows = rsvps.filter((r) => r.status !== 'not_interested').map((r) => [
    guestName(r), r.guest_email || '', r.guest_phone || '', r.status === 'interested' ? 'Going' : r.status === 'pending' ? 'Paying' : 'Not going',
    r.ticket_name || '', r.qty || 1, r.payment_status === 'paid' ? (Number(r.amount) === 0 ? 'Free' : `₦${r.amount}`) : r.has_paid ? (r.organizer_confirmed ? 'Confirmed' : 'Says paid') : '', r.promo_code || '',
    r.checked_in_at ? new Date(r.checked_in_at).toLocaleString('en-NG') : '', new Date(r.created_at).toLocaleString('en-NG'),
    ...fields.map((f) => answerText(r.answers?.[f.id])),
  ])
  const csv = [head, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['﻿', csv], { type: 'text/csv' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `${event.slug}-guests.csv` })
  document.body.appendChild(a); a.click(); a.remove()
  URL.revokeObjectURL(url)
}

/** A sheet over the page (hand tags, attendance sheet, Premium locks). */
function Sheet({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="wt-backdrop mg-sheet-back" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="wt-sheet mg-sheet" role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2><button type="button" className="wt-x" onClick={onClose} aria-label="Close"><DismissRegular /></button></header>
        {children}
      </div>
    </div>
  )
}

/** A Premium tool that's locked: what it does, and the way to Premium. */
function Locked({ what, onSeePremium }) {
  return (
    <div className="mg-locked">
      <p>{what}</p>
      <button type="button" className="ui-btn ui-btn--gold" onClick={onSeePremium}><StarRegular /> See Premium</button>
    </div>
  )
}

/** Check in, undo and approve, shared by the guest list and the door. */
function useGuestActions(setRsvps) {
  const patch = useCallback((id, p) => setRsvps((all) => all.map((x) => (x.id === id ? { ...x, ...p } : x))), [setRsvps])
  const checkIn = useCallback(async (id, undo = false) => {
    try {
      const r = await checkInGuest(id, undo)
      toast(undo ? 'Check-in undone' : r.already ? 'Already checked in' : 'Checked in')
      patch(id, { checked_in_at: r.checked_in_at })
    } catch (e) { toast(e.message) }
  }, [patch])
  const review = useCallback(async (r, decision) => {
    try {
      await reviewRsvp(r.id, decision)
      patch(r.id, { approval_status: decision })
      toast(decision === 'approved' ? 'Approved. We’ve emailed their pass.' : 'Request declined')
    } catch (e) { toast(e.message) }
  }, [patch])
  return { patch, checkIn, review }
}

function Row({ icon, title, sub, onClick, to, href, tone }) {
  const inner = (
    <>
      {icon}
      <span><b>{title}</b>{sub && <small>{sub}</small>}</span>
      <ChevronRightRegular className="mg-chev" aria-hidden="true" />
    </>
  )
  const cls = `mg-row ${tone || ''}`
  if (to) return <Link className={cls} to={to}>{inner}</Link>
  if (href) return <a className={cls} href={href} target="_blank" rel="noopener noreferrer">{inner}</a>
  return <button type="button" className={cls} onClick={onClick}>{inner}</button>
}

// ── Overview ──
function Overview({ event, setEvent, rsvps, canAdmin, isOwner, payout, setPayout, sales, go }) {
  const navigate = useNavigate()
  const imageInput = useRef(null)
  const [now] = useState(() => Date.now())
  const status = eventStatus(event, now)
  const going = rsvps.filter(isIn).reduce((s, r) => s + (r.qty || 1), 0)
  const checked = rsvps.filter((r) => r.checked_in_at).reduce((s, r) => s + (r.qty || 1), 0)
  const asking = rsvps.filter(isAsking).length
  const confirm = rsvps.filter((r) => toConfirm(event, r)).length
  const revenue = rsvps.filter((r) => r.payment_status === 'paid').reduce((s, r) => s + Math.max(0, (r.amount || 0) - (r.commission || 0)), 0)
  const inApp = paysInApp(event)
  const link = shortLink(event)
  const needBank = isOwner && inApp && sales.enabled && payout === null

  function share() {
    trackFeature('event.share', { from: 'manage' })
    shareLink({ title: event.title, text: 'RSVP on Wanda:', url: link })
  }
  function copyInvite() {
    const { start } = eventWindow(event)
    copyText([event.title, start ? longDate(start) : '', event.venue_name?.split(',')[0] || (event.venue_type === 'virtual' ? 'Online' : ''), money(event), '', `${inApp ? 'Get tickets' : 'RSVP'} on Wanda: ${link}`].filter((l, i) => l || i === 4).join('\n'), 'Invite copied. Paste it in your groups.')
  }
  function saveQr() {
    const a = Object.assign(document.createElement('a'), { href: qrPng(link), download: `${event.slug}-qr.png` })
    document.body.appendChild(a); a.click(); a.remove()
  }
  async function changeImage(picked) {
    const file = picked && await editImage(picked, { title: 'Event image', ratios: ['original', '4:5', '1:1', '16:9'], ratio: 'original' })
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
  async function setStatus(next) {
    if (next === 'cancelled' && !window.confirm(`Cancel “${event.title}”? Guests aren’t told automatically, so message them too.`)) return
    const { error } = await supabase.from('events').update({ status: next }).eq('id', event.id)
    if (error) { toast('That didn’t save. Try again.'); return }
    setEvent((e) => ({ ...e, status: next }))
    toast(next === 'cancelled' ? 'Event cancelled' : 'Event published again')
  }
  async function remove() {
    if (!window.confirm(`Delete “${event.title}” and its guest list for good?`)) return
    const { error } = await supabase.from('events').delete().eq('id', event.id)
    if (error) { toast('Couldn’t delete it. Try again.'); return }
    toast('Event deleted')
    navigate('/dashboard?tab=events', { replace: true })
  }

  const responses = rsvps.filter((r) => r.status !== 'not_interested').length
  const pct = event.max_capacity > 0 ? Math.min(100, (going / event.max_capacity) * 100) : 0

  return (
    <div className="mg-stack">
      <section className="mg-hero" aria-label="At a glance">
        <div className="mg-hero-main">
          <span className="mg-hero-label">Going</span>
          <b className="mg-hero-num">{going.toLocaleString('en-NG')}{event.max_capacity ? <small> / {event.max_capacity.toLocaleString('en-NG')}</small> : null}</b>
          {event.max_capacity > 0 && <div className="mg-cap" role="progressbar" aria-valuemin={0} aria-valuemax={event.max_capacity} aria-valuenow={going} aria-label="Places taken"><i style={{ width: `${pct}%` }} /></div>}
        </div>
        <dl className="mg-hero-row">
          <div><dt>Checked in</dt><dd>{checked}</dd></div>
          <div><dt>Requests</dt><dd>{asking}</dd></div>
          {inApp ? <div><dt>Earnings</dt><dd>{naira(revenue)}</dd></div> : <div><dt>Responses</dt><dd>{responses}</dd></div>}
        </dl>
      </section>

      {ticketTypes(event).length > 0 && (
        <section>
          <h2>Tickets</h2>
          <div className="mg-tiers">
            {ticketTypes(event).map((t) => {
              const mine = rsvps.filter((r) => r.ticket_type === t.id && r.payment_status === 'paid')
              const sold = mine.reduce((n, r) => n + (r.qty || 1), 0)
              const made = mine.reduce((n, r) => n + Math.max(0, (r.amount || 0) - (r.commission || 0)), 0)
              return (
                <div key={t.id} className="mg-tier-card">
                  <span className="mg-tier-top"><TicketTag name={t.name} tag={t.tag} /><small>{Number(t.price) ? naira(t.price) : 'Free'}</small></span>
                  <b>{sold}{t.qty ? <small> / {t.qty}</small> : null}</b>
                  <small>{sold === 1 ? 'ticket' : 'tickets'}{made ? ` · ${naira(made)} to you` : ''}</small>
                  {t.qty ? <i className="mg-tier-bar"><em style={{ width: `${Math.min(100, (sold / t.qty) * 100)}%` }} /></i> : null}
                </div>
              )
            })}
          </div>
        </section>
      )}

      {(asking > 0 || confirm > 0 || needBank) && canAdmin && (
        <section>
          <h2>Needs your attention</h2>
          <div className="mg-alerts">
            {asking > 0 && <button type="button" className="mg-alert" onClick={() => go('guests', 'requests')}><b>{asking}</b><span>{asking === 1 ? 'request' : 'requests'} to review</span><ChevronRightRegular aria-hidden="true" /></button>}
            {confirm > 0 && <button type="button" className="mg-alert" onClick={() => go('guests', 'payments')}><b>{confirm}</b><span>{confirm === 1 ? 'payment' : 'payments'} to confirm</span><ChevronRightRegular aria-hidden="true" /></button>}
          </div>
          {needBank && <div className="mg-bank"><h3>Connect your bank to sell tickets</h3><p>People can’t buy tickets until you add the account we pay into.</p><EventPayoutSetup commission={sales.commission} onConnected={setPayout} /></div>}
        </section>
      )}

      <section>
        <h2>Share</h2>
        <div className="mg-link">
          <span>{link.replace('https://', '')}</span>
          <button type="button" className="ui-btn" onClick={() => copyText(link, 'Link copied')}><CopyRegular /> Copy</button>
        </div>
        <div className="mg-quick">
          <button type="button" onClick={share}><i><ShareRegular /></i><span>Share</span></button>
          <button type="button" onClick={copyInvite}><i><CopyRegular /></i><span>Invite</span></button>
          <button type="button" onClick={saveQr}><i><QrCodeRegular /></i><span>QR code</span></button>
          <button type="button" onClick={() => go('door')}><i><PeopleTeamRegular /></i><span>Check-in</span></button>
        </div>
      </section>

      {canAdmin && (
        <section>
          <h2>Event</h2>
          <div className="mg-rows">
            <Row icon={<EditRegular />} title="Edit details" sub="Date, venue, tickets, form and extras" to={`/pass/create?edit=${event.id}`} />
            <Row icon={<ImageRegular />} title="Change image" onClick={() => imageInput.current?.click()} />
            <input ref={imageInput} type="file" accept="image/*" hidden onChange={(e) => { changeImage(e.target.files?.[0]); e.target.value = '' }} />
            {isOwner && event.status === 'published' && !status.ended && <Row title="Cancel event" tone="danger" onClick={() => setStatus('cancelled')} />}
            {isOwner && event.status === 'cancelled' && <Row title="Publish again" onClick={() => setStatus('published')} />}
            {isOwner && (event.status === 'cancelled' || status.ended) && <Row title="Delete event" tone="danger" onClick={remove} />}
          </div>
        </section>
      )}
    </div>
  )
}

// ── Send a pass: committee, executives, speakers, press, sponsors ──
const PASS_LABELS = [['Committee', 'green'], ['Executive', 'gold'], ['Speaker', 'blue'], ['Press', 'purple'], ['Sponsor', 'pink'], ['VIP guest', 'black']]
const passUrl = (event, id) => `${SITE}${passPath(event.slug, id)}`
function SendPass({ event, onSent, onClose }) {
  const [f, setF] = useState({ name: '', email: '', phone: '', label: 'Committee', custom: '', qty: 1 })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const [sent, setSent] = useState(null) // { id, name, emailed }
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const label = f.label === '_custom' ? f.custom.trim() || 'Guest' : f.label
  const tag = (PASS_LABELS.find(([l]) => l === f.label) || [null, 'green'])[1]
  async function send(e) {
    e.preventDefault()
    setErr(null); setBusy(true)
    try {
      const r = await sendPass(event.id, { name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), label, tag, qty: f.qty })
      const emailed = f.email.trim() ? await emailSentPass(r.id) : false
      trackFeature('event.pass_sent', { label, emailed })
      setSent({ id: r.id, name: f.name.trim(), emailed, already: r.already })
      onSent()
    } catch (x) { setErr(x.message) }
    setBusy(false)
  }
  if (sent) {
    const url = passUrl(event, sent.id)
    const wa = `https://wa.me/${f.phone.replace(/\D/g, '').replace(/^0/, '234')}?text=${encodeURIComponent(`Hi ${sent.name.split(' ')[0]}, here is your ${label} pass for ${event.title}: ${url}`)}`
    return (
      <div className="mg-sp-done">
        <TicketTag name={label} tag={tag} />
        <h3>{sent.already ? `${sent.name} already has a pass` : `Pass ready for ${sent.name}`}</h3>
        <p>{sent.emailed ? `We’ve emailed it to ${f.email.trim()}.` : 'Send them the link so they have it on their phone.'}</p>
        <div className="mg-sp-acts">
          <button type="button" className="ui-btn" onClick={() => copyText(url, 'Pass link copied')}><CopyRegular /> Copy pass link</button>
          {f.phone.replace(/\D/g, '').length >= 7 && <a className="ui-btn" href={wa} target="_blank" rel="noopener noreferrer"><ShareRegular /> Send on WhatsApp</a>}
          <button type="button" className="ui-btn ui-btn--primary" onClick={() => { setSent(null); setF((x) => ({ ...x, name: '', email: '', phone: '', qty: 1 })) }}>Send another</button>
        </div>
        <button type="button" className="mg-textbtn" onClick={onClose}>Done</button>
      </div>
    )
  }
  return (
    <form className="mg-sp" onSubmit={send} noValidate>
      <p className="mg-sp-lead">For your committee, executives, speakers, press and sponsors. They get their own pass with a label on it; nothing to fill in and nothing to pay. These passes don’t use up the places you sell.</p>
      <label className="mg-sp-f"><span>Name</span><input className="mg-sp-in" autoFocus maxLength={60} value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="Their full name" /></label>
      <div className="mg-sp-two">
        <label className="mg-sp-f"><span>Email</span><input className="mg-sp-in" type="email" inputMode="email" maxLength={120} value={f.email} onChange={(e) => set('email', e.target.value)} placeholder="We email the pass" /></label>
        <label className="mg-sp-f"><span>Phone</span><input className="mg-sp-in" type="tel" inputMode="tel" maxLength={30} value={f.phone} onChange={(e) => set('phone', e.target.value)} placeholder="For WhatsApp" /></label>
      </div>
      <div className="mg-sp-f"><span>Label on the pass</span>
        <div className="mg-sp-labels">
          {PASS_LABELS.map(([l, t]) => {
            const [bg, ink] = tagColours(t)
            return <button key={l} type="button" aria-pressed={f.label === l} className={f.label === l ? 'on' : ''} style={f.label === l ? { background: bg, color: ink, borderColor: bg } : undefined} onClick={() => set('label', l)}>{l}</button>
          })}
          <button type="button" aria-pressed={f.label === '_custom'} className={f.label === '_custom' ? 'on on--custom' : ''} onClick={() => set('label', '_custom')}>Other…</button>
        </div>
        {f.label === '_custom' && <input className="mg-sp-in" maxLength={30} value={f.custom} onChange={(e) => set('custom', e.target.value)} placeholder="e.g. Volunteer, Artist, Family" />}
      </div>
      <div className="mg-sp-f"><span>Admits</span>
        <div className="er-step mg-sp-step" role="group" aria-label="How many people this pass admits">
          <button type="button" aria-label="One less" disabled={f.qty <= 1} onClick={() => set('qty', f.qty - 1)}>−</button>
          <output>{f.qty}</output>
          <button type="button" aria-label="One more" disabled={f.qty >= 10} onClick={() => set('qty', f.qty + 1)}>+</button>
        </div>
      </div>
      {err && <p className="mg-sp-err" role="alert">{err}</p>}
      <button className="ui-btn ui-btn--primary mg-sp-go" disabled={busy}>{busy ? 'Sending…' : 'Send pass'}</button>
    </form>
  )
}

// ── Guests ──
function Guests({ event, rsvps, setRsvps, canAdmin, initialFilter, onDoor, reload }) {
  const [filter, setFilter] = useState(initialFilter || 'all')
  const [sending, setSending] = useState(false)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(null)
  const { patch, checkIn, review } = useGuestActions(setRsvps)
  const fields = Array.isArray(event.registration_fields) ? event.registration_fields : []
  const inApp = paysInApp(event)
  const list = rsvps.filter((r) => r.status === 'interested' || r.status === 'pending')
  const groups = {
    all: list,
    going: list.filter(isIn),
    requests: list.filter(isAsking),
    checked: list.filter((r) => r.checked_in_at),
    payments: list.filter((r) => toConfirm(event, r)),
  }
  const tabs = [['all', 'All'], ['going', 'Going'], ...(groups.requests.length || event.require_approval ? [['requests', 'Requests']] : []), ['checked', 'Checked in'], ...(groups.payments.length ? [['payments', 'To confirm']] : [])]
  const term = q.trim().toLowerCase()
  const shown = (groups[filter] || list).filter((r) => !term || [guestName(r), r.guest_email, r.guest_phone, r.profiles?.username].join(' ').toLowerCase().includes(term))
  async function openReceipt(value) {
    const tab = window.open('', '_blank')
    try { const url = await openPrivateDoc(value); if (tab) tab.location.href = url; else window.location.href = url } catch (e) { tab?.close(); toast(e.message) }
  }
  async function confirmPayment(r, received = true) {
    const { data, error } = await supabase.rpc('event_confirm_payment', { p_rsvp: r.id, p_received: received })
    if (error || !data?.success) { toast('That didn’t save. Try again.'); return }
    patch(r.id, { organizer_confirmed: received, has_paid: received })
    if (received) {
      const token = (await supabase.auth.getSession()).data?.session?.access_token
      fetch('/api/send-email', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ type: 'rsvp_paid', to: 'guest', rsvpId: r.id }) }).catch(() => {})
    }
    toast(received ? 'Payment confirmed. We’ve sent them their pass.' : 'Marked as not received. They’ve been told.')
  }
  const stateOf = (r) => {
    if (isAsking(r)) return r.waitlist ? 'Waitlist' : 'Request'
    if (r.approval_status === 'declined') return 'Declined'
    if (r.status === 'pending') return 'Paying'
    if (r.checked_in_at) return 'Checked in'
    return 'Going'
  }
  const paidOf = (r) => (r.comp ? 'Complimentary' : event.is_free ? '' : r.payment_status === 'paid' ? (Number(r.amount) === 0 ? (r.promo_code ? `Free · ${r.promo_code}` : 'Free') : `${naira(r.amount)}${r.promo_code ? ` · ${r.promo_code}` : ''}`) : r.has_paid ? (r.organizer_confirmed ? 'Paid' : 'Says paid') : 'Unpaid')

  return (
    <div className="mg-guests">
      <div className="mg-guests-top">
        <label className="mg-search"><SearchRegular aria-hidden="true" /><input type="search" placeholder="Search guests" aria-label="Search guests by name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <button type="button" className="mg-iconbtn" onClick={onDoor} aria-label="Check-in: scan passes" title="Check-in"><QrCodeRegular /></button>
      </div>
      {canAdmin && <button type="button" className="mg-sendpass" onClick={() => setSending(true)}><TicketDiagonalRegular /> <span><b>Send a pass</b><small>Committee, speakers, press, sponsors</small></span></button>}
      {sending && <Sheet title="Send a pass" onClose={() => setSending(false)}><SendPass event={event} onSent={reload} onClose={() => setSending(false)} /></Sheet>}
      <div className="mg-subtabs" role="tablist" aria-label="Filter guests">
        {tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={filter === k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l} <small>{groups[k].length}</small></button>)}
      </div>

      {shown.length === 0 ? <p className="mg-none">{term ? `No guest matches “${q.trim()}”.` : filter === 'all' ? 'No guests yet. Share your event to get people in.' : 'No one here yet.'}</p> : (
        <ul className="mg-list">
          {shown.map((r) => {
            const name = guestName(r)
            const isOpen = open === r.id
            return (
              <li key={r.id} className={isOpen ? 'open' : ''}>
                <button type="button" className="mg-guest" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.id)}>
                  <span className="mg-face">{r.profiles?.avatar_url ? <img src={img(r.profiles.avatar_url, 80)} alt="" loading="lazy" /> : name.charAt(0).toUpperCase()}</span>
                  <span className="mg-who"><b>{name}{r.qty > 1 ? ` +${r.qty - 1}` : ''}</b><small>{stateOf(r)}{paidOf(r) ? ` · ${paidOf(r)}` : ''}</small></span>
                  {r.ticket_name && <TicketTag name={r.ticket_name} tag={r.ticket_tag} className="mg-tier" />}
                  <ChevronDownRegular className="mg-chev" aria-hidden="true" />
                </button>
                {isOpen && (
                  <div className="mg-more">
                    <dl>
                      {r.guest_email && <div><dt>Email</dt><dd><a href={`mailto:${r.guest_email}`}>{r.guest_email}</a></dd></div>}
                      {r.guest_phone && <div><dt>Phone</dt><dd><a href={`tel:${r.guest_phone}`}>{r.guest_phone}</a></dd></div>}
                      <div><dt>Registered</dt><dd>{new Date(r.created_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}</dd></div>
                      {fields.filter((f) => f.type !== 'section').map((f) => <div key={f.id}><dt>{f.label}</dt><dd><AnswerValue value={r.answers?.[f.id]} empty="No answer" /></dd></div>)}
                    </dl>
                    <div className="mg-acts">
                      {isAsking(r) && canAdmin && <><button type="button" className="ui-btn ui-btn--soft" onClick={() => review(r, 'approved')}><CheckmarkRegular /> Approve</button><button type="button" className="ui-btn" onClick={() => review(r, 'declined')}>Decline</button></>}
                      {r.approval_status === 'declined' && canAdmin && <button type="button" className="ui-btn" onClick={() => review(r, 'approved')}>Approve after all</button>}
                      {isIn(r) && (r.checked_in_at
                        ? <button type="button" className="ui-btn" onClick={() => checkIn(r.id, true)}>Undo check-in</button>
                        : <button type="button" className="ui-btn ui-btn--soft" onClick={() => checkIn(r.id)}><CheckmarkRegular /> Check in</button>)}
                      {!event.is_free && !inApp && r.payment_proof_url && canAdmin && <button type="button" className="ui-btn" onClick={() => openReceipt(r.payment_proof_url)}><ReceiptRegular /> Receipt</button>}
                      {r.comp && canAdmin && r.status === 'interested' && <>
                        <button type="button" className="ui-btn" onClick={() => copyText(passUrl(event, r.id), 'Pass link copied')}><CopyRegular /> Pass link</button>
                        {r.guest_email && <button type="button" className="ui-btn" onClick={async () => toast(await emailSentPass(r.id) ? 'Pass emailed again' : 'That didn’t send. Try again.')}>Email it again</button>}
                        <button type="button" className="ui-btn" onClick={async () => { if (!window.confirm(`Take back ${name}’s pass?`)) return; try { await cancelPass(r.id); patch(r.id, { status: 'not_interested' }); toast('Pass taken back') } catch (x) { toast(x.message) } }}>Take back</button>
                      </>}
                      {toConfirm(event, r) && canAdmin && <><button type="button" className="ui-btn ui-btn--soft" onClick={() => confirmPayment(r)}>Confirm payment</button><button type="button" className="ui-btn" onClick={() => confirmPayment(r, false)}>Not received</button></>}
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {list.length > 0 && canAdmin && <button type="button" className="mg-textbtn" onClick={() => exportGuests(event, rsvps)}><ArrowDownloadRegular /> Download guest list (CSV)</button>}
    </div>
  )
}

// ── Check-in: the scanner, who's in, and what to print for the door ──
function Door({ event, rsvps, setRsvps, canAdmin, reload, onSeePremium }) {
  const [scanner, setScanner] = useState(false)
  const [scanResult, setScanResult] = useState(null)
  const [tool, setTool] = useState(null) // 'tags' | 'sheet'
  const { patch, review } = useGuestActions(setRsvps)
  const going = rsvps.filter(isIn)
  const total = going.reduce((s, r) => s + (r.qty || 1), 0)
  const inside = going.filter((r) => r.checked_in_at)
  const checked = inside.reduce((s, r) => s + (r.qty || 1), 0)
  const recent = [...inside].sort((a, b) => new Date(b.checked_in_at) - new Date(a.checked_in_at)).slice(0, 5)
  const pct = total ? Math.round((checked / total) * 100) : 0
  const timeOf = (iso) => new Date(iso).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })
  const close = useCallback(() => setTool(null), [])

  // one scan at the door: look the pass up, check valid guests in straight away, explain anything else
  async function doorScan(id) {
    const t = await getTicket(id)
    const row = rsvps.find((r) => r.id === id)
    const p = t && t.event_id === event.id ? { ...row, ...t } : row ? { ...row, name: guestName(row) } : null
    const at = Date.now()
    if (!p) { setScanResult({ at, tone: 'bad', title: 'Not on your guest list', sub: 'This pass is for another event or was removed.' }); return }
    const who = `${p.name || 'Guest'}${p.ticket_name ? ` · ${p.ticket_name}` : ''}${p.qty > 1 ? ` · admits ${p.qty}` : ''}`
    if (p.status !== 'interested') { setScanResult({ at, tone: 'bad', title: `${p.name || 'This guest'} isn’t going`, sub: p.status === 'pending' ? 'Their payment didn’t go through.' : 'They changed their RSVP.' }); return }
    if (p.approval_status === 'declined') { setScanResult({ at, tone: 'bad', title: `${p.name} was declined`, sub: 'This request was turned down.' }); return }
    if (p.approval_status === 'pending') {
      setScanResult({ at, tone: 'warn', title: `${p.name} is waiting for approval`, sub: canAdmin ? 'Approve to let them in.' : 'Ask the organiser or a co-admin to approve them.', action: canAdmin ? { label: 'Approve and check in', run: async () => { await review(p, 'approved'); doorScan(id) } } : undefined })
      return
    }
    const unpaid = !event.is_free && p.payment_status !== 'paid' && !p.organizer_confirmed
    if (p.checked_in_at) { setScanResult({ at, tone: 'warn', title: `Already checked in at ${timeOf(p.checked_in_at)}`, sub: who }); return }
    try {
      const r = await checkInGuest(id)
      patch(id, { checked_in_at: r.checked_in_at })
      setScanResult({ at, tone: unpaid ? 'warn' : 'ok', title: `Welcome, ${who}`, sub: unpaid ? (p.has_paid ? 'Checked in. They say they’ve paid: confirm it later.' : 'Checked in, but not paid yet.') : event.is_free ? 'Checked in' : Number(p.amount) === 0 ? `Checked in · free ticket${p.promo_code ? ` (${p.promo_code})` : ''}` : 'Checked in · paid' })
    } catch (e) { setScanResult({ at, tone: 'bad', title: e.message }) }
  }


  return (
    <div className="mg-stack">
      <section className="mg-door" aria-label="Check-in">
        <div className="mg-door-top">
          <span>Checked in</span>
          <b>{checked}<small> / {total}</small></b>
        </div>
        <div className="mg-door-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Guests checked in"><i style={{ width: `${pct}%` }} /></div>
        <button type="button" className="mg-door-scan" onClick={() => { setScanResult(null); setScanner(true) }}><QrCodeRegular /> Scan passes</button>
      </section>

      {recent.length > 0 && (
        <section>
          <h2>Just arrived</h2>
          <ul className="mg-arrived">
            {recent.map((r) => <li key={r.id}><span className="mg-face">{r.profiles?.avatar_url ? <img src={img(r.profiles.avatar_url, 80)} alt="" loading="lazy" /> : guestName(r).charAt(0).toUpperCase()}</span><b>{guestName(r)}{r.qty > 1 ? ` +${r.qty - 1}` : ''}</b><small>{timeOf(r.checked_in_at)}</small></li>)}
          </ul>
        </section>
      )}

      {canAdmin && (
        <section>
          <h2>For the door</h2>
          <div className="mg-tools">
            <button type="button" className="mg-tool" onClick={() => setTool('tags')}>
              <i><PrintRegular /></i>
              <span><b>Hand tags</b><small>Paper wristbands with a QR to each pass</small></span>
              {!event.premium && <LockClosedRegular className="mg-lock" aria-label="Premium" />}
            </button>
            <button type="button" className="mg-tool" onClick={() => setTool('sheet')}>
              <i><ClipboardTaskListLtrRegular /></i>
              <span><b>Attendance sheet</b><small>Excel, PDF, Word or JPEG</small></span>
              {!event.premium && <LockClosedRegular className="mg-lock" aria-label="Premium" />}
            </button>
          </div>
        </section>
      )}

      {tool === 'tags' && (
        <Sheet title="Hand tags" onClose={close}>
          {!event.premium ? <Locked onSeePremium={onSeePremium} what="Print paper wristbands with each guest’s name and a QR code to their pass, ten to an A4 sheet. Part of Premium." /> : (
            <div className="mg-pick">
              <p className="mg-note">Ten to an A4 sheet: cut, wrap, stick.</p>
              {[['checked', 'Checked-in guests', inside], ['going', 'Everyone going', going]].map(([k, label, who]) => (
                <button key={k} type="button" className="mg-pick-row" disabled={!who.length}
                  onClick={() => { try { printHandTags(event, who.map((r) => ({ ...r, name: guestName(r) }))); trackFeature('event.hand_tags', { n: who.length }) } catch (e) { toast(e.message) } }}>
                  <span>{label}</span><small>{who.length}</small><ChevronRightRegular aria-hidden="true" />
                </button>
              ))}
              <button type="button" className="mg-pick-row" onClick={() => { try { printHandTags(event, [], { blanks: 10 }) } catch (e) { toast(e.message) } }}>
                <span>Blank tags</span><small>10</small><ChevronRightRegular aria-hidden="true" />
              </button>
            </div>
          )}
        </Sheet>
      )}
      {tool === 'sheet' && (
        <Sheet title="Attendance sheet" onClose={close}>
          {!event.premium ? <Locked onSeePremium={onSeePremium} what="S/N, names, phone numbers, emails, organisation and your own columns, filled with your guests or blank. Download as Excel, PDF, Word or JPEG. Part of Premium." />
            : <AttendanceSheet event={event} rsvps={rsvps} />}
        </Sheet>
      )}
      {scanner && <Suspense fallback={null}><PassScanner onPass={doorScan} result={scanResult} onClose={() => { setScanner(false); reload() }} /></Suspense>}
    </div>
  )
}

// ── Premium ──
const BENEFITS = [
  ['Gold verified mark', 'Beside your event’s name everywhere on Wanda.'],
  ['Top of Events', 'Listed before regular events on the Events page.'],
  ['Featured on Home', 'Shown first in Coming up on the Wanda home page.'],
  ['Charts for every question', 'Like Google Forms, plus registrations per day.'],
  ['Excel, PDF and Word exports', 'Reports ready for your team and sponsors. CSV stays free.'],
  ['Message all your guests', 'Phone notification and email, up to 5 times.'],
  ['Your own short link', 'visitnaija.online/e/yourevent, in place of random letters.'],
  ['“I’m going” pictures', 'Guests add their photo and post it, with your artwork if you like.'],
  ['Hand tags', 'Print paper wristbands with each guest’s name and a QR code to their pass.'],
  ['Attendance sheet', 'S/N, names, phones, emails, organisation and your own columns. Excel, PDF, Word or JPEG.'],
]

function CustomLink({ event, setEvent, disabled }) {
  const [code, setCode] = useState(event.short_code || '')
  const [busy, setBusy] = useState(false)
  async function save(e) {
    e.preventDefault()
    setBusy(true)
    const { data, error } = await supabase.rpc('event_set_short', { p_event: event.id, p_code: code })
    setBusy(false)
    if (error || !data?.success) { toast({ taken: 'That link is taken. Try another.', bad_code: 'Use 3 to 30 letters, numbers or dashes', not_allowed: 'Only the organiser can change this' }[data?.reason] || 'That didn’t save. Try again.'); return }
    setEvent((x) => ({ ...x, short_code: data.code }))
    setCode(data.code)
    toast('Your link is ready')
  }
  return (
    <section>
      <h2>Your short link</h2>
      <form className="mg-short" onSubmit={save}>
        <label><span>{SITE.replace('https://', '')}/e/</span>
          <input value={code} aria-label="Your short link" disabled={disabled} maxLength={30} autoCapitalize="none" spellCheck="false" onChange={(e) => setCode(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} />
        </label>
        <button className="ui-btn" disabled={disabled || busy || code === event.short_code}>{busy ? 'Saving…' : 'Save'}</button>
      </form>
    </section>
  )
}

function Broadcast({ event }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [past, setPast] = useState(null)
  const load = useCallback(() => supabase.from('event_broadcasts').select('id, message, recipients, created_at').eq('event_id', event.id).order('created_at', { ascending: false })
    .then(({ data }) => setPast(data || []), () => setPast([])), [event.id])
  useEffect(() => { load() }, [load])
  const left = 5 - (past?.length || 0)
  async function send(e) {
    e.preventDefault()
    if (!window.confirm('Send this to everyone going? It can’t be taken back.')) return
    setBusy(true)
    try {
      const r = await broadcastToGuests(event.id, text.trim())
      toast(r.total ? `Sent to ${r.sent} ${r.sent === 1 ? 'guest' : 'guests'}` : 'Sent')
      setText('')
      load()
    } catch (err) { toast(err.message) }
    setBusy(false)
  }
  return (
    <section id="mg-broadcast">
      <h2>Message your guests</h2>
      <p className="mg-note">Everyone going gets a phone notification and an email. {left > 0 ? `You have ${left} of 5 left.` : 'You’ve used all 5.'}</p>
      <form className="mg-form" onSubmit={send}>
        <textarea rows={4} maxLength={1000} aria-label="Your message" placeholder="Doors open at 6 pm. Parking is behind the hall." value={text} onChange={(e) => setText(e.target.value)} disabled={left <= 0} />
        <button className="ui-btn ui-btn--primary" disabled={busy || left <= 0 || text.trim().length < 2}>{busy ? 'Sending…' : 'Send to all guests'}</button>
      </form>
      {past?.length > 0 && (
        <ul className="mg-sent">
          {past.map((m) => <li key={m.id}><p>{m.message}</p><small>{new Date(m.created_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })} · {m.recipients} {m.recipients === 1 ? 'guest' : 'guests'}</small></li>)}
        </ul>
      )}
    </section>
  )
}

function DpSettings({ event, setEvent, slug }) {
  const [style, setStyle] = useState(event.dp_style || null)
  const [busy, setBusy] = useState(false)
  const canvas = useRef(null)
  const dirty = JSON.stringify(style) !== JSON.stringify(event.dp_style || null)
  useEffect(() => {
    if (!canvas.current) return
    drawDp(canvas.current, { ...event, dp_style: style }, null, '').catch(() => {})
  }, [event, style])
  async function upload(picked) {
    const file = picked && await editImage(picked, { title: 'Your artwork', ratios: ['1:1'], ratio: '1:1', maxSize: 1080 })
    if (!file) return
    setBusy(true)
    try { const image = await uploadFile(file, 'events'); setStyle({ image, x: style?.x ?? 0.5, y: style?.y ?? 0.4, r: style?.r ?? 0.22 }) } catch { toast('The image didn’t upload. Try again.') }
    setBusy(false)
  }
  async function save() {
    setBusy(true)
    const { error } = await supabase.from('events').update({ dp_style: style }).eq('id', event.id)
    setBusy(false)
    if (error) { toast('That didn’t save. Try again.'); return }
    setEvent((x) => ({ ...x, dp_style: style }))
    toast('Picture saved')
  }
  const slide = (k, label, min, max) => (
    <label className="mg-slide"><span>{label}</span><input type="range" min={min} max={max} step={0.01} value={style[k]} onChange={(e) => setStyle({ ...style, [k]: Number(e.target.value) })} /></label>
  )
  return (
    <section>
      <h2>“I’m going” picture</h2>
      <p className="mg-note">Guests add their photo and post it. Use our design, or upload square artwork and place the photo on it.</p>
      <div className="mg-dp">
        <canvas ref={canvas} role="img" aria-label="Preview of the picture" />
        <div>
          <label className="ui-btn"><ImageRegular /> {busy ? 'Uploading…' : style?.image ? 'Change artwork' : 'Upload artwork'}<input type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }} /></label>
          {style?.image && <>{slide('x', 'Left and right', 0.05, 0.95)}{slide('y', 'Up and down', 0.05, 0.95)}{slide('r', 'Photo size', 0.08, 0.45)}<button type="button" className="mg-textbtn" onClick={() => setStyle(null)}>Use our design instead</button></>}
          {dirty && <button type="button" className="ui-btn ui-btn--soft" disabled={busy} onClick={save}>Save picture</button>}
          <Link className="mg-textbtn" to={`/pass/${slug}/dp`}><OpenRegular /> Open the page guests see</Link>
        </div>
      </div>
    </section>
  )
}

function Premium({ event, setEvent, isOwner, canAdmin, price, prices, go }) {
  // reach beyond Wanda: we run ads for the event on social media
  const social = isOwner && <div className="mg-social"><SocialBoost kind="event" id={event.id} name={event.title} prices={prices} /></div>
  const [busy, setBusy] = useState(false)
  async function upgrade() {
    setBusy(true)
    try {
      const r = await buyEventPremium(event.id)
      if (r?.success) { setEvent((e) => ({ ...e, premium: true })); toast('Your event is now Premium'); trackFeature('event.premium', { id: event.id }) }
      else if (r?.reason === 'insufficient_naira') { toast(`You need ${naira(r.needed - r.naira)} more in your wallet`); openTopUp('naira') }
      else toast('That didn’t go through. Try again.')
    } catch (e) { toast(e.message) }
    setBusy(false)
  }
  if (!event.premium) {
    return (
      <div className="mg-premium">
        <section className="mg-prem-hero">
          <CheckmarkStarburstFilled aria-hidden="true" />
          <h2>Premium event</h2>
          <p>Everything to fill the room and run the door, for one payment.</p>
          <b className="mg-prem-price">{naira(price)}</b>
          {isOwner
            ? <button type="button" className="ui-btn ui-btn--gold" disabled={busy} onClick={upgrade}>{busy ? 'Upgrading…' : 'Upgrade this event'}</button>
            : <p className="mg-note">Ask the organiser to upgrade this event.</p>}
          {isOwner && <small>Paid once from your Wanda wallet. It never renews.</small>}
        </section>
        <ul className="mg-perks">
          {BENEFITS.map(([t, d]) => <li key={t}><CheckmarkRegular aria-hidden="true" /><span><b>{t}</b><small>{d}</small></span></li>)}
        </ul>
        {social}
      </div>
    )
  }
  return (
    <div className="mg-stack">
      <p className="mg-isprem"><CheckmarkStarburstFilled aria-hidden="true" /><span><b>This event is Premium</b><small>Verified mark, top spot on Events and Home, and charts are on.</small></span></p>
      <div className="mg-tools mg-tools--grid">
        <button type="button" className="mg-tool" onClick={() => go('door')}><i><PrintRegular /></i><span><b>Hand tags</b><small>In Check-in</small></span></button>
        <button type="button" className="mg-tool" onClick={() => go('door')}><i><ClipboardTaskListLtrRegular /></i><span><b>Attendance sheet</b><small>In Check-in</small></span></button>
        <button type="button" className="mg-tool" onClick={() => go('responses')}><i><DataBarVerticalRegular /></i><span><b>Charts and exports</b><small>In Responses</small></span></button>
        {canAdmin && <a className="mg-tool" href="#mg-broadcast"><i><MegaphoneRegular /></i><span><b>Message guests</b><small>Below</small></span></a>}
      </div>
      {social}
      <CustomLink event={event} setEvent={setEvent} disabled={!isOwner} />
      {canAdmin && <Broadcast event={event} />}
      {canAdmin && <DpSettings event={event} setEvent={setEvent} slug={event.slug} />}
    </div>
  )
}

/** /pass/:slug/manage: everything an organiser, co-admin or door staff does for one event. */
export default function EventManage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [event, setEvent] = useState(undefined)
  const [uid, setUid] = useState(undefined)
  const [teamRole, setTeamRole] = useState(null)
  const [rsvps, setRsvps] = useState(null)
  const [sales, setSales] = useState({ enabled: false })
  const [payout, setPayout] = useState(undefined)
  const [price, setPrice] = useState(FALLBACK_PRICES.event_premium.naira)
  const [prices, setPrices] = useState(FALLBACK_PRICES)
  const [now] = useState(() => Date.now())
  const [guestFilter, setGuestFilter] = useState(params.get('filter') || 'all')

  const loadGuests = useCallback(async (id) => {
    const { data } = await supabase.from('event_rsvps').select('*, profiles:user_id(username,full_name,avatar_url)').eq('event_id', id).order('created_at', { ascending: false })
    setRsvps(data || [])
  }, [])

  useEffect(() => {
    if (!supabase) return undefined
    let live = true
    ;(async () => {
      const [{ data: auth }, { data: ev }] = await Promise.all([supabase.auth.getSession(), supabase.from('events').select('*').eq('slug', slug).maybeSingle()])
      if (!live) return
      const me = auth?.session?.user?.id || null
      setUid(me)
      if (!ev) { setEvent(null); return }
      let role = null
      if (me && me !== ev.organizer_id) {
        const { data: tm } = await supabase.from('event_team').select('role').eq('event_id', ev.id).eq('user_id', me).eq('status', 'active').maybeSingle()
        role = tm?.role || null
      }
      if (!live) return
      setTeamRole(role)
      setEvent(ev)
      if (me && (me === ev.organizer_id || role)) {
        loadGuests(ev.id)
        ticketSales().then((s) => live && setSales(s))
        if (me === ev.organizer_id && paysInApp(ev)) myEventPayout().then((p) => live && setPayout(p)).catch(() => live && setPayout(null))
      }
    })()
    getPrices().then((p) => { if (!live) return; setPrices(p); if (p.event_premium?.naira) setPrice(p.event_premium.naira) })
    return () => { live = false }
  }, [slug, loadGuests])

  const isOwner = !!uid && event?.organizer_id === uid
  const canAdmin = isOwner || teamRole === 'admin'
  const tabs = useMemo(() => (canAdmin
    ? [['overview', 'Overview'], ['guests', 'Guests'], ['door', 'Check-in'], ...(paysInApp(event) ? [['promos', 'Promo codes']] : []), ['responses', 'Responses'], ['team', 'Team'], ['premium', 'Premium']]
    : [['door', 'Check-in'], ['guests', 'Guests']]), [canAdmin, event])
  const asked = params.get('tab')
  const tab = tabs.some(([k]) => k === asked) ? asked : tabs[0][0]
  const go = (next, filter) => {
    if (filter) setGuestFilter(filter)
    setParams(next === 'overview' ? {} : { tab: next }, { replace: true })
    window.scrollTo(0, 0)
  }

  if (event === undefined || uid === undefined) return <div className="mg"><div className="ed-skel" style={{ height: 220, borderRadius: 12, marginTop: 24 }} aria-busy="true" /></div>
  if (!event) return <EmptyState mark title="We couldn’t find this event" action={<Link to="/pass" className="ui-btn ui-btn--primary">See events</Link>} />
  if (!uid) return <EmptyState mark title="Sign in to manage this event" action={<Link to={`/auth?redirect=${encodeURIComponent(`/pass/${slug}/manage`)}`} className="ui-btn ui-btn--primary">Sign in</Link>} />
  if (!isOwner && !teamRole) return <EmptyState mark title="Only the event’s team can open this" action={<Link to={`/pass/${slug}`} className="ui-btn ui-btn--primary">Go to the event</Link>}>Ask the organiser to add you as a co-admin or door staff.</EmptyState>

  const { start } = eventWindow(event)
  const status = eventStatus(event, now)
  const state = event.status === 'cancelled' ? 'Cancelled' : status.ended ? 'Ended' : status.label
  const place = event.venue_type === 'virtual' ? 'Online' : event.venue_name?.split(',')[0]

  return (
    <div className="mg">
      <button type="button" className="mg-back" onClick={() => navigate('/dashboard?tab=events')}><ArrowLeftRegular /> My events</button>
      <header className="mg-head">
        {event.image_url && <img className="mg-cover" src={img(event.image_url, 160)} alt="" />}
        <div>
          <h1>{event.title}{event.premium && <CheckmarkStarburstFilled className="ed-verified" aria-label="Verified event" />}</h1>
          <p>{[start && longDate(start), place, state].filter(Boolean).join(' · ')}</p>
        </div>
        <Link className="mg-view" to={`/pass/${slug}`}><LinkRegular /> View event page</Link>
      </header>

      {tabs.length > 1 && (
        <nav className="mg-tabs" role="tablist" aria-label="Manage event">
          {tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => go(k)}>{l}</button>)}
        </nav>
      )}

      <div className="mg-body">
        {!rsvps && tab !== 'team' && tab !== 'premium' ? <div className="ed-skel" style={{ height: 200, borderRadius: 12 }} aria-busy="true" />
          : tab === 'overview' ? <Overview event={event} setEvent={setEvent} rsvps={rsvps} canAdmin={canAdmin} isOwner={isOwner} payout={payout} setPayout={setPayout} sales={sales} go={go} />
          : tab === 'guests' ? <Guests key={guestFilter} event={event} rsvps={rsvps} setRsvps={setRsvps} canAdmin={canAdmin} initialFilter={guestFilter} onDoor={() => go('door')} reload={() => loadGuests(event.id)} />
          : tab === 'door' ? <Door event={event} rsvps={rsvps} setRsvps={setRsvps} canAdmin={canAdmin} reload={() => loadGuests(event.id)} onSeePremium={() => go('premium')} />
          : tab === 'promos' ? <Suspense fallback={<div className="ed-skel" style={{ height: 160, borderRadius: 20 }} />}><PromoCodes event={event} rsvps={rsvps} /></Suspense>
          : tab === 'responses' ? <EventResponses event={event} rsvps={rsvps} onSeePremium={() => go('premium')} />
          : tab === 'team' ? <TeamPanel event={event} isOwner={isOwner} me={uid} />
          : <Premium event={event} setEvent={setEvent} isOwner={isOwner} canAdmin={canAdmin} price={price} prices={prices} go={go} />}
      </div>
    </div>
  )
}
