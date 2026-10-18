import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { ArrowLeftRegular, ArrowDownloadRegular, ShareRegular, TicketDiagonalRegular, CalendarAddRegular, DirectionsRegular } from '@fluentui/react-icons'
import { shareLink, toast } from '../lib/share.js'
import { img } from '../lib/imageOptimizer.js'
import { EmptyState } from './ui/index.jsx'
import QRCode from './ui/QRCode.jsx'
import { drawQR } from '../lib/qr.js'
import { eventWindow, checkLink, eventLink, getTicket, savedPass, downloadIcs, naira, money } from '../lib/events.js'
import './pass.css'

const fmtDate = (d) => d.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const fmtTime = (d) => d.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })

function loadImage(src) {
  return new Promise((resolve) => {
    const i = new Image()
    i.crossOrigin = 'anonymous'
    i.onload = () => resolve(i)
    i.onerror = () => resolve(null)
    i.src = src
  })
}

/** The pass as a PNG, drawn on this device (works without data once the page is open). */
async function passImage(event, pass) {
  const W = 720, H = 1180
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const ctx = c.getContext('2d')
  const font = (w, s) => `${w} ${s}px "Public Sans", system-ui, sans-serif`
  ctx.fillStyle = '#0f1419'
  ctx.beginPath(); ctx.roundRect(0, 0, W, H, 40); ctx.fill()
  const posterH = 300
  const poster = event.image_url ? await loadImage(img(event.image_url, 960)) : null
  if (poster && 'filter' in ctx) {
    // like the screen: a blurred copy of the poster tints the whole ticket
    ctx.save(); ctx.beginPath(); ctx.roundRect(0, 0, W, H, 40); ctx.clip()
    ctx.filter = 'blur(60px) saturate(1.5)'
    const k = Math.max(W / poster.width, H / poster.height) * 1.2
    ctx.drawImage(poster, (W - poster.width * k) / 2, (H - poster.height * k) / 2, poster.width * k, poster.height * k)
    ctx.filter = 'none'
    ctx.fillStyle = 'rgba(10,12,15,0.8)'; ctx.fillRect(0, 0, W, H)
    ctx.restore()
  }
  if (poster) {
    ctx.save(); ctx.beginPath(); ctx.roundRect(0, 0, W, posterH, [40, 40, 0, 0]); ctx.clip()
    const r = Math.max(W / poster.width, posterH / poster.height)
    ctx.drawImage(poster, (W - poster.width * r) / 2, (posterH - poster.height * r) / 2, poster.width * r, poster.height * r)
    const g = ctx.createLinearGradient(0, posterH * 0.4, 0, posterH)
    g.addColorStop(0, 'rgba(15,20,25,0)'); g.addColorStop(1, 'rgba(15,20,25,1)')
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, posterH)
    ctx.restore()
  } else {
    ctx.fillStyle = '#F5C518'; ctx.fillRect(0, 0, W, 10)
  }
  let y = poster ? posterH + 10 : 90
  ctx.fillStyle = '#F5C518'; ctx.font = font(800, 22); ctx.textAlign = 'left'
  ctx.fillText('WANDA PASS', 56, y)
  y += 52
  ctx.fillStyle = '#fff'; ctx.font = font(900, 44)
  const words = event.title.split(' ')
  let line = '', lines = 0
  for (const w of words) {
    const t = line ? `${line} ${w}` : w
    if (ctx.measureText(t).width > W - 112 && line) { ctx.fillText(line, 56, y); y += 52; line = w; if (++lines === 2) break } else line = t
  }
  if (lines < 2 && line) { ctx.fillText(line, 56, y); y += 52 }
  const { start } = eventWindow(event)
  const label = (t, v, x, yy) => { ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = font(700, 18); ctx.fillText(t, x, yy); ctx.fillStyle = '#fff'; ctx.font = font(800, 26); ctx.fillText(v, x, yy + 34) }
  y += 10
  if (start) { label('DATE', fmtDate(start), 56, y); if (event.start_time) label('TIME', fmtTime(start), 420, y) }
  y += 86
  label('VENUE', (event.venue_type === 'virtual' ? 'Online' : event.venue_name || 'To be announced').slice(0, 34), 56, y)
  y += 86
  label('GUEST', pass.name.slice(0, 26), 56, y)
  label(pass.qty > 1 ? 'ADMITS' : 'TICKET', pass.qty > 1 ? String(pass.qty) : pass.id.slice(0, 8).toUpperCase(), 420, y)
  y += 80
  ctx.setLineDash([12, 10]); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2
  ctx.beginPath(); ctx.moveTo(40, y); ctx.lineTo(W - 40, y); ctx.stroke(); ctx.setLineDash([])
  ctx.globalCompositeOperation = 'destination-out'
  ctx.beginPath(); ctx.arc(0, y, 22, 0, Math.PI * 2); ctx.arc(W, y, 22, 0, Math.PI * 2); ctx.fill()
  ctx.globalCompositeOperation = 'source-over'
  const q = 300
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect((W - q) / 2 - 18, y + 36, q + 36, q + 36, 24); ctx.fill()
  drawQR(ctx, checkLink(event.slug, pass.id), (W - q) / 2, y + 54, q)
  ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = font(600, 20); ctx.textAlign = 'center'
  ctx.fillText('Show this code at the door', W / 2, y + q + 110)
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.font = font(600, 18)
  ctx.fillText('visitnaija.online', W / 2, H - 34)
  return c
}

export default function EventPass() {
  const ticketRef = useRef(null)
  const { slug } = useParams()
  const navigate = useNavigate()
  const t = useSearchParams()[0].get('t')
  const [event, setEvent] = useState(null)
  const [pass, setPass] = useState(null)
  const [state, setState] = useState('loading') // loading | ready | missing | not_going | sign_in | organiser

  useEffect(() => {
    if (!supabase) return
    let live = true
    ;(async () => {
      const [{ data: auth }, { data: ev }] = await Promise.all([
        supabase.auth.getSession(),
        supabase.from('events').select('*').eq('slug', slug).maybeSingle(),
      ])
      if (!live) return
      if (!ev) { setState('missing'); return }
      setEvent(ev)
      const uid = auth?.session?.user?.id
      const id = t || (!uid ? savedPass(slug) : null)
      if (id) {
        const tk = await getTicket(id)
        if (!live) return
        if (!tk || tk.event_id !== ev.id) { setState('missing'); return }
        setPass(tk)
        setState(tk.status !== 'interested' ? 'not_going' : tk.approval_status === 'pending' ? 'waiting' : tk.approval_status === 'declined' ? 'declined' : 'ready')
        return
      }
      if (!uid) { setState('sign_in'); return }
      const { data: mine } = await supabase.from('event_rsvps').select('*').eq('event_id', ev.id).eq('user_id', uid).maybeSingle()
      if (!live) return
      if (!mine) { setState(ev.organizer_id === uid ? 'organiser' : 'not_going'); return }
      const { data: prof } = await supabase.from('profiles').select('full_name, username').eq('id', uid).maybeSingle()
      if (!live) return
      setPass({ ...mine, name: prof?.full_name || prof?.username || 'Guest' })
      setState(mine.status !== 'interested' ? 'not_going' : mine.approval_status === 'pending' ? 'waiting' : mine.approval_status === 'declined' ? 'declined' : 'ready')
    })()
    return () => { live = false }
  }, [slug, t])

  async function save() {
    try {
      const c = await passImage(event, pass)
      const a = Object.assign(document.createElement('a'), { href: c.toDataURL('image/png'), download: `wanda-pass-${event.slug}.png` })
      document.body.appendChild(a); a.click(); a.remove()
      toast('Pass saved to your photos or downloads')
    } catch { toast('Couldn’t save the image. Take a screenshot instead.') }
  }

  async function share() {
    const url = eventLink(event.slug)
    const text = `I’m going to ${event.title}. Come with me!`
    try {
      const c = await passImage(event, pass)
      const blob = await new Promise((r) => c.toBlob(r, 'image/png'))
      const file = blob && new File([blob], `wanda-pass-${event.slug}.png`, { type: 'image/png' })
      if (file && navigator.canShare?.({ files: [file] })) { await navigator.share({ title: event.title, text, url, files: [file] }); return }
    } catch (e) { if (e?.name === 'AbortError') return }
    shareLink({ title: event.title, text, url })
  }

  // the ticket leans toward your finger and its foil catches the light (like a card in a wallet)
  function tilt(e) {
    const el = ticketRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height
    el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`)
    el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`)
    el.style.setProperty('--ry', `${((x - 0.5) * 7).toFixed(2)}deg`)
    el.style.setProperty('--rx', `${((0.5 - y) * 5).toFixed(2)}deg`)
  }
  function untilt() {
    const el = ticketRef.current
    if (!el) return
    el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg')
  }

  if (state === 'loading') {
    return <div className="ps"><div className="ps-ticket ps-skel" aria-busy="true" /></div>
  }
  if (state === 'missing') {
    return <EmptyState mark title="We couldn’t find this pass" action={<Link to={`/pass/${slug}`} className="ui-btn ui-btn--primary">Go to the event</Link>}>The link may be wrong or the RSVP was removed.</EmptyState>
  }
  if (state === 'sign_in') {
    return (
      <EmptyState icon={<TicketDiagonalRegular />} title="Sign in to see your pass" action={<Link to={`/auth?redirect=${encodeURIComponent(`/pass/${slug}/ticket`)}`} className="ui-btn ui-btn--primary">Sign in</Link>}>
        RSVP’d as a guest? Open the pass link from your confirmation on the phone you used.
      </EmptyState>
    )
  }
  if (state === 'organiser') {
    return <EmptyState icon={<TicketDiagonalRegular />} title="You’re the organiser" action={<Link to={`/pass/${slug}`} className="ui-btn ui-btn--primary">Manage the event</Link>}>Guests show you their pass at the door. Scan it with your camera to check them in.</EmptyState>
  }
  if (state === 'waiting') {
    return <EmptyState icon={<TicketDiagonalRegular />} title="Waiting for the host" action={<Link to={`/pass/${slug}`} className="ui-btn ui-btn--primary">Go to the event</Link>}>The host reviews each request. Once you’re approved, your pass appears here and we email it to you.</EmptyState>
  }
  if (state === 'declined') {
    return <EmptyState icon={<TicketDiagonalRegular />} title="Request not accepted" action={<Link to="/pass" className="ui-btn ui-btn--primary">See other events</Link>}>The host couldn’t take your request this time.</EmptyState>
  }
  if (state === 'not_going') {
    return (
      <EmptyState icon={<TicketDiagonalRegular />} title={pass?.status === 'pending' ? 'Payment not finished' : 'You don’t have a pass yet'} action={<Link to={`/pass/${slug}`} className="ui-btn ui-btn--primary">Go to the event</Link>}>
        {pass?.status === 'pending' ? 'Finish paying on the event page and your pass appears here.' : 'RSVP on the event page and your pass appears here.'}
      </EmptyState>
    )
  }

  const { start, end } = eventWindow(event)
  const paidLine = event.is_free ? 'Free entry' : pass.payment_status === 'paid' ? `Paid ${naira(pass.amount)}` : pass.has_paid ? (pass.organizer_confirmed ? 'Payment confirmed' : 'Payment awaiting confirmation') : `${money(event)} · pay the organiser`
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([event.venue_name, event.venue_address].filter(Boolean).join(', '))}`

  return (
    <div className="ps">
      <header className="ps-top">
        <button className="ps-icon" aria-label="Back to the event" onClick={() => navigate(`/pass/${slug}`)}><ArrowLeftRegular /></button>
        <h1>Your pass</h1>
      </header>

      <article className={`ps-ticket ${pass.checked_in_at ? 'is-in' : ''}`} ref={ticketRef}
        onPointerMove={tilt} onPointerLeave={untilt} style={{ '--poster': event.image_url ? `url("${img(event.image_url, 480)}")` : 'none' }}>
        <span className="ps-glow" aria-hidden="true" />
        <span className="ps-sheen" aria-hidden="true" />
        <div className="ps-poster">
          {event.image_url ? <img src={img(event.image_url, 720)} alt="" /> : <span className="ps-poster-blank" />}
          <div className="ps-poster-top">
            <span className="ps-brand"><img src="/wanda-logo.png" alt="" /> Wanda Pass</span>
            <span className="ps-admit">Admit {pass.qty > 1 ? pass.qty : 'one'}</span>
          </div>
          <div className="ps-title">
            {event.category && <small>{event.category}</small>}
            <h2>{event.title}</h2>
          </div>
        </div>

        <div className="ps-main">
          <dl className="ps-strip">
            {start && <div><dt>Date</dt><dd>{start.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}<small>{start.toLocaleDateString('en-NG', { weekday: 'long' })}</small></dd></div>}
            {start && <div><dt>Doors</dt><dd>{event.start_time ? fmtTime(start) : 'All day'}<small>{event.end_time && end ? `till ${fmtTime(end)}` : start.getFullYear()}</small></dd></div>}
            <div><dt>Entry</dt><dd>{event.is_free ? 'Free' : pass.payment_status === 'paid' ? 'Paid' : pass.has_paid ? 'Paid' : 'Pay'}<small>{event.is_free ? 'RSVP' : pass.payment_status === 'paid' ? naira(pass.amount) : money(event)}</small></dd></div>
          </dl>
          <div className="ps-venue">
            <dt>Venue</dt>
            <dd>{event.venue_type === 'virtual' ? 'Online' : event.venue_name || 'To be announced'}
              {(event.venue_type === 'virtual' || (event.venue_address && event.venue_address !== event.venue_name)) && <small>{event.venue_type === 'virtual' ? 'The link is on the event page' : event.venue_address}</small>}</dd>
          </div>
          <div className="ps-holder">
            <div><dt>Guest</dt><dd>{pass.name}</dd></div>
            <div className="ps-no"><dt>Pass no.</dt><dd>{pass.id.slice(0, 4).toUpperCase()} {pass.id.slice(4, 8).toUpperCase()}</dd></div>
          </div>
          {!event.is_free && pass.payment_status !== 'paid' && <p className="ps-paid">{paidLine}</p>}
        </div>

        <div className="ps-tear" aria-hidden="true"><i /></div>

        <div className="ps-qr">
          <div className="ps-code">
            <QRCode value={checkLink(event.slug, pass.id)} size={220} label="Pass QR code" />
          </div>
          <small>{pass.checked_in_at ? 'Welcome in. Enjoy every minute.' : 'Turn your brightness up and show this at the door'}</small>
        </div>
        {pass.checked_in_at && (
          <span className="ps-stamp" aria-label="Checked in">
            <b>Checked in</b>
            <small>{new Date(pass.checked_in_at).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</small>
          </span>
        )}
      </article>

      <div className="ps-actions">
        <button className="ui-btn ui-btn--gold" onClick={save}><ArrowDownloadRegular /> Save pass</button>
        <button className="ui-btn" onClick={share}><ShareRegular /> Share</button>
        {start && <button className="ui-btn" onClick={() => downloadIcs(event)}><CalendarAddRegular /> Calendar</button>}
        {event.venue_type !== 'virtual' && (event.venue_name || event.venue_address) && <a className="ui-btn" href={mapUrl} target="_blank" rel="noopener noreferrer"><DirectionsRegular /> Directions</a>}
      </div>
      <p className="ps-note">Save it to your photos so it works without data.{t && ' Keep this link: it’s your pass.'}</p>
    </div>
  )
}
