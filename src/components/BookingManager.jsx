import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AddRegular, ShareRegular, CopyRegular, EditRegular, CalendarAddRegular, DismissRegular } from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { shareLink, copyText, toast } from '../lib/share.js'
import { newField, cleanFields, myEventPayout, ticketSales } from '../lib/events.js'
import EventPayoutSetup from './EventPayoutSetup.jsx'
import { AnswerValue } from './FormFile.jsx'
import { DAYS, DURATIONS, LOCATIONS, DEFAULT_HOURS, slugify, fmtDay, fmtSlot, cancelBooking } from '../lib/bookings.js'
import { QuestionEditor } from './CreateEvent.jsx'
import './booking.css'
import './create.css'

const pageUrl = (slug) => `${window.location.origin}/book/${slug}`

function PageEditor({ page, me, onSaved, onCancel }) {
  const [f, setF] = useState(() => ({
    title: page?.title || '', slug: page?.slug || '', description: page?.description || '',
    duration_min: page?.duration_min || 30, buffer_min: page?.buffer_min ?? 10, notice_hours: page?.notice_hours ?? 2, days_ahead: page?.days_ahead || 30,
    location_type: page?.location_type || 'in_person', location: page?.location || '', price: page?.price || '',
    availability: page?.availability || DEFAULT_HOURS, questions: page?.questions || [],
    pay_online: page ? !!page.pay_online : true,
  }))
  const [payout, setPayout] = useState(undefined)
  const [sales, setSales] = useState({ enabled: false, commission: 5 })
  useEffect(() => { myEventPayout().then(setPayout).catch(() => setPayout(null)); ticketSales().then(setSales) }, [])
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  const setDay = (d, range) => setF((p) => { const a = { ...p.availability }; if (range) a[d] = [range]; else delete a[d]; return { ...p, availability: a } })

  async function save() {
    if (f.title.trim().length < 2) { toast('Give it a name, like “30-minute consultation”'); return }
    const slug = slugify(f.slug || f.title)
    if (slug.length < 3) { toast('The link needs at least 3 letters'); return }
    if (!Object.keys(f.availability).length) { toast('Choose at least one day you’re available'); return }
    const bad = Object.values(f.availability).some(([r]) => !r || r[0] >= r[1])
    if (bad) { toast('Each day’s end time must be after its start'); return }
    setBusy(true)
    const row = {
      title: f.title.trim(), slug, description: f.description.trim() || null, duration_min: Number(f.duration_min), buffer_min: Number(f.buffer_min) || 0,
      notice_hours: Number(f.notice_hours) || 0, days_ahead: Number(f.days_ahead) || 30, location_type: f.location_type, location: f.location.trim() || null,
      price: f.price ? Math.round(Number(f.price)) : null, availability: f.availability, questions: cleanFields(f.questions), owner_id: me,
      pay_online: !!f.price && Number(f.price) > 0 && f.pay_online && sales.enabled,
    }
    if (row.pay_online && !payout) { setBusy(false); toast('Connect the bank account bookings are paid into'); return }
    const write = (x) => (page ? supabase.from('booking_pages').update(x).eq('id', page.id) : supabase.from('booking_pages').insert(x))
    let { error } = await write(row)
    if (error && /pay_online/i.test(error.message)) { delete row.pay_online; ({ error } = await write(row)) }
    setBusy(false)
    if (error) { toast(/duplicate|unique/i.test(error.message) ? 'That link is taken. Try another.' : /relation|does not exist/i.test(error.message) ? 'Bookings are switching on soon.' : 'That didn’t save. Try again.'); return }
    toast(page ? 'Booking page updated' : 'Booking page is live')
    onSaved()
  }

  return (
    <div className="bm-form">
      <label>Name<input value={f.title} maxLength={80} placeholder="e.g. 30-minute consultation, hair appointment" onChange={(e) => setF((p) => ({ ...p, title: e.target.value, slug: page ? p.slug : slugify(e.target.value) }))} /></label>
      <label>Link<input value={f.slug} maxLength={50} onChange={(e) => setF((p) => ({ ...p, slug: slugify(e.target.value) }))} /><small>visitnaija.online/book/{f.slug || 'your-link'}</small></label>
      <label>About (optional)<textarea rows={2} maxLength={600} value={f.description} onChange={set('description')} /></label>
      <div className="bm-two">
        <label>How long<select value={f.duration_min} onChange={set('duration_min')}>{DURATIONS.map((d) => <option key={d} value={d}>{d < 60 ? `${d} min` : `${d / 60} hour${d > 60 ? 's' : ''}`}</option>)}</select></label>
        <label>Break between<select value={f.buffer_min} onChange={set('buffer_min')}>{[0, 5, 10, 15, 30].map((d) => <option key={d} value={d}>{d ? `${d} min` : 'None'}</option>)}</select></label>
        <label>Book at least<select value={f.notice_hours} onChange={set('notice_hours')}>{[[0, 'Any time'], [1, '1 hour ahead'], [2, '2 hours ahead'], [12, '12 hours ahead'], [24, '1 day ahead'], [48, '2 days ahead']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>Up to<select value={f.days_ahead} onChange={set('days_ahead')}>{[7, 14, 30, 60, 90].map((d) => <option key={d} value={d}>{d} days ahead</option>)}</select></label>
      </div>
      <div className="bm-two">
        <label>Where<select value={f.location_type} onChange={set('location_type')}>{LOCATIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>{f.location_type === 'online' ? 'Meeting link (sent after booking)' : f.location_type === 'phone' ? 'Who calls?' : 'Address'}<input value={f.location} maxLength={200} onChange={set('location')} placeholder={f.location_type === 'phone' ? 'I’ll call you' : ''} /></label>
      </div>
      <label>Price (optional)<input type="number" min="0" inputMode="numeric" value={f.price} onChange={set('price')} placeholder="Free" /></label>
      {Number(f.price) > 0 && (
        <div className="bm-pay">
          <label className="ce-toggle"><input type="checkbox" checked={f.pay_online && sales.enabled} disabled={!sales.enabled} onChange={(e) => setF((p) => ({ ...p, pay_online: e.target.checked }))} />
            <span><b>Take payment on Wanda (recommended)</b><small>{sales.enabled ? `People pay by card, transfer or USSD when they book, straight to your bank. Wanda keeps ${sales.commission}%. No-shows drop.` : 'Card and transfer payments are switching on soon. For now people pay at the appointment.'}</small></span></label>
          {!(f.pay_online && sales.enabled) && <small className="bk-fine">People pay you at the appointment.</small>}
          {f.pay_online && sales.enabled && payout !== undefined && <EventPayoutSetup payout={payout} commission={sales.commission} onConnected={setPayout} />}
        </div>
      )}
      <span className="mev-sub">When you’re available (Lagos time)</span>
      <div className="bm-hours">
        {[1, 2, 3, 4, 5, 6, 0].map((d) => {
          const range = f.availability[d]?.[0]
          return (
            <div key={d} className="bm-day">
              <label><input type="checkbox" checked={!!range} onChange={(e) => setDay(d, e.target.checked ? ['09:00', '17:00'] : null)} /> {DAYS[d]}</label>
              {range ? <><input type="time" value={range[0]} onChange={(e) => setDay(d, [e.target.value, range[1]])} aria-label={`${DAYS[d]} from`} /> to <input type="time" value={range[1]} onChange={(e) => setDay(d, [range[0], e.target.value])} aria-label={`${DAYS[d]} until`} /></> : <small>Unavailable</small>}
            </div>
          )
        })}
      </div>
      <span className="mev-sub">Questions for people booking (optional)</span>
      {f.questions.map((q, i) => (
        <QuestionEditor key={q.id} field={q} index={i} count={f.questions.length} earlier={f.questions.slice(0, i)}
          onChange={(nq) => setF((p) => ({ ...p, questions: p.questions.map((x) => (x.id === q.id ? nq : x)) }))}
          onRemove={() => setF((p) => ({ ...p, questions: p.questions.filter((x) => x.id !== q.id) }))}
          onMove={(dir) => setF((p) => { const qs = [...p.questions]; const [x] = qs.splice(i, 1); qs.splice(i + dir, 0, x); return { ...p, questions: qs } })} />
      ))}
      {f.questions.length < 10 && <button type="button" className="ce-text-btn" onClick={() => setF((p) => ({ ...p, questions: [...p.questions, newField()] }))}><AddRegular /> Add a question</button>}
      <div className="mev-row">
        <button className="ui-btn" onClick={onCancel}>Cancel</button>
        <button className="ui-btn ui-btn--primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : page ? 'Save changes' : 'Publish booking page'}</button>
      </div>
    </div>
  )
}

/** My Events → Bookings: your booking pages and who has booked. */
export default function BookingManager({ me }) {
  const [pages, setPages] = useState(null)
  const [bookings, setBookings] = useState([])
  const [editing, setEditing] = useState(null) // page, or 'new'
  const [reload, setReload] = useState(0)

  useEffect(() => {
    if (!me) return
    let live = true
    ;(async () => {
      const { data: ps, error } = await supabase.from('booking_pages').select('*').eq('owner_id', me).order('created_at')
      if (!live) return
      setPages(error ? [] : ps || [])
      const { data: bs } = await supabase.from('bookings').select('*').eq('owner_id', me).eq('status', 'confirmed').gte('ends_at', new Date().toISOString()).order('starts_at').limit(50)
      if (live) setBookings(bs || [])
    })()
    return () => { live = false }
  }, [me, reload])

  const refresh = () => setReload((n) => n + 1)
  async function toggle(p) {
    const { error } = await supabase.from('booking_pages').update({ active: !p.active }).eq('id', p.id)
    if (error) toast('That didn’t save'); else refresh()
  }
  async function cancel(b) {
    if (!window.confirm(`Cancel ${b.name}’s booking? They’ll be told.`)) return
    try { await cancelBooking(b.id); toast('Booking cancelled'); refresh() } catch (e) { toast(e.message) }
  }

  if (pages === null) return null
  return (
    <section className="mev-sec bm">
      <h3>Bookings</h3>
      <p className="de-empty" style={{ textAlign: 'left', padding: 0 }}>Let people book a time with you, like Calendly. Share your link; they pick a free slot.</p>
      {editing === 'new' && <PageEditor me={me} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); refresh() }} />}
      {pages.map((p) => (
        <div key={p.id} className="bm-page">
          <div className="bm-page-top">
            <div><b>{p.title}</b><small>{p.duration_min} min · {p.active ? 'Taking bookings' : 'Paused'} · /book/{p.slug}</small></div>
          </div>
          <div className="bm-actions">
            <button className="ui-btn ui-btn--primary" onClick={() => shareLink({ title: p.title, text: 'Book a time with me on Wanda', url: pageUrl(p.slug) })}><ShareRegular /> Share</button>
            <button className="ui-btn" onClick={() => copyText(pageUrl(p.slug), 'Link copied')}><CopyRegular /> Copy link</button>
            <Link className="ui-btn" to={`/book/${p.slug}`}>Preview</Link>
            <button className="ui-btn" onClick={() => setEditing(editing?.id === p.id ? null : p)}><EditRegular /> Edit</button>
            <button className="ui-btn" onClick={() => toggle(p)}>{p.active ? 'Pause' : 'Resume'}</button>
          </div>
          {editing?.id === p.id && <PageEditor page={p} me={me} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); refresh() }} />}
        </div>
      ))}
      {editing !== 'new' && <button className="ui-btn" onClick={() => setEditing('new')}><CalendarAddRegular /> {pages.length ? 'New booking page' : 'Create a booking page'}</button>}
      {bookings.length > 0 && (
        <>
          <span className="mev-sub">Coming up</span>
          {bookings.map((b) => {
            const p = pages.find((x) => x.id === b.page_id)
            const s = new Date(b.starts_at)
            return (
              <div key={b.id} className="bm-booking">
                <div><b>{b.name} · {fmtSlot(s)}</b><small>{fmtDay(s)} · {p?.title}{b.email ? ` · ${b.email}` : ''}{b.phone ? ` · ${b.phone}` : ''}</small>{b.note && <small>“{b.note}”</small>}
                  {(p?.questions || []).map((q) => b.answers?.[q.id] !== undefined && <small key={q.id}><em>{q.label}:</em> <AnswerValue value={b.answers[q.id]} /></small>)}</div>
                <button className="ce-icon" aria-label="Cancel booking" onClick={() => cancel(b)}><DismissRegular /></button>
              </div>
            )
          })}
        </>
      )}
    </section>
  )
}
