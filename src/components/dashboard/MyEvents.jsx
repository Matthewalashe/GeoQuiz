import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AddRegular, CalendarLtrRegular, EditRegular, PeopleRegular, ShareRegular, DeleteRegular, TicketDiagonalRegular, ArrowRightRegular,
} from '@fluentui/react-icons'
import { supabase } from '../../lib/supabase.js'
import { img } from '../../lib/imageOptimizer.js'
import { shareLink, toast } from '../../lib/share.js'
import { eventWindow, eventStatus, eventLink, money, passPath, ticketSales, myEventPayout } from '../../lib/events.js'
import EventPayoutSetup from '../EventPayoutSetup.jsx'

const fmt = (d) => d.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const localDate = (iso) => { if (!iso) return ''; const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

function EditEvent({ ev, onSaved, onCancel }) {
  const [f, setF] = useState(() => ({
    title: ev.title || '', description: ev.description || '', category: ev.category || '',
    venue_type: ev.venue_type === 'hybrid' ? 'both' : ev.venue_type || 'physical', venue_name: ev.venue_name || '', venue_address: ev.venue_address || '', meeting_link: ev.meeting_link || '',
    start_date: localDate(ev.start_date), start_time: ev.start_time || '', end_date: localDate(ev.end_date), end_time: ev.end_time || '',
    price: ev.price || '', payment_link: ev.payment_link || '', max_capacity: ev.max_capacity || '', visibility: ev.visibility || 'public',
  }))
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  async function save() {
    if (f.title.trim().length < 3 || !f.start_date) { toast('Add a name and a start date'); return }
    setSaving(true)
    const { error } = await supabase.from('events').update({
      title: f.title.trim(), description: f.description.trim() || null, category: f.category.trim() || null,
      venue_type: f.venue_type, venue_name: f.venue_name.trim() || null, venue_address: f.venue_address.trim() || null, meeting_link: f.meeting_link.trim() || null,
      start_date: new Date(`${f.start_date}T${f.start_time || '00:00'}`).toISOString(), start_time: f.start_time || null,
      end_date: f.end_date ? new Date(`${f.end_date}T${f.end_time || '23:59'}`).toISOString() : null, end_time: f.end_time || null,
      ...(ev.is_free ? {} : { price: Number(f.price) || ev.price, ...(ev.pay_in_app ? {} : { payment_link: f.payment_link.trim() || null }) }),
      max_capacity: f.max_capacity ? parseInt(f.max_capacity, 10) : null, visibility: f.visibility, updated_at: new Date().toISOString(),
    }).eq('id', ev.id)
    setSaving(false)
    if (error) { toast('That didn’t save. Try again.'); return }
    toast('Event updated')
    onSaved()
  }
  return (
    <div className="mev-edit">
      <label><span>Name</span><input value={f.title} maxLength={80} onChange={set('title')} /></label>
      <label><span>About</span><textarea rows={4} maxLength={2000} value={f.description} onChange={set('description')} /></label>
      <div className="mev-two">
        <label><span>Starts</span><input type="date" value={f.start_date} onChange={set('start_date')} /></label>
        <label><span>Time</span><input type="time" value={f.start_time} onChange={set('start_time')} /></label>
        <label><span>Ends</span><input type="date" value={f.end_date} onChange={set('end_date')} /></label>
        <label><span>Time</span><input type="time" value={f.end_time} onChange={set('end_time')} /></label>
      </div>
      <label><span>Where</span>
        <select value={f.venue_type} onChange={set('venue_type')}><option value="physical">In person</option><option value="virtual">Online</option><option value="both">Both</option></select>
      </label>
      {f.venue_type !== 'virtual' && <div className="mev-two"><label><span>Venue</span><input value={f.venue_name} onChange={set('venue_name')} /></label><label><span>Address</span><input value={f.venue_address} onChange={set('venue_address')} /></label></div>}
      {f.venue_type !== 'physical' && <label><span>Meeting link</span><input type="url" value={f.meeting_link} onChange={set('meeting_link')} /></label>}
      <div className="mev-two">
        {!ev.is_free && <label><span>Price</span><input type="number" min="0" value={f.price} onChange={set('price')} /></label>}
        <label><span>Capacity</span><input type="number" min="1" placeholder="Unlimited" value={f.max_capacity} onChange={set('max_capacity')} /></label>
      </div>
      {!ev.is_free && !ev.pay_in_app && <label><span>How to pay you</span><textarea rows={2} maxLength={500} value={f.payment_link} onChange={set('payment_link')} /></label>}
      <label><span>Who can see it</span>
        <select value={f.visibility} onChange={set('visibility')}><option value="public">Public</option><option value="private">Invite only</option></select>
      </label>
      <div className="mev-row">
        <button className="ui-btn" onClick={onCancel}>Cancel</button>
        <button className="ui-btn ui-btn--primary" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save changes'}</button>
      </div>
    </div>
  )
}

/** Dashboard: events you host (with ticket payouts) and events you're going to. */
export default function MyEvents({ session }) {
  const [hosting, setHosting] = useState(null)
  const [going, setGoing] = useState([])
  const [editing, setEditing] = useState(null)
  const [sales, setSales] = useState({ enabled: false })
  const [payout, setPayout] = useState(undefined)
  const [reload, setReload] = useState(0)
  const uid = session?.user?.id

  useEffect(() => {
    if (!uid) return
    let live = true
    ;(async () => {
      const [{ data: org }, { data: rs }] = await Promise.all([
        supabase.from('events').select('*, event_rsvps(count)').eq('organizer_id', uid).order('start_date', { ascending: false }),
        supabase.from('event_rsvps').select('id, status, has_paid, payment_status, events(*)').eq('user_id', uid).in('status', ['interested', 'maybe', 'pending']),
      ])
      if (!live) return
      setHosting((org || []).filter((e) => e.kind !== 'appointment'))
      setGoing((rs || []).filter((r) => r.events).sort((a, b) => new Date(a.events.start_date) - new Date(b.events.start_date)))
    })()
    ticketSales().then((s) => live && setSales(s))
    myEventPayout().then((p) => live && setPayout(p)).catch(() => live && setPayout(null))
    return () => { live = false }
  }, [uid, reload])

  const refresh = () => setReload((n) => n + 1)
  async function setStatus(ev, status) {
    if (status === 'cancelled' && !window.confirm(`Cancel “${ev.title}”? Guests aren’t told automatically, so message them too.`)) return
    const { error } = await supabase.from('events').update({ status }).eq('id', ev.id)
    if (error) toast('That didn’t save. Try again.')
    refresh()
  }
  async function remove(ev) {
    if (!window.confirm(`Delete “${ev.title}” and its guest list for good?`)) return
    const { error } = await supabase.from('events').delete().eq('id', ev.id)
    if (error) toast('Couldn’t delete it. Try again.')
    refresh()
  }

  if (hosting === null) return <div className="de-empty"><div className="ed-spinner" style={{ margin: '0 auto' }} /></div>
  const now = new Date()
  const sells = hosting.some((e) => e.pay_in_app)

  return (
    <div className="mev">
      <div className="mev-row">
        <Link to="/pass/create" className="ui-btn ui-btn--primary"><AddRegular /> Create event</Link>
        <Link to="/pass/calendar" className="ui-btn"><CalendarLtrRegular /> Calendar</Link>
      </div>

      {sales.enabled && (sells || payout) && payout !== undefined && (
        <section className="mev-sec">
          <h3>Ticket payouts</h3>
          <EventPayoutSetup payout={payout} commission={sales.commission} onConnected={setPayout} />
        </section>
      )}

      <section className="mev-sec">
        <h3>Hosting ({hosting.length})</h3>
        {hosting.length === 0 ? <p className="de-empty">You haven’t created an event yet. It takes two minutes.</p> : hosting.map((ev) => {
          const st = eventStatus(ev, now)
          const { start } = eventWindow(ev)
          const count = ev.event_rsvps?.[0]?.count ?? 0
          return (
            <div key={ev.id} className={`mev-card ${ev.status === 'cancelled' ? 'is-off' : ''}`}>
              <div className="mev-main">
                {ev.image_url ? <img src={img(ev.image_url, 160)} alt="" /> : <span className="mev-thumb"><TicketDiagonalRegular /></span>}
                <span>
                  <b>{ev.title}</b>
                  <small>{start ? fmt(start) : ''} · {money(ev)}{ev.visibility === 'private' ? ' · Invite only' : ''}</small>
                  <small>
                    <em className={`mev-chip ${ev.status === 'cancelled' ? 'off' : st.ended ? 'past' : 'live'}`}>{ev.status === 'cancelled' ? 'Cancelled' : st.ended ? 'Ended' : st.label || 'Upcoming'}</em>
                    <PeopleRegular /> {count} {count === 1 ? 'response' : 'responses'}
                  </small>
                </span>
              </div>
              <div className="mev-actions">
                <Link to={`/pass/${ev.slug}`} className="ui-btn ui-btn--primary"><PeopleRegular /> Manage</Link>
                <button className="ui-btn" onClick={() => setEditing(editing === ev.id ? null : ev.id)}><EditRegular /> Edit</button>
                <button className="ui-btn" onClick={() => shareLink({ title: ev.title, text: 'RSVP on Wanda:', url: eventLink(ev.slug) })}><ShareRegular /> Share</button>
                {ev.status === 'published' && !st.ended && <button className="ui-btn mev-quiet" onClick={() => setStatus(ev, 'cancelled')}>Cancel event</button>}
                {ev.status === 'cancelled' && <button className="ui-btn" onClick={() => setStatus(ev, 'published')}>Republish</button>}
                {(ev.status === 'cancelled' || st.ended) && <button className="ui-btn mev-quiet" onClick={() => remove(ev)}><DeleteRegular /> Delete</button>}
              </div>
              {editing === ev.id && <EditEvent ev={ev} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); refresh() }} />}
            </div>
          )
        })}
      </section>

      <section className="mev-sec">
        <h3>Going ({going.length})</h3>
        {going.length === 0 ? <p className="de-empty">No plans yet. <Link to="/pass">See what’s on</Link></p> : going.map((r) => {
          const ev = r.events
          const { start } = eventWindow(ev)
          const ended = eventStatus(ev, now).ended
          return (
            <Link key={r.id} to={r.status === 'interested' && !ended ? passPath(ev.slug) : `/pass/${ev.slug}`} className={`mev-card mev-going ${ended ? 'is-off' : ''}`}>
              <div className="mev-main">
                {ev.image_url ? <img src={img(ev.image_url, 160)} alt="" /> : <span className="mev-thumb"><TicketDiagonalRegular /></span>}
                <span>
                  <b>{ev.title}</b>
                  <small>{start ? fmt(start) : ''}{ev.venue_name ? ` · ${ev.venue_name.split(',')[0]}` : ''}</small>
                  <small><em className={`mev-chip ${r.status === 'interested' ? 'live' : ''}`}>{r.status === 'interested' ? (r.payment_status === 'paid' ? 'Ticket' : 'Going') : r.status === 'pending' ? 'Payment unfinished' : 'Maybe'}</em>{ended ? 'Ended' : r.status === 'interested' ? 'Open pass' : 'Open event'}</small>
                </span>
                <ArrowRightRegular className="mev-go" />
              </div>
            </Link>
          )
        })}
      </section>
    </div>
  )
}
