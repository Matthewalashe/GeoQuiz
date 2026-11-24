import { useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams, Link } from 'react-router-dom'
import JoinWanda from './JoinWanda.jsx'
import {
  ClockRegular, LocationRegular, VideoRegular, CallRegular, CalendarAddRegular, CheckmarkCircleFilled, ArrowLeftRegular, ShareRegular, DismissCircleRegular,
} from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { img } from '../lib/imageOptimizer.js'
import { shareLink, toast } from '../lib/share.js'
import { trackFeature } from '../lib/analytics.js'
import { visibleFields, checkAnswers, eligibilityProblem, naira, payBooking } from '../lib/events.js'
import {
  getBookingPage, busyOn, freeSlots, bookableDays, bookSlot, getBooking, cancelBooking, bookingIcs, fmtSlot, fmtDay, DAYS, LOCATIONS,
} from '../lib/bookings.js'
import { FieldInput } from './EventRegister.jsx'
import { EmptyState } from './ui/index.jsx'
import Mascot from './Mascot.jsx'
import './event.css'
import './booking.css'

const LOC_ICON = { in_person: <LocationRegular />, online: <VideoRegular />, phone: <CallRegular /> }

/** /book/:slug — pick a day and a free time, say who you are, done. ?b=<id> shows a booking. */
export default function BookingPage() {
  const { slug } = useParams()
  const [params, setParams] = useSearchParams()
  const bookingId = params.get('b')
  const [page, setPage] = useState(undefined)
  const [host, setHost] = useState(null)
  const [me, setMe] = useState(undefined)
  const [day, setDay] = useState(null)
  const [busy, setBusy] = useState(null)
  const [slot, setSlot] = useState(null)
  const [guest, setGuest] = useState({ name: '', email: '', phone: '' })
  const [answers, setAnswers] = useState({})
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [sorry, setSorry] = useState(null)
  const [booking, setBooking] = useState(null)

  useEffect(() => {
    let live = true
    getBookingPage(slug).then((p) => {
      if (!live) return
      setPage(p || null)
      if (p) supabase.from('profiles').select('full_name, username, avatar_url').eq('id', p.owner_id).maybeSingle().then(({ data }) => live && setHost(data))
    }).catch(() => live && setPage(null))
    supabase.auth.getSession().then(({ data }) => live && setMe(data.session?.user?.id || null))
    return () => { live = false }
  }, [slug])

  useEffect(() => {
    if (bookingId) getBooking(bookingId).then(setBooking)
  }, [bookingId])

  const days = useMemo(() => (page ? bookableDays(page) : []), [page])
  const activeDay = day || days.find((d) => d.open)?.key || null
  // busy times for the day shown (kept with their day, so a new day shows a loader)
  useEffect(() => {
    if (!page || !activeDay) return
    let live = true
    busyOn(page.id, activeDay).then((b) => live && setBusy({ day: activeDay, list: b }))
    return () => { live = false }
  }, [page, activeDay])

  if (page === undefined || me === undefined) return <section className="bk"><div className="bk-skel" /></section>
  if (!page || !page.active) return <EmptyState icon={<CalendarAddRegular />} title="This booking page isn’t open" action={<Link className="ui-btn ui-btn--primary" to="/pass">See events</Link>}>The link may be wrong, or the host has paused bookings.</EmptyState>

  const hostName = host?.full_name || host?.username || 'The host'
  const loc = LOCATIONS.find(([k]) => k === page.location_type)?.[1]
  const fields = Array.isArray(page.questions) ? page.questions : []
  const slots = busy && busy.day === activeDay ? freeSlots(page, activeDay, busy.list) : null
  const share = () => shareLink({ title: page.title, text: `Book a time with ${hostName} on Wanda`, url: `${window.location.origin}/book/${page.slug}` })

  async function confirm(e) {
    e.preventDefault()
    setError('')
    if (!me) {
      if (guest.name.trim().length < 2) return setError('Enter your name')
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(guest.email.trim())) return setError('Enter your email for the confirmation')
    }
    const no = eligibilityProblem(fields, answers)
    if (no) { setSorry(no); return }
    const problem = checkAnswers(fields, answers)
    if (problem) return setError(problem)
    setSaving(true)
    try {
      // paid on Wanda (recommended): the checkout opens in the app; otherwise booked straight away
      const paysNow = page.pay_online && page.price > 0
      const r = paysNow
        ? await payBooking({ pageId: page.id, start: slot, answers, guest: me ? null : guest, note }).then((x) => ({ id: x.bookingId }))
        : await bookSlot(page.id, slot, { guest: me ? null : guest, answers, note })
      trackFeature('booking.made', { page: page.slug })
      fetch('/api/send-email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'booking', to: 'guest', bookingId: r.id }) }).catch(() => {})
      setParams({ b: r.id }, { replace: true })
    } catch (err) {
      if (err.cancelled) { setSaving(false); return }
      if (err.ineligible) setSorry(err.message)
      else { setError(err.message); if (/booked that time/.test(err.message)) busyOn(page.id, activeDay).then((b) => setBusy({ day: activeDay, list: b })) }
    }
    setSaving(false)
  }

  // a booking (just made, or opened from its link)
  if (booking && booking.id === bookingId) {
    const cancelled = booking.status === 'cancelled'
    const start = new Date(booking.starts_at)
    return (
      <section className="bk">
        <div className="bk-done">
          <span className={`bk-done-ico ${cancelled ? 'off' : ''}`}>{cancelled ? <DismissCircleRegular /> : <CheckmarkCircleFilled />}</span>
          <h1>{cancelled ? 'Booking cancelled' : 'You’re booked'}</h1>
          <p className="bk-when"><b>{fmtDay(start)}</b><br />{fmtSlot(start)} to {fmtSlot(new Date(booking.ends_at))}</p>
          <p className="bk-sub">{booking.title} with {booking.host}{booking.location ? ` · ${booking.location}` : ''}</p>
          {!cancelled && (
            <div className="bk-row">
              <button className="ui-btn ui-btn--gold" onClick={() => bookingIcs({ ...booking, title: `${booking.title} with ${booking.host}` })}><CalendarAddRegular /> Add to calendar</button>
              {start > new Date() && <button className="ui-btn" onClick={async () => { if (!window.confirm('Cancel this booking?')) return; try { await cancelBooking(booking.id); setBooking({ ...booking, status: 'cancelled' }); toast('Booking cancelled') } catch (e2) { toast(e2.message) } }}>Cancel booking</button>}
            </div>
          )}
          {!cancelled && <small className="bk-fine">Keep this page’s link to manage your booking.{me ? ' You’ll get a reminder an hour before.' : ' We’ve emailed you the details.'}</small>}
          {!me && !cancelled && <JoinWanda compact email={guest.email.trim()} back={window.location.pathname + window.location.search} title="See all your bookings in one place: join Wanda free" />}
          <button type="button" className="bk-link" onClick={() => setParams({}, { replace: true })}>Book another time</button>
        </div>
      </section>
    )
  }

  if (sorry) {
    return (
      <section className="bk">
        <div className="bk-done">
          <Mascot mood="sad" size={96} />
          <h1>Sorry</h1>
          <p className="bk-sub">{sorry}</p>
          <button className="ui-btn" onClick={() => setSorry(null)}>I made a mistake</button>
        </div>
      </section>
    )
  }

  return (
    <section className="bk">
      <header className="bk-head">
        <span className="bk-host">{host?.avatar_url ? <img src={img(host.avatar_url, 96)} alt="" /> : hostName.charAt(0)}</span>
        <div>
          <small>{hostName}</small>
          <h1>{page.title}</h1>
          <p className="bk-meta">
            <span><ClockRegular /> {page.duration_min} min</span>
            {loc && <span>{LOC_ICON[page.location_type]} {loc}{page.location_type === 'in_person' && page.location ? `: ${page.location}` : ''}</span>}
            {page.price > 0 && <span>{naira(page.price)}{page.pay_online ? ' · pay securely on Wanda' : ' · pay at the appointment'}</span>}
          </p>
          {page.description && <p className="bk-desc">{page.description}</p>}
        </div>
        <button type="button" className="bk-share" aria-label="Share" onClick={share}><ShareRegular /></button>
      </header>

      {!slot ? (
        <>
          <h2 className="bk-h">Pick a day</h2>
          <div className="bk-days" role="listbox" aria-label="Days">
            {days.map((d) => {
              const date = new Date(`${d.key}T12:00:00Z`)
              return (
                <button key={d.key} type="button" role="option" aria-selected={activeDay === d.key} disabled={!d.open} className={`bk-day ${activeDay === d.key ? 'on' : ''}`} onClick={() => { setDay(d.key); setSlot(null) }}>
                  <small>{DAYS[d.dow]}</small><b>{date.getUTCDate()}</b><small>{date.toLocaleDateString('en-NG', { month: 'short', timeZone: 'UTC' })}</small>
                </button>
              )
            })}
          </div>
          <h2 className="bk-h">Pick a time {activeDay && <small>· {fmtDay(new Date(`${activeDay}T12:00:00Z`))}</small>}</h2>
          {slots === null ? <div className="bk-slots">{Array.from({ length: 6 }, (_, i) => <span key={i} className="bk-slot skel" />)}</div>
            : slots.length === 0 ? <p className="bk-empty">No free times this day. Try another day.</p>
              : <div className="bk-slots">{slots.map((s) => <button key={s.toISOString()} type="button" className="bk-slot" onClick={() => setSlot(s)}>{fmtSlot(s)}</button>)}</div>}
          <p className="bk-fine">Times are Lagos time (WAT).</p>
        </>
      ) : (
        <form className="bk-form" onSubmit={confirm} noValidate>
          <button type="button" className="bk-back" onClick={() => setSlot(null)}><ArrowLeftRegular /> Change time</button>
          <div className="bk-picked"><b>{fmtDay(slot)}</b><span>{fmtSlot(slot)} to {fmtSlot(new Date(slot.getTime() + page.duration_min * 60e3))}</span></div>
          {!me && (
            <>
              <label className="er-q"><span>Your name<em aria-hidden="true"> *</em></span><input autoComplete="name" maxLength={60} value={guest.name} onChange={(e) => setGuest({ ...guest, name: e.target.value })} /></label>
              <label className="er-q"><span>Email<em aria-hidden="true"> *</em></span><input type="email" autoComplete="email" maxLength={120} value={guest.email} onChange={(e) => setGuest({ ...guest, email: e.target.value })} placeholder="For your confirmation" /></label>
              <label className="er-q"><span>Phone</span><input type="tel" autoComplete="tel" maxLength={30} value={guest.phone} onChange={(e) => setGuest({ ...guest, phone: e.target.value })} placeholder="Optional" /></label>
            </>
          )}
          {visibleFields(fields, answers).map((f) => <FieldInput key={f.id} field={f} value={answers[f.id]} onChange={(v) => setAnswers((a) => ({ ...a, [f.id]: v }))} scopeId={page.id} />)}
          <label className="er-q"><span>Anything to share before the meeting?</span><textarea rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" /></label>
          {error && <p className="er-err" role="alert">{error}</p>}
          <button className="ui-btn ui-btn--primary bk-go" disabled={saving}>{saving ? (page.pay_online && page.price > 0 ? 'Waiting for payment…' : 'Booking…') : page.pay_online && page.price > 0 ? `Pay ${naira(page.price)} and book` : 'Confirm booking'}</button>
          {page.pay_online && page.price > 0 && <small className="bk-fine">Secure payment by card, transfer or USSD. Your time is held while you pay.</small>}
          {!me && <p className="bk-fine">Have an account? <Link to={`/auth?redirect=${encodeURIComponent(`/book/${page.slug}`)}`}>Sign in</Link> to get reminders on your phone.</p>}
        </form>
      )}
    </section>
  )
}
