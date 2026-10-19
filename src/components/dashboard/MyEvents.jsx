import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AddRegular, CalendarLtrRegular, EditRegular, PeopleRegular, ShareRegular, DeleteRegular, TicketDiagonalRegular, ArrowRightRegular,
  CheckmarkRegular, DismissRegular, PersonAvailableRegular, MoneyRegular, ShieldCheckmarkRegular,
} from '@fluentui/react-icons'
import { supabase } from '../../lib/supabase.js'
import { img } from '../../lib/imageOptimizer.js'
import { shareLink, toast } from '../../lib/share.js'
import { eventWindow, eventStatus, eventLink, money, naira, passPath, ticketSales, myEventPayout, reviewRsvp, canScreen, answerText } from '../../lib/events.js'
import EventPayoutSetup from '../EventPayoutSetup.jsx'
import { LinksEditor, SponsorsEditor, PassDesigner, TeamBadge } from '../EventExtras.jsx'
import { cleanSponsors } from '../../lib/eventExtras.js'
import { normalizePassStyle } from '../../lib/passThemes.js'
import BookingManager from '../BookingManager.jsx'

const fmt = (d) => d.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const localDate = (iso) => { if (!iso) return ''; const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

function EditEvent({ ev, onSaved, onCancel }) {
  const [f, setF] = useState(() => ({
    title: ev.title || '', description: ev.description || '', category: ev.category || '',
    venue_type: ev.venue_type === 'hybrid' ? 'both' : ev.venue_type || 'physical', venue_name: ev.venue_name || '', venue_address: ev.venue_address || '', meeting_link: ev.meeting_link || '',
    start_date: localDate(ev.start_date), start_time: ev.start_time || '', end_date: localDate(ev.end_date), end_time: ev.end_time || '',
    price: ev.price || '', payment_link: ev.payment_link || '', max_capacity: ev.max_capacity || '', visibility: ev.visibility || 'public',
    require_approval: !!ev.require_approval,
    links: ev.links || {}, sponsors: Array.isArray(ev.sponsors) ? ev.sponsors : [], passStyle: ev.pass_style || { mode: 'theme', theme: 'wanda' },
  }))
  const [more, setMore] = useState(false)
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  async function save() {
    if (f.title.trim().length < 3 || !f.start_date) { toast('Add a name and a start date'); return }
    setSaving(true)
    const links = Object.fromEntries(Object.entries(f.links || {}).map(([k, v]) => [k, String(v || '').trim()]).filter(([, v]) => v))
    const extras = { links: Object.keys(links).length ? links : null, sponsors: cleanSponsors(f.sponsors).length ? cleanSponsors(f.sponsors) : null, pass_style: normalizePassStyle(f.passStyle) }
    const write = (x) => supabase.from('events').update({ ...x,
      title: f.title.trim(), description: f.description.trim() || null, category: f.category.trim() || null,
      venue_type: f.venue_type, venue_name: f.venue_name.trim() || null, venue_address: f.venue_address.trim() || null, meeting_link: f.meeting_link.trim() || null,
      start_date: new Date(`${f.start_date}T${f.start_time || '00:00'}`).toISOString(), start_time: f.start_time || null,
      end_date: f.end_date ? new Date(`${f.end_date}T${f.end_time || '23:59'}`).toISOString() : null, end_time: f.end_time || null,
      ...(ev.is_free ? {} : { price: Number(f.price) || ev.price, ...(ev.pay_in_app ? {} : { payment_link: f.payment_link.trim() || null }) }),
      max_capacity: f.max_capacity ? parseInt(f.max_capacity, 10) : null, visibility: f.visibility, updated_at: new Date().toISOString(),
      ...(canScreen(ev) && f.require_approval !== !!ev.require_approval ? { require_approval: f.require_approval } : {}),
    }).eq('id', ev.id)
    let { error } = await write(extras)
    // before the 18 October update: save without links and pass design
    if (error && /links|pass_style/i.test(error.message)) ({ error } = await write({ sponsors: extras.sponsors }))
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
      {canScreen(ev) && (
        <label className="mev-check">
          <input type="checkbox" checked={f.require_approval} onChange={(e) => setF((p) => ({ ...p, require_approval: e.target.checked }))} />
          <span><b>I approve guests</b><small>New RSVPs wait for you to approve them. Approved guests get their pass by email.</small></span>
        </label>
      )}
      <button type="button" className="mev-more" onClick={() => setMore((v) => !v)} aria-expanded={more}>{more ? 'Hide' : 'Show'} organiser links, sponsors and access card</button>
      {more && (
        <div className="mev-extras">
          <span className="mev-sub">Organiser’s website and socials</span>
          <LinksEditor value={f.links} onChange={(v) => setF((p) => ({ ...p, links: v }))} />
          <span className="mev-sub">Sponsors</span>
          <SponsorsEditor value={f.sponsors} onChange={(v) => setF((p) => ({ ...p, sponsors: v }))} />
          <span className="mev-sub">Access card design</span>
          <PassDesigner value={f.passStyle} onChange={(v) => setF((p) => ({ ...p, passStyle: v }))} title={f.title} />
        </div>
      )}
      <div className="mev-row">
        <button className="ui-btn" onClick={onCancel}>Cancel</button>
        <button className="ui-btn ui-btn--primary" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save changes'}</button>
      </div>
    </div>
  )
}

const guestName = (g) => g.guest_name || g.profiles?.full_name || g.profiles?.username || 'Guest'

/** Requests waiting for the host on one event, with the answers they gave. */
function Requests({ ev, guests, onChange }) {
  const [busy, setBusy] = useState(null)
  const fields = Array.isArray(ev.registration_fields) ? ev.registration_fields : []
  async function decide(g, decision) {
    setBusy(g.id)
    try {
      await reviewRsvp(g.id, decision)
      onChange(g.id, decision)
      toast(decision === 'approved' ? `${guestName(g)} is in. We’ve emailed their pass.` : 'Request declined')
    } catch (e) { toast(e.message) }
    setBusy(null)
  }
  return (
    <div className="mev-reqs">
      {guests.map((g) => (
        <div key={g.id} className="mev-req">
          <div>
            <b>{guestName(g)}{g.qty > 1 ? ` +${g.qty - 1}` : ''}</b>
            <small>Asked {new Date(g.created_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}{g.guest_email ? ` · ${g.guest_email}` : ''}</small>
            {fields.map((f) => g.answers?.[f.id] !== undefined && <small key={f.id}><em>{f.label}:</em> {answerText(g.answers[f.id])}</small>)}
          </div>
          <span className="mev-req-act">
            <button className="ui-btn ui-btn--primary" disabled={busy === g.id} onClick={() => decide(g, 'approved')} aria-label={`Approve ${guestName(g)}`}><CheckmarkRegular /> Approve</button>
            <button className="ui-btn" disabled={busy === g.id} onClick={() => decide(g, 'declined')} aria-label={`Decline ${guestName(g)}`}><DismissRegular /></button>
          </span>
        </div>
      ))}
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
  const [guests, setGuests] = useState([]) // RSVPs on the events you host
  const [reviewing, setReviewing] = useState(null)
  const uid = session?.user?.id

  useEffect(() => {
    if (!uid) return
    let live = true
    ;(async () => {
      const [{ data: org }, { data: rs }] = await Promise.all([
        supabase.from('events').select('*, event_rsvps(count)').eq('organizer_id', uid).order('start_date', { ascending: false }),
        supabase.from('event_rsvps').select('*, events(*)').eq('user_id', uid).in('status', ['interested', 'pending']),
      ])
      if (!live) return
      // events you help run as a co-admin or door staff
      const { data: teamRows } = await supabase.from('event_team').select('role, events(*)').eq('user_id', uid).eq('status', 'active').then((x) => x, () => ({ data: [] }))
      const helping = (teamRows || []).filter((x) => x.events).map((x) => ({ ...x.events, _team: x.role }))
      const mineHosted = [...(org || []).filter((e) => e.kind !== 'appointment'), ...helping.filter((e) => !(org || []).some((o) => o.id === e.id))]
      setHosting(mineHosted)
      if (mineHosted.length) {
        const ids = mineHosted.map((e) => e.id)
        const cols = 'id, event_id, status, qty, payment_status, amount, commission, checked_in_at, created_at, guest_name, guest_email, answers, user_id, profiles:user_id(username, full_name)'
        let { data: gs, error } = await supabase.from('event_rsvps').select(cols + ', approval_status').in('event_id', ids)
        if (error) ({ data: gs } = await supabase.from('event_rsvps').select(cols).in('event_id', ids))
        if (live) setGuests(gs || [])
      }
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
  const approved = (g) => !g.approval_status || g.approval_status === 'approved'
  const isRequest = (g) => g.status === 'interested' && g.approval_status === 'pending'
  const goingOf = (id) => guests.filter((g) => g.event_id === id && g.status === 'interested' && approved(g)).reduce((s, g) => s + (g.qty || 1), 0)
  const requestsOf = (id) => guests.filter((g) => g.event_id === id && isRequest(g))
  const upcoming = hosting.filter((e) => e.status === 'published' && !eventStatus(e, now).ended)
  const paid = guests.filter((g) => g.payment_status === 'paid')
  const kpi = {
    upcoming: upcoming.length,
    going: guests.filter((g) => g.status === 'interested' && approved(g)).reduce((s, g) => s + (g.qty || 1), 0),
    requests: guests.filter(isRequest).length,
    checkedIn: guests.filter((g) => g.checked_in_at).length,
    tickets: paid.reduce((s, g) => s + (g.qty || 1), 0),
    earned: paid.reduce((s, g) => s + Math.max(0, (g.amount || 0) - (g.commission || 0)), 0),
  }
  const decided = (id, decision) => setGuests((gs) => gs.map((g) => (g.id === id ? { ...g, approval_status: decision } : g)))

  return (
    <div className="mev">
      <div className="mev-row">
        <Link to="/pass/create" className="ui-btn ui-btn--primary"><AddRegular /> Create event</Link>
        <Link to="/pass/calendar" className="ui-btn"><CalendarLtrRegular /> Calendar</Link>
      </div>

      {hosting.length > 0 && (
        <section className="mev-sec">
          <h3>Creator dashboard</h3>
          <div className="mev-kpis">
            <span><CalendarLtrRegular /><b>{kpi.upcoming}</b><small>Upcoming events</small></span>
            <span><PeopleRegular /><b>{kpi.going}</b><small>Guests going</small></span>
            <span className={kpi.requests ? 'hot' : ''}><ShieldCheckmarkRegular /><b>{kpi.requests}</b><small>Requests to review</small></span>
            <span><PersonAvailableRegular /><b>{kpi.checkedIn}</b><small>Checked in</small></span>
            {(sells || kpi.tickets > 0) && <span><TicketDiagonalRegular /><b>{kpi.tickets}</b><small>Tickets sold</small></span>}
            {(sells || kpi.earned > 0) && <span><MoneyRegular /><b>{naira(kpi.earned)}</b><small>Your earnings</small></span>}
          </div>
        </section>
      )}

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
          const count = guests.length ? goingOf(ev.id) : ev.event_rsvps?.[0]?.count ?? 0
          const reqs = requestsOf(ev.id)
          return (
            <div key={ev.id} className={`mev-card ${ev.status === 'cancelled' ? 'is-off' : ''}`}>
              <div className="mev-main">
                {ev.image_url ? <img src={img(ev.image_url, 160)} alt="" /> : <span className="mev-thumb"><TicketDiagonalRegular /></span>}
                <span>
                  <b>{ev.title}{ev._team && <> <TeamBadge role={ev._team} /></>}</b>
                  <small>{start ? fmt(start) : ''} · {money(ev)}{ev.visibility === 'private' ? ' · Invite only' : ''}</small>
                  <small>
                    <em className={`mev-chip ${ev.status === 'cancelled' ? 'off' : st.ended ? 'past' : 'live'}`}>{ev.status === 'cancelled' ? 'Cancelled' : st.ended ? 'Ended' : st.label || 'Upcoming'}</em>
                    <PeopleRegular /> {count} {guests.length ? 'going' : count === 1 ? 'response' : 'responses'}{ev.max_capacity ? ` of ${ev.max_capacity}` : ''}
                    {ev.require_approval && <> · <ShieldCheckmarkRegular /> {reqs.length ? `${reqs.length} to review` : 'Screened'}</>}
                  </small>
                </span>
              </div>
              <div className="mev-actions">
                {reqs.length > 0 && <button className="ui-btn ui-btn--gold" onClick={() => setReviewing(reviewing === ev.id ? null : ev.id)}><ShieldCheckmarkRegular /> Review {reqs.length}</button>}
                <Link to={`/pass/${ev.slug}`} className="ui-btn ui-btn--primary"><PeopleRegular /> Manage</Link>
                {ev._team !== 'door' && <button className="ui-btn" onClick={() => setEditing(editing === ev.id ? null : ev.id)}><EditRegular /> Edit</button>}
                <button className="ui-btn" onClick={() => shareLink({ title: ev.title, text: 'RSVP on Wanda:', url: eventLink(ev.slug) })}><ShareRegular /> Share</button>
                {!ev._team && ev.status === 'published' && !st.ended && <button className="ui-btn mev-quiet" onClick={() => setStatus(ev, 'cancelled')}>Cancel event</button>}
                {!ev._team && ev.status === 'cancelled' && <button className="ui-btn" onClick={() => setStatus(ev, 'published')}>Republish</button>}
                {!ev._team && (ev.status === 'cancelled' || st.ended) && <button className="ui-btn mev-quiet" onClick={() => remove(ev)}><DeleteRegular /> Delete</button>}
              </div>
              {reviewing === ev.id && reqs.length > 0 && <Requests ev={ev} guests={reqs} onChange={decided} />}
              {editing === ev.id && <EditEvent ev={ev} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); refresh() }} />}
            </div>
          )
        })}
      </section>

      <BookingManager me={uid} />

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
                  <small><em className={`mev-chip ${r.status === 'interested' ? 'live' : ''}`}>{r.status === 'interested' ? (r.approval_status === 'pending' ? 'Waiting for host' : r.approval_status === 'declined' ? 'Not accepted' : r.payment_status === 'paid' ? 'Ticket' : 'Going') : 'Payment unfinished'}</em>{ended ? 'Ended' : r.status === 'interested' ? 'Open pass' : 'Open event'}</small>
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
