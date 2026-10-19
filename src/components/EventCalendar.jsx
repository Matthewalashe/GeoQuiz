import { useEffect, useMemo, useState, useCallback } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeftRegular, ChevronLeftRegular, ChevronRightRegular, AddRegular, CalendarAddRegular, DismissRegular, LocationRegular, ClockRegular, DeleteRegular, TicketDiagonalRegular, CalendarTodayRegular, EditRegular, AlertRegular,
} from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { eventWindow, downloadIcs } from '../lib/events.js'
import { seedsOn, upcomingSeeds } from '../lib/calendarSeeds.js'
import { toast } from '../lib/share.js'
import { img } from '../lib/imageOptimizer.js'
import { trackFeature } from '../lib/analytics.js'
import './calendar.css'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const FILTERS = [['all', 'All'], ['events', 'Events'], ['mine', 'Mine'], ['holidays', 'Holidays']]
const LOCAL = 'wanda_appointments'

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) }
const timeLabel = (t) => { if (!t) return ''; const [h, m] = t.split(':').map(Number); const d = new Date(); d.setHours(h, m); return d.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' }) }

function localAppointments() { try { return JSON.parse(localStorage.getItem(LOCAL) || '[]') } catch { return [] } }
function saveLocal(list) { try { localStorage.setItem(LOCAL, JSON.stringify(list)) } catch { /* storage blocked */ } }

/** Days an event covers (multi-day events show on each day, up to two weeks). */
function daysOf(e) {
  const { start, end } = eventWindow(e)
  if (!start) return []
  const out = []
  const d = new Date(start); d.setHours(0, 0, 0, 0)
  const last = new Date(end || start); last.setHours(0, 0, 0, 0)
  for (let i = 0; i < 14 && d <= last; i++) { out.push(dayKey(d)); d.setDate(d.getDate() + 1) }
  return out
}

const REMIND = [['', 'No reminder'], ['0', 'At the time'], ['15', '15 min before'], ['60', '1 hour before'], ['1440', '1 day before']]

function AppointmentSheet({ date, initial, onClose, onSave, busy }) {
  const [f, setF] = useState(() => initial
    ? { title: initial.title || '', time: initial.start_time || '', place: initial.venue_name || '', note: initial.description || '', remind: initial.remind_before == null ? '' : String(initial.remind_before) }
    : { title: '', time: '', place: '', note: '', remind: '60' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <div className="cal-sheet" role="dialog" aria-modal="true" aria-label="New appointment" onClick={onClose}>
      <form className="cal-sheet-panel" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); if (f.title.trim()) onSave(f) }}>
        <div className="cal-sheet-head">
          <span><small>{initial ? 'Edit appointment' : 'New appointment'}</small><b>{date.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long' })}</b></span>
          <button type="button" className="cal-icon" aria-label="Close" onClick={onClose}><DismissRegular /></button>
        </div>
        <label className="cal-field"><span>What</span><input autoFocus required maxLength={80} placeholder="Lunch with Tolu, dentist, viewing…" value={f.title} onChange={set('title')} /></label>
        <div className="cal-two">
          <label className="cal-field"><span>Time</span><input type="time" value={f.time} onChange={set('time')} /></label>
          <label className="cal-field"><span>Where (optional)</span><input maxLength={80} value={f.place} onChange={set('place')} /></label>
        </div>
        <label className="cal-field"><span>Remind me</span>
          <select value={f.remind} onChange={set('remind')}>{REMIND.map(([v, l]) => <option key={v} value={v}>{l}{v !== '' && !f.time && v !== '1440' ? ' (9 AM if no time)' : ''}</option>)}</select>
        </label>
        <label className="cal-field"><span>Note (optional)</span><textarea rows={2} maxLength={300} value={f.note} onChange={set('note')} /></label>
        <button className="ui-btn ui-btn--primary cal-wide" disabled={busy || !f.title.trim()}>{busy ? 'Saving…' : initial ? 'Save changes' : 'Save to my calendar'}</button>
        <small className="cal-muted">Only you can see your appointments.{f.remind !== '' ? ' The reminder comes as a notification on this phone if notifications are on.' : ''}</small>
      </form>
    </div>
  )
}

/** Events calendar: public events, your plans and appointments, holidays and yearly festivals. */
export default function EventCalendar() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d }, [])
  const selected = params.get('d') && /^\d{4}-\d{2}-\d{2}$/.test(params.get('d')) ? parseKey(params.get('d')) : today
  const [month, setMonth] = useState({ y: selected.getFullYear(), m: selected.getMonth() })
  const [filter, setFilter] = useState('all')
  const [me, setMe] = useState(() => (supabase ? undefined : null))
  const [publicEvents, setPublicEvents] = useState(() => (supabase ? null : []))
  const [reload, setReload] = useState(0)
  const [mine, setMine] = useState({ organised: [], going: [], appointments: [], bookings: [] })
  const [local, setLocal] = useState(localAppointments)
  const [sheet, setSheet] = useState(false)
  const [busy, setBusy] = useState(false)

  const pick = (d) => setParams((p) => { const n = new URLSearchParams(p); n.set('d', dayKey(d)); return n }, { replace: true })

  // a month either side so multi-day events and quick swipes have data
  const range = useMemo(() => ({ from: new Date(month.y, month.m - 1, 1), to: new Date(month.y, month.m + 2, 0) }), [month])

  useEffect(() => {
    supabase?.auth.getSession().then(({ data }) => setMe(data?.session?.user?.id || null))
  }, [])

  useEffect(() => {
    if (!supabase || me === undefined) return
    let live = true
    ;(async () => {
      const cols = 'id, slug, title, start_date, end_date, start_time, end_time, venue_name, image_url, is_free, price, category, visibility, organizer_id, description'
      const since = new Date(range.from.getTime() - 14 * 864e5).toISOString(), to = range.to.toISOString()
      const pub = supabase.from('events').select(cols).eq('visibility', 'public').eq('status', 'published')
        .gte('start_date', since).lte('start_date', to).order('start_date').limit(400)
      if (!me) {
        const { data } = await pub
        if (live) setPublicEvents(data || [])
        return
      }
      const ownQuery = (c) => supabase.from('events').select(c).eq('organizer_id', me).gte('start_date', since).lte('start_date', to).limit(400)
      const [{ data: p }, ownRes, { data: rs }] = await Promise.all([
        pub,
        ownQuery(`${cols}, kind, status, remind_before`).then((res) => (res.error ? ownQuery(`${cols}, kind, status`) : res)),
        supabase.from('event_rsvps').select('event_id').eq('user_id', me).eq('status', 'interested').limit(400),
      ])
      // before the 13 October update there are no appointments (no kind column)
      const own = ownRes.error ? (await ownQuery(`${cols}, status`)).data : ownRes.data
      const goingIds = (rs || []).map((r) => r.event_id)
      const { data: going } = goingIds.length
        ? await supabase.from('events').select(cols).in('id', goingIds).gte('start_date', since).lte('start_date', to)
        : { data: [] }
      // bookings: ones people made with you, and ones you made
      const { data: bks } = await supabase.from('bookings').select('id, name, starts_at, ends_at, owner_id, user_id, booking_pages(title, slug, location)')
        .eq('status', 'confirmed').or(`owner_id.eq.${me},user_id.eq.${me}`).gte('starts_at', since).lte('starts_at', to).limit(300)
        .then((x) => x, () => ({ data: [] }))
      if (!live) return
      setPublicEvents(p || [])
      setMine({
        organised: (own || []).filter((e) => e.kind !== 'appointment' && e.status !== 'cancelled'),
        appointments: (own || []).filter((e) => e.kind === 'appointment'),
        going: going || [],
        bookings: bks || [],
      })
    })()
    return () => { live = false }
  }, [me, range, reload])
  const load = () => setReload((n) => n + 1)

  // everything on the calendar, by day
  const byDay = useMemo(() => {
    const map = new Map()
    const put = (key, item) => { if (!map.has(key)) map.set(key, []); map.get(key).push(item) }
    const seen = new Set()
    const addEvent = (e, tag) => {
      if (seen.has(e.id)) return
      seen.add(e.id)
      for (const k of daysOf(e)) put(k, { type: tag, e })
    }
    if (filter === 'all' || filter === 'mine') {
      mine.going.forEach((e) => addEvent(e, 'going'))
      mine.organised.forEach((e) => addEvent(e, 'hosting'))
      mine.appointments.forEach((e) => addEvent(e, 'appointment'))
      ;(mine.bookings || []).forEach((b) => {
        const s = new Date(b.starts_at)
        const hhmm = s.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' })
        const key = new Date(s.getTime() + 3600e3).toISOString().slice(0, 10)
        put(key, { type: 'booking', e: { id: b.id, title: b.owner_id === me ? `${b.booking_pages?.title || 'Booking'} with ${b.name}` : b.booking_pages?.title || 'Booking', start_time: hhmm, venue_name: b.booking_pages?.location, slug: b.booking_pages?.slug } })
      })
      local.forEach((a) => put(a.date, { type: 'appointment', e: { id: a.id, title: a.title, start_time: a.time, venue_name: a.place, description: a.note, local: true, start_date: parseKey(a.date).toISOString() } }))
    }
    if (filter === 'all' || filter === 'events') (publicEvents || []).forEach((e) => addEvent(e, 'event'))
    return map
  }, [publicEvents, mine, local, filter, me])

  const seedsFor = useCallback((d) => (filter === 'all' || filter === 'holidays' ? seedsOn(d) : []), [filter])

  const cells = useMemo(() => {
    const first = new Date(month.y, month.m, 1).getDay()
    const days = new Date(month.y, month.m + 1, 0).getDate()
    return [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => new Date(month.y, month.m, i + 1))]
  }, [month])

  const shift = (n) => setMonth(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() } })
  const goToday = () => { setMonth({ y: today.getFullYear(), m: today.getMonth() }); pick(today) }

  const selKey = dayKey(selected)
  const items = (byDay.get(selKey) || []).slice().sort((a, b) => String(a.e.start_time || '').localeCompare(String(b.e.start_time || '')))
  const seeds = seedsFor(selected)
  const past = selected < today

  async function saveAppointment(f) {
    setBusy(true)
    const date = selKey
    const editing = sheet && typeof sheet === 'object' ? sheet : null
    try {
      if (!me || editing?.local) throw new Error('local')
      const fields = {
        title: f.title.trim(), start_time: f.time || null, venue_name: f.place.trim() || null, description: f.note.trim() || null,
        remind_before: f.remind === '' ? null : Number(f.remind),
        ...(editing ? {} : { start_date: new Date(`${date}T00:00`).toISOString() }),
      }
      const write = (row) => (editing
        ? supabase.from('events').update(row).eq('id', editing.id)
        : supabase.from('events').insert({ ...row, organizer_id: me, kind: 'appointment', slug: `appt-${Math.random().toString(36).slice(2, 10)}`, visibility: 'private', status: 'published', is_free: true }))
      let { error } = await write(fields)
      if (error && /remind_before|column/i.test(error.message)) { delete fields.remind_before; ({ error } = await write(fields)) }
      if (error) throw error
      toast(editing ? 'Appointment updated' : f.remind !== '' ? 'Saved. We’ll remind you.' : 'Saved to your calendar')
      load()
    } catch {
      if (editing?.local) {
        const next = local.map((a) => (a.id === editing.id ? { ...a, title: f.title.trim(), time: f.time, place: f.place.trim(), note: f.note.trim() } : a))
        setLocal(next); saveLocal(next)
        toast('Appointment updated')
        setBusy(false); setSheet(false)
        return
      }
      // signed out (or the account calendar isn't ready): keep it on this device
      const next = [...local, { id: `local-${Date.now()}`, date, title: f.title.trim(), time: f.time, place: f.place.trim(), note: f.note.trim() }]
      setLocal(next); saveLocal(next)
      toast(me ? 'Saved on this device' : 'Saved on this device. Sign in to keep it on your account.')
    }
    trackFeature('calendar.appointment')
    setBusy(false)
    setSheet(false)
  }

  async function removeAppointment(e) {
    if (!window.confirm(`Delete “${e.title}”?`)) return
    if (e.local) { const next = local.filter((a) => a.id !== e.id); setLocal(next); saveLocal(next); return }
    const { error } = await supabase.from('events').delete().eq('id', e.id)
    if (error) { toast('Couldn’t delete it. Try again.'); return }
    load()
  }

  const upcoming = useMemo(() => {
    const evs = (publicEvents || []).filter((e) => (eventWindow(e).end || 0) >= today).slice(0, 4).map((e) => ({ type: 'event', e, date: eventWindow(e).start }))
    const sd = upcomingSeeds(today, 6).map((s) => ({ type: 'seed', s, date: s.date }))
    return [...evs, ...sd].sort((a, b) => a.date - b.date).slice(0, 8)
  }, [publicEvents, today])

  return (
    <section className="cal">
      <header className="cal-top">
        <button className="cal-icon" aria-label="Back to events" onClick={() => navigate('/pass')}><ArrowLeftRegular /></button>
        <h1>Calendar</h1>
        <button className="ui-btn cal-today" onClick={goToday}><CalendarTodayRegular /> Today</button>
      </header>

      <div className="cal-filters" role="tablist" aria-label="Show">
        {FILTERS.map(([k, label]) => <button key={k} role="tab" aria-selected={filter === k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{label}</button>)}
      </div>

      <div className="cal-layout">
        <div className="cal-month">
          <div className="cal-month-head">
            <button className="cal-icon" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeftRegular /></button>
            <b>{MONTHS[month.m]} {month.y}</b>
            <button className="cal-icon" onClick={() => shift(1)} aria-label="Next month"><ChevronRightRegular /></button>
          </div>
          <div className="cal-grid">
            {WEEK.map((d) => <span key={d} className="cal-wd">{d.slice(0, 1)}<i>{d.slice(1)}</i></span>)}
            {cells.map((d, i) => {
              if (!d) return <span key={`x${i}`} />
              const k = dayKey(d)
              const its = byDay.get(k) || []
              const sd = seedsFor(d)
              const has = (t) => its.some((x) => x.type === t)
              const holiday = sd.some((s) => s.kind === 'holiday')
              return (
                <button key={k} className={`cal-day ${k === selKey ? 'on' : ''} ${+d === +today ? 'today' : ''} ${d < today ? 'past' : ''} ${holiday ? 'holiday' : ''}`}
                  onClick={() => pick(d)} aria-pressed={k === selKey}
                  aria-label={`${d.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long' })}${its.length ? `, ${its.length} on` : ''}${sd.length ? `, ${sd.map((s) => s.title).join(', ')}` : ''}`}>
                  <span className="cal-num">{d.getDate()}</span>
                  <span className="cal-dots">
                    {(has('going') || has('hosting')) && <i className="dot mine" />}
                    {(has('appointment') || has('booking')) && <i className="dot appt" />}
                    {has('event') && <i className="dot ev" />}
                    {sd.some((s) => s.kind !== 'holiday') && <i className="dot seed" />}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="cal-legend">
            <span><i className="dot ev" /> Events</span><span><i className="dot mine" /> Going or hosting</span>
            <span><i className="dot appt" /> Appointments</span><span><i className="dot seed" /> Festivals and days</span><span><i className="swatch" /> Public holiday</span>
          </div>
        </div>

        <div className="cal-agenda">
          <div className="cal-agenda-head">
            <span><small>{+selected === +today ? 'Today' : selected.toLocaleDateString('en-NG', { weekday: 'long' })}</small>
              <b>{selected.toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: selected.getFullYear() === today.getFullYear() ? undefined : 'numeric' })}</b></span>
          </div>
          {!past && (
            <div className="cal-actions">
              <Link className="ui-btn ui-btn--primary" to={`/pass/create?date=${selKey}`}><AddRegular /> New event</Link>
              <button className="ui-btn" onClick={() => setSheet(true)}><CalendarAddRegular /> Appointment</button>
            </div>
          )}

          {seeds.map((s) => (
            <div key={s.id} className={`cal-item seed ${s.kind}`}>
              <span className="cal-tag">{s.kind === 'holiday' ? 'Public holiday' : s.kind === 'festival' ? 'Yearly festival' : 'Special day'}</span>
              <b>{s.title}</b>
              <small>{s.note}</small>
              {s.place && <small className="cal-meta"><LocationRegular /> {s.place}</small>}
            </div>
          ))}

          {publicEvents === null && <div className="cal-item cal-skel" />}
          {items.map(({ type, e }) => (type === 'booking' ? (
            <Link key={`b${e.id}`} to={`/book/${e.slug}?b=${e.id}`} className="cal-item appt">
              <span className="cal-tag">Booking</span>
              <b>{e.title}</b>
              <small className="cal-meta"><ClockRegular /> {timeLabel(e.start_time)}{e.venue_name && <><LocationRegular /> {e.venue_name}</>}</small>
            </Link>
          ) : type === 'appointment' ? (
            <div key={`a${e.id}`} className="cal-item appt">
              <span className="cal-tag">Appointment</span>
              <b>{e.title}</b>
              {(e.start_time || e.venue_name) && <small className="cal-meta">{e.start_time && <><ClockRegular /> {timeLabel(e.start_time)}</>}{e.venue_name && <><LocationRegular /> {e.venue_name}</>}</small>}
              {e.description && <small>{e.description}</small>}
              {e.remind_before != null && <small className="cal-meta"><AlertRegular /> {REMIND.find(([v]) => v === String(e.remind_before))?.[1] || 'Reminder on'}</small>}
              <div className="cal-item-actions">
                {!e.local && <button className="cal-link" onClick={() => downloadIcs(e)}><CalendarAddRegular /> Phone calendar</button>}
                <button className="cal-link" onClick={() => setSheet(e)}><EditRegular /> Edit</button>
                <button className="cal-link" onClick={() => removeAppointment(e)}><DeleteRegular /> Delete</button>
              </div>
            </div>
          ) : (
            <Link key={`e${e.id}`} to={`/pass/${e.slug}`} className={`cal-item ev ${type}`}>
              {e.image_url && <img src={img(e.image_url, 160)} alt="" loading="lazy" />}
              <span className="cal-item-text">
                <span className="cal-tag">{type === 'going' ? 'You’re going' : type === 'hosting' ? 'You’re hosting' : e.category || 'Event'}</span>
                <b>{e.title}</b>
                <small className="cal-meta">{e.start_time && <><ClockRegular /> {timeLabel(e.start_time)}</>}{e.venue_name && <><LocationRegular /> {e.venue_name.split(',')[0]}</>}</small>
              </span>
            </Link>
          )))}

          {publicEvents !== null && !items.length && !seeds.length && (
            <p className="cal-empty">{past ? 'Nothing was on this day.' : 'Nothing on yet. Plan something.'}</p>
          )}

          <h2 className="cal-h">Coming up</h2>
          <div className="cal-up">
            {upcoming.map((u) => {
              const d = u.date
              const body = u.type === 'event'
                ? <><b>{u.e.title}</b><small>{u.e.venue_name?.split(',')[0] || 'Lagos'}</small></>
                : <><b>{u.s.title}</b><small>{u.s.kind === 'holiday' ? 'Public holiday' : u.s.place || 'Nationwide'}</small></>
              const date = <span className="cal-up-date"><b>{d.getDate()}</b>{MONTHS[d.getMonth()].slice(0, 3)}</span>
              return u.type === 'event'
                ? <Link key={u.e.id} to={`/pass/${u.e.slug}`} className="cal-up-row">{date}<span>{body}</span><TicketDiagonalRegular /></Link>
                : <button key={u.s.id} className="cal-up-row" onClick={() => { setMonth({ y: d.getFullYear(), m: d.getMonth() }); pick(d) }}>{date}<span>{body}</span></button>
            })}
          </div>
        </div>
      </div>

      {sheet && <AppointmentSheet date={selected} initial={typeof sheet === 'object' ? sheet : null} busy={busy} onClose={() => setSheet(false)} onSave={saveAppointment} />}
    </section>
  )
}
