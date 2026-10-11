import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { submitWaitlist, supabase } from '../lib/supabase.js'
import { img } from '../lib/imageOptimizer.js'
import { AddRegular, ChevronLeftRegular, ChevronRightRegular, LocationRegular, CalendarRegular, TicketDiagonalRegular, QrCodeRegular, CheckmarkCircleFilled } from '@fluentui/react-icons'
import { PageHeader, EmptyState, Segmented } from './ui/index.jsx'
import { eventWindow, eventStatus } from '../lib/events.js'
import './events.css'

// Public holidays that fall on the same date every year. Movable ones (Easter, Eid) and
// festival dates change yearly, so they come from real events in the database instead.
const HOLIDAYS = [
  [1, 1, "New Year's Day"], [5, 1, "Workers' Day"], [5, 27, "Children's Day"], [6, 12, 'Democracy Day'],
  [10, 1, 'Independence Day'], [12, 25, 'Christmas Day'], [12, 26, 'Boxing Day'],
]
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const naira = (n) => `₦${Number(n || 0).toLocaleString('en-NG')}`
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

function EventCard({ ev, status }) {
  const d = eventWindow(ev).start
  return (
    <Link to={`/pass/${ev.slug}`} className="ev-card">
      <div className="ev-card-img">
        {ev.image_url ? <img src={img(ev.image_url, 480)} alt="" loading="lazy" decoding="async" /> : <TicketDiagonalRegular />}
        <span className="ev-date"><b>{d.getDate()}</b>{MONTHS[d.getMonth()].slice(0, 3)}</span>
        {status?.label && !status.ended && <span className={`ev-when ${status.live ? 'live' : ''}`}>{status.label}</span>}
      </div>
      <div className="ev-card-body">
        <h3>{ev.title}</h3>
        <p><CalendarRegular /> {d.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' })}{ev.start_time ? ` · ${d.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })}` : ''}</p>
        <p><LocationRegular /> {ev.venue_name ? ev.venue_name.split(',')[0] : 'Lagos'}</p>
        <span className={`ev-price ${ev.is_free ? 'ev-price--free' : ''}`}>{ev.is_free ? 'Free' : naira(ev.price)}</span>
      </div>
    </Link>
  )
}

function PassTab() {
  const [form, setForm] = useState({ name: '', email: '', kind: '' })
  const [state, setState] = useState('idle')
  async function submit(e) {
    e.preventDefault()
    setState('saving')
    try {
      await submitWaitlist({ name: form.name.trim(), email: form.email.trim(), role: 'pass_interest', message: form.kind || 'Wanda Pass partner' })
      setState('done')
    } catch { setState('error') }
  }
  return (
    <div className="ev-pass">
      <div className="ev-pass-hero">
        <span className="ui-eyebrow">Coming soon</span>
        <h2>One pass. Many Lagos experiences.</h2>
        <p>Pick a handful of attractions or go all-day, show one QR code at the door, and get partner deals on food and rides in between.</p>
      </div>
      <div className="ev-steps">
        {[[<TicketDiagonalRegular key="a" />, 'Pick a pass', 'Explorer (3, 5 or 7 places) or All-Day (1–3 days).'],
          [<QrCodeRegular key="b" />, 'Get one QR code', 'It lives on your phone. No printing.'],
          [<CheckmarkCircleFilled key="c" />, 'Scan and enter', 'At any partner venue, at your own pace.']].map(([icon, t, d]) => (
          <div key={t} className="ev-step">{icon}<b>{t}</b><small>{d}</small></div>
        ))}
      </div>
      <div className="ev-partner">
        {state === 'done' ? (
          <EmptyState icon={<CheckmarkCircleFilled />} title="Thanks: we'll be in touch">Our partnerships team replies within two working days.</EmptyState>
        ) : (
          <form onSubmit={submit}>
            <h3>Run a venue, restaurant or tour?</h3>
            <p>Join the Wanda Pass network and get visitors who've already paid.</p>
            <input required placeholder="Business name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input required type="email" placeholder="Business email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              <option value="">Type of business</option>
              {['Hotel or guest house', 'Restaurant, bar or lounge', 'Tour guide or travel agency', 'Transport', 'Attraction, museum or park', 'Event venue', 'Spa or wellness', 'Other'].map((o) => <option key={o}>{o}</option>)}
            </select>
            {state === 'error' && <p className="ev-err">Something went wrong. Please try again.</p>}
            <button className="ui-btn ui-btn--primary" disabled={state === 'saving'}>{state === 'saving' ? 'Sending…' : 'Partner with Wanda Pass'}</button>
          </form>
        )}
      </div>
    </div>
  )
}

export default function PassLanding() {
  const [tab, setTab] = useState('events')
  const [events, setEvents] = useState(() => (supabase ? null : []))
  const today = new Date()
  const [month, setMonth] = useState({ y: today.getFullYear(), m: today.getMonth() })
  const [picked, setPicked] = useState(null)

  useEffect(() => {
    let live = true
    if (!supabase) return
    supabase.from('events').select('id, slug, title, start_date, end_date, start_time, end_time, venue_name, image_url, is_free, price, category')
      .eq('visibility', 'public').eq('status', 'published').order('start_date').limit(200)
      .then(({ data }) => { if (live) setEvents(data || []) })
    return () => { live = false }
  }, [])

  // upcoming includes events that have started and not ended yet
  const { upcoming, recent } = useMemo(() => {
    const now = new Date()
    const all = (events || []).map((e) => ({ ev: e, status: eventStatus(e, now) }))
    return {
      upcoming: all.filter((x) => !x.status.ended).slice(0, 12),
      recent: all.filter((x) => x.status.ended).reverse().slice(0, 6),
    }
  }, [events])

  const cells = useMemo(() => {
    const first = new Date(month.y, month.m, 1).getDay()
    const days = new Date(month.y, month.m + 1, 0).getDate()
    return [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  }, [month])

  const dayInfo = (day) => {
    const date = new Date(month.y, month.m, day)
    return {
      date,
      events: (events || []).filter((e) => sameDay(new Date(e.start_date), date)),
      holiday: HOLIDAYS.find(([m, d]) => m === month.m + 1 && d === day)?.[2],
    }
  }
  const shift = (n) => { setPicked(null); setMonth(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() } }) }
  const pickedInfo = picked ? dayInfo(picked) : null

  return (
    <section className="ev">
      <PageHeader title="Events" subtitle="Concerts, festivals, food fairs and meetups across Lagos."
        actions={<Link to="/pass/create" className="ui-btn ui-btn--primary"><AddRegular /> Create event</Link>} />
      <Segmented value={tab} onChange={setTab} label="Events or Wanda Pass" options={[['events', 'Events'], ['pass', 'Wanda Pass']]} />

      {tab === 'pass' ? <PassTab /> : (
        <div className="ev-layout">
          <div className="ev-main">
            <h2 className="ev-h">Coming up</h2>
            {!events ? (
              <div className="ev-grid">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="ev-card ev-skel"><div className="ev-card-img" /><div className="ev-card-body"><i /><i /></div></div>)}</div>
            ) : upcoming.length === 0 ? (
              <EmptyState icon={<TicketDiagonalRegular />} title="No upcoming events yet" action={<Link to="/pass/create" className="ui-btn ui-btn--primary">Create the first one</Link>}>
                Hosting something in Lagos? Publish it on Wanda and sell tickets in minutes.
              </EmptyState>
            ) : (
              <div className="ev-grid">{upcoming.map(({ ev, status }) => <EventCard key={ev.id} ev={ev} status={status} />)}</div>
            )}
            {upcoming.length === 0 && recent.length > 0 && (
              <>
                <h2 className="ev-h ev-h--past">Recent events</h2>
                <div className="ev-grid ev-grid--past">{recent.map(({ ev }) => <EventCard key={ev.id} ev={ev} />)}</div>
              </>
            )}
          </div>

          <aside className="ev-cal">
            <div className="ev-cal-head">
              <button onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeftRegular /></button>
              <b>{MONTHS[month.m]} {month.y}</b>
              <button onClick={() => shift(1)} aria-label="Next month"><ChevronRightRegular /></button>
            </div>
            <div className="ev-cal-grid">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i} className="ev-wd">{d}</span>)}
              {cells.map((day, i) => {
                if (!day) return <span key={`x${i}`} />
                const info = dayInfo(day)
                const isToday = sameDay(info.date, today)
                return (
                  <button key={day} className={`ev-day ${isToday ? 'ev-day--today' : ''} ${picked === day ? 'ev-day--on' : ''}`} onClick={() => setPicked(picked === day ? null : day)}
                    aria-label={`${day} ${MONTHS[month.m]}${info.events.length ? `, ${info.events.length} events` : ''}${info.holiday ? `, ${info.holiday}` : ''}`}>
                    {day}
                    <span className="ev-marks">{info.events.length > 0 && <i className="ev-mark" />}{info.holiday && <i className="ev-mark ev-mark--holiday" />}</span>
                  </button>
                )
              })}
            </div>
            <div className="ev-legend"><span><i className="ev-mark" /> Events</span><span><i className="ev-mark ev-mark--holiday" /> Public holiday</span></div>
            {pickedInfo && (
              <div className="ev-picked">
                <b>{pickedInfo.date.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long' })}</b>
                {pickedInfo.holiday && <p className="ev-holiday">{pickedInfo.holiday} · public holiday</p>}
                {pickedInfo.events.map((ev) => <Link key={ev.id} to={`/pass/${ev.slug}`} className="ev-picked-row">{ev.title}<small>{ev.venue_name}</small></Link>)}
                {!pickedInfo.events.length && !pickedInfo.holiday && <p className="ev-muted">Nothing listed yet.</p>}
              </div>
            )}
          </aside>
        </div>
      )}
    </section>
  )
}
